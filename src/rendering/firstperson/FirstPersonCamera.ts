import { Direction } from "../../entities/Entity.js";

/**
 * First-person camera math (tactical 229). Game axes throughout: X east, Y south,
 * Z up, in world pixels. Yaw is a world heading: 0 faces east, +π/2 faces south,
 * so increasing yaw turns right when seen from above. Pitch > 0 looks up.
 */
export const NORTH_YAW = -Math.PI / 2;
export const PITCH_LIMIT = 1.25;
export const FIRST_PERSON_FOV = 70;
export const FIRST_PERSON_NEAR = 2;

export interface FirstPersonLook {
  yaw: number;
  pitch: number;
}

export interface FirstPersonEye extends FirstPersonLook {
  x: number;
  y: number;
  z: number;
}

/**
 * Rotate screen-style movement (dy < 0 forward, dx > 0 right) into world axes
 * for a camera heading. Facing north is the identity, so the fixed oblique view
 * and an unturned first-person camera send identical input.
 */
export function cameraRelativeMovement(
  dx: number,
  dy: number,
  yaw: number,
): { dx: number; dy: number } {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const forward = -dy;
  return { dx: forward * c - dx * s, dy: forward * s + dx * c };
}

export function lookDirection(yaw: number, pitch: number): { x: number; y: number; z: number } {
  const c = Math.cos(pitch);
  return { x: c * Math.cos(yaw), y: c * Math.sin(yaw), z: Math.sin(pitch) };
}

/** Horizontal camera right vector: facing east, right is south. */
export function cameraRight(yaw: number): { x: number; y: number } {
  return { x: -Math.sin(yaw), y: Math.cos(yaw) };
}

/**
 * Where an eye's camera (`ViewCameras`: vertical field of view `FIRST_PERSON_FOV`)
 * shows a world point in a `width`×`height` view. A point behind the eye has no
 * screen position: it is pushed far off the bottom edge, toward the side to turn.
 */
export function projectFromEye(
  eye: FirstPersonEye,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
): { sx: number; sy: number; behind: boolean } {
  const dx = x - eye.x,
    dy = y - eye.y,
    dz = z - eye.z;
  const cy = Math.cos(eye.yaw),
    sy = Math.sin(eye.yaw),
    cp = Math.cos(eye.pitch),
    sp = Math.sin(eye.pitch);
  const depth = dx * cp * cy + dy * cp * sy + dz * sp;
  const across = -dx * sy + dy * cy;
  const up = -dx * sp * cy - dy * sp * sy + dz * cp;
  if (depth <= FIRST_PERSON_NEAR) {
    const far = (width + height) * 100;
    const side = across / Math.max(1e-6, Math.hypot(across, up));
    return { sx: width / 2 + side * far, sy: height / 2 + far, behind: true };
  }
  const focal = height / 2 / Math.tan(((FIRST_PERSON_FOV / 2) * Math.PI) / 180);
  return {
    sx: width / 2 + (across / depth) * focal,
    sy: height / 2 - (up / depth) * focal,
    behind: false,
  };
}

export function clampPitch(pitch: number): number {
  return Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
}

/** Signed shortest turn from `from` to `to`, in (-π, π]. */
export function angleDelta(to: number, from: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Third-person camera behind and above a target, looking slightly down at it. */
export function chaseEye(
  target: { x: number; y: number; z: number },
  look: FirstPersonLook,
  distance: number,
  height: number,
): FirstPersonEye {
  const pitch = clampPitch(look.pitch - 0.3);
  const dir = lookDirection(look.yaw, pitch);
  return {
    x: target.x - dir.x * distance,
    y: target.y - dir.y * distance,
    z: target.z + height - dir.z * distance,
    yaw: look.yaw,
    pitch,
  };
}

export function directionHeading(direction: Direction): number {
  switch (direction) {
    case Direction.Down:
      return Math.PI / 2;
    case Direction.Up:
      return -Math.PI / 2;
    case Direction.Left:
      return Math.PI;
    default:
      return 0;
  }
}

/**
 * Doom-style row selection for four-direction sprites, which are drawn as seen
 * from the south. `viewAngle` is the heading from the eye to the sprite; looking
 * north at a sprite returns its own facing unchanged.
 */
export function apparentDirection(facing: Direction, viewAngle: number): Direction {
  const apparent = directionHeading(facing) - viewAngle - Math.PI / 2;
  const quarter = Math.round(angleDelta(apparent, 0) / (Math.PI / 2));
  switch (quarter) {
    case 1:
      return Direction.Down;
    case -1:
      return Direction.Up;
    case 2:
    case -2:
      return Direction.Left;
    default:
      return Direction.Right;
  }
}
