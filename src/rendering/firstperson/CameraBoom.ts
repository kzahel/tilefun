import { aabbOverlapsPropWalls } from "../../entities/collision.js";
import type { Prop } from "../../entities/Prop.js";
import { terrainBaseZ } from "../../physics/TerrainExcavation.js";
import type { World } from "../../world/World.js";
import { type FirstPersonEye, type FirstPersonLook, lookDirection } from "./FirstPersonCamera.js";

/**
 * The third-person camera's boom: the eye sits behind and above a pivot at the
 * player's head, on a line that is shortened wherever a wall, raised ground or
 * a deck would come between the camera and the player. Game axes, world pixels.
 */

/** The boom's full length. */
export const THIRD_PERSON_DISTANCE = 72;
/** A level look is tilted down by this much, so the player stands below centre. */
export const THIRD_PERSON_TILT = 0.3;
/** A seat's look pitch in third person: almost overhead to a low upward look. */
export const THIRD_PERSON_PITCH_MIN = -0.9;
export const THIRD_PERSON_PITCH_MAX = 0.8;
/** A shorter boom stands in the body: the view hides it, as first person does. */
export const BOOM_HIDES_BODY = 16;
/** Half the side of the cube kept clear around the camera. */
const CLEARANCE = 3;
/** Distance between tests along the boom. */
const STEP = 3;
/** A freed boom grows back at this speed; a blocked one shortens at once. */
const RELEASE_SPEED = 160;
/** Posts, trunks and poles: solids this narrow do not shorten the boom. */
const THIN = 24;
/** Nearby props are found again after the pivot moves this far. */
const NEAR_MARGIN = 48;

export interface BoomPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The orbit's direction of view for a seat's look. */
export function orbitLook(look: FirstPersonLook): FirstPersonLook {
  return { yaw: look.yaw, pitch: look.pitch - THIRD_PERSON_TILT };
}

/** The eye `distance` behind `pivot`, looking at it along the seat's look. */
export function orbitEye(
  pivot: BoomPoint,
  look: FirstPersonLook,
  distance: number,
): FirstPersonEye {
  const { yaw, pitch } = orbitLook(look);
  const dir = lookDirection(yaw, pitch);
  return {
    x: pivot.x - dir.x * distance,
    y: pivot.y - dir.y * distance,
    z: pivot.z - dir.z * distance,
    yaw,
    pitch,
  };
}

/**
 * How far the boom reaches from `pivot` before `blocked`: the last clear test
 * point, at most `distance`. Zero when the pivot itself is blocked.
 */
export function clearBoom(
  pivot: BoomPoint,
  look: FirstPersonLook,
  distance: number,
  blocked: (x: number, y: number, z: number) => boolean,
): number {
  const { yaw, pitch } = orbitLook(look);
  const dir = lookDirection(yaw, pitch);
  let clear = 0;
  for (let d = 0; ; d = Math.min(distance, d + STEP)) {
    if (blocked(pivot.x - dir.x * d, pivot.y - dir.y * d, pivot.z - dir.z * d)) return clear;
    clear = d;
    if (d >= distance) return distance;
  }
}

/** The boom this frame: shortened at once, let out over time. */
export function easeBoom(previous: number | undefined, clear: number, dt: number): number {
  if (previous === undefined || clear <= previous) return clear;
  return Math.min(clear, previous + RELEASE_SPEED * dt);
}

/** True for props that can come between a camera and its player. */
function obstructs(prop: Prop): boolean {
  if (prop.walls) return prop.walls.length > 0;
  const c = prop.collider;
  if (!c) return false;
  // Surfaces stay for the ground under them (excavations), passable or not.
  if (c.buildingSection || c.surface) return true;
  return !c.passable && Math.max(c.width, c.height) >= THIN;
}

function near(prop: Prop, x: number, y: number, reach: number): boolean {
  for (const c of prop.walls ?? (prop.collider ? [prop.collider] : [])) {
    const cx = prop.position.wx + c.offsetX;
    const bottom = prop.position.wy + c.offsetY;
    if (
      cx + c.width / 2 >= x - reach &&
      cx - c.width / 2 <= x + reach &&
      bottom >= y - reach &&
      bottom - c.height <= y + reach
    )
      return true;
  }
  return false;
}

/**
 * One view's boom through a world: remembers the props near the pivot between
 * frames, and the boom's length so it is let out smoothly.
 */
export class CameraBoom {
  private props: readonly Prop[] | undefined;
  private nearby: Prop[] = [];
  private at: { x: number; y: number } | undefined;
  private length: number | undefined;
  private time: number | undefined;

  /**
   * The boom's length this frame, from `pivot` along the seat's look. `seconds`
   * is the display clock. A pivot that is itself blocked (a low deck over the
   * player) gives zero.
   */
  reach(
    world: Pick<World, "getHeightAt">,
    props: readonly Prop[],
    pivot: BoomPoint,
    look: FirstPersonLook,
    seconds: number,
  ): number {
    const nearby = this.near(props, pivot);
    const getHeight = (tx: number, ty: number) => world.getHeightAt(tx, ty);
    const blocked = (x: number, y: number, z: number): boolean => {
      const box = {
        left: x - CLEARANCE,
        right: x + CLEARANCE,
        top: y - CLEARANCE,
        bottom: y + CLEARANCE,
      };
      if (terrainBaseZ(box, getHeight, nearby) > z - CLEARANCE) return true;
      for (const prop of nearby)
        if (
          aabbOverlapsPropWalls(box, prop.position, prop, z - CLEARANCE, CLEARANCE * 2, getHeight)
        )
          return true;
      return false;
    };
    const clear = clearBoom(pivot, look, THIRD_PERSON_DISTANCE, blocked);
    const dt = this.time === undefined ? 0 : Math.max(0, Math.min(0.1, seconds - this.time));
    this.time = seconds;
    this.length = easeBoom(this.length, clear, dt);
    return this.length;
  }

  /** Forget the remembered length: the next frame starts at its clear length. */
  reset(): void {
    this.length = this.time = undefined;
  }

  private near(props: readonly Prop[], pivot: BoomPoint): readonly Prop[] {
    const at = this.at;
    if (
      props === this.props &&
      at &&
      Math.abs(pivot.x - at.x) <= NEAR_MARGIN &&
      Math.abs(pivot.y - at.y) <= NEAR_MARGIN
    )
      return this.nearby;
    const reach = THIRD_PERSON_DISTANCE + NEAR_MARGIN + CLEARANCE;
    this.props = props;
    this.at = { x: pivot.x, y: pivot.y };
    this.nearby = props.filter((prop) => obstructs(prop) && near(prop, pivot.x, pivot.y, reach));
    return this.nearby;
  }
}
