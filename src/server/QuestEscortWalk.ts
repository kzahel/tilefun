import { aabbsOverlap, getEntityAABB, sweptAabbsOverlap } from "../entities/collision.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { followSpeed } from "../entities/followSpeed.js";
import { directionFromVelocity } from "../entities/wanderAI.js";
import { gap } from "../shared/gap.js";
import type { WildlifeEnvironment } from "../wildlife/WildlifeEnvironment.js";

const FOLLOW_GAP = 24;
const WALK = 76;
const CATCH_UP = 98;
const GRID = 12;

export interface EscortWalk {
  next?: PositionComponent | undefined;
  replan?: number;
}

/** Like a led pet, try the direct way before looking for a short detour. */
export function escortWalk(
  person: Entity,
  leader: Entity | undefined,
  home: PositionComponent | undefined,
  dt: number,
  walk: EscortWalk,
  bodies: readonly Entity[],
  ground: WildlifeEnvironment,
): void {
  const ai = person.wanderAI;
  if (!ai) return;
  ai.following = !!leader;
  const from = person.position;
  const distance = leader ? gap(from, leader.position) : 0;
  const cruise = distance > 48 ? CATCH_UP : WALK;
  const pace = home ? cruise : followSpeed(distance - FOLLOW_GAP, cruise, dt);
  if (!leader || !pace) {
    walk.next = undefined;
    driveWalk(person, ai, person.position, 0);
    return;
  }
  const clear = clearWalk(person, bodies, ground);
  const target = home ?? shortOf(from, leader.position, FOLLOW_GAP);
  const direct = clear(from, target);
  walk.replan = (walk.replan ?? 0) - dt;
  if (direct) walk.next = undefined;
  else if (walk.replan <= 0 || (walk.next && gap(from, walk.next) < 2)) {
    walk.next = detour(from, clear(target, target) ? target : leader.position, clear);
    walk.replan = 0.25;
  }
  const step = direct ? target : walk.next;
  if (!step || (!direct && !clear(from, step))) driveWalk(person, ai, from, 0);
  else driveWalk(person, ai, step, Math.min(pace, gap(from, step) / dt));
}

function shortOf(from: PositionComponent, target: PositionComponent, distance: number) {
  const length = gap(from, target);
  if (length <= distance) return from;
  const t = (length - distance) / length;
  return { wx: from.wx + (target.wx - from.wx) * t, wy: from.wy + (target.wy - from.wy) * t };
}

function driveWalk(
  person: Entity,
  ai: NonNullable<Entity["wanderAI"]>,
  target: PositionComponent,
  speed: number,
) {
  const length = gap(person.position, target) || 1;
  ai.dirX = (target.wx - person.position.wx) / length;
  ai.dirY = (target.wy - person.position.wy) / length;
  ai.state = speed ? "following" : "idle";
  person.motionIntent ??= { vx: 0, vy: 0 };
  person.motionIntent.vx = ai.dirX * speed;
  person.motionIntent.vy = ai.dirY * speed;
  if (!person.sprite) return;
  person.sprite.moving = speed > 0;
  if (speed) {
    person.sprite.direction = directionFromVelocity(ai.dirX, ai.dirY);
    person.sprite.frameRow = person.sprite.direction;
  }
}

function clearWalk(person: Entity, bodies: readonly Entity[], ground: WildlifeEnvironment) {
  const surface = person.groundZ ?? person.wz ?? 0;
  const shape = person.collider;
  const obstacles = bodies.flatMap((other) => {
    const collider = other.collider;
    return other !== person &&
      other.type !== "player" &&
      collider?.clientSolid &&
      collider.solid !== false &&
      gap(person.position, other.position) < 200 &&
      Math.abs((other.wz ?? 0) - surface) < 24
      ? [getEntityAABB(other.position, collider)]
      : [];
  });
  return (from: PositionComponent, to: PositionComponent) => {
    if (!shape || !clearGroundLeg(person, from, to, surface, ground)) return false;
    if (!obstacles.length) return true;
    const start = getEntityAABB(from, shape);
    const end = getEntityAABB(to, shape);
    return !obstacles.some((obstacle) =>
      // A body that moved into the neighbour must still let them step out.
      aabbsOverlap(start, obstacle)
        ? aabbsOverlap(end, obstacle)
        : sweptAabbsOverlap(start, obstacle, to.wx - from.wx, to.wy - from.wy),
    );
  };
}

type Clear = (from: PositionComponent, to: PositionComponent) => boolean;

function clearGroundLeg(
  person: Entity,
  from: PositionComponent,
  to: PositionComponent,
  surface: number,
  ground: WildlifeEnvironment,
): boolean {
  const samples = Math.max(1, Math.ceil(gap(from, to) / (GRID / 2)));
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const at = { wx: from.wx + (to.wx - from.wx) * t, wy: from.wy + (to.wy - from.wy) * t };
    if (
      !ground.canOccupy(person, at) ||
      ground.isWater(at) ||
      Math.abs((ground.surfaceZ?.(at) ?? surface) - surface) > 4
    )
      return false;
  }
  return true;
}

const NEIGHBOURS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Bounded local search, only when a wall or vehicle interrupts the direct walk. */
function detour(from: PositionComponent, target: PositionComponent, clear: Clear) {
  type Node = { at: PositionComponent; cost: number; score: number; first?: PositionComponent };
  const open: Node[] = [{ at: from, cost: 0, score: gap(from, target) }];
  const visited = new Set<string>();
  for (let tested = 0; open.length && tested < 72; tested++) {
    open.sort((a, b) => b.score - a.score);
    const node = open.pop();
    if (!node) break;
    if (node.first && clear(node.at, target)) return node.first;
    for (const [x, y] of NEIGHBOURS) {
      const at = { wx: node.at.wx + x * GRID, wy: node.at.wy + y * GRID };
      const key = `${at.wx},${at.wy}`;
      if (visited.has(key) || gap(at, from) > 120 || !clear(node.at, at)) continue;
      visited.add(key);
      const cost = node.cost + gap(node.at, at);
      open.push({ at, cost, score: cost + gap(at, target), first: node.first ?? at });
    }
  }
  return undefined;
}
