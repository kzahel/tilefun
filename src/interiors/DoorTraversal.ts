import { TILE_SIZE } from "../config/constants.js";
import type { PositionComponent } from "../entities/Entity.js";

export const DOOR_WALK_MS = 400;
export const DOOR_FADE_MS = 180;
export interface DoorMotion {
  type: "door-motion";
  phase: "depart" | "arrive";
  actorId: number;
  actorClientId: string;
  realmId: string;
  self: boolean;
  from: PositionComponent;
  to: PositionComponent;
  duration: number;
  /** Local reveal time at the doorway before the arrival walk starts. */
  revealMs?: number;
  /** Optional exact facade animation, independent of the building's frozen art. */
  overlay?: { wx: number; wy: number; kind: "butcher" };
}
/** The same facade pose closes an entry walk and opens its return trip. */
export function exteriorDoorWalkAnchor(outside: PositionComponent): PositionComponent {
  return { wx: outside.wx, wy: outside.wy - 24 };
}
export function atDoorThreshold(
  position: PositionComponent,
  door: PositionComponent,
  entering: boolean,
  approachSlack = 0,
) {
  const forward = entering ? door.wy - position.wy : position.wy - door.wy;
  return Math.abs(position.wx - door.wx) <= 12 && forward >= -12 - approachSlack && forward <= 12;
}
/** Authority accepts a walking approach up to one tile behind the threshold, never sideways. */
export const DOOR_APPROACH_LEAD = TILE_SIZE;
/**
 * A guided walk-through starts only when the predicted player is at the threshold and the
 * latest authoritative pose is grounded within the authority's approach lead. A starved or
 * lagging authority keeps the player walking until it catches up instead of rejecting.
 */
export function doorwayReached(
  view: {
    playerEntity: { position: PositionComponent };
    serverPlayerPosition?: (PositionComponent & { wz?: number }) | undefined;
  },
  door: PositionComponent,
  entering: boolean,
) {
  const authority = view.serverPlayerPosition;
  return (
    atDoorThreshold(view.playerEntity.position, door, entering) &&
    (authority?.wz ?? 0) <= 1 &&
    atDoorThreshold(authority ?? view.playerEntity.position, door, entering, DOOR_APPROACH_LEAD)
  );
}
export function towardDoor(dx: number, dy: number, entering: boolean) {
  const forward = entering ? -dy : dy;
  return Number.isFinite(forward) && forward >= 0.2 && Math.abs(dx) <= forward;
}

export interface DoorApproachTarget {
  key: string;
  reached: boolean;
}

/** A fresh approach is required after spawn, realm changes, or any attempted trip. */
export class DoorApproach {
  private blocked = new Set<string>();
  private initialized = false;
  private intentTime = 0;
  private candidate = "";
  reset() {
    this.initialized = false;
    this.blocked.clear();
    this.intentTime = 0;
    this.candidate = "";
  }
  update(
    occupiedThresholds: readonly string[],
    target: DoorApproachTarget | null,
    toward: boolean,
    dt: number,
  ): boolean {
    if (!this.initialized) {
      for (const key of occupiedThresholds) this.blocked.add(key);
      this.initialized = true;
    }
    for (const key of this.blocked) if (!occupiedThresholds.includes(key)) this.blocked.delete(key);
    if (!target || !toward || this.blocked.has(target.key)) {
      this.intentTime = 0;
      this.candidate = "";
      return false;
    }
    if (this.candidate !== target.key) this.intentTime = 0;
    this.candidate = target.key;
    this.intentTime += Math.min(dt, 0.05);
    if (!target.reached || this.intentTime < 0.1) return false;
    this.blocked.add(target.key);
    this.intentTime = 0;
    return true;
  }
}
