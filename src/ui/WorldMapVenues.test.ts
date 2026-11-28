import { expect, it, vi } from "vitest";
import type { OverviewResult } from "../generation/Overview.js";
import type { QuestView } from "../quests/Quest.js";
import { venueButtons, visibleMapVenues } from "./WorldMapVenues.js";

/** Two steps: on offer at 0, done at 3. */
const quest = (id: string, progress: number): QuestView => ({
  id,
  kind: "lost-pet",
  offer: "Find my dog!",
  picture: "wildlife-dog-provisional-v1",
  progress,
  giver: { wx: 0, wy: 0 },
  steps: [
    { do: "call", spot: "pet", at: { wx: 0, wy: 0 }, trail: [], line: "" },
    { do: "home", spot: "giver", at: { wx: 0, wy: 0 }, trail: [], line: "" },
  ],
});

it("takes a finished quest off the map and keeps every other destination", () => {
  const outings: NonNullable<OverviewResult["outings"]> = [
    { id: "quest:lost-pet:a", kind: "quest", name: "A · Lost dog", arrival: { x: 1, y: 2 } },
    { id: "quest:lost-pet:b", kind: "quest", name: "B · Lost dog", arrival: { x: 3, y: 4 } },
    { id: "town:a:play", kind: "play", name: "A · Play yard", arrival: { x: 5, y: 6 } },
  ];
  const result = { outings } as OverviewResult;
  expect(visibleMapVenues(result)).toBe(result);
  expect(visibleMapVenues(result, [quest("quest:lost-pet:a", 1)])).toBe(result);
  const after = visibleMapVenues(result, [
    quest("quest:lost-pet:a", 3),
    quest("quest:lost-pet:b", 2),
  ]);
  expect(after.outings?.map((place) => place.id)).toEqual(["quest:lost-pet:b", "town:a:play"]);
});

it("shows night offers only at night and keeps accepted ones until done", () => {
  const arrival = { x: 1, y: 2 };
  const result = {
    outings: [
      { id: "owl", kind: "quest", name: "Oak town · Owl", timeWindow: "night", arrival },
      { id: "dog", kind: "quest", name: "Oak town · Lost dog", arrival },
    ],
  } as OverviewResult;
  const ids = (visible: OverviewResult) => visible.outings?.map(({ id }) => id);
  expect(ids(visibleMapVenues(result))).toEqual(["dog"]);
  expect(ids(visibleMapVenues(result, [], true))).toEqual(["owl", "dog"]);
  expect(ids(visibleMapVenues(result, [quest("owl", 0)], false))).toEqual(["dog"]);
  expect(ids(visibleMapVenues(result, [quest("owl", 1)], false))).toEqual(["owl", "dog"]);
  expect(ids(visibleMapVenues(result, [quest("owl", 3)], true))).toEqual(["dog"]);
  expect(ids(visibleMapVenues(result, [], false, { owl: "active" }))).toEqual(["owl", "dog"]);
  expect(ids(visibleMapVenues(result, [], true, { owl: "done" }))).toEqual(["dog"]);
  const place = vi.fn<Parameters<typeof venueButtons>[1]>();
  venueButtons(result, place);
  expect(place).toHaveBeenCalledWith("❗🌙 Oak town · Owl", arrival, true, {
    testid: "world-map-outing",
    outingId: "owl",
  });
});
