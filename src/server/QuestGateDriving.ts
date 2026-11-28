import { isBoat } from "../boats/Boat.js";
import { type QuestStepPlan, questStepNow } from "../quests/Quest.js";
import { crossesQuestGate, nextQuestGate } from "../quests/QuestGates.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { DeliveryHost } from "./QuestDeliveries.js";
import type { TrackedQuest } from "./RealmQuestView.js";

/** Test the last physics tick's motion, so a fast car cannot skip a thin gate. */
export function crossQuestGates(
  host: DeliveryHost,
  sessions: readonly PlayerSession[],
  quests: Iterable<TrackedQuest>,
  pass: (quest: TrackedQuest, step: QuestStepPlan, index: number) => void,
): void {
  const drivers = sessions.flatMap((session) => {
    if (session.editorEnabled) return [];
    const vehicle = host.vehicles.get(session);
    if (!vehicle || isBoat(vehicle)) return [];
    if (host.vehicleRegistry?.states.get(vehicle.id)?.driverId !== session.player.id) return [];
    const body = host.physicsScene?.bodyState(vehicle.id);
    if (!body || (body.x === body.prevX && body.y === body.prevY)) return [];
    return [{ vehicle, body }];
  });
  if (!drivers.length) return;
  for (const quest of quests) {
    const step = questStepNow({ progress: quest.progress, steps: quest.plan.steps });
    const run = step?.gateRun;
    if (!step || !run) continue;
    const index = nextQuestGate(run, quest.got);
    const gate = run.gates[index];
    if (
      gate &&
      drivers.some(
        ({ vehicle, body }) =>
          (!run.vehicleModel || vehicle.type === `vehicle-v1:${run.vehicleModel}`) &&
          crossesQuestGate(
            gate,
            { wx: body.prevX, wy: body.prevY },
            { wx: body.x, wy: body.y },
            !body.grounded,
          ),
      )
    )
      pass(quest, step, index);
  }
}
