import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { AiPlanningScheduler } from "../server/AiPlanningScheduler.js";
import { lcgNext } from "../shared/Determinism.js";
import { gap } from "../shared/gap.js";
import { dayBirdsRoost } from "./birdSchedule.js";
import type { RobinBehavior, RobinPerch } from "./Robin.js";
import type { RobinWorkBudget } from "./RobinWorkBudget.js";
import { restoreRobinPose, robinMotionZ, settleRobin, startleRobin } from "./robinInteractions.js";
import { solidWithin } from "./SolidNeighbours.js";
import type { WildlifeBody, WildlifeEnvironment } from "./WildlifeEnvironment.js";

export function updateRobinAI(
  bird: Entity,
  dt: number,
  environment: WildlifeEnvironment,
  animals: readonly Entity[],
  players: readonly PositionComponent[],
  budget?: RobinWorkBudget,
  planning?: AiPlanningScheduler,
): void {
  bird.motionIntent ??= { vx: 0, vy: 0 };
  const ai = bird.robin,
    velocity = bird.motionIntent;
  if (!ai || !velocity || !bird.sprite) return;
  const random = () => {
    ai.randomState = lcgNext(ai.randomState);
    return ai.randomState / 4294967296;
  };
  if (ai.motion) return;
  const roosting = dayBirdsRoost(environment.hour);
  if (roosting && !ai.alarmFrom) {
    roostRobin(bird, ai, environment, animals, budget, planning, random);
    return;
  }
  if (ai.state === "roost" || ai.state === "wake") {
    wakeRobin(bird, ai, dt, environment.hour);
    return;
  }
  if (!roosting && environment.animalWork?.(bird, dt, planning)) return;
  const mayStartle = !roosting && players.some((p) => gap(p, bird.position) < 26);
  // Current crowns matter for decisions and the smaller perched alarm radius.
  // A distant player cannot alarm either pose, so idle waits need no prop query.
  if (ai.timer > dt && (ai.state === "recover" || !mayStartle)) {
    velocity.vx = velocity.vy = 0;
    ai.timer -= dt;
    return;
  }
  let perches: readonly RobinPerch[] = [];
  let perched = false;
  const sensePerches = () => {
    perches = environment.perches?.(ai.home, ai.radius) ?? [];
    perched = perches.some((p) => atPerch(bird, p));
  };
  if (mayStartle) {
    // Current crowns determine the immediate perched alarm radius.
    sensePerches();
    const nearby = players.find((p) => gap(p, bird.position) < (perched ? 12 : 26));
    if (nearby && ai.state !== "recover") startleRobin(bird, nearby);
  }
  velocity.vx = velocity.vy = 0;
  ai.timer -= dt;
  if (ai.timer > 0) return;
  const escaping = ai.state === "startle";
  const rest = () => {
    ai.state = perched ? "perch" : "rest";
    ai.timer = 1.8 + random() * 3.2;
    if (bird.wanderAI) bird.wanderAI.state = "idle";
    restoreRobinPose(bird);
  };
  if (ai.state === "recover" || ai.state === "action") {
    if (!mayStartle) sensePerches();
    rest();
    return;
  }
  // Wait fairly for planning admission, without consuming activity or RNG.
  if (!planning && budget && (budget.starts <= 0 || budget.candidates <= 0 || budget.samples <= 0))
    return;
  if (planning && !planning.claim(bird, escaping)) return;
  if (!mayStartle) sensePerches();
  if (!escaping) {
    ai.activity++;
    if (ai.activity % 3 === 0) {
      ai.state = "action";
      ai.timer = 0.72;
      restoreRobinPose(bird);
      return;
    }
  }
  const flying = escaping || perched || ai.activity % 2 === 0;
  if (budget && !planning) budget.starts--;
  const near = players.some((p) => gap(p, bird.position) < 192);
  let candidatesLeft = budget ? (near ? 8 : 4) : Infinity;
  let samplesLeft = budget ? (near ? 64 : 32) : Infinity;
  const from = ai.alarmFrom ?? bird.position;
  let target: RobinPerch | undefined,
    best = -Infinity;
  // Chunk queries include crowns outside the home radius. Do not let that
  // stable, unreachable prefix consume every bounded search's candidate quota.
  const candidates: RobinPerch[] =
    flying && !perched
      ? budget
        ? perches.filter((p) => gap(p, ai.home) <= ai.radius - 8 && gap(p, bird.position) >= 10)
        : [...perches]
      : [];
  // Borrowed only for synchronous queries; never write trial heights to the actor.
  const body: WildlifeBody = { collider: bird.collider, wz: bird.wz ?? 0 };
  for (let i = 0; i < 24; i++) {
    const away =
      gap(from, bird.position) < 1
        ? random() * Math.PI * 2
        : Math.atan2(bird.position.wy - from.wy, bird.position.wx - from.wx);
    const angle = escaping ? away + (random() - 0.5) * Math.PI : random() * Math.PI * 2;
    const length = flying ? 40 + random() * 40 : 12 + random() * 12;
    const p = {
      wx: bird.position.wx + Math.cos(angle) * length,
      wy: bird.position.wy + Math.sin(angle) * length,
    };
    candidates.push({ ...p, z: environment.surfaceZ?.(p) ?? 0 });
  }
  for (const p of candidates) {
    if (budget && (candidatesLeft-- <= 0 || budget.candidates <= 0 || budget.samples <= 0)) break;
    if (budget) budget.candidates--;
    const length = gap(p, bird.position),
      gain = gap(p, from) - gap(bird.position, from);
    if (
      length < 10 ||
      gap(p, ai.home) > ai.radius - 8 ||
      environment.isWater(p) ||
      players.some((player) => gap(p, player) < 22) ||
      solidWithin(animals, bird, p, 12, (a) => Math.abs((a.wz ?? 0) - p.z) < 10) ||
      (escaping && gain < 10)
    )
      continue;
    const limit = budget ? Math.min(samplesLeft, budget.samples) : Infinity;
    const route = checkRobinRoute(bird, p, body, environment, flying, limit);
    if (budget) {
      budget.samples -= route.samples;
      samplesLeft -= route.samples;
    }
    if (!route.clear) continue;
    const score = escaping ? gain + (p.z > 4 ? 12 : 0) : p.z > 4 ? 2 + random() : random();
    if (score > best) {
      best = score;
      target = p;
    }
  }
  if (!target) {
    if (escaping) settleRobin(bird, bird.wz ?? 0);
    else rest();
    return;
  }
  launchRobin(bird, ai, target, flying, escaping);
}

