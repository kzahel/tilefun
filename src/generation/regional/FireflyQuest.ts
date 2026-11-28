import { TILE_SIZE } from "../../config/constants.js";
import type { Prop } from "../../entities/Prop.js";
import { createProp } from "../../entities/PropFactories.js";
import { QUEST_PICKUP_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { PLANT_TREE_CLEARANCE } from "./PlantTreeQuest.js";
import { neighbour, questLocations } from "./QuestPeople.js";
import { KERB, openQuestWalk } from "./QuestWalks.js";
import type { Bounds, Point } from "./RegionalPlanner.js";
import { greenSurfaceAt } from "./SettlementGreen.js";
import { settlementGreenProps, settlementPets } from "./SettlementPets.js";

const INSET = 3;
const CLEAR = 3 * TILE_SIZE;
const PICKUP_SPACING = 3.5 * TILE_SIZE;
const MAX_WALK = 12 * TILE_SIZE;
const pixels = ({ x, y }: Point) => ({ wx: x * TILE_SIZE, wy: y * TILE_SIZE });

/** A short walk on the grass, planned after the town's other people and things. */
export function fireflyQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const furniture = [...settlementGreenProps(plan), ...(plan.neighborhoodProps ?? [])];
  const props = furniture.map(({ propType, wx, wy }) => createProp(propType, wx, wy));
  const reserved = [
    ...furniture,
    ...plan.actors,
    ...settlementPets(plan, seed),
    ...others.flatMap(questLocations),
  ];
  const planting = others.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
  const clear = (at: Point, distance = CLEAR) => {
    const position = pixels(at);
    return (
      (planting?.who !== "place" ||
        Math.max(Math.abs(position.wx - planting.at.wx), Math.abs(position.wy - planting.at.wy)) >=
          PLANT_TREE_CLEARANCE) &&
      reserved.every((other) => gap(position, other) >= distance)
    );
  };
  for (const park of plan.blocks) {
    if (park.kind !== "park") continue;
    const { minX, minY, maxX, maxY } = park.bounds;
    const grass = ({ x, y }: Point) =>
      x >= minX + INSET &&
      x <= maxX - INSET &&
      y >= minY + INSET &&
      y <= maxY - INSET &&
      greenSurfaceAt(plan, Math.floor(x), Math.floor(y)) === RoadType.None;
    const spots = grassSpots(
      park.bounds,
      (at) => grass(at) && clear(at) && openQuestWalk(props, at, at),
    );

    for (const stand of spots) {
      const arrival = { x: stand.x - 1, y: stand.y + 2 };
      if (
        !clear(arrival, QUEST_PICKUP_REACH) ||
        !openQuestWalk(props, arrival, stand) ||
        !approaches(park.bounds, arrival).some((from) => openQuestWalk(props, from, arrival))
      )
        continue;
      const jar = [2, -2]
        .map((dx) => ({ x: stand.x + dx, y: stand.y }))
        .find((at) => grass(at) && clear(at) && openQuestWalk(props, stand, at));
      if (!jar) continue;
      const flies = fireflySpots(spots, stand, arrival, jar, props);
      if (flies) return fireflyPlan(plan.settlementId, seed, stand, flies, jar);
    }
  }
  return undefined;
}

/** Tile centres, scanning inward from the south edge to keep the entrance close. */
function grassSpots({ minX, minY, maxX, maxY }: Bounds, clear: (at: Point) => boolean): Point[] {
  const spots: Point[] = [];
  for (let y = maxY - INSET - 0.5; y >= minY + INSET; y--)
    for (let x = minX + INSET + 0.5; x <= maxX - INSET; x++) {
      const at = { x, y };
      if (clear(at)) spots.push(at);
    }
  return spots;
}

/** Keep the walk between pickups open and each pickup's reach separate. */
function fireflySpots(
  spots: readonly Point[],
  stand: Point,
  arrival: Point,
  jar: Point,
  props: readonly Prop[],
): [Point, Point, Point] | undefined {
  const giverAt = pixels(stand);
  const arrivalAt = pixels(arrival);
  const jarAt = pixels(jar);
  const nearby = spots
    .map((at) => {
      const position = pixels(at);
      return { at, position, distance: gap(position, giverAt) };
    })
    .filter(
      ({ position, distance }) =>
        distance >= PICKUP_SPACING &&
        distance <= MAX_WALK &&
        gap(position, arrivalAt) > QUEST_PICKUP_REACH &&
        gap(position, jarAt) >= CLEAR,
    )
    .sort((a, b) => a.distance - b.distance);
  const flies: typeof nearby = [];
  for (const spot of nearby) {
    if (!openQuestWalk(props, arrival, spot.at)) continue;
    if (
      flies.some(
        (fly) =>
          gap(spot.position, fly.position) < PICKUP_SPACING ||
          !openQuestWalk(props, fly.at, spot.at),
      )
    )
      continue;
    flies.push(spot);
    const [first, middle, last] = flies;
    if (first && middle && last) return [first.at, middle.at, last.at];
  }
  return undefined;
}

function approaches({ minX, minY, maxX, maxY }: Bounds, { x, y }: Point): Point[] {
  return [
    { x, y: maxY + KERB },
    { x, y: minY - KERB },
    { x: minX - KERB, y },
    { x: maxX + KERB, y },
  ];
}

function fireflyPlan(
  settlementId: string,
  seed: number,
  stand: Point,
  flies: readonly [Point, Point, Point],
  jar: Point,
): QuestPlan {
  const id = `quest:fireflies:${settlementId}`;
  return {
    id,
    kind: "fireflies",
    timeWindow: "night",
    name: "Catch fireflies",
    offer: "Help me catch fireflies!",
    feedback: { thanks: "Look how they glow! Thank you!" },
    picture: "firefly-jar",
    giver: neighbour(`${id}:giver`, stand, seed),
    steps: [
      {
        do: "collect",
        spot: { who: "place", at: pixels(flies[1]) },
        things: flies.map(pixels),
        item: "firefly",
        carried: "firefly-jar",
        line: "Catch the fireflies!",
        speaker: "giver",
        trail: [],
      },
      {
        do: "give",
        spot: { who: "giver" },
        line: "Bring the jar back!",
        trail: [],
        result: { item: "firefly-jar", size: 20, at: pixels(jar) },
      },
    ],
  };
}
