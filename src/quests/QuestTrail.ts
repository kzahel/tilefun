import type { PositionComponent } from "../entities/Entity.js";
import { type QuestView, questStepNow } from "./Quest.js";

export interface QuestTrail {
  readonly points: readonly PositionComponent[];
  readonly dot: boolean;
}

export function questTrails(quests: readonly QuestView[]): QuestTrail[] {
  const trails: QuestTrail[] = [];
  for (const quest of quests) {
    const step = questStepNow(quest);
    if (step && step.trail.length > 1) trails.push({ points: step.trail, dot: step.do !== "call" });
  }
  return trails;
}

/** Quest syncs also carry moving actors. Compare paths so those updates leave the ground alone. */
export function sameQuestTrails(a: readonly QuestTrail[], b: readonly QuestTrail[]): boolean {
  return (
    a.length === b.length &&
    a.every((trail, i) => {
      const next = b[i];
      return (
        next?.dot === trail.dot &&
        next.points.length === trail.points.length &&
        trail.points.every((p, j) => p.wx === next.points[j]?.wx && p.wy === next.points[j]?.wy)
      );
    })
  );
}

/** A ground mark, with its heading clockwise from east in game axes. */
export interface QuestTrailMark extends PositionComponent {
  readonly angle: number;
  readonly dot: boolean;
}

const SPACING = 26;

/** Space the marks along the whole route, including around corners. */
export function trailMarks({ points, dot }: QuestTrail): QuestTrailMark[] {
  const marks: QuestTrailMark[] = [];
  let carried = SPACING / 2;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const dx = b.wx - a.wx;
    const dy = b.wy - a.wy;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) continue;
    const ux = dx / length;
    const uy = dy / length;
    const angle = Math.atan2(uy, ux);
    for (; carried <= length; carried += SPACING) {
      // Left and right feet fall either side of the line. Dots sit on it.
      const side = dot ? 0 : marks.length % 2 ? 3.5 : -3.5;
      marks.push({
        wx: a.wx + ux * carried - uy * side,
        wy: a.wy + uy * carried + ux * side,
        angle,
        dot,
      });
    }
    carried -= length;
  }
  return marks;
}
