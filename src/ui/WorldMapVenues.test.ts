import { expect, it } from "vitest";
import type { OverviewResult } from "../generation/Overview.js";
import type { QuestStage, QuestView } from "../quests/Quest.js";
import { withoutFinishedQuests } from "./WorldMapVenues.js";

const quest = (id: string, stage: QuestStage): QuestView => ({
  id,
  kind: "lost-pet",
  stage,
  giver: { wx: 0, wy: 0 },
  petType: "wildlife-dog-provisional-v1",
  pet: { wx: 0, wy: 0 },
  trail: [],
});

it("takes a finished quest off the map and keeps every other destination", () => {
  const outings: NonNullable<OverviewResult["outings"]> = [
    { id: "quest:lost-pet:a", kind: "quest", name: "A · Lost dog", arrival: { x: 1, y: 2 } },
    { id: "quest:lost-pet:b", kind: "quest", name: "B · Lost dog", arrival: { x: 3, y: 4 } },
    { id: "town:a:play", kind: "play", name: "A · Play yard", arrival: { x: 5, y: 6 } },
  ];
  const result = { outings } as OverviewResult;
  expect(withoutFinishedQuests(result)).toBe(result);
  expect(withoutFinishedQuests(result, [quest("quest:lost-pet:a", "search")])).toBe(result);
  const after = withoutFinishedQuests(result, [
    quest("quest:lost-pet:a", "done"),
    quest("quest:lost-pet:b", "return"),
  ]);
  expect(after.outings?.map((place) => place.id)).toEqual(["quest:lost-pet:b", "town:a:play"]);
});
