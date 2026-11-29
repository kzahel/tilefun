import { expect, it } from "vitest";
import type { QuestStepView, QuestView } from "./Quest.js";
import { collectWorldQuestPaint } from "./QuestGroundPaint.js";
import { collectWorldQuestThings } from "./QuestWorldItems.js";

const lapStep: QuestStepView = {
  do: "gates",
  spot: "place",
  at: { wx: 0, wy: -100 },
  item: "race-gate",
  gateRun: {
    gates: [
      { at: { wx: 100, wy: 0 }, forward: [0, 1], halfWidth: 20 },
      { at: { wx: 0, wy: 100 }, forward: [-1, 0], halfWidth: 20 },
    ],
  },
  result: { item: "race-flag", at: { wx: 0, wy: -80 }, size: 30 },
  trail: [],
  line: "",
};
const lap = (progress: number, got?: number, gateInFlight?: true): QuestView => ({
  id: "quest:lap",
  kind: "one-lap",
  offer: "",
  picture: "race-flag",
  progress,
  ...(got === undefined ? {} : { got }),
  ...(gateInFlight ? { gateInFlight } : {}),
  giver: { wx: 0, wy: 0 },
  steps: [lapStep],
});

it("lays the run's crossing lines on the ground with only the next one solid, and flags beside them", () => {
  const world = { getHeightAt: () => 1 };
  const { gates, squares } = collectWorldQuestPaint([lap(1, 1)], { world });
  expect(squares).toEqual([]);
  expect(gates.map(({ wx, wy, next, airborne }) => ({ wx, wy, next, airborne }))).toEqual([
    { wx: 100, wy: 0, next: false, airborne: false },
    { wx: 0, wy: 100, next: true, airborne: false },
  ]);
  expect(gates[0]?.z).toBeGreaterThan(0);

  const flags = collectWorldQuestThings([lap(1, 1)]).filter((t) => t.item === "race-flag");
  // Either end of each line: across the road from the gate, at its half width.
  expect(flags.map(({ wx, wy }) => [wx, wy])).toEqual([
    [120, 0],
    [80, 0],
    [0, 120],
    [0, 80],
  ]);
  expect(flags.every((flag) => flag.still && flag.done)).toBe(true);
});

it("leaves out the next gate while it is being crossed, and the run once it is done", () => {
  const flying = collectWorldQuestPaint([lap(1, 1, true)]);
  expect(flying.gates.map(({ next }) => next)).toEqual([false]);
  expect(collectWorldQuestPaint([lap(2)]).gates).toEqual([]);
});

it("leaves the finish flag behind, waving only while its thanks show", () => {
  const [flag] = collectWorldQuestThings([lap(2)]);
  expect(flag).toMatchObject({ item: "race-flag", wx: 0, wy: -80, size: 30, still: true });
  const [cheering] = collectWorldQuestThings([lap(2)], { celebrated: "quest:lap" });
  expect(cheering?.still).toBeUndefined();
});

it("paints the delivery square being worked toward solid and used ones faint", () => {
  const deliver = (at: number): QuestStepView => ({
    do: "deliver",
    spot: "place",
    at: { wx: at, wy: 0 },
    square: 12,
    trail: [],
    line: "",
  });
  const quest: QuestView = {
    id: "quest:pallets",
    kind: "sort-pallet",
    offer: "",
    picture: "pallet",
    progress: 2,
    giver: { wx: 0, wy: 0 },
    steps: [deliver(10), deliver(40), deliver(70)],
  };
  const { squares } = collectWorldQuestPaint([quest], { pixelGrid: 3 });
  expect(squares.map(({ wx, half, alpha }) => ({ wx, half, alpha }))).toEqual([
    { wx: 10, half: 12, alpha: 0.6 },
    { wx: 40, half: 12, alpha: 0.95 },
  ]);
  expect(collectWorldQuestPaint([{ ...quest, progress: 0 }]).squares).toEqual([]);
});
