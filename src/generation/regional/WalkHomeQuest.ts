import { createProp } from "../../entities/PropFactories.js";
import { QUEST_PICKUP_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { type DenseDistrictPlan, denseSurfaceAt } from "./DenseDistrictPlanner.js";
import { districtFurnishings } from "./DistrictFurnishings.js";
import type { DistrictBlock } from "./DistrictPlan.js";
import { questSitePixels } from "./NightCollectSite.js";
import { PLANT_TREE_CLEARANCE } from "./PlantTreeQuest.js";
import { frontPaths } from "./QuestDoors.js";
import { neighbour, questLocations, questMapArrival } from "./QuestPeople.js";
import { corners, KERB, openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementPets } from "./SettlementPets.js";

const MIN_WALK = 300;
const MAX_WALK = 1800;
const WANTED_WALK = 480;

export function walkHomeQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const ground = escortGround(plan, seed, others);
  const starts = plan.blocks.flatMap((block) => sidewalkStands(plan, block, ground));
  return escortAt(plan, seed, starts, ground);
}

function escortAt(
  plan: DenseDistrictPlan,
  seed: number,
  starts: readonly Start[],
  ground: Ground,
): QuestPlan | undefined {
  for (const { block, home, lamp } of porchSites(plan, ground)) {
    const trail = sidewalkRoute(starts, block, home, ground);
    const start = trail?.[0];
    if (!trail || !start) continue;
    const id = `quest:walk-home:${plan.settlementId}`;
    return {
      id,
      kind: "walk-home",
      timeWindow: "night",
      name: "Walk me home",
      offer: "It's dark! Walk me home!",
      picture: "lantern",
      feedback: { thanks: "Home safe! Thank you!" },
      giver: neighbour(`${id}:giver`, start, seed),
      steps: [
        {
          do: "escort",
          spot: { who: "place", at: questSitePixels(home) },
          trail: corners(trail),
          destination: "home-door",
          speaker: "giver",
          line: "Lead the way!",
          result: { item: "lit-porch-light", at: questSitePixels(lamp), size: 22 },
        },
      ],
    };
  }
  return undefined;
}

function* porchSites(plan: DenseDistrictPlan, ground: Ground) {
  const homes = frontPaths(plan, true);
  const doors = [
    ...homes,
    ...frontPaths(plan, false).filter((door) => !homes.some(({ lot }) => lot === door.lot)),
  ];
  for (const { lot, block } of doors) {
    const path = plan.entrancePaths?.find(({ lotId }) => lotId === lot.id);
    if (!path) continue;
    const { threshold } = path;
    for (const side of [1, -1]) {
      // Beside the real threshold, leaving its centre free to enter the building.
      const home = { x: threshold.x + side * 0.9, y: threshold.y + 1.25 };
      const lamp = { x: home.x + side * 1.1, y: home.y };
      if (ground.clear(home, 24) && ground.clear(lamp, 18)) yield { block, home, lamp };
    }
  }
}

function escortGround(plan: DenseDistrictPlan, seed: number, others: readonly QuestPlan[]) {
  const props = [
    ...plan.blocks.flatMap(({ lots }) =>
      lots.map(({ buildingType: propType, anchor }) => ({ propType, ...questSitePixels(anchor) })),
    ),
    ...districtFurnishings(plan),
  ].map(({ propType, wx, wy }) => createProp(propType, wx, wy));
  const reserved = [
    ...plan.actors,
    ...(plan.civicSites ?? []).flatMap(({ actors, vehicles }) => [...actors, ...vehicles]),
    ...settlementPets(plan, seed),
    ...others.flatMap(escortReservations),
  ];
  const planting = others.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
  const open = (from: Point, to: Point) => {
    if (!openQuestWalk(props, from, to)) return false;
    const along = ({ wx, wy }: { wx: number; wy: number }) => {
      const x = Math.max(Math.min(from.x, to.x), Math.min(wx / 16, Math.max(from.x, to.x)));
      const y = Math.max(Math.min(from.y, to.y), Math.min(wy / 16, Math.max(from.y, to.y)));
      return gap(questSitePixels({ x, y }), { wx, wy });
    };
    return (
      reserved.every((other) => along(other) >= 12) &&
      (planting?.who !== "place" || along(planting.at) >= PLANT_TREE_CLEARANCE)
    );
  };
  const clear = (at: Point, distance: number) =>
    open(at, at) && reserved.every((other) => gap(questSitePixels(at), other) >= distance);
  return { open, clear };
}

