import { TILE_SIZE } from "../../config/constants.js";
import type { PositionComponent } from "../../entities/Entity.js";
import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { gap } from "../../shared/gap.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { PLANT_TREE_CLEARANCE } from "./PlantTreeQuest.js";
import { neighbour, questLocations } from "./QuestPeople.js";
import { KERB, openQuestWalk } from "./QuestWalks.js";
import type { Bounds, Point } from "./RegionalPlanner.js";
import { settlementGreenProps, settlementPets } from "./SettlementPets.js";

const INSET = 3;
const SPACING = 5.5 * TILE_SIZE;
const CLEAR = 3 * TILE_SIZE;
const pixels = ({ x, y }: Point) => ({ wx: x * TILE_SIZE, wy: y * TILE_SIZE });

/** Park edges, with an approach to each spot from the adjacent sidewalk. */
function* edgeSpots({ minX, minY, maxX, maxY }: Bounds) {
  for (let x = minX + INSET; x <= maxX - INSET; x++) {
    yield { at: { x, y: maxY - INSET }, from: { x, y: maxY + KERB } };
    yield { at: { x, y: minY + INSET }, from: { x, y: minY - KERB } };
  }
  for (let y = minY + INSET + 1; y < maxY - INSET; y++) {
    yield { at: { x: minX + INSET, y }, from: { x: minX - KERB, y } };
    yield { at: { x: maxX - INSET, y }, from: { x: maxX + KERB, y } };
  }
}

/** The park's remaining open space after the other town quests are planned. */
export function parkLampQuest(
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
  const clear = (at: Point) => {
    const position = pixels(at);
    return (
      (planting?.who !== "place" ||
        Math.max(Math.abs(position.wx - planting.at.wx), Math.abs(position.wy - planting.at.wy)) >=
          PLANT_TREE_CLEARANCE) &&
      reserved.every((other) => gap(position, other) >= CLEAR)
    );
  };
  for (const park of plan.blocks) {
    if (park.kind !== "park") continue;
    const spots = [...edgeSpots(park.bounds)]
      .filter(({ at, from }) => clear(at) && openQuestWalk(props, from, at))
      .map(({ at }) => at);
    for (const stand of spots) {
      const arrival = { x: stand.x - 1, y: stand.y + 2 };
      if (!openQuestWalk(props, arrival, stand)) continue;
      const giverAt = pixels(stand);
      const lamps: PositionComponent[] = [];
      // Keep the walk short and leave enough space for one prompt at a time.
      const nearest = spots.map(pixels).sort((a, b) => gap(a, giverAt) - gap(b, giverAt));
      for (const at of nearest) {
        if (gap(at, giverAt) < SPACING || lamps.some((lamp) => gap(at, lamp) < SPACING)) continue;
        lamps.push(at);
        if (lamps.length === 3) break;
      }
      const middle = lamps[1];
      if (lamps.length < 3 || !middle) continue;
      const id = `quest:light-park-lamps:${plan.settlementId}`;
      return {
        id,
        kind: "light-park-lamps",
        timeWindow: "night",
        name: "Light the park lamps",
        offer: "Help me light the park lamps!",
        feedback: { thanks: "Now the park is bright! Thank you!" },
        picture: "park-lamp",
        handed: "taper",
        giver: neighbour(`${id}:giver`, stand, seed),
        steps: [
          {
            do: "use",
            spot: { who: "place", at: middle },
            things: lamps,
            item: "park-lamp",
            word: "Light",
            line: "Light each park lamp!",
            speaker: "giver",
            trail: [],
            result: { item: "lit-park-lamp", size: 34 },
          },
        ],
      };
    }
  }
  return undefined;
}
