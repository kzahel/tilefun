import type { Entity, PositionComponent } from "../entities/Entity.js";
import { setSpriteClip, setSpriteClipElapsed } from "../entities/spriteAnimation.js";
import { directionFromVelocity } from "../entities/wanderAI.js";
import type { RobinBehavior } from "./Robin.js";

const ROBIN_POSE: Partial<Record<RobinBehavior["state"], number>> = {
  hop: 1,
  flight: 2,
  action: 3,
  wake: 3,
};

export function robinMotionPhase(state: string, elapsed: number, duration: number): number {
  return state === "hop"
    ? Math.max(0, Math.min(1, (elapsed - 0.24) / 0.36))
    : Math.max(0, Math.min(1, elapsed / duration));
}
export function robinMotionZ(state: string, start: number, end: number, t: number): number {
  return start + (end - start) * t + Math.sin(Math.PI * t) * (state === "hop" ? 5 : 44);
}
export function restoreRobinPose(bird: Entity): void {
  const ai = bird.robin;
  if (!ai || !bird.sprite) return;
  bird.sprite.moving = ai.state === "hop" || ai.state === "flight";
  if (bird.sprite.moving) {
    bird.sprite.direction = directionFromVelocity(
      ai.target.wx - bird.position.wx,
      ai.target.wy - bird.position.wy,
    );
    bird.sprite.frameRow = bird.sprite.direction;
  }
  setSpriteClip(bird, ROBIN_POSE[ai.state] ?? 0);
  setSpriteClipElapsed(bird, ai.motion ? Math.round(ai.motion.elapsed * 1000) : undefined);
}
export function startleRobin(bird: Entity, from: PositionComponent): boolean {
  bird.motionIntent ??= { vx: 0, vy: 0 };
  const ai = bird.robin;
  if (!ai || ai.alarmFrom || ai.state === "recover") return false;
  ai.alarmFrom = { ...from };
  if (bird.wanderAI) bird.wanderAI.state = "scared";
  if (!ai.motion) {
    ai.state = "startle";
    ai.timer = 0.12;
    if (bird.motionIntent) bird.motionIntent.vx = bird.motionIntent.vy = 0;
    restoreRobinPose(bird);
  }
  return true;
}
/** The behavior timeline supplies trajectory intent; the shared step owns the pose. */
export function prepareRobinMotion(bird: Entity, dt: number): void {
  bird.motionIntent ??= { vx: 0, vy: 0 };
  const ai = bird.robin,
    motion = ai?.motion;
  if (!ai || !motion || !bird.motionIntent || dt <= 0) return;
  const old = robinMotionPhase(ai.state, motion.elapsed, motion.duration);
  motion.elapsed = Math.min(motion.duration, motion.elapsed + dt);
  const t = robinMotionPhase(ai.state, motion.elapsed, motion.duration);
  const fraction = Math.max(0, t - old) / Math.max(0.0001, 1 - old);
  bird.motionIntent.vx = ((ai.target.wx - bird.position.wx) * fraction) / dt;
  bird.motionIntent.vy = ((ai.target.wy - bird.position.wy) * fraction) / dt;
  bird.motionIntent.altitude = robinMotionZ(ai.state, motion.startZ, motion.endZ, t);
  bird.jumpZ = Math.sin(Math.PI * t) * (ai.state === "hop" ? 5 : 44);
}
export function settleRobin(bird: Entity, groundZ: number): void {
  bird.motionIntent ??= { vx: 0, vy: 0 };
  delete bird.motionIntent.altitude;
  const ai = bird.robin;
  if (!ai) return;
  const alarm = !!ai.alarmFrom,
    queued = alarm && ai.motion?.escaping === false,
    roosting = ai.motion?.roosting && !alarm;
  const atHeight = groundZ > 4;
  ai.state = roosting ? "roost" : landingState(queued, alarm, atHeight);
  if (!roosting) ai.timer = queued ? 0.12 : alarm ? 2.5 : atHeight ? 3 : 0.7;
  delete ai.motion;
  if (!queued) delete ai.alarmFrom;

  delete bird.jumpZ;
  if (bird.motionIntent) bird.motionIntent.vx = bird.motionIntent.vy = 0;
  if (bird.wanderAI) bird.wanderAI.state = alarm ? "scared" : "idle";
  restoreRobinPose(bird);
}

function landingState(queued: boolean, alarm: boolean, atHeight: boolean): RobinBehavior["state"] {
  return queued ? "startle" : alarm ? "recover" : atHeight ? "perch" : "rest";
}