function escortReservations(quest: QuestPlan) {
  return [
    ...questLocations(quest),
    questSitePixels(questMapArrival(quest.giver)),
    ...quest.steps.flatMap(({ passengers, delivery }) => [
      ...(passengers ?? []).flatMap(({ actor, stop, entrance, home }) => [
        actor,
        stop,
        entrance,
        home,
      ]),
      ...(delivery ? [delivery.vehicle] : []),
      ...(delivery && delivery.subject.kind !== "vehicle" ? [delivery.subject.spawn] : []),
    ]),
  ];
}

type Ground = ReturnType<typeof escortGround>;
type Start = { at: Point; park: boolean };

function sidewalkStands(plan: DenseDistrictPlan, block: DistrictBlock, ground: Ground): Start[] {
  const { minX, maxX, maxY } = block.bounds;
  const starts: Start[] = [];
  const y = maxY + KERB;
  for (let x = minX + 2.5; x <= maxX - 2; x += 2) {
    const at = { x, y };
    const arrival = questMapArrival(questSitePixels(at));
    if (
      denseSurfaceAt(plan, Math.floor(x), Math.floor(y)) === RoadType.CityPavement &&
      ground.clear(at, 32) &&
      ground.clear(arrival, QUEST_PICKUP_REACH) &&
      ground.open(arrival, { x: arrival.x, y }) &&
      ground.open({ x: arrival.x, y }, at)
    )
      starts.push({ at, park: block.kind === "park" });
  }
  return starts;
}

const LANES = [KERB, 0.75, 2.25];

function sidewalkRoute(
  starts: readonly Start[],
  block: DistrictBlock,
  home: Point,
  ground: Ground,
) {
  const approaches = porchApproaches(block, home, ground);
  let best: { trail: Point[]; score: number } | undefined;
  for (const { at, park } of starts) {
    const direct = gap(questSitePixels(at), questSitePixels(home));
    if (direct < MIN_WALK || direct > MAX_WALK) continue;
    for (const { link, approach, length } of porchLinks(at, block, approaches)) {
      const score = Math.abs(length - WANTED_WALK) + (park ? 0 : 400);
      if (length > MAX_WALK || (best && score >= best.score)) continue;
      if (link.slice(1).every((point, i) => ground.open(link[i] ?? at, point)))
        best = { trail: [...link, ...approach.slice(1)], score };
    }
  }
  return best?.trail;
}

function* porchLinks(at: Point, block: DistrictBlock, approaches: readonly Point[][]) {
  for (const approach of approaches) {
    const [end] = approach;
    if (!end) continue;
    const tail = walkLength(approach);
    for (const link of sidewalkLinks(at, end, block))
      yield { link, approach, length: walkLength(link) + tail };
  }
}

function walkLength(trail: readonly Point[]) {
  return trail.slice(1).reduce((sum, point, i) => {
    const previous = trail[i] ?? point;
    return sum + (Math.abs(previous.x - point.x) + Math.abs(previous.y - point.y)) * 16;
  }, 0);
}

/** Where an earlier neighbour occupies the path, go around them on its edge. */
function porchApproaches(block: DistrictBlock, home: Point, ground: Ground): Point[][] {
  const paths: Point[][] = [];
  for (const lane of LANES)
    for (const dx of [0, -1, 1, -2, 2, -3, 3]) {
      const turn = { x: home.x + dx, y: home.y };
      const from = { x: turn.x, y: block.bounds.maxY + lane };
      if (ground.open(from, turn) && ground.open(turn, home)) paths.push([from, turn, home]);
    }
  return paths;
}

function* sidewalkLinks(at: Point, end: Point, block: DistrictBlock): Generator<Point[]> {
  for (const lane of LANES) {
    const start = { x: at.x, y: at.y - KERB + lane };
    if (Math.abs(start.y - end.y) <= 2) {
      yield [at, start, { x: end.x, y: start.y }, end];
      continue;
    }
    for (const side of LANES)
      for (const x of [block.bounds.minX - side, block.bounds.maxX + side])
        yield [at, start, { x, y: start.y }, { x, y: end.y }, end];
  }
}
