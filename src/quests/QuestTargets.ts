import type { Entity, PositionComponent } from "../entities/Entity.js";
import { gap } from "../shared/gap.js";

/** Whether the current step's thing at `index` is done. */
export const questGot = (quest: { got?: number | undefined }, index: number) =>
  (((quest.got ?? 0) >> index) & 1) === 1;

/** The nearest unfinished thing that a player on foot can reach. */
export function questThingNear(
  player: Entity,
  things: readonly PositionComponent[],
  got: number | undefined,
  reach: number,
): number {
  if (player.parentId !== undefined) return -1;
  return nearestQuestThing(player.position, things, got, reach);
}

/** The closest unfinished thing, either for a prompt within reach or for guidance. */
export function nearestQuestThing(
  from: PositionComponent,
  things: readonly PositionComponent[],
  got: number | undefined,
  reach = Infinity,
): number {
  let found = -1;
  let best = reach;
  for (const [i, at] of things.entries()) {
    const distance = gap(from, at);
    if (questGot({ got }, i) || distance > best) continue;
    found = i;
    best = distance;
  }
  return found;
}
