import type { PositionComponent } from "../entities/Entity.js";
import { questGot } from "./QuestTargets.js";

export interface QuestGate {
  readonly at: PositionComponent;
  /** Unit normal pointing in the direction of travel, in world axes. */
  readonly forward: readonly [x: number, y: number];
  readonly halfWidth: number;
  readonly airborne?: true;
}

export interface QuestGateRun {
  readonly gates: readonly QuestGate[];
  /** Omit to accept any road vehicle. */
  readonly vehicleModel?: string;
}

export const nextQuestGate = (run: QuestGateRun, got: number | undefined) =>
  run.gates.findIndex((_, index) => !questGot({ got }, index));

/** Sweep the driven centre across the gate in its forward direction. */
export function crossesQuestGate(
  { at, forward: [fx, fy], halfWidth, airborne }: QuestGate,
  from: PositionComponent,
  to: PositionComponent,
  inAir: boolean,
): boolean {
  if (airborne && !inAir) return false;
  const x = from.wx - at.wx;
  const y = from.wy - at.wy;
  const dx = to.wx - from.wx;
  const dy = to.wy - from.wy;
  const before = x * fx + y * fy;
  const delta = dx * fx + dy * fy;
  if (before >= 0 || before + delta < 0) return false;
  const t = -before / delta;
  return Math.abs((y + dy * t) * fx - (x + dx * t) * fy) <= halfWidth;
}
