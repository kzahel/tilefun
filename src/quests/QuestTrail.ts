import type { PositionComponent } from "../entities/Entity.js";
import { gap } from "../shared/gap.js";
import { type QuestStepView, type QuestView, questStepNow } from "./Quest.js";
import { nearestQuestThing } from "./QuestTargets.js";

export interface QuestTrail {
  readonly points: readonly PositionComponent[];
  readonly dot: boolean;
}

export function questTrails(
  quests: readonly QuestView[],
  viewer?: PositionComponent,
): QuestTrail[] {
  const trails: QuestTrail[] = [];
  for (const quest of quests) {
    const step = questStepNow(quest);
    if (!step) continue;
    const points = (viewer && thingTrail(step, quest.got, viewer)) ?? step.trail;
    if (points.length > 1) trails.push({ points, dot: step.do !== "call" });
  }
  return trails;
}

/** Use the closest leg of a walkable approach to the nearest unfinished thing.
 * Ties on shared sidewalks favor the shorter remaining walk. Keep whole legs
 * so the ground stamps stay fixed as the player follows them. */
function thingTrail(step: QuestStepView, got: number | undefined, viewer: PositionComponent) {
  if (!step.things || !step.thingTrails) return undefined;
  const target = nearestQuestThing(viewer, step.things, got);
  let best: { points: readonly PositionComponent[]; start: number } | undefined;
  let distance = Infinity;
  let remaining = Infinity;
  for (const points of step.thingTrails[target] ?? []) {
    let tail = 0;
    for (let i = points.length - 2; i >= 0; i--) {
      const a = points[i],
        b = points[i + 1];
      if (!a || !b) continue;
      const length = gap(a, b);
      if (!length) continue;
      const dx = b.wx - a.wx,
        dy = b.wy - a.wy;
      const along = ((viewer.wx - a.wx) * dx + (viewer.wy - a.wy) * dy) / length ** 2;
      const t = Math.max(0, Math.min(1, along));
      const near = gap(viewer, { wx: a.wx + dx * t, wy: a.wy + dy * t });
      const left = tail + (1 - t) * length;
      if (
        near < distance - 0.001 ||
        (Math.abs(near - distance) <= 0.001 && left < remaining - 0.001)
      ) {
        best = { points, start: i };
        distance = near;
        remaining = left;
      }
      tail += length;
    }
  }
  return best?.points.slice(best.start);
}

/** Quest syncs also carry moving actors. Compare paths so those updates leave the ground alone. */
export function sameQuestTrails(a: readonly QuestTrail[], b: readonly QuestTrail[]): boolean {
  return (
    a.length === b.length &&
    a.every((trail, i) => {
      const next = b[i];
      return (
        next?.dot === trail.dot &&
        (next.points === trail.points ||
          (next.points.length === trail.points.length &&
            trail.points.every(
              (p, j) => p.wx === next.points[j]?.wx && p.wy === next.points[j]?.wy,
            )))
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
