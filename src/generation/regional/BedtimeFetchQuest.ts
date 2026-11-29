import { QUEST_ITEMS, QUEST_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { edgeHash } from "../RoadGenerator.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import { buildingRecipe } from "./BuildingRecipes.js";
import { type DenseDistrictPlan, denseSurfaceAt } from "./DenseDistrictPlanner.js";
import { questSitePixels } from "./NightCollectSite.js";
import { type FrontPath, frontPaths } from "./QuestDoors.js";
import { questGround } from "./QuestGround.js";
import { neighbour, questMapArrival } from "./QuestPeople.js";
import { corners, KERB } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";

const MIN_WALK = 250;
const MAX_WALK = 2000;
const SIDEWALK_LANES = [KERB, 0.75, 2.25];

const REQUESTS = {
  "bedtime-book": { offer: "A bedtime story, please!", take: "Get the bedtime book!" },
  "warm-milk": { offer: "Warm milk, please!", take: "Get warm milk!" },
  nightlight: { offer: "A nightlight, please!", take: "Get a nightlight!" },
};

type BedtimeItem = keyof typeof REQUESTS;
type Ground = ReturnType<typeof questGround>;
type Entrance = NonNullable<DenseDistrictPlan["entrancePaths"]>[number];
type Building = FrontPath & { path: Entrance; home: boolean; item: BedtimeItem; order: number };
type Stand = { at: Point; lanes: Point[] };

export function bedtimeFetchQuest(
  plan: DenseDistrictPlan,
  seed: number,
  earlier: readonly QuestPlan[],
  mailboxes: readonly FeaturePlacement[] | undefined,
): QuestPlan | undefined {
  const ground = questGround(plan, seed, earlier, mailboxes);
  const buildings = bedtimeBuildings(plan, seed);
  const homes = [...buildings].sort((a, b) => Number(b.home) - Number(a.home));
  for (const building of homes) {
    const bedtime = bedtimeAt(plan, seed, building, buildings, ground);
    if (bedtime) return bedtime;
  }
  return undefined;
}

function bedtimeAt(
  plan: DenseDistrictPlan,
  seed: number,
  building: Building,
  buildings: readonly Building[],
  ground: Ground,
): QuestPlan | undefined {
  for (const { stand, lamp } of homeStands(plan, building, ground)) {
    for (const shop of buildings) {
      if (shop === building) continue;
      for (const keeper of frontStands(plan, shop, ground)) {
        const trail = bedtimeTrail(building, stand, shop, keeper, ground);
        if (trail) return bedtimePlan(plan, seed, stand.at, keeper.at, lamp, shop.item, trail);
      }
    }
  }
  return undefined;
}

function bedtimeBuildings(plan: DenseDistrictPlan, seed: number): Building[] {
  return frontPaths(plan, false)
    .flatMap((door): Building[] => {
      const { buildingType } = door.lot;
      const path = plan.entrancePaths?.find(({ lotId }) => lotId === door.lot.id);
      const recipe = buildingRecipe(buildingType);
      if (!path) return [];
      const item = bedtimeItem(buildingType);
      const priority =
        item !== "nightlight" || /clinic|hospital|nursery/.test(buildingType)
          ? 0
          : recipe?.kind === "shop"
            ? 1
            : 2;
      // Give the available bedtime items a seeded order. Choose among buildings
      // of the same item without giving towns with many shops extra weight.
      const variant = Object.keys(REQUESTS).indexOf(item);
      const order =
        priority +
        edgeHash(plan.bounds.minX, plan.bounds.minY, seed + 51907 + variant) * 0.9 +
        edgeHash(path.threshold.x * 16, path.threshold.y * 16, seed + 51913) * 0.1;
      return [{ ...door, path, home: recipe?.kind === "apartment", item, order }];
    })
    .sort((a, b) => a.order - b.order);
}

function bedtimeItem(buildingType: string): BedtimeItem {
  if (buildingType.includes("school")) return "bedtime-book";
  if (buildingType.includes("bakery")) return "warm-milk";
  return "nightlight";
}

function* homeStands(plan: DenseDistrictPlan, building: Building, ground: Ground) {
  const { threshold } = building.path;
  for (const stand of frontStands(plan, building, ground)) {
    const arrival = questMapArrival(questSitePixels(stand.at));
    // The Map arrival should offer this neighbour’s Help prompt immediately.
    if (!ground.clear(arrival, QUEST_REACH)) continue;
    const approaches = [
      { x: stand.at.x, y: arrival.y },
      { x: arrival.x, y: stand.at.y },
    ];
    if (!approaches.some((turn) => ground.open(arrival, turn) && ground.open(turn, stand.at)))
      continue;
    for (const dx of [-1.8, 1.8, -2.7, 2.7]) {
      const lamp = { x: threshold.x + dx, y: threshold.y + 1.25 };
      if (
        ground.clear(lamp, 18) &&
        gap(questSitePixels(lamp), questSitePixels(stand.at)) >= 24 &&
        gap(questSitePixels(lamp), questSitePixels(arrival)) >= 18
      ) {
        yield { stand, lamp };
        break;
      }
    }
  }
}

function* frontStands(plan: DenseDistrictPlan, building: Building, ground: Ground) {
  const { block, path, stand, west } = building;
  // Use the path edges first. When both are taken, try a deeper spot along
  // the same path, then the sidewalk where that path meets the street.
  const candidates = [
    stand,
    west,
    { x: stand.x, y: stand.y - 2 },
    { x: west.x, y: west.y - 2 },
    ...[0, 1.5, -1.5, 2.75, -2.75, 4, -4].flatMap((dx) =>
      SIDEWALK_LANES.map((lane) => ({ x: path.threshold.x + dx, y: block.bounds.maxY + lane })),
    ),
  ];
  for (const at of candidates) {
    if (
      denseSurfaceAt(plan, Math.floor(at.x), Math.floor(at.y)) !== RoadType.CityPavement ||
      !ground.clear(at, 32)
    )
      continue;
    const lanes = SIDEWALK_LANES.map((lane) => ({ x: at.x, y: block.bounds.maxY + lane })).filter(
      (lane) => ground.open(at, lane),
    );
    if (lanes.length) yield { at, lanes };
  }
}

function bedtimeTrail(home: Building, from: Stand, shop: Building, to: Stand, ground: Ground) {
  const direct = gap(questSitePixels(from.at), questSitePixels(to.at));
  if (direct > MAX_WALK) return undefined;
  for (const start of from.lanes)
    for (const end of to.lanes)
      for (const link of sidewalkLinks(home, shop, start, end)) {
        const walk = [from.at, start, ...link, end, to.at];
        const trail = corners(walk);
        const length = trail
          .slice(1)
          .reduce((sum, point, i) => sum + gap(trail[i] ?? point, point), 0);
        if (
          length >= MIN_WALK &&
          length <= MAX_WALK &&
          walk.slice(1).every((point, i) => ground.open(walk[i] ?? point, point))
        )
          return trail;
      }
  return undefined;
}

function* sidewalkLinks(home: Building, shop: Building, start: Point, end: Point) {
  if (Math.abs(start.y - end.y) < 2) {
    yield [{ x: end.x, y: start.y }];
    return;
  }
  const columns = new Set(
    [home, shop].flatMap(({ block: { bounds } }) =>
      SIDEWALK_LANES.flatMap((lane) => [bounds.minX - lane, bounds.maxX + lane]),
    ),
  );
  for (const x of [...columns].sort(
    (a, b) =>
      Math.abs(start.x - a) + Math.abs(end.x - a) - Math.abs(start.x - b) - Math.abs(end.x - b),
  ))
    yield [
      { x, y: start.y },
      { x, y: end.y },
    ];
}

function bedtimePlan(
  plan: DenseDistrictPlan,
  seed: number,
  home: Point,
  keeper: Point,
  lamp: Point,
  item: BedtimeItem,
  trail: QuestPlan["steps"][number]["trail"],
): QuestPlan {
  const id = `quest:bedtime-fetch:${plan.settlementId}`;
  return {
    id,
    kind: "bedtime-fetch",
    timeWindow: "night",
    name: `Fetch ${QUEST_ITEMS[item].name.toLowerCase()}`,
    offer: REQUESTS[item].offer,
    picture: item,
    feedback: { thanks: "Good night! Thank you!" },
    giver: neighbour(`${id}:giver`, home, seed),
    showHandoffs: true,
    steps: [
      {
        do: "take",
        spot: { who: "person", actor: neighbour(`${id}:keeper`, keeper, seed) },
        item,
        trail,
        line: REQUESTS[item].take,
      },
      {
        do: "give",
        spot: { who: "giver" },
        trail: [...trail].reverse(),
        line: "Bring it back!",
        result: { item: "nightlight", at: questSitePixels(lamp), size: 22 },
      },
    ],
  };
}
