import { isBoat } from "../boats/Boat.js";
import { countHandUse } from "../inventory/Inventory.js";
import type { PhysicsBodyState } from "../physics/PhysicsState.js";
import { type QuestStepPlan, questStepNow } from "../quests/Quest.js";
import {
  nextQuestGate,
  type QuestGate,
  type QuestGateRun,
  questGateCrossing,
} from "../quests/QuestGates.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { DeliveryHost } from "./QuestDeliveries.js";
import type { TrackedQuest } from "./RealmQuestView.js";

interface GateProgress {
  pass(quest: TrackedQuest, step: QuestStepPlan, index: number): void;
  changed(): void;
}

interface Driver {
  driverId: number;
  vehicleId: number;
  model: string;
  body: Readonly<PhysicsBodyState>;
}

function activeDrivers(host: DeliveryHost, sessions: readonly PlayerSession[]): Driver[] {
  return sessions.flatMap((session) => {
    if (session.editorEnabled || session.debugPaused || session.transitioning) return [];
    const vehicle = host.vehicles.get(session);
    if (!vehicle || isBoat(vehicle)) return [];
    const driverId = session.player.id;
    if (host.vehicleRegistry?.states.get(vehicle.id)?.driverId !== driverId) return [];
    const body = host.physicsScene?.bodyState(vehicle.id);
    return body ? [{ driverId, vehicleId: vehicle.id, model: vehicle.type, body }] : [];
  });
}

/** Read the solved sweep after every tick, including the first grounded tick. */
export function crossQuestGates(
  host: DeliveryHost,
  sessions: readonly PlayerSession[],
  quests: Iterable<TrackedQuest>,
  progress: GateProgress,
): void {
  const drivers = activeDrivers(host, sessions);
  for (const quest of quests) {
    const step = questStepNow({ progress: quest.progress, steps: quest.plan.steps });
    const run = step?.gateRun;
    if (!step || !run) continue;
    const index = nextQuestGate(run, quest.got);
    const gate = run.gates[index];
    if (!gate) continue;
    if (quest.gateFlight) {
      if (updateFlight(quest, drivers, progress)) progress.pass(quest, step, index);
    } else if (startCrossing(quest, gate, run, drivers, progress)) {
      progress.pass(quest, step, index);
    }
    // The empty hand byte lets viewers see a subsequent wave from someone
    // already on screen, without playing old waves when a spectator streams in.
    if (run.landing)
      for (const witness of quest.plan.witnesses ?? []) {
        const person = quest.people.get(witness.featureId);
        if (person) person.hand ??= 0;
      }
  }
}

function startCrossing(
  quest: TrackedQuest,
  gate: QuestGate,
  run: QuestGateRun,
  drivers: readonly Driver[],
  progress: GateProgress,
): boolean {
  let lowCrossing = false;
  for (const { body, model, driverId, vehicleId } of drivers) {
    if (run.vehicleModel && model !== `vehicle-v1:${run.vehicleModel}`) continue;
    const crossed = questGateCrossing(
      gate,
      { wx: body.prevX, wy: body.prevY },
      { wx: body.x, wy: body.y },
    );
    if (crossed === undefined) continue;
    const height = body.prevZ + (body.z - body.prevZ) * crossed;
    if (
      ((gate.airborne || run.landing) && body.grounded) ||
      height < (gate.minHeight ?? -Infinity)
    ) {
      lowCrossing = true;
      continue;
    }
    if (!run.landing) return true;
    quest.gateFlight = { driverId, vehicleId, apex: false };
    progress.changed();
    return false;
  }
  if (lowCrossing && run.landing) {
    quest.gateCue = { kind: "retry", at: gate.at, revision: (quest.gateCue?.revision ?? 0) + 1 };
    progress.changed();
  }
  return false;
}

function updateFlight(
  quest: TrackedQuest,
  drivers: readonly Driver[],
  progress: GateProgress,
): boolean {
  const flight = quest.gateFlight;
  if (!flight) return false;
  const body = drivers.find(
    ({ driverId, vehicleId }) => driverId === flight.driverId && vehicleId === flight.vehicleId,
  )?.body;
  if (!body) {
    delete quest.gateFlight;
    progress.changed();
    return false;
  }
  if (!flight.apex && (body.vz <= 0 || body.grounded)) {
    flight.apex = true;
    quest.gateCue = {
      kind: "apex",
      at: { wx: body.x, wy: body.y },
      height: Math.max(body.prevZ, body.z) + 12,
      revision: (quest.gateCue?.revision ?? 0) + 1,
    };
    progress.changed();
  }
  if (!body.grounded) return false;
  delete quest.gateFlight;
  for (const witness of quest.plan.witnesses ?? []) {
    const person = quest.people.get(witness.featureId);
    if (person) countHandUse(person);
  }
  return true;
}
