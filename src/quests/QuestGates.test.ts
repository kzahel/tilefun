import { expect, it } from "vitest";
import { crossesQuestGate, type QuestGate } from "./QuestGates.js";

it("tests the swept crossing point, direction and optional airborne requirement", () => {
  const gate: QuestGate = { at: { wx: 0, wy: 0 }, forward: [1, 0], halfWidth: 10 };
  const before = { wx: -30, wy: -24 };
  const after = { wx: 30, wy: 24 };
  expect(crossesQuestGate(gate, before, after, false)).toBe(true);
  expect(crossesQuestGate(gate, after, before, false)).toBe(false);
  expect(crossesQuestGate(gate, before, { wx: 0, wy: -12 }, false)).toBe(false);
  expect(crossesQuestGate(gate, { wx: 0, wy: 0 }, after, false)).toBe(false);
  expect(crossesQuestGate({ ...gate, airborne: true }, before, after, false)).toBe(false);
  expect(crossesQuestGate({ ...gate, airborne: true }, before, after, true)).toBe(true);
});
