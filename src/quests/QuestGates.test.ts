import { expect, it } from "vitest";
import { type QuestGate, questGateCrossing } from "./QuestGates.js";

it("finds the fraction of a swept crossing in the right direction and within the gate", () => {
  const gate: QuestGate = { at: { wx: 0, wy: 0 }, forward: [1, 0], halfWidth: 10 };
  const before = { wx: -30, wy: -24 };
  const after = { wx: 30, wy: 24 };
  expect(questGateCrossing(gate, before, after)).toBe(0.5);
  expect(questGateCrossing(gate, after, before)).toBeUndefined();
  expect(questGateCrossing(gate, before, { wx: 0, wy: -12 })).toBeUndefined();
  expect(questGateCrossing(gate, { wx: 0, wy: 0 }, after)).toBeUndefined();
  expect(questGateCrossing(gate, before, { wx: 0, wy: 0 })).toBe(1);
});
