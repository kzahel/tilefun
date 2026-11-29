import type { Entity } from "../entities/Entity.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import {
  type BoomPoint,
  orbitEye,
  THIRD_PERSON_DISTANCE,
} from "../rendering/firstperson/CameraBoom.js";
import {
  chaseEye,
  type FirstPersonEye,
  type FirstPersonLook,
} from "../rendering/firstperson/FirstPersonCamera.js";
import { occupiedVehicle } from "../traffic/VehicleSeats.js";

const EYE_FRACTION = 0.85;
const CHASE_DISTANCE = 96;
const CHASE_HEIGHT = 28;
/** The third-person camera turns about this height over the feet: a character's
 * head as drawn, which stands taller than its physical body. */
const ORBIT_HEIGHT = 22;

/** A view's 3D eye (249): position and look in game axes, world pixels. */
export interface ViewEye extends FirstPersonEye {
  /** The viewer's own body, hidden from its own eye on foot. A driver's is drawn:
   * the chase camera sits behind the vehicle. */
  readonly own: number | undefined;
  /** Third person on foot: the eye is at the end of a boom from `pivot`, which
   * the view shortens where the world is in the way (`CameraBoom`). `look` is
   * the seat's look, and `body` the seat's own body. */
  readonly boom?: {
    readonly pivot: BoomPoint;
    readonly look: FirstPersonLook;
    readonly body: number;
  };
}

/** Displayed feet position and height, via the same interpolation as the scene collector. */
function displayed(e: Entity, alpha: number): { x: number; y: number; z: number } {
  const p = interpolatePosition(e.position, e.prevPosition, alpha);
  return { x: p.wx, y: p.wy, z: interpolateWz(e, alpha) ?? 0 };
}

/** Where a seat's player is, as displayed: its vehicle when it rides one. */
export function seatFocus(
  body: Entity,
  entities: readonly Entity[],
  alpha: number,
): { x: number; y: number; z: number } {
  return displayed(occupiedVehicle(body, entities) ?? body, alpha);
}

/**
 * The eye a seat's player sees from: its own eyes on foot, or a chase camera
 * behind and above the vehicle it rides. `behind` is third person: on foot the
 * eye orbits the player's head at the full boom length. `body` is the seat's
 * own entity as presented this display frame.
 */
export function seatEye(
  body: Entity,
  entities: readonly Entity[],
  look: FirstPersonLook,
  alpha: number,
  behind = false,
): ViewEye {
  const vehicle = occupiedVehicle(body, entities);
  if (vehicle) {
    const target = displayed(vehicle, alpha);
    target.z += (vehicle.collider?.physicalHeight ?? 24) * 0.6;
    return { ...chaseEye(target, look, CHASE_DISTANCE, CHASE_HEIGHT), own: undefined };
  }
  const feet = displayed(body, alpha);
  if (behind) {
    const pivot = { ...feet, z: feet.z + ORBIT_HEIGHT };
    return {
      ...orbitEye(pivot, look, THIRD_PERSON_DISTANCE),
      own: undefined,
      boom: { pivot, look: { yaw: look.yaw, pitch: look.pitch }, body: body.id },
    };
  }
  const height = body.collider?.physicalHeight ?? 24;
  return { ...feet, z: feet.z + height * EYE_FRACTION, ...look, own: body.id };
}
