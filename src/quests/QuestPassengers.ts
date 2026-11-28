import type { PositionComponent } from "../entities/Entity.js";
import type { ActorPlacement } from "../generation/Generator.js";

/** A rider waits off the road, boards when a driver parks, and walks from the
 * entrance to their own standing place after the run. */
export interface QuestPassenger {
  readonly actor: ActorPlacement;
  readonly stop: PositionComponent;
  readonly entrance: PositionComponent;
  readonly home: PositionComponent;
}

/** Replicas need the pickup, the waiting place and the current actor for marks. */
export interface QuestPassengerView {
  at: PositionComponent;
  stop: PositionComponent;
  id?: number;
}
