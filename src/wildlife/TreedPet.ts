import type { Entity, PositionComponent } from "../entities/Entity.js";
import { teleportBody } from "../physics/PhysicalEdits.js";
import { gap } from "../shared/gap.js";
import { restoreFaunaPose, settleFauna } from "./faunaInteractions.js";
import { canopyClimbPoint } from "./TreeClimbing.js";
import type { WildlifeEnvironment } from "./WildlifeEnvironment.js";

/** Seconds a pet takes to climb down, whatever the tree's height. */
const CLIMB_DOWN = 3;
/** Seconds after which a pet that is still not down is set on the ground. */
const GIVE_UP = CLIMB_DOWN + 2;

/** Seconds each rescued pet has been climbing down. */
const descents = new WeakMap<Entity, number>();
const held = new WeakSet<Entity>();

/**
 * A quest pet stuck in a tree sits on its crown and waits; once `down` is set
 * it climbs down the trunk's east side, where the ladder stands, and `landed`
 * is called on the ground. A tree that is no longer there leaves the pet to its
 * ordinary life. Returns true while the quest owns the animal's decisions.
 */
export function tendTreedPet(
  pet: Entity,
  at: PositionComponent,
  down: boolean,
  environment: WildlifeEnvironment,
  cancelWork: () => void,
  landed: () => void,
  dt = 1 / 60,
): boolean {
  const ai = pet.fauna;
  const tree = environment
    .climbTrees?.(at, 48)
    .reduce<ReturnType<NonNullable<WildlifeEnvironment["climbTrees"]>>[number] | undefined>(
      (best, next) => (best && gap(best, at) <= gap(next, at) ? best : next),
      undefined,
    );
  if (!ai || !tree || pet.wanderAI?.state === "ridden") {
    if (down) landed();
    return false;
  }
  if (!held.has(pet)) {
    cancelWork();
    held.add(pet);
  }
  // Nothing frightens it off its branch, and it does not wander along it.
  if (ai.alarmFrom || ai.motion || ai.state !== "rest") {
    delete ai.alarmFrom;
    settleFauna(pet);
  }
  ai.timer = 1;
  pet.motionIntent ??= { vx: 0, vy: 0 };
  if (!down) {
    if (gap(pet.position, tree) > 3 || Math.abs((pet.wz ?? 0) - tree.z) > 3)
      teleportBody(pet, { wx: tree.wx, wy: tree.wy, wz: tree.z });
    pet.motionIntent.vx = pet.motionIntent.vy = 0;
    pet.motionIntent.altitude = tree.z;
    return true;
  }
  const elapsed = (descents.get(pet) ?? 0) + dt;
  descents.set(pet, elapsed);
  const fraction = Math.min(1, elapsed / CLIMB_DOWN);
  const point = canopyClimbPoint(tree, fraction, true, (pet.collider?.width ?? 14) / 2);
  const arrived = fraction === 1 && (pet.wz ?? 0) - tree.ground < 2;
  if (arrived || elapsed > GIVE_UP) {
    // Down, one way or another: a quest never leaves a pet stuck halfway.
    if (!arrived) teleportBody(pet, { wx: point.wx, wy: point.wy, wz: tree.ground });
    descents.delete(pet);
    held.delete(pet);
    delete pet.motionIntent.altitude;
    pet.motionIntent.vx = pet.motionIntent.vy = 0;
    // It stays about the foot of the tree for now.
    ai.home = ai.shelter = { ...pet.position };
    restoreFaunaPose(pet);
    landed();
    return true;
  }
  const tick = Math.max(dt, 0.001);
  pet.motionIntent.altitude = point.z;
  pet.motionIntent.vx = (point.wx - pet.position.wx) / tick;
  pet.motionIntent.vy = (point.wy - pet.position.wy) / tick;
  return true;
}
