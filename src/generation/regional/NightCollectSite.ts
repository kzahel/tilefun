import { TILE_SIZE } from "../../config/constants.js";
import type { Prop } from "../../entities/Prop.js";
import { createProp } from "../../entities/PropFactories.js";
import { QUEST_PICKUP_REACH, type QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { PLANT_TREE_CLEARANCE } from "./PlantTreeQuest.js";
import { questLocations } from "./QuestPeople.js";
import { KERB, openQuestWalk } from "./QuestWalks.js";
import type { Bounds, Point } from "./RegionalPlanner.js";
import { greenSurfaceAt } from "./SettlementGreen.js";
import { settlementGreenProps, settlementPets } from "./SettlementPets.js";

const CLEAR = 3 * TILE_SIZE;
const PICKUP_SPACING = 3.5 * TILE_SIZE;
const MAX_WALK = 12 * TILE_SIZE;
export const questSitePixels = ({ x, y }: Point) => ({ wx: x * TILE_SIZE, wy: y * TILE_SIZE });

/** A short walk on park grass with space for the giver, pickups and a keepsake. */
export function nightCollectSite(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
  inset = 3,
): { stand: Point; things: readonly [Point, Point, Point]; keepsake: Point } | undefined {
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
    const position = questSitePixels(at);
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
      x >= minX + inset &&
      x <= maxX - inset &&
      y >= minY + inset &&
      y <= maxY - inset &&
      greenSurfaceAt(plan, Math.floor(x), Math.floor(y)) === RoadType.None;
    const spots = grassSpots(
      park.bounds,
      inset,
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
      const keepsake = [2, -2]
        .map((dx) => ({ x: stand.x + dx, y: stand.y }))
        .find((at) => grass(at) && clear(at) && openQuestWalk(props, stand, at));
      if (!keepsake) continue;
      const things = pickupSpots(spots, stand, arrival, keepsake, props);
      if (things) return { stand, things, keepsake };
    }
  }
  return undefined;
}

/** Tile centres, scanning inward from the south edge to keep the entrance close. */
function grassSpots(
  { minX, minY, maxX, maxY }: Bounds,
  inset: number,
  clear: (at: Point) => boolean,
): Point[] {
  const spots: Point[] = [];
  for (let y = maxY - inset - 0.5; y >= minY + inset; y--)
    for (let x = minX + inset + 0.5; x <= maxX - inset; x++) {
      const at = { x, y };
      if (clear(at)) spots.push(at);
    }
  return spots;
}

/** Keep the walk between pickups open and each pickup's reach separate. */
function pickupSpots(
  spots: readonly Point[],
  stand: Point,
  arrival: Point,
  keepsake: Point,
  props: readonly Prop[],
): [Point, Point, Point] | undefined {
  const giverAt = questSitePixels(stand);
  const arrivalAt = questSitePixels(arrival);
  const keepsakeAt = questSitePixels(keepsake);
  const nearby = spots
    .map((at) => {
      const position = questSitePixels(at);
      return { at, position, distance: gap(position, giverAt) };
    })
    .filter(
      ({ position, distance }) =>
        distance >= PICKUP_SPACING &&
        distance <= MAX_WALK &&
        gap(position, arrivalAt) > QUEST_PICKUP_REACH &&
        gap(position, keepsakeAt) >= CLEAR,
    )
    .sort((a, b) => a.distance - b.distance);
  const chosen: typeof nearby = [];
  for (const spot of nearby) {
    if (!openQuestWalk(props, arrival, spot.at)) continue;
    if (
      chosen.some(
        (other) =>
          gap(spot.position, other.position) < PICKUP_SPACING ||
          !openQuestWalk(props, other.at, spot.at),
      )
    )
      continue;
    chosen.push(spot);
    const [first, middle, last] = chosen;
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
