import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { ActorPlacement } from "../generation/Generator.js";
import type { DepotVehicle } from "../generation/regional/VehicleDepotPlanner.js";
import { gap } from "../shared/gap.js";
import type { QuestItem } from "./QuestItems.js";

export interface QuestDeliveryPlan {
  /** Generated vehicle to point out first. Any driver of the same model can help. */
  readonly vehicle: DepotVehicle;
  readonly vehiclePicture: QuestItem;
  readonly subject:
    | { readonly kind: "vehicle" }
    | { readonly kind: "cargo"; readonly spawn: ActorPlacement }
    | {
        readonly kind: "tow";
        readonly type: string;
        readonly featureId: string;
        readonly at: PositionComponent;
      };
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
