import { TerrainId } from "../../autotile/TerrainId.js";
import { createProp } from "../../entities/PropFactories.js";
import { QUEST_REACH, type QuestPlan } from "../../quests/Quest.js";
import { type LeisurePlace, leisureTerrain } from "./LeisurePlaces.js";
import { neighbour } from "./QuestPeople.js";
import { corners, openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";

const CHEST_SIZE = 32;

export function buriedTreasureQuest(place: LeisurePlace, seed: number): QuestPlan | undefined {
  if (place.kind !== "beach") return;
  const at = (dx: number, dy: number) => ({ x: place.center.x + dx, y: place.center.y + dy });
  const props = place.props.map(({ propType, wx, wy }) => createProp(propType, wx, wy));
  const stand = at(1, 4);
  const arrival = at(0, 6);
  if (
    ![stand, arrival].every(({ x, y }) => leisureTerrain(place, x, y) !== undefined) ||
    !openQuestWalk(props, arrival, stand)
  )
    return;

  const clear: Point[] = [];
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -9; dx <= 9; dx++) {
      const spot = at(dx, dy);
      if (Math.hypot(dx - 1, dy - 4) < 3) continue;
      const court = place.volleyball;
      if (court && Math.abs(spot.x - court.x) < 5 && Math.abs(spot.y - court.y) < 4.5) continue;
      if (
        ![-0.75, 0, 0.75].every((x) =>
          [-0.75, 0, 0.75].every(
            (y) => leisureTerrain(place, spot.x + x, spot.y + y) === TerrainId.Sand,
          ),
        ) ||
        // A prop can cover the mark or the chest without blocking the player.
        props.some(
          ({ position, sprite }) =>
            Math.abs(spot.x * 16 - position.wx) < sprite.spriteWidth / 2 + CHEST_SIZE / 2 &&
            spot.y * 16 + 8 > position.wy - sprite.spriteHeight &&
            spot.y * 16 - CHEST_SIZE < position.wy,
        ) ||
        !openQuestWalk(props, spot, spot)
      )
        continue;
      clear.push(spot);
    }
  const marks: Point[] = [];
  for (const [dx, dy] of [
    [-7, -2],
    [0, -3],
    [7, 2],
  ] as const) {
    const target = at(dx, dy);
    const distance = (p: Point) => Math.hypot(p.x - target.x, p.y - target.y);
    const mark = clear
      .filter((p) => marks.every((m) => Math.hypot(p.x - m.x, p.y - m.y) * 16 > QUEST_REACH + 12))
      .sort((a, b) => distance(a) - distance(b))[0];
    if (!mark) return;
    marks.push(mark);
  }

  const id = `quest:buried-treasure:${place.id}`;
  return {
    id,
    kind: "buried-treasure",
    name: "Buried treasure",
    picture: "treasure-map",
    offer: "I found a treasure map!",
    giver: neighbour(`${id}:giver`, stand, seed),
    showHandoffs: true,
    handed: "treasure-map",
    rewardGems: 10,
    steps: [
      {
        do: "use",
        spot: { who: "place", at: { wx: place.center.x * 16, wy: place.center.y * 16 } },
        item: "sand-x",
        things: corners(marks),
        tool: "stick",
        word: "Dig",
        line: "Dig at the X!",
        trail: [],
        effect: "sand",
        resultsInOrder: [
          { item: "dug-shell", size: 20 },
          { item: "dug-bottle", size: 20 },
          { item: "dug-chest", size: CHEST_SIZE },
        ],
      },
    ],
    feedback: { thanks: "You found the treasure!" },
  };
}
