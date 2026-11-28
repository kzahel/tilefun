import type { DeliveryPlan, LostPetPlan, QuestPlan } from "../../quests/Quest.js";
import type { ActorPlacement } from "../Generator.js";
import { edgeHash } from "../RoadGenerator.js";
import { civicBuilding } from "./CivicBuildings.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import type { DenseDistrictSource } from "./DenseDistrictSource.js";
import type { DistrictBlock, DistrictLot } from "./DistrictPlan.js";
import { inActorChunk } from "./OutingRealization.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementPets } from "./SettlementPets.js";

const PEOPLE = 20;

/** A town's quests: a lost pet where there is a home and a park dog, and a
 * present to deliver where two more buildings have front paths. */
export function planQuests(plan: DenseDistrictPlan, seed: number): QuestPlan[] {
  const lost = lostPetQuest(plan, seed);
  const delivery = deliveryQuest(plan, seed, lost);
  return [...(lost ? [lost] : []), ...(delivery ? [delivery] : [])];
}

/** Every town's quests by the chunk their giver stands in, and the actors they
 * add (givers and friends) by each actor's own chunk. */
export function townQuests(districts: DenseDistrictSource, seed: number) {
  // District plans are held in the source's bounded memory; a replanned town replans its quests.
  const planned = new WeakMap<DenseDistrictPlan, QuestPlan[]>();
  const near = (cx: number, cy: number) => {
    const chunk = { minX: cx * 16, minY: cy * 16, maxX: (cx + 1) * 16, maxY: (cy + 1) * 16 };
    return districts.query(chunk).flatMap((town) => {
      const known = planned.get(town);
      if (known) return known;
      const quests = planQuests(town, seed);
      planned.set(town, quests);
      return quests;
    });
  };
  return {
    at: (cx: number, cy: number): QuestPlan[] =>
      near(cx, cy).filter((quest) => inActorChunk(cx, cy)(quest.giver)),
    actors: (cx: number, cy: number): ActorPlacement[] =>
      near(cx, cy)
        .flatMap((quest) =>
          quest.kind === "delivery" ? [quest.giver, quest.recipient] : [quest.giver],
        )
        .filter(inActorChunk(cx, cy)),
  };
}

interface FrontPath {
  block: DistrictBlock;
  lot: DistrictLot;
  /** Where the neighbour waits: the east edge of the front path, a step in from
   * the sidewalk and clear of the door. */
  stand: Point;
}

/** Buildings with a front path to the sidewalk. `homes` keeps houses only; civic
 * sites in home blocks are not homes. */
function frontPaths(plan: DenseDistrictPlan, homes: boolean): FrontPath[] {
  const paths: FrontPath[] = [];
  for (const block of plan.blocks) {
    if (
      homes &&
      (block.kind !== "homes" || plan.civicSites?.some((s) => s.id.startsWith(`${block.id}:`)))
    )
      continue;
    for (const lot of block.lots) {
      const path = plan.entrancePaths?.find((p) => p.lotId === lot.id);
      if (path && (!homes || civicBuilding(lot.buildingType)?.kind === "apartment"))
        paths.push({ block, lot, stand: { x: path.bounds.maxX - 0.4, y: path.sidewalk.y - 0.75 } });
    }
  }
  return paths;
}

/** A block's sidewalk runs this far outside its bounds. */
const KERB = 1.5;
/** Two sidewalk rows this close face each other across one street. */
const ACROSS_STREET = 24;

/**
 * The corner route from a home's front path to a pet in a park, on sidewalks
 * all the way: along the home's own sidewalk, down the side street beside the
 * park, along the park's edge and in. Blocks in a row share their sidewalk row
 * and blocks in a column share their side streets, so no leg enters a block.
 */
function sidewalkTrail(stand: Point, home: DistrictBlock, park: DistrictBlock, pet: Point) {
  const row = home.bounds.maxY + KERB;
  const edge = row < park.bounds.minY ? park.bounds.minY - KERB : park.bounds.maxY + KERB;
  const west = park.bounds.minX - KERB,
    east = park.bounds.maxX + KERB;
  const side = Math.abs(stand.x - west) <= Math.abs(stand.x - east) ? west : east;
  const way =
    Math.abs(edge - row) <= ACROSS_STREET
      ? // The park is across the home's own street.
        [{ x: pet.x, y: row }]
      : [
          { x: side, y: row },
          { x: side, y: edge },
          { x: pet.x, y: edge },
        ];
  return corners([stand, { x: stand.x, y: row }, ...way, pet]);
}

/**
 * The corner route between two buildings' front paths, on sidewalks all the way:
 * along the first one's sidewalk, down the side street beside the second
 * one's block and along its own sidewalk.
 */
function homeTrail(from: FrontPath, to: FrontPath) {
  const row = from.block.bounds.maxY + KERB,
    last = to.block.bounds.maxY + KERB;
  const west = to.block.bounds.minX - KERB,
    east = to.block.bounds.maxX + KERB;
  const side = Math.abs(from.stand.x - west) <= Math.abs(from.stand.x - east) ? west : east;
  return corners([
    from.stand,
    { x: from.stand.x, y: row },
    ...(row === last
      ? []
      : [
          { x: side, y: row },
          { x: side, y: last },
        ]),
    { x: to.stand.x, y: last },
    to.stand,
  ]);
}

