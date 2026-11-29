import { QUEST_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { PLAYER_LANTERN_REACH } from "../../sky/Atmosphere.js";
import { petCoat } from "../../wildlife/Fauna.js";
import type { ActorPlacement } from "../Generator.js";
import { edgeHash } from "../RoadGenerator.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import { type DenseDistrictPlan, denseSurfaceAt } from "./DenseDistrictPlanner.js";
import { districtFurnishings } from "./DistrictFurnishings.js";
import type { DistrictBlock } from "./DistrictPlan.js";
import { questSitePixels } from "./NightCollectSite.js";
import { type FrontPath, frontPaths } from "./QuestDoors.js";
import { questGround } from "./QuestGround.js";
import { neighbour, questLocations } from "./QuestPeople.js";
import { corners, KERB } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { residentFauna } from "./ResidentFauna.js";

type Ground = ReturnType<typeof questGround>;
const CLEAR = 32;
const PARK_FIXTURE_CLEAR = 48;
const GARDEN_HALF = 0.75;
const PARK_LIGHT_QUESTS = new Set<QuestPlan["kind"]>([
  "light-park-lamps",
  "fireflies",
  "shooting-stars",
]);

/** Choose both ends and a walk among the placements already claimed by the town. */
export function fireflyPetQuest(
  town: DenseDistrictPlan,
  seed: number,
  earlier: readonly QuestPlan[],
  mailboxes: readonly FeaturePlacement[] = [],
): (QuestPlan & { actorAdditions: readonly ActorPlacement[] }) | undefined {
  const ground = cachedWalks(questGround(town, seed, earlier, mailboxes));
  const furniture = districtFurnishings(town);
  const litSites = earlier
    .filter(({ kind }) => PARK_LIGHT_QUESTS.has(kind))
    .flatMap(questLocations);
  const perches = earlier.flatMap(({ pet }) => (pet?.perch ? [pet.home] : []));
  const prompts = earlier.flatMap(questLocations);
  const homes = frontPaths(town, true).flatMap((front) =>
    homeApproaches(town, front, ground, prompts, perches),
  );
  const clearings = town.blocks
    .filter(({ kind }) => kind === "park")
    .flatMap((park) => parkClearings(town, park, ground, furniture, litSites));
  for (const home of homes) {
    clearings.sort((a, b) => distance(home.stand, a.spot) - distance(home.stand, b.spot));
    for (const { park, spot } of clearings) {
      const trail = sidewalkApproach(home.start, park, spot, ground);
      if (trail) return petPlan(town, seed, home, spot, trail);
    }
  }
  const walk = walkBetween(town, homes, clearings, ground);
  if (walk) return petPlan(town, seed, walk.home, walk.spot, walk.trail);
  return undefined;
}

function cachedWalks(ground: Ground): Ground {
  const known = new Map<string, boolean>();
  return {
    clear: ground.clear,
    open(from, to) {
      const key = `${from.x},${from.y}:${to.x},${to.y}`;
      const cached = known.get(key);
      if (cached !== undefined) return cached;
      const open = ground.open(from, to);
      known.set(key, open);
      return open;
    },
  };
}

const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const square = ({ x, y }: Point, half: number) => ({
  minX: x - half,
  minY: y - half,
  maxX: x + half,
  maxY: y + half,
});

type At = ReturnType<typeof questSitePixels>;
type Home = { stand: Point; garden: Point; arrival: Point; start: Point[] };

function homeApproaches(
  town: DenseDistrictPlan,
  front: FrontPath,
  ground: Ground,
  prompts: readonly At[],
  perches: readonly At[],
) {
  const homes: Home[] = [];
  const row = front.block.bounds.maxY + KERB;
  const edges = [
    front.stand.x,
    front.west.x,
    (front.stand.x + front.west.x) / 2,
    front.stand.x + 0.75,
    front.west.x - 0.75,
    front.stand.x + 1.5,
    front.west.x - 1.5,
    front.stand.x + 2,
    front.west.x - 2,
  ];
  for (const dy of [0, -0.75, 0.75, -1.25, 1.25, -1.75, -2.25]) {
    for (const x of edges) {
      const stand = { x, y: front.stand.y + dy };
      if (!ground.clear(stand, 20)) continue;
      const arrival = mapLanding(stand, ground, prompts, perches);
      if (!arrival) continue;
      const garden = frontGarden(town, front, stand, ground);
      if (!garden) continue;
      const direct = { x: stand.x, y: row };
      const around = { x: garden.x, y: stand.y };
      const kerb = { x: garden.x, y: row };
      if (ground.open(stand, direct))
        homes.push({ stand, garden, arrival, start: [stand, direct] });
      else if (ground.open(stand, around) && ground.open(around, kerb))
        homes.push({ stand, garden, arrival, start: [stand, around, kerb] });
    }
  }
  return homes;
}

const LANDINGS = [
  [-1, 2],
  [1, 2],
  [0, 2.25],
  [-2, 1],
  [2, 1],
  [-2.4, 0],
  [2.4, 0],
  [-2, -1],
  [2, -1],
  [0, -2],
  [-1.5, 1.8],
  [1.5, 1.8],
  [-1.5, -1.8],
  [1.5, -1.8],
] as const;

function mapLanding(stand: Point, ground: Ground, prompts: readonly At[], perches: readonly At[]) {
  return LANDINGS.map(([dx, dy]) => ({ x: stand.x + dx, y: stand.y + dy })).find((arrival) => {
    const at = questSitePixels(arrival);
    return (
      ground.open(arrival, stand) &&
      prompts.every((other) => gap(at, other) > QUEST_REACH) &&
      perches.every((other) => gap(at, other) > PLAYER_LANTERN_REACH)
    );
  });
}

/** A small grass yard beside the path, with room for the pet to wander. */
function frontGarden(town: DenseDistrictPlan, front: FrontPath, stand: Point, ground: Ground) {
  const { block, lot } = front;
  const { minX, maxX, maxY } = block.bounds;
  for (const dx of [2.5, -2.5, 3.5, -3.5, 4.5, -4.5, 5.5, -5.5, 6.5, -6.5]) {
    const x = stand.x + dx;
    if (x < minX + 1.25 || x > maxX - 1.25) continue;
    for (const depth of [1.5, 2, 1.25, 2.5, 3]) {
      const y = maxY - depth;
      const garden = { x, y };
      if (y < lot.anchor.y + 0.5 || !ground.clear(garden, CLEAR)) continue;
      const { minX: west, maxX: east, minY: north, maxY: south } = square(garden, GARDEN_HALF);
      if (
        denseSurfaceAt(town, Math.floor(x), Math.floor(y)) === RoadType.None &&
        ground.open({ x: west, y: north }, { x: east, y: south }) &&
        ground.open(garden, { x, y: maxY + KERB })
      )
        return garden;
    }
  }
  return undefined;
}

function parkClearings(
  town: DenseDistrictPlan,
  park: DistrictBlock,
  ground: Ground,
  furniture: readonly FeaturePlacement[],
  litSites: readonly At[],
) {
  const { minX, minY, maxX, maxY } = park.bounds;
  const clearings: { park: DistrictBlock; spot: Point }[] = [];
  for (let y = minY + 2.5; y <= maxY - 2; y += 1)
    for (let x = minX + 2.5; x <= maxX - 2; x += 1) {
      const spot = { x, y };
      const at = questSitePixels(spot);
      if (
        denseSurfaceAt(town, Math.floor(x), Math.floor(y)) === RoadType.None &&
        ground.clear(spot, CLEAR) &&
        ground.open({ x: x - 0.7, y: y - 0.7 }, { x: x + 0.7, y: y + 0.7 }) &&
        furniture.every((prop) => gap(at, prop) >= CLEAR) &&
        litSites.every((other) => gap(at, other) >= PARK_FIXTURE_CLEAR)
      )
        clearings.push({ park, spot });
    }
  return clearings;
}

/** Try the edge facing the house first. Only the park approach leaves the sidewalk grid. */
function sidewalkApproach(start: Point[], park: DistrictBlock, spot: Point, ground: Ground) {
  const kerb = start.at(-1);
  if (!kerb) return undefined;
  const row = kerb.y;
  const { minX, minY, maxX, maxY } = park.bounds;
  const edges = [minY - KERB, maxY + KERB].sort((a, b) => Math.abs(a - row) - Math.abs(b - row));
  const sides = [minX - KERB, maxX + KERB].sort(
    (a, b) => Math.abs(a - kerb.x) - Math.abs(b - kerb.x),
  );
  const clear = (points: Point[]) =>
    points.slice(1).every((to, i) => ground.open(points[i] ?? to, to));
  if (Math.abs((edges[0] ?? row) - row) <= 20) {
    const points = [...start, { x: spot.x, y: row }, spot];
    if (clear(points)) return corners(points);
  }
  for (const side of sides) {
    const along = [...start, { x: side, y: row }];
    for (const edge of edges) {
      const points = [...along, { x: side, y: edge }, { x: spot.x, y: edge }, spot];
      if (clear(points)) return corners(points);
    }
    const points = [...along, { x: side, y: spot.y }, spot];
    if (clear(points)) return corners(points);
  }
  return undefined;
}

type WalkNode = { at: Point; home: Home; previous?: WalkNode };
const keyOf = ({ x, y }: Point) => `${x},${y}`;
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/** Crowded parks or sidewalk fixtures can block a straight approach. Search the
 * sidewalk grid and the park itself for a route around them. */
function walkBetween(
  town: DenseDistrictPlan,
  homes: readonly Home[],
  clearings: readonly { spot: Point }[],
  ground: Ground,
) {
  if (!homes.length || !clearings.length) return undefined;
  const goals = new Set(clearings.map(({ spot }) => keyOf(spot)));
  const queue: WalkNode[] = [];
  const seen = new Set<string>();
  const enqueue = (node: WalkNode, from: Point) => {
    const key = keyOf(node.at);
    if (seen.has(key) || !ground.open(from, node.at)) return;
    seen.add(key);
    queue.push(node);
  };
  for (const home of homes) {
    const start = home.start.at(-1);
    if (start) enqueue({ at: { x: Math.floor(start.x) + 0.5, y: start.y }, home }, start);
  }
  for (const node of queue) {
    const { at: spot, home } = node;
    if (goals.has(keyOf(spot))) return { home, spot, trail: traceWalk(node) };
    for (const [dx, dy] of DIRECTIONS) {
      const at = { x: spot.x + dx, y: spot.y + dy };
      if (sidewalkOrPark(town, at)) enqueue({ at, home, previous: node }, spot);
    }
  }
  return undefined;
}

function sidewalkOrPark(town: DenseDistrictPlan, { x, y }: Point) {
  const inside = ({ minX, minY, maxX, maxY }: DistrictBlock["bounds"]) =>
    x > minX && x < maxX && y > minY && y < maxY;
  const block = town.blocks.find(({ bounds }) => inside(bounds));
  if (block) return block.kind === "park";
  return town.blocks.some(
    ({ bounds: { minX, minY, maxX, maxY } }) =>
      (x >= minX - KERB && x <= maxX + KERB && y >= minY - KERB && y <= maxY + KERB) ||
      // The sidewalk rows and columns continue straight across the street.
      ((x === minX - KERB || x === maxX + KERB) &&
        y >= town.bounds.minY - KERB &&
        y <= town.bounds.maxY + KERB) ||
      ((y === minY - KERB || y === maxY + KERB) &&
        x >= town.bounds.minX - KERB &&
        x <= town.bounds.maxX + KERB),
  );
}

function traceWalk(node: WalkNode) {
  const reversed: Point[] = [];
  for (let next: WalkNode | undefined = node; next; next = next.previous) reversed.push(next.at);
  const points = [...node.home.start, ...reversed.reverse()];
  return corners(
    points.filter(({ x, y }, i) => {
      const previous = points[i - 1];
      const next = points[i + 1];
      return (
        !previous ||
        !next ||
        !((previous.x === x && next.x === x) || (previous.y === y && next.y === y))
      );
    }),
  );
}

function petPlan(
  town: DenseDistrictPlan,
  seed: number,
  { stand, garden, arrival }: Home,
  spot: Point,
  trail: ReturnType<typeof corners>,
) {
  const id = `quest:firefly-pet:${town.settlementId}`;
  const { minX, minY } = town.bounds;
  const animal = edgeHash(minX, minY, seed + 66419) < 0.5 ? "dog" : "cat";
  const species = petCoat(animal, edgeHash(minX, minY, seed + 66437));
  const actor = residentFauna(species, `${id}:pet`, spot.x, spot.y, square(spot, 0.7), seed);
  const yard = square(garden, GARDEN_HALF);
  return {
    id,
    kind: "firefly-pet",
    timeWindow: "night",
    name: `Firefly-chasing ${animal}`,
    offer: `My ${animal} is chasing fireflies!`,
    picture: animal === "dog" ? "glow-dog" : "glow-cat",
    giver: neighbour(`${id}:giver`, stand, seed),
    mapArrival: questSitePixels(arrival),
    pet: {
      featureId: actor.featureId,
      type: actor.type,
      home: questSitePixels(spot),
      returnTo: questSitePixels(garden),
      yard: {
        minX: yard.minX * 16,
        minY: yard.minY * 16,
        maxX: yard.maxX * 16,
        maxY: yard.maxY * 16,
      },
    },
    actorAdditions: [actor],
    feedback: { thanks: "Back from the fireflies! Thank you!" },
    steps: [
      { do: "call", spot: { who: "pet" }, trail, line: `Find my ${animal}!`, speaker: "giver" },
      { do: "home", spot: { who: "giver" }, trail: [], line: `Bring the ${animal} home!` },
    ],
  } satisfies QuestPlan & { actorAdditions: readonly ActorPlacement[] };
}