function atPerch(bird: Entity, perch: RobinPerch): boolean {
  return gap(perch, bird.position) < 2 && Math.abs(perch.z - (bird.wz ?? 0)) < 1;
}

function roostRobin(
  bird: Entity,
  ai: RobinBehavior,
  environment: WildlifeEnvironment,
  animals: readonly Entity[],
  budget: RobinWorkBudget | undefined,
  planning: AiPlanningScheduler | undefined,
  random: () => number,
): void {
  if (ai.state === "roost") return;
  const task = bird.animalWork;
  const working = task && task.state !== "idle";
  if (working) environment.cancelWork?.(bird);
  if (ai.state !== "rest" || working) {
    settleRobin(bird, bird.wz ?? 0);
    // Remain available for a planning start even if the perch search is deferred.
    ai.state = "rest";
  }
  if (planning && !planning.claim(bird, false)) return;
  if (budget && !planning && (budget.starts <= 0 || budget.candidates <= 0 || budget.samples <= 0))
    return;
  if (budget && !planning) budget.starts--;
  ai.state = "roost";
  ai.timer = 0.75 + 6 * random();
  const perch = findRobinRoost(bird, ai, environment, animals, budget);
  if (perch) launchRobin(bird, ai, perch, true, false, true);
}

function findRobinRoost(
  bird: Entity,
  ai: RobinBehavior,
  environment: WildlifeEnvironment,
  animals: readonly Entity[],
  budget: RobinWorkBudget | undefined,
): RobinPerch | undefined {
  const body: WildlifeBody = { collider: bird.collider, wz: bird.wz ?? 0 };
  const perches = environment.perches?.(ai.home, ai.radius) ?? [];
  if (perches.some((p) => atPerch(bird, p))) return;
  const candidates = perches
    .filter((p) => gap(p, ai.home) <= ai.radius - 8 && gap(p, bird.position) <= 144)
    .sort((a, b) => gap(a, bird.position) - gap(b, bird.position))
    .slice(0, 4);
  for (const p of candidates) {
    if (budget && budget.candidates <= 0) break;
    if (budget) budget.candidates--;
    if (
      environment.isWater(p) ||
      solidWithin(animals, bird, p, 12, (a) => Math.abs((a.wz ?? 0) - p.z) < 10) ||
      animals.some((a) => a.robin?.motion?.roosting && gap(a.robin.target, p) < 12)
    )
      continue;
    const route = checkRobinRoute(bird, p, body, environment, true, budget?.samples ?? Infinity);
    if (budget) budget.samples -= route.samples;
    if (route.clear) return p;
  }
  return undefined;
}

function wakeRobin(bird: Entity, ai: RobinBehavior, dt: number, hour: number | undefined): void {
  if (hour === undefined || hour >= 7) {
    settleRobin(bird, bird.wz ?? 0);
    return;
  }
  ai.timer -= dt;
  if (ai.timer > 0) return;
  if (ai.state === "wake") {
    settleRobin(bird, bird.wz ?? 0);
    return;
  }
  ai.state = "wake";
  ai.timer = 0.72;
  restoreRobinPose(bird);
}

function launchRobin(
  bird: Entity,
  ai: RobinBehavior,
  target: RobinPerch,
  flying: boolean,
  escaping: boolean,
  roosting?: true,
) {
  ai.target = target;
  ai.state = flying ? "flight" : "hop";
  ai.motion = {
    elapsed: 0,
    duration: flying ? 1.6 : 0.96,
    startZ: bird.wz ?? 0,
    endZ: target.z,
    escaping,
    ...(roosting && { roosting }),
  };
  if (bird.wanderAI) bird.wanderAI.state = escaping ? "scared" : "walking";
  restoreRobinPose(bird);
}

function checkRobinRoute(
  bird: Entity,
  to: RobinPerch,
  body: WildlifeBody,
  environment: WildlifeEnvironment,
  flying: boolean,
  limit: number,
): { clear: boolean; samples: number } {
  const startZ = bird.wz ?? 0;
  const steps = Math.max(1, Math.ceil(gap(to, bird.position) / 3));
  // Reserve the whole route and its endpoint before probing it.
  if (steps + 1 > limit) return { clear: false, samples: 0 };
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const point = {
      wx: bird.position.wx + (to.wx - bird.position.wx) * t,
      wy: bird.position.wy + (to.wy - bird.position.wy) * t,
    };
    body.wz = robinMotionZ(flying ? "flight" : "hop", startZ, to.z, t);
    if (
      environment.isWater(point) ||
      !environment.canOccupy(body, point) ||
      (!flying && Math.abs((environment.surfaceZ?.(point) ?? 0) - startZ) > 4)
    )
      return { clear: false, samples: i };
  }
  body.wz = to.z;
  return { clear: environment.canOccupy(body, to), samples: steps + 1 };
}
