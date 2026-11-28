import { TerrainId } from "../../autotile/TerrainId.js";
import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { type LeisurePlace, leisureTerrain } from "./LeisurePlaces.js";
import { neighbour } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import { regionalHash } from "./RegionalGeography.js";
import type { Point } from "./RegionalPlanner.js";

const FLOWERS = [
  { colour: "red", item: "red-tulip", pot: "potted-red-tulip" },
  { colour: "yellow", item: "yellow-daisy", pot: "potted-yellow-daisy" },
  { colour: "blue", item: "blue-bell", pot: "potted-blue-bell" },
] as const;

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });

export function rightFlowerQuest(place: LeisurePlace, seed: number): QuestPlan | undefined {
  if (place.kind !== "garden") return;
  if (place.props.filter(({ propType }) => propType === "prop-park-flowers").length < 2) return;

  const { x, y } = place.center;
  const at = (dx: number, dy: number) => ({ x: x + dx, y: y + dy });
  // The clear strip south of the beds connects each flower to the walking loop.
  const flowers = FLOWERS.map(({ item }, i) => ({ ...at(-10 + i * 3, 5), item }));
  const stand = at(0, 7.5);
  const arrival = at(-1, 9.5);
  const pot = at(1.5, 7.5);
  const props = place.props.map(({ propType, wx, wy }) => createProp(propType, wx, wy));
  for (const { x, y } of [...flowers, stand, arrival, pot]) {
    for (const dx of [-0.75, 0, 0.75])
      for (const dy of [-0.75, 0, 0.75]) {
        const ground = leisureTerrain(place, x + dx, y + dy);
        if (ground !== TerrainId.Grass && ground !== TerrainId.DirtLight) return;
      }
    if (!openQuestWalk(props, { x, y }, { x, y })) return;
  }
  if (
    !openQuestWalk(props, arrival, stand) ||
    !openQuestWalk(props, at(-10, 6.5), at(0, 6.5)) ||
    !openQuestWalk(props, at(0, 6.5), stand) ||
    flowers.some((p) => !openQuestWalk(props, p, { x: p.x, y: y + 6.5 }))
  )
    return;

  const wanted =
    FLOWERS[Math.floor(regionalHash(x, y, seed, 27609) * FLOWERS.length)] ?? FLOWERS[0];
  const id = `quest:right-flower:${place.id}`;
  return {
    id,
    kind: "right-flower",
    name: "The right flower",
    picture: wanted.item,
    offer: `I need a ${wanted.colour} flower!`,
    giver: neighbour(`${id}:giver`, stand, seed),
    steps: [
      {
        do: "match",
        spot: { who: "place", at: pixels(at(-7, 5)) },
        item: wanted.item,
        match: {
          options: flowers.map((p) => ({ at: pixels(p), item: p.item })),
          retry: `Not that one. A ${wanted.colour} one!`,
        },
        line: `Find a ${wanted.colour} one!`,
        trail: [],
      },
      {
        do: "give",
        spot: { who: "giver" },
        line: "Bring it to me!",
        speaker: "giver",
        trail: [],
        destination: wanted.pot,
        result: { item: wanted.pot, at: pixels(pot), size: 23 },
      },
    ],
    feedback: { thanks: "Just right! Thank you!" },
  };
}
