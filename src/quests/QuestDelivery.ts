import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { ActorPlacement } from "../generation/Generator.js";
import type { DepotVehicle } from "../generation/regional/VehicleDepotPlanner.js";
import { gap } from "../shared/gap.js";
import { towHitch, towProfile } from "../traffic/Towing.js";
import { isVehicleOverturned, vehicleNoseHeading } from "../traffic/Vehicle.js";
import type { QuestItem } from "./QuestItems.js";

const TOW_ID_PREFIX = "quest-tow-v1:";

export const questTowIdentity = (cx: number, cy: number, questId: string) =>
  `${TOW_ID_PREFIX}${cx},${cy}:${questId}`;

export function questTowOrigin(entity: Entity) {
  const id = entity.proceduralId;
  if (!id?.startsWith(TOW_ID_PREFIX)) return undefined;
  const [chunk, ...parts] = id.slice(TOW_ID_PREFIX.length).split(":");
  const [cx, cy] = (chunk ?? "").split(",").map(Number);
  if (cx === undefined || cy === undefined || !Number.isInteger(cx) || !Number.isInteger(cy))
    return undefined;
  return { cx, cy, id: parts.join(":").split(":replacement:")[0] };
}

export interface QuestTow {
  readonly kind: "tow";
  readonly spawn: DepotVehicle;
}

export interface QuestDeliveryPlan {
  /** Generated vehicle to point out first. Any driver of the same model can help. */
  readonly vehicle: DepotVehicle;
  readonly vehiclePicture: QuestItem;
  readonly subject:
    | { readonly kind: "vehicle" }
    | { readonly kind: "cargo"; readonly spawn: ActorPlacement }
    | QuestTow;
  readonly halfSize: number;
}

export interface QuestDeliveryTarget {
  id?: number;
  at: PositionComponent;
}

export interface QuestDeliveryView {
  vehicle: QuestDeliveryTarget;
  vehiclePicture: QuestItem;
  load?: QuestDeliveryTarget;
  /** A marked project car can be hooked from a stopped matching truck. */
  tow?: { model: string; coupled?: true };
  /** The keeper can supply a replacement for a missing vehicle or loose load. */
  recall?: true;
}

/** Reach from the truck's center to the fixture, including a street and its kerb. */
const DRIVER_USE_REACH = 176;

export const vehicleReachesQuestUse = (vehicle: Entity, at: PositionComponent, model: string) =>
  vehicle.type === `vehicle-v1:${model}` && gap(vehicle.position, at) <= DRIVER_USE_REACH;

/** Shared by the driver prompt and authority, which also verifies driver ownership. */
export function questDriverAt(
  player: Entity,
  entities: readonly Entity[],
  at: PositionComponent,
  model: string,
): Entity | undefined {
  if (player.parentId === undefined) return undefined;
  return entities.find((e) => e.id === player.parentId && vehicleReachesQuestUse(e, at, model));
}

/** Replacement identities preserve the original's deletion record. */
export const towReplacementPrefix = (tow: QuestTow) => `${tow.spawn.identity}:replacement:`;

export function questTowSubject(entity: Entity, tow: QuestTow): boolean {
  return (
    entity.type === `vehicle-v1:${tow.spawn.model}` &&
    (entity.proceduralId === tow.spawn.identity ||
      !!entity.proceduralId?.startsWith(towReplacementPrefix(tow)))
  );
}

/** The quest's assisted lift seats the nearby car at the ordinary wheel-lift
 * cradle. This widened approach still asks the driver to stop with room behind. */
export function questHookPose(truck: Entity, load: Entity) {
  const profile = towProfile(load);
  if (!profile || truck.vehicleLink || load.vehicleLink) return undefined;
  if (
    linked(truck) ||
    linked(load) ||
    [truck, load].some(
      (e) => isVehicleOverturned(e) || Math.hypot(e.velocity?.vx ?? 0, e.velocity?.vy ?? 0) > 3,
    )
  )
    return undefined;
  if (Math.abs((truck.wz ?? 0) - (load.wz ?? 0)) > 6) return undefined;
  const hitch = towHitch(truck);
  const heading = vehicleNoseHeading(truck);
  const at = {
    wx: hitch.wx - profile.front * Math.cos(heading),
    wy: hitch.wy - profile.front * Math.sin(heading),
  };
  return gap(at, load.position) <= 108 ? { ...at, heading } : undefined;
}

const linked = (e: Entity) =>
  (e.towTargetId ?? e.towedBy ?? e.transportLoadId ?? e.transportedBy) !== undefined;
