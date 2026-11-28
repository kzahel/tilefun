import type { QuestPlan } from "../../quests/Quest.js";
import type { RailLine, RailStation, RailwayPlanner } from "../../railway/RailwayPlanner.js";
import { inActorChunk } from "./OutingRealization.js";
import { neighbour, questActors } from "./QuestPeople.js";
import { corners } from "./QuestWalks.js";

/** In the clear middle of the platform, away from the benches at x ± 12,
 * the station gem east of center, and the train along the south edge. */
function stand(station: RailStation) {
  return { x: station.x - 5, y: station.y - 4.5 };
}

/** One west-to-east delivery per admitted shuttle link, including the link
 * whose west platform opens a fresh world. */
export function suitcaseQuest(line: RailLine, seed: number): QuestPlan {
  const [from, to] = line.stations;
  const id = `quest:suitcase:${line.id}`;
  const giver = stand(from);
  const boardingRow = from.y - 3.5;
  return {
    id,
    kind: "suitcase",
    name: `Suitcase for ${to.town.name}`,
    offer: "Someone forgot a suitcase!",
    picture: "suitcase",
    giver: neighbour(`${id}:giver`, giver, seed),
    handed: "suitcase",
    showHandoffs: true,
    steps: [
      {
        do: "give",
        spot: { who: "person", actor: neighbour(`${id}:traveller`, stand(to), seed) },
        trail: corners([giver, { x: giver.x, y: boardingRow }, { x: from.x + 1, y: boardingRow }]),
        destination: "train",
        line: `Take the train to ${to.town.name}!`,
        result: { item: "suitcase", size: 16 },
      },
    ],
    feedback: { thanks: "My suitcase! Thank you!" },
  };
}

/** Plan from the link when either platform streams. The quest is discovered
 * at the giver, while each person is generated in their own chunk. */
export function stationQuests(railways: RailwayPlanner, seed: number) {
  const plans = new WeakMap<RailLine, QuestPlan>();
  const near = (cx: number, cy: number) =>
    railways
      .query({ minX: cx * 16, minY: cy * 16, maxX: (cx + 1) * 16, maxY: (cy + 1) * 16 })
      .map((line) => {
        const known = plans.get(line);
        if (known) return known;
        const quest = suitcaseQuest(line, seed);
        plans.set(line, quest);
        return quest;
      });
  return {
    at: (cx: number, cy: number) =>
      near(cx, cy).filter((quest) => inActorChunk(cx, cy)(quest.giver)),
    actors: (cx: number, cy: number) =>
      near(cx, cy).flatMap(questActors).filter(inActorChunk(cx, cy)),
  };
}
