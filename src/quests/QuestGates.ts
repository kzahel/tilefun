import type { PositionComponent } from "../entities/Entity.js";
import { questGot } from "./QuestTargets.js";

export interface QuestGate {
  readonly at: PositionComponent;
  /** Unit normal pointing in the direction of travel, in world axes. */
  readonly forward: readonly [x: number, y: number];
  readonly halfWidth: number;
  readonly airborne?: true;
  /** Minimum chassis height at the crossing, in world pixels. */
  readonly minHeight?: number;
}

export interface QuestGateRun {
  readonly gates: readonly QuestGate[];
  /** Omit to accept any road vehicle. */
  readonly vehicleModel?: string;
  /** Each airborne crossing counts when that driver and vehicle land. */
  readonly landing?: { readonly retryLine: string };
}

/** The latest live cue. Landing and the lasting mark use ordinary progress. */
export type QuestGateCue = { revision: number; at: PositionComponent } & (
  | { kind: "retry" }
  | { kind: "apex"; height: number }
);

export const nextQuestGate = (run: QuestGateRun, got: number | undefined) =>
  run.gates.findIndex((_, index) => !questGot({ got }, index));

/** Fraction along the tick's movement where it crosses the directed line. */
export function questGateCrossing(
  { at, forward: [fx, fy], halfWidth }: QuestGate,
  from: PositionComponent,
  to: PositionComponent,
): number | undefined {
  const x = from.wx - at.wx;
  const y = from.wy - at.wy;
  const dx = to.wx - from.wx;
  const dy = to.wy - from.wy;
  const before = x * fx + y * fy;
  const delta = dx * fx + dy * fy;
  if (before >= 0 || before + delta < 0) return undefined;
  const t = -before / delta;
  return Math.abs((y + dy * t) * fx - (x + dx * t) * fy) <= halfWidth ? t : undefined;
}
