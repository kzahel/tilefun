import type { Entity, PositionComponent } from "../entities/Entity.js";
import { followSpeed } from "../entities/followSpeed.js";
import { gap } from "../shared/gap.js";
import { faunaProfile } from "./Fauna.js";
import { restoreFaunaPose, settleFauna } from "./faunaInteractions.js";
import { tendTreedPet } from "./TreedPet.js";
import type { WildlifeEnvironment } from "./WildlifeEnvironment.js";

/** A found pet joins a walker this close, and stays with them out to `RETAIN`. */
const ACQUIRE = 96;
const RETAIN = 240;
const FOLLOW_GAP = 22;
const STEP = 24;
/** Keeps pace with a walking player (64 px/s) and closes a gap behind one. */
const WALK = 68;
const CATCH_UP = 112;
/** Seconds without progress toward a leader before the pet steps around. */
const STALL = 0.3;
/** Seconds of a first sidestep; each further try in a row is longer. */
const DETOUR = 0.45;
/** Sidesteps in a row before the pet gives up and waits for its leader to move. */
const TRIES = 6;
/** A leader who has moved this far gives a pet that gave up a fresh start. */
const FRESH_START = 48;

/** One pet's walk: who it follows and how it is getting on. */
interface Lead {
  leader: number;
  target: number;
  at: PositionComponent;
  stalled: number;
  /** Seconds left of stepping around something, to `side` of the way to the leader. */
  detour: number;
  side: 1 | -1;
  tries: number;
  /** Where the leader stood when the pet gave up finding a way to them. */
  gaveUp?: PositionComponent;
}
const leads = new WeakMap<Entity, Lead>();

function canLead(pet: Entity, player: Entity, range: number): boolean {
  return (
    player.parentId === undefined &&
    Math.abs((player.wz ?? 0) - (pet.wz ?? 0)) < 8 &&
    gap(pet.position, player.position) <= range
  );
}

function leadingPlayer(pet: Entity, players: readonly Entity[], previous: number) {
  const current = players.find((player) => player.id === previous && canLead(pet, player, RETAIN));
  if (current) return current;
  let closest: Entity | undefined;
  let distance = ACQUIRE;
  for (const player of players) {
    if (!canLead(pet, player, distance)) continue;
    closest = player;
    distance = gap(pet.position, player.position);
  }
  return closest;
}

/** Join the tail of this player's line, leaving other players' lines intact. */
function followTarget(pet: Entity, leader: Entity, ahead?: readonly Entity[]) {
  return (
    ahead?.find(
      (animal) => leads.get(animal)?.leader === leader.id && canLead(pet, animal, RETAIN),
    ) ?? leader
  );
}

/** A straight step the planner allows: dry, level and clear of walls. */
function clearStep(pet: Entity, dx: number, dy: number, environment: WildlifeEnvironment) {
  if (dx === 0 && dy === 0) return undefined;
  const { wx, wy } = pet.position;
  const surface = pet.groundZ ?? pet.wz ?? 0;
  const clear = [0.25, 0.5, 0.75, 1].every((t) => {
    const point = { wx: wx + dx * t, wy: wy + dy * t };
    return (
      !environment.isWater(point) &&
      Math.abs((environment.surfaceZ?.(point) ?? surface) - surface) <= 4 &&
      environment.canOccupy(pet, point)
    );
  });
  return clear ? { wx: wx + dx, wy: wy + dy } : undefined;
}

function stepToward(pet: Entity, leader: Entity, environment: WildlifeEnvironment) {
  const x = leader.position.wx - pet.position.wx,
    y = leader.position.wy - pet.position.wy;
  const distance = Math.hypot(x, y);
  if (distance <= FOLLOW_GAP) return undefined;
  const extent = Math.min(STEP, distance - FOLLOW_GAP);
  const dx = (x / distance) * extent,
    dy = (y / distance) * extent;
  // Straight first; around a corner one axis alone often stays clear. An axis
  // step never passes the leader's own row or column.
  const alongX = [Math.sign(x) * Math.min(extent, Math.abs(x)), 0] as const,
    alongY = [0, Math.sign(y) * Math.min(extent, Math.abs(y))] as const;
  const axes = Math.abs(dx) >= Math.abs(dy) ? [alongX, alongY] : [alongY, alongX];
  for (const [stepX, stepY] of [[dx, dy] as const, ...axes]) {
    const point = clearStep(pet, stepX, stepY, environment);
    if (point) return point;
  }
  return undefined;
}

/**
 * A step across the way to the leader, to get around whatever is in it: bodies
 * and climbable props that the planner calls clear but a pet cannot walk through.
 */
function stepAround(pet: Entity, leader: Entity, lead: Lead, environment: WildlifeEnvironment) {
  const x = leader.position.wx - pet.position.wx,
    y = leader.position.wy - pet.position.wy;
  const distance = Math.hypot(x, y) || 1;
  const sides: readonly (1 | -1)[] = lead.side === 1 ? [1, -1] : [-1, 1];
  for (const side of sides) {
    const across = clearStep(
      pet,
      (-y / distance) * STEP * side,
      (x / distance) * STEP * side,
      environment,
    );
    if (!across) continue;
    lead.side = side;
    return across;
  }
  return undefined;
}

/**
 * The pet's next step toward its leader. With no headway for a moment it
 * sidesteps, longer each time and then to the other side; after `TRIES` it gives
 * up (no step) until the leader has moved on.
 */
