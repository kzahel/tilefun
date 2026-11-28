import type { QuestPlan } from "../../quests/Quest.js";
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

/** Quests by the chunk their giver stands in: every town with a home and a park
 * dog has one lost pet. */
export function townQuests(
  districts: DenseDistrictSource,
  seed: number,
): (cx: number, cy: number) => QuestPlan[] {
  // District plans are held in the source's bounded memory; a replanned town replans its quest.
  const planned = new WeakMap<DenseDistrictPlan, QuestPlan | null>();
  return (cx, cy) => {
    const quests: QuestPlan[] = [];
    const chunk = { minX: cx * 16, minY: cy * 16, maxX: (cx + 1) * 16, maxY: (cy + 1) * 16 };
    for (const town of districts.query(chunk)) {
      let quest = planned.get(town);
      if (quest === undefined) {
        quest = lostPetQuest(town, seed) ?? null;
        planned.set(town, quest);
      }
      if (quest && inActorChunk(cx, cy)(quest.giver)) quests.push(quest);
    }
    return quests;
  };
}

interface FrontPath {
  block: DistrictBlock;
  lot: DistrictLot;
  /** Where the neighbour waits: the east edge of the front path, a step in from
   * the sidewalk and clear of the door. */
  stand: Point;
}

/** Homes with a front path to the sidewalk; civic sites in home blocks are not homes. */
function frontPaths(plan: DenseDistrictPlan): FrontPath[] {
  const paths: FrontPath[] = [];
  for (const block of plan.blocks) {
    if (block.kind !== "homes" || plan.civicSites?.some((s) => s.id.startsWith(`${block.id}:`)))
      continue;
    for (const lot of block.lots) {
      const path = plan.entrancePaths?.find((p) => p.lotId === lot.id);
      if (path && civicBuilding(lot.buildingType)?.kind === "apartment")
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
  return [stand, { x: stand.x, y: row }, ...way, pet]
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

function neighbour(id: string, stand: Point, seed: number): ActorPlacement {
  const wx = stand.x * 16,
    wy = stand.y * 16;
  const person = 1 + Math.floor(edgeHash(Math.floor(wx), Math.floor(wy), seed + 51803) * PEOPLE);
  return {
    featureId: `${id}:giver`,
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
export function lostPetQuest(plan: DenseDistrictPlan, seed: number): QuestPlan | undefined {
  const dogs = settlementPets(plan, seed).filter((pet) => pet.featureId.endsWith(":dog"));
  let best:
    | { score: number; front: FrontPath; park: DistrictBlock; dog: ActorPlacement }
    | undefined;
  for (const front of frontPaths(plan))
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
    giver: neighbour(id, front.stand, seed),
    petFeatureId: dog.featureId,
    petType: dog.type,
    petHome: { wx: dog.wx, wy: dog.wy },
    trail: sidewalkTrail(front.stand, front.block, park, { x: dog.wx / 16, y: dog.wy / 16 }),
    yard: frontYard(plan, front),
  };
}