/** Tile corners as world pixels, without repeats. */
function corners(points: Point[]) {
  return points
    .filter((p, i, all) => i === 0 || p.x !== all[i - 1]?.x || p.y !== all[i - 1]?.y)
    .map((p) => ({ wx: p.x * 16, wy: p.y * 16 }));
}

/** The home's front garden and the sidewalk before it, short of the road. */
function frontYard(plan: DenseDistrictPlan, { block, lot }: FrontPath) {
  const sidewalk =
    plan.streets.find(
      (s) =>
        s.points[0]?.y === s.points[1]?.y &&
        (s.points[0]?.y ?? 0) - s.width / 2 - s.sidewalk === block.bounds.maxY,
    )?.sidewalk ?? 0;
  return {
    minX: (block.bounds.minX + 1) * 16,
    minY: (lot.anchor.y + 1) * 16,
    maxX: (block.bounds.maxX - 1) * 16,
    maxY: (block.bounds.maxY + sidewalk) * 16,
  };
}

function neighbour(featureId: string, stand: Point, seed: number): ActorPlacement {
  const wx = stand.x * 16,
    wy = stand.y * 16;
  const person = 1 + Math.floor(edgeHash(Math.floor(wx), Math.floor(wy), seed + 51803) * PEOPLE);
  return {
    featureId,
    type: `person${Math.min(PEOPLE, person)}`,
    wx,
    wy,
    // A one-point route keeps the neighbour waiting in place.
    route: [{ wx, wy, waitSeconds: 30 }],
  };
}

/**
 * A town's lost-pet quest: a neighbour waits on the front path of the home
 * nearest a park, and that park's dog is the one that wandered off. No actor is
 * added for the pet, so the park never holds two dogs.
 */
export function lostPetQuest(plan: DenseDistrictPlan, seed: number): LostPetPlan | undefined {
  const dogs = settlementPets(plan, seed).filter((pet) => pet.featureId.endsWith(":dog"));
  let best:
    | { score: number; front: FrontPath; park: DistrictBlock; dog: ActorPlacement }
    | undefined;
  for (const front of frontPaths(plan, true))
    for (const dog of dogs) {
      const park = plan.blocks.find(
        (b) => b.kind === "park" && dog.featureId === `settlement-pet:${b.id}:dog`,
      );
      const score = Math.abs(dog.wx / 16 - front.stand.x) + Math.abs(dog.wy / 16 - front.stand.y);
      if (park && !(best && best.score <= score)) best = { score, front, park, dog };
    }
  if (!best) return undefined;
  const { front, park, dog } = best;
  const id = `quest:lost-pet:${plan.settlementId}`;
  return {
    id,
    kind: "lost-pet",
    giver: neighbour(`${id}:giver`, front.stand, seed),
    petFeatureId: dog.featureId,
    petType: dog.type,
    petHome: { wx: dog.wx, wy: dog.wy },
    trail: sidewalkTrail(front.stand, front.block, park, { x: dog.wx / 16, y: dog.wy / 16 }),
    yard: frontYard(plan, front),
  };
}

/** A present is carried about this many tiles: a short walk, a few blocks at most. */
const DELIVERY_WALK = 60;

/**
 * A town's delivery quest: a neighbour on one building's front path has a
 * present for a friend who waits on another's, a short walk away and in another
 * block where the town has one. Few towns have three houses, so a shop's or a
 * civic building's front path serves as well. The lost pet's owner keeps theirs.
 */
export function deliveryQuest(
  plan: DenseDistrictPlan,
  seed: number,
  lost = lostPetQuest(plan, seed),
): DeliveryPlan | undefined {
  const homes = frontPaths(plan, false).filter(
    ({ stand }) => stand.x * 16 !== lost?.giver.wx || stand.y * 16 !== lost?.giver.wy,
  );
  const pick = edgeHash(plan.bounds.minX, plan.bounds.minY, seed + 7717) * homes.length;
  const from = homes[Math.min(homes.length - 1, Math.floor(pick))];
  if (!from) return undefined;
  let to: FrontPath | undefined;
  let best = Infinity;
  for (const home of homes) {
    if (home === from) continue;
    const walk = Math.abs(home.stand.x - from.stand.x) + Math.abs(home.stand.y - from.stand.y);
    const score = Math.abs(walk - DELIVERY_WALK) + (home.block === from.block ? DELIVERY_WALK : 0);
    if (score >= best) continue;
    to = home;
    best = score;
  }
  if (!to) return undefined;
  const id = `quest:delivery:${plan.settlementId}`;
  return {
    id,
    kind: "delivery",
    giver: neighbour(`${id}:giver`, from.stand, seed),
    recipient: neighbour(`${id}:friend`, to.stand, seed),
    trail: homeTrail(from, to),
  };
}
