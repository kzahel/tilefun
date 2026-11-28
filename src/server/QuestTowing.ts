import type { Entity } from "../entities/Entity.js";
import { yawRotation } from "../physics/BodyRotation.js";
import { teleportBody } from "../physics/PhysicalEdits.js";
import { getSurfaceZ } from "../physics/surfaceHeight.js";
import type { QuestPlan } from "../quests/Quest.js";
import {
  type QuestTow,
  questHookPose,
  questTowOrigin,
  questTowSubject,
  towReplacementPrefix,
} from "../quests/QuestDelivery.js";
import { gap } from "../shared/gap.js";
import { generateUUID } from "../shared/uuid.js";
import { applyVehicleFacing } from "../traffic/Vehicle.js";
import { linkVehicles, unlinkVehicle } from "../traffic/VehicleLinks.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { DeliveryHost } from "./QuestDeliveries.js";
import type { TrackedQuest } from "./RealmQuestView.js";

/** Radius of the whole infield, including the furthest recovery bay approach. */
const VENUE_REACH = 1000;

export const towNearVenue = (load: Entity, tow: QuestTow) =>
  gap(load.position, tow.spawn) <= VENUE_REACH;

export function blocksQuestTow(
  entity: Entity,
  quests: ReadonlyMap<string, TrackedQuest>,
  plansAt: (cx: number, cy: number) => readonly QuestPlan[],
): boolean {
  const origin = questTowOrigin(entity);
  if (!origin?.id) return false;
  const quest = quests.get(origin.id);
  const plan = quest?.plan ?? plansAt(origin.cx, origin.cy).find(({ id }) => id === origin.id);
  return !!plan && (quest?.progress ?? 0) <= plan.steps.length;
}

export class QuestTowing {
  constructor(private readonly host: DeliveryHost) {}

  hook(session: PlayerSession, truckModel: string, tow: QuestTow): void {
    const { entityManager, vehicleRegistry, physicsScene } = this.host;
    const truck = entityManager.byId.get(session.player.parentId ?? -1);
    const driver = truck && vehicleRegistry?.states.get(truck.id);
    if (
      !driver ||
      !truck ||
      driver.driverId !== session.player.id ||
      truck.type !== `vehicle-v1:${truckModel}`
    )
      throw Error("Drive the tow truck to the car.");
    const load = entityManager.entities.find(
      (entity) => questTowSubject(entity, tow) && questHookPose(truck, entity),
    );
    const pose = load && questHookPose(truck, load);
    const car = load && vehicleRegistry?.states.get(load.id);
    if (
      !load ||
      !pose ||
      !car ||
      !vehicleRegistry ||
      !physicsScene?.bodyState(truck.id)?.grounded ||
      !physicsScene.bodyState(load.id)?.grounded ||
      car.driverId !== undefined ||
      entityManager.entities.some(
        (e) => e.parentId === load.id || physicsScene.bodyState(e.id)?.supportId === load.id,
      )
    )
      throw Error("Stop beside the race car with space behind the truck.");

    const wz = getSurfaceZ(pose.wx, pose.wy, (x, y) => this.host.world.getHeightAt(x, y));
    const rotation = yawRotation(pose.heading);
    const proposed = {
      ...load,
      position: { wx: pose.wx, wy: pose.wy },
      wz,
      bodyRotation: rotation,
      vehicleHeading: pose.heading,
      sprite: load.sprite ? { ...load.sprite } : null,
    };
    applyVehicleFacing(proposed);
    for (const t of [0.25, 0.5, 0.75, 1]) {
      proposed.position = {
        wx: load.position.wx + t * (pose.wx - load.position.wx),
        wy: load.position.wy + t * (pose.wy - load.position.wy),
      };
      const ground = getSurfaceZ(proposed.position.wx, proposed.position.wy, (x, y) =>
        this.host.world.getHeightAt(x, y),
      );
      if (
        Math.abs(ground - (truck.groundZ ?? 0)) > 2 ||
        !vehicleRegistry.parkingClear(proposed, [load, truck])
      )
        throw Error("Leave a clear, level space behind the truck.");
    }
    teleportBody(load, { ...pose, wz });
    load.vehicleHeading = pose.heading;
    load.bodyRotation = rotation;
    load.bodyAngularVelocity = [0, 0, 0];
    applyVehicleFacing(load);
    entityManager.spatialHash.update(load);
    linkVehicles(truck, load, "tow");
    vehicleRegistry.onChange?.(driver, false);
    vehicleRegistry.onChange?.(car, false);
  }

  replace(tow: QuestTow): void {
    const { vehicleRegistry, records } = this.host;
    const { model, identity, wx, wy, facing } = tow.spawn;
    // An obstructed first spawn can claim its normal identity. An existing
    // record keeps its identity and the mechanic supplies a separate car.
    const replacement = records?.features.has(identity)
      ? towReplacementPrefix(tow) + generateUUID()
      : identity;
    for (const dy of [0, -32, 32])
      if (vehicleRegistry?.place(model, wx, wy + dy, facing, undefined, replacement)) return;
    throw Error("Clear a space beside the track for the race car.");
  }

  /** Release the real joint and queue both records before advancing the quest. */
  finish(load: Entity): void {
    const registry = this.host.vehicleRegistry;
    const truck = registry?.states.get(load.towedBy ?? -1);
    unlinkVehicle(load, truck?.entity);
    if (truck) registry?.onChange?.(truck, false);
  }
}
