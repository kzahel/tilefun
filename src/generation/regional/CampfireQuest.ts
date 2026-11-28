import { TerrainId } from "../../autotile/TerrainId.js";
import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { type LeisurePlace, leisureTerrain } from "./LeisurePlaces.js";
import { neighbour } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });

export function campfireQuest(place: LeisurePlace, seed: number): QuestPlan | undefined {
  const fire = place.fireCircle;
  if (place.kind !== "camp" || !fire) return;
  if (place.props.filter(({ propType }) => propType.startsWith("prop-tent-")).length < 2) return;

  const at = (dx: number, dy: number) => ({ x: place.center.x + dx, y: place.center.y + dy });
  const stand = at(1, 5);
  const sticks = [at(-6, 0), at(-1, -6), at(3, -1)];
  const arrival = { x: stand.x - 1, y: stand.y + 2 };
  const fireApproach = { x: fire.x, y: fire.y - 2 };
  const props = place.props.map(({ propType, wx, wy }) => createProp(propType, wx, wy));
  for (const { x, y } of [...sticks, stand, arrival, fire, fireApproach]) {
    for (const dx of [-0.75, 0, 0.75])
      for (const dy of [-0.75, 0, 0.75]) {
        const ground = leisureTerrain(place, x + dx, y + dy);
        if (
          ground !== TerrainId.Grass &&
          ground !== TerrainId.DirtWarm &&
          ground !== TerrainId.DirtLight
        )
          return;
      }
    if (!openQuestWalk(props, { x: x - 0.25, y: y - 0.25 }, { x: x + 0.25, y: y + 0.25 })) return;
  }
  if (!openQuestWalk(props, fireApproach, fire) || !openQuestWalk(props, arrival, stand)) return;

  const id = `quest:campfire:${place.id}`;
  return {
    id,
    kind: "campfire",
    name: "Campfire",
    picture: "lit-fire-circle",
    offer: "Help me make a campfire!",
    giver: neighbour(`${id}:giver`, stand, seed),
    steps: [
      {
        do: "collect",
        spot: { who: "place", at: pixels(place.center) },
        item: "firewood",
        things: sticks.map(pixels),
        line: "Find three sticks!",
        trail: [],
      },
      {
        do: "use",
        spot: { who: "place", at: pixels(fire) },
        item: "fire-circle",
        word: "Light",
        line: "Put the sticks on the fire!",
        trail: [],
        result: { item: "lit-fire-circle", size: 34 },
      },
    ],
    feedback: { thanks: "Now we can get warm. Thank you!" },
  };
}

/** The old woodland decoration used this reserved identity in visited chunks. */
export function isRetiredWoodlandFire(id: string | undefined): boolean {
  return id !== undefined && /^settlement:-?\d+:-?\d+:outing:fire$/.test(id);
}
