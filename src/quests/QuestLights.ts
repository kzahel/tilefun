import type { PositionComponent } from "../entities/Entity.js";
import type { WorldLight } from "../sky/Atmosphere.js";
import { type QuestItem, type QuestView, questGot, questThingResult } from "./Quest.js";

/** Lit results use the same positions and saved progress as their visible fixtures. */
const GLOW: Partial<Record<QuestItem, Pick<WorldLight, "radius" | "strength">>> = {
  "lit-lantern": { radius: 54, strength: 0.9 },
  "lit-park-lamp": { radius: 72, strength: 0.95 },
  "lit-fire-circle": { radius: 100 },
};

export function questNightLights(quests: readonly QuestView[]): WorldLight[] {
  const lights: WorldLight[] = [];
  const emit = (item: QuestItem | undefined, at: PositionComponent, wz?: number) => {
    const glow = item && GLOW[item];
    if (glow) lights.push({ wx: at.wx, wy: at.wy, ...glow, ...(wz === undefined ? {} : { wz }) });
  };
  for (const quest of quests) {
    for (const [index, step] of quest.steps.entries()) {
      const number = index + 1;
      if (quest.progress < number || step.do !== "use") continue;
      if (!step.things) {
        if (quest.progress > number) emit(step.result?.item, step.result?.at ?? step.at);
        continue;
      }
      for (const [thing, at] of step.things.entries()) {
        if (quest.progress > number || questGot(quest, thing))
          emit(questThingResult(quest, step, number, thing)?.item, at, step.fixtureHeight);
      }
    }
  }
  return lights;
}