function nextStep(
  pet: Entity,
  leader: Entity,
  lead: Lead,
  environment: WildlifeEnvironment,
  dt: number,
): PositionComponent | undefined {
  const moved = gap(pet.position, lead.at);
  lead.at = { ...pet.position };
  const far = gap(pet.position, leader.position) > FOLLOW_GAP + 6;
  if (lead.gaveUp && gap(leader.position, lead.gaveUp) <= FRESH_START && far) return undefined;
  if (lead.gaveUp || !far) {
    delete lead.gaveUp;
    lead.tries = 0;
  }
  // Under half its pace counts as no headway: a pet behind someone strolling the
  // same way is carried along slowly, and has to step around them too.
  lead.stalled = far && moved < WALK * dt * 0.5 ? lead.stalled + dt : 0;
  if (lead.stalled > STALL) {
    lead.stalled = 0;
    if (lead.tries >= TRIES) {
      lead.gaveUp = { ...leader.position };
      return undefined;
    }
    // Longer each time; after three tries on one side, the other.
    lead.detour = DETOUR * (1 + (lead.tries % 3));
    if (lead.tries === TRIES / 2) lead.side = lead.side === 1 ? -1 : 1;
    lead.tries++;
  }
  if (lead.detour > 0) {
    lead.detour -= dt;
    const across = stepAround(pet, leader, lead, environment);
    if (across) return across;
  }
  return stepToward(pet, leader, environment);
}

/**
 * A found quest pet follows a walking player with ordinary fauna motion and
 * collision. It never startles or wanders while led: out of reach it sits where
 * it is and rejoins whoever comes back for it. Something in its way that it
 * cannot plan around, it steps around. `dt` is the time since its last decision.
 * Returns true while it owns the animal's decisions.
 */
export function leadPet(
  pet: Entity,
  players: readonly Entity[],
  environment: WildlifeEnvironment,
  cancelWork: () => void,
  dt = 1 / 60,
  ahead?: readonly Entity[],
): boolean {
  const ai = pet.fauna;
  if (!ai || pet.wanderAI?.state === "ridden") return false;
  let lead = leads.get(pet);
  if (!lead) {
    cancelWork();
    lead = {
      leader: -1,
      target: -1,
      at: { ...pet.position },
      stalled: 0,
      detour: 0,
      side: 1,
      tries: 0,
    };
    leads.set(pet, lead);
  }
  const leader = leadingPlayer(pet, players, lead.leader);
  if (ai.alarmFrom || ai.state === "startle" || ai.state === "flee" || ai.state === "recover") {
    delete ai.alarmFrom;
    settleFauna(pet);
  }
  if (leader || ahead) lead.leader = leader?.id ?? -1;
  const target = leader && followTarget(pet, leader, ahead);
  const targetId = target?.id ?? -1;
  if (targetId !== lead.target) {
    lead.target = targetId;
    lead.stalled = lead.detour = lead.tries = 0;
    delete lead.gaveUp;
  }
  if (!target || !walkTowardTarget(pet, ai, target, lead, environment, dt)) {
    // Waiting: stay put, and make this the place ordinary life resumes from.
    if (ai.motion || ai.state !== "rest") settleFauna(pet);
    if (!ahead) {
      ai.home = ai.shelter = { ...pet.position };
      delete ai.habitatBounds;
      delete ai.groupId;
    }
    ai.timer = 1;
  }
  return true;
}

function walkTowardTarget(
  pet: Entity,
  ai: NonNullable<Entity["fauna"]>,
  target: Entity,
  lead: Lead,
  environment: WildlifeEnvironment,
  dt: number,
): boolean {
  const point = nextStep(pet, target, lead, environment, dt);
  if (!point) return false;
  const cruise = gap(pet.position, target.position) > FOLLOW_GAP + STEP * 1.5 ? CATCH_UP : WALK;
  const distance = gap(pet.position, point);
  const speed = followSpeed(distance, cruise, dt);
  if (!speed) return false;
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
    duration: elapsed + distance / speed + 0.04,
    escaping: false,
    workSpeed: speed,
  };
  if (pet.wanderAI) pet.wanderAI.state = "walking";
  restoreFaunaPose(pet);
  return true;
}

/** A quest pet's part now (`RealmQuests.petRole`). */
export type PetRole =
  | { part: "sought" }
  | { part: "led"; ahead?: readonly Entity[] }
  | { part: "treed"; tree: PositionComponent; down: boolean };

/**
 * Quest pets trust people. A `led` pet follows (see `leadPet`); a `sought` one
 * keeps its ordinary life but holds still instead of bolting when someone walks
 * up to it; a `treed` one waits in its tree and climbs down when it may (see
 * `tendTreedPet`), calling `landed` on the ground. Returns true while the quest
 * owns the animal's decisions.
 */
export function tendQuestPet(
  role: PetRole | undefined,
  pet: Entity,
  players: readonly Entity[],
  environment: WildlifeEnvironment,
  cancelWork: () => void,
  landed: () => void,
  dt?: number,
): boolean {
  if (role?.part === "led") return leadPet(pet, players, environment, cancelWork, dt, role.ahead);
  if (role?.part === "treed")
    return tendTreedPet(pet, role.tree, role.down, environment, cancelWork, landed, dt);
  const ai = pet.fauna;
  if (role?.part === "sought" && ai && (ai.alarmFrom || ai.state === "startle")) {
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
  group?: string,
): void {
  leads.delete(pet);
  const ai = pet.fauna,
    p = faunaProfile(pet.type);
  if (!ai || !p) return;
  if (ai.motion) settleFauna(pet);
  ai.home = { ...home };
  ai.shelter = { ...home };
  if (yard) ai.habitatBounds = { ...yard };
  else delete ai.habitatBounds;
  if (group) ai.groupId = group;
  else delete ai.groupId;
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
