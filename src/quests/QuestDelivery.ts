import type { PositionComponent } from "../entities/Entity.js";
import type { ActorPlacement } from "../generation/Generator.js";
import type { DepotVehicle } from "../generation/regional/VehicleDepotPlanner.js";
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
