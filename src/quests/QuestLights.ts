import type { PositionComponent } from "../entities/Entity.js";
import type { WorldLight } from "../sky/Atmosphere.js";
import {
  type QuestItem,
  type QuestStepView,
  type QuestView,
  questGot,
  questThingResult,
} from "./Quest.js";

/** Quest lights use the same positions and progress as their visible things. */
const GLOW: Partial<Record<QuestItem, Pick<WorldLight, "radius" | "strength">>> = {
  "lit-lantern": { radius: 54, strength: 0.9 },
  "lit-park-lamp": { radius: 72, strength: 0.95 },
  "lit-porch-light": { radius: 68, strength: 0.95 },
  nightlight: { radius: 60, strength: 0.9 },
  "owl-watch-lamp": { radius: 64, strength: 0.9 },
  "lit-snack-bowl": { radius: 44, strength: 0.75 },
  "lit-fire-circle": { radius: 100 },
  "lit-midnight-fire-circle": { radius: 104, strength: 1 },
  firefly: { radius: 32, strength: 0.75 },
  "firefly-jar": { radius: 56, strength: 0.85 },
  "star-shard": { radius: 36, strength: 0.8 },
  "starlight-stand": { radius: 64, strength: 0.9 },
};

export function questNightLights(quests: readonly QuestView[]): WorldLight[] {
  const lights: WorldLight[] = [];
  const emit: Emit = (item, at, wz) => {
    const glow = item && GLOW[item];
    if (glow) lights.push({ wx: at.wx, wy: at.wy, ...glow, ...(wz === undefined ? {} : { wz }) });
  };
  for (const quest of quests)
    for (const [index, step] of quest.steps.entries()) emitStepLights(quest, step, index + 1, emit);
  return lights;
}

type Emit = (item: QuestItem | undefined, at: PositionComponent, wz?: number) => void;

function emitStepLights(quest: QuestView, step: QuestStepView, number: number, emit: Emit) {
  if (quest.progress < number) return;
  const past = quest.progress > number;
  switch (step.do) {
    case "collect":
      if (past || !step.item || !GLOW[step.item] || !step.things) return;
      for (const [thing, at] of step.things.entries())
        if (!questGot(quest, thing)) emit(step.item, at);
      return;
    case "escort":
    case "give":
      if (past && step.result?.at) emit(step.result.item, step.result.at);
      return;
    case "use":
      if (!step.things) {
        if (past) emit(step.result?.item, step.result?.at ?? step.at);
        return;
      }
      for (const [thing, at] of step.things.entries())
        if (past || questGot(quest, thing))
          emit(questThingResult(quest, step, number, thing)?.item, at, step.fixtureHeight);
      return;
    default:
      return;
  }
}
