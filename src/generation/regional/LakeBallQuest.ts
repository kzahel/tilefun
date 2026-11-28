import { TerrainId } from "../../autotile/TerrainId.js";
import { TILE_SIZE } from "../../config/constants.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { NaturalLandscape, NaturalPond } from "./NaturalLandscape.js";
import { neighbour } from "./QuestPeople.js";
import { corners } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";

const plans = new WeakMap<NaturalPond, QuestPlan | undefined>();
const pixels = ({ x, y }: Point) => ({ wx: x * TILE_SIZE, wy: y * TILE_SIZE });

/** The landing's straight northern shelf lets the player reach the ball from sand. */
export function lakeBallQuest(lake: NaturalPond, nature: NaturalLandscape): QuestPlan | undefined {
  if (!plans.has(lake)) plans.set(lake, planBall(lake, nature));
  return plans.get(lake);
}

function planBall(lake: NaturalPond, nature: NaturalLandscape): QuestPlan | undefined {
  const x = Math.floor(lake.x) + 0.5;
  const shore = Math.floor(lake.y - lake.ry + 0.5);
  const stand = { x: x - 3, y: shore - 5 };
  const arrival = { x: stand.x - 1, y: stand.y + 2 };
  const approach = { x, y: shore - 0.5 };
  const resting = { x: stand.x - 1, y: stand.y + 0.25 };

  // Check the sand corridor and the clear water beyond the ball in the same
  // shoreline sampler that supplies the realized terrain.
  for (let tx = arrival.x - 0.5; tx <= x + 0.5; tx += 0.5)
    for (let ty = shore - 5.5; ty <= approach.y; ty += 0.5) {
      const ground = nature.terrain(tx, ty);
      if (ground !== TerrainId.Sand && ground !== TerrainId.SandLight) return;
    }
  for (const dx of [-1, 0, 1])
    for (const dy of [0.5, 1.5, 2.5])
      if (nature.terrain(x + dx, shore + dy) !== TerrainId.ShallowWater) return;

  const ball = pixels({ x, y: shore + 0.75 });
  const id = `quest:lake-ball:${lake.id}`;
  // Start beside the child so the trail doesn't ask the player to walk through them.
  const trail = corners([{ x: x - 1.25, y: stand.y }, { x, y: stand.y }, approach]);
  return {
    id,
    kind: "lake-ball",
    name: "Ball on the water",
    offer: "My ball floated away!",
    picture: "beach-ball",
    giver: { ...neighbour(`${id}:giver`, stand, nature.world.seed), type: "person6" },
    steps: [
      {
        do: "collect",
        spot: { who: "place", at: ball },
        things: [ball],
        item: "beach-ball",
        trail,
        line: "Walk to the last dot!",
      },
      {
        do: "give",
        spot: { who: "giver" },
        destination: "friend",
        trail: [...trail].reverse(),
        line: "Bring it back!",
        result: { item: "beach-ball", size: 16, at: pixels(resting) },
      },
    ],
    feedback: { thanks: "You found my ball!" },
  };
}
