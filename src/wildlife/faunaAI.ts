import type { Entity, PositionComponent } from "../entities/Entity.js";
import { DOMESTIC_HEN, isFarmFowl } from "../farming/FarmFowl.js";
import type { AiPlanningScheduler } from "../server/AiPlanningScheduler.js";
import { lcgNext } from "../shared/Determinism.js";
import { gap } from "../shared/gap.js";
import { dayBirdsRoost } from "./birdSchedule.js";
import { faunaProfile } from "./Fauna.js";
import {
  restoreFaunaPose,
  settleFauna,
  startleFauna,
  syncFaunaWater,
} from "./faunaInteractions.js";
import { solidWithin } from "./SolidNeighbours.js";
import type { WildlifeEnvironment } from "./WildlifeEnvironment.js";

export function updateFaunaAI(
  animal: Entity,
  dt: number,
  environment: WildlifeEnvironment,
  animals: readonly Entity[],
  players: readonly PositionComponent[],
  planning?: AiPlanningScheduler,
): void {
  animal.motionIntent ??= { vx: 0, vy: 0 };
  const ai = animal.fauna,
    p = faunaProfile(animal.type),
    velocity = animal.motionIntent;
  if (!ai || !velocity || !animal.sprite || !p) return;
  if (animal.wanderAI?.state === "ridden") return;
  syncFaunaWater(animal, environment.isWater(animal.position));
  const lurable = isFarmFowl(animal.type) ? environment.lureChicken : undefined;
  if (lurable?.(animal)) return;
  const nearby = lurable
    ? undefined
    : players.find((player) => gap(player, animal.position) < p.alarmDistance);
  const herdAlarm = ai.groupId
    ? animals.find(
        (a) =>
          a !== animal &&
          a.fauna?.groupId === ai.groupId &&
          // Broadcast the visible alert, not an old escape that can restart a recovered peer.
          a.fauna?.state === "startle" &&
          a.fauna.alarmFrom &&
          gap(a.position, animal.position) < ai.radius * 1.5,
      )?.fauna?.alarmFrom
    : undefined;
  if (ai.state !== "recover" && (nearby || herdAlarm))
    startleFauna(animal, nearby ?? herdAlarm ?? animal.position);
  if (handleFaunaWork(animal, dt, environment, planning)) return;
  if (ai.motion) return;
  velocity.vx = velocity.vy = 0;
  ai.timer -= dt;
  if (ai.timer > 0) return;
  const random = () => {
    ai.randomState = lcgNext(ai.randomState);
    return ai.randomState / 4294967296;
  };
  const rest = () => {
    ai.state = "rest";
    delete ai.actionElapsed;
    ai.timer = 2 + random() * 4;
    if (animal.wanderAI) animal.wanderAI.state = "idle";
    restoreFaunaPose(animal);
  };
  if (ai.state === "action" || ai.state === "recover") {
    rest();
    return;
  }
  const escaping = ai.state === "startle";
  if (planning && !planning.claim(animal, escaping)) return;
  if (!escaping && ++ai.activity % 3 === 0 && animal.animalWork?.kind !== "peacock") {
    ai.state = "action";
    ai.actionElapsed = 0;
    const action = p.clips.find((c) => c.name === "action");
    ai.timer = ((action?.count ?? 1) * (action?.frameDuration ?? 100)) / 1000;
    restoreFaunaPose(animal);
    return;
  }
  // Cohesion is only needed for an admitted goal, not rest/committed travel.
  const herd = ai.groupId
    ? animals.filter(
        (a) =>
          a !== animal &&
          a.fauna?.groupId === ai.groupId &&
          gap(a.position, animal.position) < ai.radius * 1.5,
      )
    : [];
  const from = ai.alarmFrom ?? animal.position;
  let target: PositionComponent | undefined,
    best = -Infinity;
  for (let i = 0; i < 24; i++) {
    if (planning && !planning.candidate(animal)) break;
    const away =
      gap(from, animal.position) < 1
        ? random() * Math.PI * 2
        : Math.atan2(animal.position.wy - from.wy, animal.position.wx - from.wx);
    const angle = escaping ? away + (random() - 0.5) * Math.PI : random() * Math.PI * 2;
    const length = p.step * (escaping ? 1.5 : 0.75) + random() * p.step * 0.6;
    const point = {
      wx: animal.position.wx + Math.cos(angle) * length,
      wy: animal.position.wy + Math.sin(angle) * length,
    };
    const gain = gap(point, from) - gap(animal.position, from);
    if (
      gap(point, ai.home) > ai.radius - p.body[0] / 2 ||
      players.some((player) => gap(point, player) < p.alarmDistance) ||
      solidWithin(animals, animal, point, p.body[0] + 6) ||
      (escaping && gain < p.step / 4)
    )
      continue;
    let clear = true;
    const steps = Math.ceil(length / 4);
    if (planning && !planning.path(animal, steps)) continue;
    for (let j = 1; j <= steps; j++) {
      const sample = {
        wx: animal.position.wx + ((point.wx - animal.position.wx) * j) / steps,
        wy: animal.position.wy + ((point.wy - animal.position.wy) * j) / steps,
      };
      if (
        !faunaHabitatAllows(animal, sample, environment) ||
        !environment.canOccupy(animal, sample) ||
        Math.abs((environment.surfaceZ?.(sample) ?? 0) - (animal.wz ?? 0)) > 4
      ) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    const cohesion = herd.length
      ? herd.reduce((sum, a) => sum + gap(point, a.position), 0) / herd.length
      : gap(point, ai.home);
    const score = escaping
      ? gain - gap(point, ai.shelter) * 0.15
      : random() * 12 -
        cohesion * p.cohesion -
        (players[0] ? gap(point, players[0]) * p.interest : 0) +
        (p.habitat === "shore" && environment.isWater(point) !== ai.water ? 24 : 0);
    if (score > best) {
      best = score;
      target = point;
    }
  }
  if (!target) {
    if (escaping) settleFauna(animal);
    else rest();
    return;
  }
  delete ai.actionElapsed;
  ai.target = target;
  ai.state = escaping ? "flee" : "travel";
  ai.motion = {
    elapsed: 0,
    duration: p.hop
      ? p.hop.duration * (escaping ? 0.5 : 1)
      : gap(target, animal.position) / (p.speed * (escaping ? 2 : 1)) + 0.15,
    ...(p.hop ? { startZ: animal.wz ?? 0, endZ: environment.surfaceZ?.(target) ?? 0 } : {}),
    escaping,
  };
  if (animal.wanderAI) animal.wanderAI.state = escaping ? "scared" : "walking";
  restoreFaunaPose(animal);
}

function handleFaunaWork(
  animal: Entity,
  dt: number,
  environment: WildlifeEnvironment,
  planning?: AiPlanningScheduler,
): boolean {
  const ai = animal.fauna;
  if (
    !dayBirdsRoost(environment.hour) ||
    !isFarmFowl(animal.type) ||
    !ai ||
    ai.alarmFrom ||
    ai.state === "recover" ||
    animal.parentId !== undefined ||
    animal.wanderAI?.following ||
    environment.protectsPrey?.(animal)
  )
    return environment.animalWork?.(animal, dt, planning) ?? false;
  if (
    animal.type === DOMESTIC_HEN &&
    environment.nearScatteredCorn?.(animal) &&
    environment.animalWork?.(animal, dt, planning)
  )
    return true;
  const task = animal.animalWork;
  if (task && task.state !== "idle") environment.cancelWork?.(animal);
  if (ai.state !== "rest" || ai.motion) settleFauna(animal);
  return true;
}

/** Check every footprint tile along aquatic paths, including edited shallow/deep edges. */
export function faunaHabitatAllows(
  animal: Entity,
  point: PositionComponent,
  environment: WildlifeEnvironment,
): boolean {
  const p = faunaProfile(animal.type);
  if (!p) return false;
  const bounds = animal.fauna?.habitatBounds;
  if (
    bounds &&
    (point.wx - p.body[0] / 2 < bounds.minX ||
      point.wx + p.body[0] / 2 > bounds.maxX ||
      point.wy - p.body[1] < bounds.minY ||
      point.wy > bounds.maxY)
  )
    return false;
  if (p.habitat === "shore") return true;
  if (p.habitat !== "pond" && p.habitat !== "deep") return !environment.isWater(point);
  const water =
    p.habitat === "deep" ? (environment.isDeepWater ?? environment.isWater) : environment.isWater;
  const left = point.wx - p.body[0] / 2,
    top = point.wy - p.body[1] / 2,
    right = point.wx + p.body[0] / 2 - 0.001,
    bottom = point.wy + p.body[1] / 2 - 0.001;
  for (let ty = Math.floor(top / 16); ty <= Math.floor(bottom / 16); ty++)
    for (let tx = Math.floor(left / 16); tx <= Math.floor(right / 16); tx++)
      if (!water({ wx: tx * 16 + 8, wy: ty * 16 + 8 })) return false;
  return true;
}
