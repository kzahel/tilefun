import { createProp } from "../../entities/PropFactories.js";
import { QUEST_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { required } from "../../shared/required.js";
import { PLAYER_LANTERN_REACH } from "../../sky/Atmosphere.js";
import { createPredator } from "../../wildlife/Predator.js";
import { type ClimbTree, climbTrees } from "../../wildlife/TreeClimbing.js";
import type { ActorPlacement } from "../Generator.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { districtFurnishings } from "./DistrictFurnishings.js";
import { questSitePixels } from "./NightCollectSite.js";
import { questGround } from "./QuestGround.js";
import { neighbour, questMapArrival } from "./QuestPeople.js";
import { corners, KERB } from "./QuestWalks.js";
import type { Bounds, Point } from "./RegionalPlanner.js";
import { greenSurfaceAt } from "./SettlementGreen.js";

const SEARCH_WALK = 288;
const SITE_CLEARANCE = 48;
const TREE_FOOT = 2;
const APPROACH_REACH = 84;
type Ground = ReturnType<typeof questGround>;
type Site = { stand: Point; lamp: Point; walk: Point[] };

export function owlWatchQuest(
  plan: DenseDistrictPlan,
  seed: number,
  earlier: readonly QuestPlan[],
  mailboxes: readonly FeaturePlacement[] | undefined,
): (QuestPlan & { actorAdditions: readonly ActorPlacement[] }) | undefined {
  const taken = earlier.flatMap(({ pet }) => (pet?.tree ? [pet.tree] : []));
  const trees = districtFurnishings(plan).filter(
    ({ propType, wx, wy }) =>
      (propType === "prop-oak-tree" || propType === "prop-palm-tree") &&
      !taken.some((at) => at.wx === wx && at.wy === wy),
  );
  if (!trees.length) return undefined;
  const ground = questGround(plan, seed, earlier, mailboxes);
  for (const { kind, bounds } of plan.blocks) {
    if (kind !== "park") continue;
    for (const tree of trees) {
      if (!inside(bounds, { x: tree.wx / 16, y: tree.wy / 16 })) continue;
      const prop = createProp(tree.propType, tree.wx, tree.wy);
      prop.proceduralId = tree.featureId;
      const [crown] = climbTrees([prop], () => 0);
      if (!crown) continue;
      const site = parkSite(plan, bounds, tree, crown, ground);
      if (site) return owlPlan(plan, seed, tree, crown, site);
    }
  }
  return undefined;
}

function inside(bounds: Bounds, { x, y }: Point) {
  return x > bounds.minX && x < bounds.maxX && y > bounds.minY && y < bounds.maxY;
}

function parkSite(
  plan: DenseDistrictPlan,
  bounds: Bounds,
  tree: FeaturePlacement,
  crown: ClimbTree,
  ground: Ground,
): Site | undefined {
  const grass = (at: Point) =>
    inside(bounds, at) &&
    greenSurfaceAt(plan, Math.floor(at.x), Math.floor(at.y)) === RoadType.None;
  const approaches = treeApproaches(tree, grass, ground);
  if (!approaches.length) return undefined;
  for (const { at: stand } of parkStands(bounds, crown, grass)) {
    const arrival = questMapArrival(questSitePixels(stand));
    if (
      gap(questSitePixels(arrival), crown) <= PLAYER_LANTERN_REACH ||
      !ground.clear(stand, SITE_CLEARANCE) ||
      !ground.clear(arrival, QUEST_REACH + 1) ||
      !openCorner(ground, arrival, stand) ||
      ![
        { x: arrival.x, y: bounds.maxY + KERB },
        { x: arrival.x, y: bounds.minY - KERB },
        { x: bounds.minX - KERB, y: arrival.y },
        { x: bounds.maxX + KERB, y: arrival.y },
      ].some((sidewalk) => ground.open(arrival, sidewalk))
    )
      continue;
    const lamp = [
      { x: stand.x + 2, y: stand.y },
      { x: stand.x - 2, y: stand.y },
    ].find((at) => grass(at) && ground.clear(at, SITE_CLEARANCE) && ground.open(stand, at));
    if (!lamp) continue;
    for (const approach of approaches) {
      const turn = openCorner(ground, approach, stand);
      if (turn) return { stand, lamp, walk: [approach, turn, stand] };
    }
  }
  return undefined;
}

function parkStands(bounds: Bounds, crown: ClimbTree, grass: (at: Point) => boolean) {
  const stands: { at: Point; score: number }[] = [];
  for (let y = bounds.maxY - 1.5; y > bounds.minY; y--)
    for (let x = bounds.minX + 1.5; x < bounds.maxX; x++) {
      const at = { x, y };
      const distance = gap(questSitePixels(at), crown);
      if (distance > PLAYER_LANTERN_REACH && grass(at))
        stands.push({ at, score: Math.abs(distance - SEARCH_WALK) });
    }
  return stands.sort((a, b) => a.score - b.score);
}

function treeApproaches(
  tree: FeaturePlacement,
  grass: (at: Point) => boolean,
  ground: Ground,
): Point[] {
  const tx = tree.wx / 16,
    ty = tree.wy / 16;
  const directions = [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];
  const approaches = directions
    .map(({ x, y }) => ({ x: tx + x * TREE_FOOT, y: ty + y * TREE_FOOT }))
    .filter((at) => grass(at) && ground.clear(at, QUEST_REACH));
  // In a crowded play yard a clearing farther from the trunk is still in lantern reach.
  for (let radius = 2.5; radius <= APPROACH_REACH / 16; radius += 0.5)
    for (const direction of directions)
      for (const offset of [0, -2, 2]) {
        const at = {
          x: tx + direction.x * radius + Math.abs(direction.y) * offset,
          y: ty + direction.y * radius + Math.abs(direction.x) * offset,
        };
        if (grass(at) && ground.clear(at, 24)) approaches.push(at);
      }
  return approaches;
}

function openCorner(ground: Ground, from: Point, to: Point): Point | undefined {
  return [
    { x: from.x, y: to.y },
    { x: to.x, y: from.y },
  ].find((turn) => ground.open(from, turn) && ground.open(turn, to));
}

function owlPlan(
  plan: DenseDistrictPlan,
  seed: number,
  tree: FeaturePlacement,
  { wx, wy, z }: ClimbTree,
  { stand, lamp, walk }: Site,
): QuestPlan & { actorAdditions: readonly ActorPlacement[] } {
  const id = `quest:owl-watch:${plan.settlementId}`;
  const featureId = `${id}:owl`;
  const { type, predator } = createPredator("owl", wx, wy);
  return {
    id,
    kind: "owl-watch",
    timeWindow: "night",
    name: "Find the hooting owl",
    offer: "Where is the owl? Listen for its hoot!",
    picture: "owl",
    giver: neighbour(`${id}:giver`, stand, seed),
    feedback: { thanks: "What a lovely owl! Thank you!" },
    pet: {
      featureId,
      type,
      home: { wx, wy },
      perch: { featureId: tree.featureId, wx: tree.wx, wy: tree.wy },
    },
    actorAdditions: [
      {
        featureId,
        type,
        wx,
        wy,
        wz: z,
        route: [],
        predator: { ...required(predator), state: "perch" },
      },
    ],
    steps: [
      { do: "spot", spot: { who: "pet" }, trail: [], line: "Follow the owl's hoot!" },
      {
        do: "give",
        spot: { who: "giver" },
        word: "Tell",
        destination: "birdwatcher",
        trail: corners(walk),
        line: "You found the owl! Tell the birdwatcher!",
        result: { item: "owl-watch-lamp", at: questSitePixels(lamp), size: 28 },
      },
    ],
  };
}
