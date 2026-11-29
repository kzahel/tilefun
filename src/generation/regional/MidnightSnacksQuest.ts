import type { PositionComponent } from "../../entities/Entity.js";
import { QUEST_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { PLAYER_LANTERN_REACH } from "../../sky/Atmosphere.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { districtFurnishings } from "./DistrictFurnishings.js";
import { questSitePixels } from "./NightCollectSite.js";
import { PLANT_TREE_CLEARANCE } from "./PlantTreeQuest.js";
import { questGround } from "./QuestGround.js";
import { neighbour, questMapArrival } from "./QuestPeople.js";
import { KERB } from "./QuestWalks.js";
import type { Bounds, Point } from "./RegionalPlanner.js";
import { greenSurfaceAt } from "./SettlementGreen.js";

const CLEAR = 48;
const SPACING = 2 * QUEST_REACH;
const VISITOR_OFFSETS = [
  { x: 1.25, y: 0 },
  { x: -1.25, y: 0 },
  { x: 0, y: -1.25 },
  { x: 0, y: 1.25 },
];
type Ground = ReturnType<typeof questGround>;
type BowlSite = { point: Point; bowl: PositionComponent; seat: PositionComponent };

export function midnightSnacksQuest(
  plan: DenseDistrictPlan,
  seed: number,
  earlier: readonly QuestPlan[],
  mailboxes: readonly FeaturePlacement[] = [],
): QuestPlan | undefined {
  const ground = questGround(plan, seed, earlier, mailboxes);
  const furniture = districtFurnishings(plan);
  const planting = earlier.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
  const outsideNursery = (point: Point) => {
    if (planting?.who !== "place") return true;
    const { wx, wy } = questSitePixels(point);
    return (
      Math.max(Math.abs(wx - planting.at.wx), Math.abs(wy - planting.at.wy)) >= PLANT_TREE_CLEARANCE
    );
  };
  for (const { kind, bounds } of plan.blocks) {
    if (kind !== "park") continue;
    const grass = (point: Point) =>
      parkGrass(plan, bounds, point) &&
      outsideNursery(point) &&
      ground.clear(point, CLEAR) &&
      furniture.every((prop) => gap(questSitePixels(point), prop) >= CLEAR);
    const spots = parkSpots(bounds).filter(grass);
    const bowls = spots.flatMap((point): BowlSite[] => {
      const visitor = VISITOR_OFFSETS.map(({ x, y }) => ({ x: point.x + x, y: point.y + y })).find(
        (seat) => grass(seat) && ground.open(point, seat),
      );
      return visitor
        ? [{ point, bowl: questSitePixels(point), seat: questSitePixels(visitor) }]
        : [];
    });
    for (const stand of spots) {
      const arrival = questMapArrival(questSitePixels(stand));
      if (!outsideNursery(arrival) || !clearArrival(arrival, stand, bounds, ground, earlier))
        continue;
      const sites = nearbyBowls(stand, arrival, bowls, ground);
      if (sites) return snackPlan(plan.settlementId, seed, stand, sites);
    }
  }
  return undefined;
}

function parkGrass(plan: DenseDistrictPlan, bounds: Bounds, { x, y }: Point): boolean {
  return (
    x >= bounds.minX + 1 &&
    y >= bounds.minY + 1 &&
    x <= bounds.maxX - 1 &&
    y <= bounds.maxY - 1 &&
    greenSurfaceAt(plan, Math.floor(x), Math.floor(y)) === RoadType.None
  );
}

function parkSpots({ minX, minY, maxX, maxY }: Bounds): Point[] {
  const spots: Point[] = [];
  for (let y = maxY - 1; y >= minY + 1; y -= 0.5)
    for (let x = minX + 1; x <= maxX - 1; x += 0.5) spots.push({ x, y });
  return spots;
}

function clearArrival(
  arrival: Point,
  stand: Point,
  bounds: Bounds,
  ground: Ground,
  earlier: readonly QuestPlan[],
): boolean {
  return (
    ground.clear(arrival, QUEST_REACH + 1) &&
    ground.open(arrival, stand) &&
    earlier.every(
      ({ pet }) => !pet?.perch || gap(questSitePixels(arrival), pet.home) > PLAYER_LANTERN_REACH,
    ) &&
    [
      { x: arrival.x, y: bounds.maxY + KERB },
      { x: arrival.x, y: bounds.minY - KERB },
      { x: bounds.minX - KERB, y: arrival.y },
      { x: bounds.maxX + KERB, y: arrival.y },
    ].some((sidewalk) => ground.open(sidewalk, arrival))
  );
}

/** Each bowl can be reached from the same clear park entrance. */
function nearbyBowls(stand: Point, arrival: Point, bowls: BowlSite[], ground: Ground) {
  const from = questSitePixels(stand);
  const entry = questSitePixels(arrival);
  const nearest = bowls
    .map((site) => ({ site, distance: gap(from, site.bowl) }))
    .filter(({ site, distance }) => distance >= SPACING && gap(entry, site.bowl) > QUEST_REACH)
    .sort((a, b) => a.distance - b.distance);
  const chosen: BowlSite[] = [];
  for (const { site } of nearest) {
    if (chosen.some(({ bowl }) => gap(bowl, site.bowl) < SPACING)) continue;
    if (!ground.open(arrival, site.point)) {
      const turn = { x: arrival.x, y: site.point.y };
      const corner = { x: site.point.x, y: arrival.y };
      if (![turn, corner].some((at) => ground.open(arrival, at) && ground.open(at, site.point)))
        continue;
    }
    chosen.push(site);
    const [first, middle, last] = chosen;
    if (first && middle && last) return [first, middle, last] as const;
  }
  return undefined;
}

function snackPlan(
  settlementId: string,
  seed: number,
  stand: Point,
  sites: readonly [BowlSite, BowlSite, BowlSite],
): QuestPlan {
  const id = `quest:midnight-snacks:${settlementId}`;
  const [hedgehog, fox, raccoon] = sites;
  return {
    id,
    kind: "midnight-snacks",
    timeWindow: "night",
    name: "Midnight snacks",
    offer: "Leave snacks for the night animals!",
    picture: "snack-basket",
    handed: "snack-basket",
    giver: neighbour(`${id}:giver`, stand, seed),
    feedback: { thanks: "They love the snacks! Thank you!" },
    steps: [
      {
        do: "use",
        spot: { who: "place", at: sites[1].bowl },
        things: sites.map(({ bowl }) => bowl),
        visitors: [
          { species: "hedgehog", at: hedgehog.seat },
          { species: "fox", at: fox.seat },
          { species: "raccoon", at: raccoon.seat },
        ],
        item: "snack-spot",
        word: "Place",
        line: "Put down three snack bowls!",
        speaker: "giver",
        trail: [],
        result: { item: "lit-snack-bowl", size: 22 },
      },
    ],
  };
}
