import type { Entity, PositionComponent } from "../entities/Entity.js";
import { gap } from "../shared/gap.js";
import { faunaProfile } from "./Fauna.js";
import { restoreFaunaPose, settleFauna } from "./faunaInteractions.js";
import type { WildlifeEnvironment } from "./WildlifeEnvironment.js";

/** A found pet joins a walker this close, and stays with them out to `RETAIN`. */
const ACQUIRE = 72;
const RETAIN = 176;
const FOLLOW_GAP = 22;
const STEP = 24;
/** Keeps pace with a walking player (64 px/s) and closes a gap behind one. */
const WALK = 68;
const CATCH_UP = 112;
const leaders = new WeakMap<Entity, number>();

function canLead(pet: Entity, player: Entity, range: number): boolean {
  return (
    player.parentId === undefined &&
    Math.abs((player.wz ?? 0) - (pet.wz ?? 0)) < 8 &&
    gap(pet.position, player.position) <= range
  );
}

function stepToward(pet: Entity, leader: Entity, environment: WildlifeEnvironment) {
  const { wx, wy } = pet.position;
  const x = leader.position.wx - wx,
    y = leader.position.wy - wy;
  const distance = Math.hypot(x, y);
  if (distance <= FOLLOW_GAP) return undefined;
  const extent = Math.min(STEP, distance - FOLLOW_GAP);
  const surface = pet.groundZ ?? pet.wz ?? 0;
  const clear = (point: PositionComponent) =>
    !environment.isWater(point) &&
    Math.abs((environment.surfaceZ?.(point) ?? surface) - surface) <= 4 &&
    environment.canOccupy(pet, point);
  const dx = (x / distance) * extent,
    dy = (y / distance) * extent;
  // Straight first; around a corner one axis alone often stays clear. An axis
  // step never passes the leader's own row or column.
  const alongX = { dx: Math.sign(x) * Math.min(extent, Math.abs(x)), dy: 0 },
    alongY = { dx: 0, dy: Math.sign(y) * Math.min(extent, Math.abs(y)) };
  const axes =
    Math.abs(dx) >= Math.abs(dy) ? [{ dx, dy }, alongX, alongY] : [{ dx, dy }, alongY, alongX];
  for (const direction of axes) {
    if (Math.hypot(direction.dx, direction.dy) < 1) continue;
    if (
      [0.25, 0.5, 0.75, 1].every((t) =>
        clear({ wx: wx + direction.dx * t, wy: wy + direction.dy * t }),
      )
    )
      return { wx: wx + direction.dx, wy: wy + direction.dy };
  }
  return undefined;
}

/**
 * A found quest pet follows a walking player with ordinary fauna motion and
 * collision. It never startles or wanders while led: out of reach it sits where
 * it is and rejoins whoever comes back for it. Returns true while it owns the
 * animal's decisions.
 */
export function leadPet(
  pet: Entity,
  players: readonly Entity[],
  environment: WildlifeEnvironment,
  cancelWork: () => void,
): boolean {
  const ai = pet.fauna;
  if (!ai || pet.wanderAI?.state === "ridden") return false;
  const previous = leaders.get(pet);
  let leader = players.find((player) => player.id === previous && canLead(pet, player, RETAIN));
  if (!leader) {
    let distance = ACQUIRE;
    for (const player of players) {
      if (!canLead(pet, player, distance)) continue;
      leader = player;
      distance = gap(pet.position, player.position);
    }
  }
  if (ai.alarmFrom || ai.state === "startle" || ai.state === "flee" || ai.state === "recover") {
    delete ai.alarmFrom;
    settleFauna(pet);
  }
  if (!leaders.has(pet)) {
    cancelWork();
    leaders.set(pet, -1);
  }
  const point = leader && stepToward(pet, leader, environment);
  if (!leader || !point) {
    if (leader) leaders.set(pet, leader.id);
    // Waiting: stay put, and make this the place ordinary life resumes from.
    if (ai.motion || ai.state !== "rest") settleFauna(pet);
    ai.home = ai.shelter = { ...pet.position };
    delete ai.habitatBounds;
    delete ai.groupId;
    ai.timer = 1;
    return true;
  }
  leaders.set(pet, leader.id);
  const speed = gap(pet.position, leader.position) > FOLLOW_GAP + STEP * 1.5 ? CATCH_UP : WALK;
  // One continuous walk: the clip clock keeps running while the target moves ahead.
  // It wraps on the walk cycle, well inside the replicated 16-bit phase.
  const walk = faunaProfile(pet.type)?.clips[1];
  const cycle = walk ? (walk.count * walk.frameDuration) / 1000 : 1;
  const elapsed = ai.state === "travel" && ai.motion ? ai.motion.elapsed % cycle : 0;
  ai.state = "travel";
  ai.target = point;
  delete ai.actionElapsed;
  ai.motion = {
    elapsed,
    duration: elapsed + gap(pet.position, point) / speed + 0.04,
    escaping: false,
    workSpeed: speed,
  };
  if (pet.wanderAI) pet.wanderAI.state = "walking";
  restoreFaunaPose(pet);
  return true;
}

/**
 * Quest pets trust people. A `led` pet follows (see `leadPet`); a `sought` one
 * keeps its ordinary life but holds still instead of bolting when someone walks
 * up to it. Returns true while the quest owns the animal's decisions.
 */
export function tendQuestPet(
  role: "led" | "sought" | undefined,
  pet: Entity,
  players: readonly Entity[],
  environment: WildlifeEnvironment,
  cancelWork: () => void,
): boolean {
  if (role === "led") return leadPet(pet, players, environment, cancelWork);
  const ai = pet.fauna;
  if (role === "sought" && ai && (ai.alarmFrom || ai.state === "startle")) {
    delete ai.alarmFrom;
    settleFauna(pet);
  }
  return false;
}

/** The pet is no longer led: it walks over to `home` and lives around it. */
export function releasePet(
  pet: Entity,
  home: PositionComponent,
  yard?: { minX: number; minY: number; maxX: number; maxY: number },
): void {
  leaders.delete(pet);
  const ai = pet.fauna,
    p = faunaProfile(pet.type);
  if (!ai || !p) return;
  if (ai.motion) settleFauna(pet);
  ai.home = { ...home };
  ai.shelter = { ...home };
  if (yard) ai.habitatBounds = { ...yard };
  else delete ai.habitatBounds;
  delete ai.groupId;
  if (gap(pet.position, home) < 4 || pet.wanderAI?.state === "ridden") return;
  // An ordinary walk: collision owns the pose, and the walk ends where it must.
  ai.state = "travel";
  ai.target = { ...home };
  ai.motion = {
    elapsed: 0,
    duration: gap(pet.position, home) / p.speed + 0.15,
    escaping: false,
  };
  if (pet.wanderAI) pet.wanderAI.state = "walking";
  restoreFaunaPose(pet);
}
