import { Direction, type Entity, type PositionComponent } from "../entities/Entity.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { vehicleNoseHeading } from "../traffic/Vehicle.js";
import { type QuestStepView, type QuestView, questDone, questStepNow } from "./Quest.js";
import { glowingQuestPet } from "./QuestLights.js";
import { type CollectQuestWorldOptions, terrainZ } from "./QuestWorldItems.js";

/** The pictures a quest effect is made of: a star (outlined in ink), a soft puff of steam,
 * a glow, a twinkling cross, a ring and a plain square (grains, collars). */
export type QuestSparkShape = "star" | "puff" | "glow" | "spark" | "ring" | "square";

/** One piece of a quest effect at its point in the world. */
export interface WorldQuestSpark {
  readonly shape: QuestSparkShape;
  readonly wx: number;
  readonly wy: number;
  readonly z: number;
  /** World pixels along the camera's right: a fan or a cloud the eye sees face on. */
  readonly side?: number;
  /** Full width in world pixels. */
  readonly width: number;
  /** Full height, where it differs from the width. */
  readonly height?: number;
  readonly color: string;
  readonly alpha: number;
  /** A light of its own: drawn after the night tint, as bright as by day. */
  readonly glow?: true;
  /** Lying level, as a ring around something, rather than facing the camera. */
  readonly flat?: true;
}

/** A jet of water along a curve, `width` world pixels across. */
export interface WorldQuestJet {
  readonly points: readonly (readonly [x: number, y: number, z: number])[];
  readonly width: number;
  readonly color: string;
  readonly alpha: number;
}

export interface WorldQuestEffects {
  readonly sparks: readonly WorldQuestSpark[];
  readonly jets: readonly WorldQuestJet[];
}

/** A pop where something has just been done, as play keeps it. */
export interface QuestBurstNow {
  readonly at: PositionComponent;
  /** 0 as it starts, 1 as it ends. */
  readonly age: number;
  readonly effect?: QuestStepView["effect"];
  /** Where a spray or a load of sand comes from. */
  readonly origin?: PositionComponent;
  /** The height it pops at, over the ground's when absent. */
  readonly height?: number;
}

/** What play's presentation keeps of quest effects (`questPlay`). */
export interface QuestEffectsNow {
  readonly bursts: readonly QuestBurstNow[];
  /** Seconds since a glowing pet was called home (Infinity if it was not). */
  readonly calledAgo: (questId: string) => number;
}

/** Fireflies scatter this long after the pet is called. */
export const SCATTER_SECONDS = 0.85;
const POP = 6;
const ORIGIN_HEIGHT = 32;
const STEAM = "#fff9e9";

interface Options extends Pick<CollectQuestWorldOptions, "world"> {
  readonly time: number;
  readonly now?: QuestEffectsNow | undefined;
  /** Glowing pets shine only at night. */
  readonly night?: boolean;
}

/**
 * Quest effects in the world for every 3D camera: pops, sprays and showers
 * where something has just been done, steam from a towed car's bonnet, rings
 * round a spotted owl, and a glowing pet's collar and fireflies.
 */
export function collectWorldQuestEffects(
  quests: readonly QuestView[],
  entities: readonly Entity[],
  alpha: number,
  { time, now, night, world }: Options,
): WorldQuestEffects {
  const sparks: WorldQuestSpark[] = [];
  const jets: WorldQuestJet[] = [];
  const byId = new Map<number, Entity>();
  for (const entity of entities) if (!byId.has(entity.id)) byId.set(entity.id, entity);
  const placed = (id: number | undefined) => {
    const entity = id === undefined ? undefined : byId.get(id);
    if (!entity) return undefined;
    const { wx, wy } = interpolatePosition(entity.position, entity.prevPosition, alpha);
    return { entity, wx, wy, z: interpolateWz(entity, alpha) ?? terrainZ(world, wx, wy) };
  };
  for (const quest of quests) {
    towSteam(sparks, quest, placed, time);
    owlRipples(sparks, quest, placed, time, world);
    if (night) glowPet(sparks, quest, placed, time, now);
  }
  for (const burst of now?.bursts ?? []) pop(sparks, jets, burst, world);
  return { sparks, jets };
}

type Placed = (
  id: number | undefined,
) => { entity: Entity; wx: number; wy: number; z: number } | undefined;

/** Steam follows the physical bonnet, including while the car is on the hook. */
function towSteam(out: WorldQuestSpark[], quest: QuestView, placed: Placed, time: number) {
  if (questDone(quest)) return;
  const delivery = quest.steps[Math.max(0, quest.progress - 1)]?.delivery;
  const car = delivery?.tow && placed(delivery.load?.id);
  if (!car) return;
  const nose = vehicleNoseHeading(car.entity);
  for (let i = 0; i < 3; i++) {
    const age = (time * 0.8 + i / 3) % 1;
    out.push({
      shape: "puff",
      wx: car.wx + 22 * Math.cos(nose),
      wy: car.wy + 22 * Math.sin(nose),
      z: car.z + 15 + age * 23,
      side: (i - 1) * age * 6,
      width: 2 * (2 + age * 5),
      color: STEAM,
      alpha: Math.sin(age * Math.PI) * 0.68,
    });
  }
}

/** Widening rings round the owl point out its crown even with the volume down. */
function owlRipples(
  out: WorldQuestSpark[],
  quest: QuestView,
  placed: Placed,
  time: number,
  world: Options["world"],
) {
  if (questStepNow(quest)?.do !== "spot" || !quest.pet) return;
  const owl = placed(quest.pet.id);
  const { wx, wy } = owl ?? quest.pet.at;
  const z = owl ? owl.z + 8 : terrainZ(world, wx, wy);
  for (const offset of [0, 0.45]) {
    const age = ((time + offset) % 2.6) / 1.65;
    if (age > 1) continue;
    out.push({
      shape: "ring",
      wx,
      wy,
      z,
      width: 2 * (9 + 27 * age),
      color: "#fff0b4",
      alpha: Math.sin(age * Math.PI) * 0.65,
      glow: true,
      flat: true,
    });
  }
}

/** A glowing pet's collar light, with fireflies round it until it is called. */
function glowPet(
  out: WorldQuestSpark[],
  quest: QuestView,
  placed: Placed,
  time: number,
  now: QuestEffectsNow | undefined,
) {
  const pet = placed(glowingQuestPet(quest));
  if (!pet) return;
  const direction = pet.entity.sprite?.direction;
  const wx = pet.wx + (direction === Direction.Left ? -4 : direction === Direction.Right ? 4 : 0);
  const wy = pet.wy + (direction === Direction.Up ? -3 : direction === Direction.Down ? 3 : 0);
  const z = pet.z + 8;
  const light = { wx, wy, z, glow: true } as const;
  out.push(
    { ...light, shape: "glow", width: 15 + Math.sin(time * 3) * 1.4, color: "#ffcf68", alpha: 0.8 },
    { ...light, shape: "square", width: 5, height: 2, color: "#e9a449", alpha: 1 },
    { ...light, shape: "square", z: z - 0.5, width: 2, height: 2.5, color: "#fff1ad", alpha: 1 },
  );
  const called = questStepNow(quest)?.do === "call" ? 0 : (now?.calledAgo(quest.id) ?? Infinity);
  if (called >= SCATTER_SECONDS) return;
  const scatter = called / SCATTER_SECONDS;
  for (let i = 0; i < 3; i++) {
    const phase = time * (0.95 + i * 0.23) + i * ((Math.PI * 2) / 3);
    const radius = 14 + i * 4 + scatter * 20;
    const fly = {
      ...light,
      wx: wx + Math.cos(phase) * radius,
      wy: wy + Math.sin(phase * 1.15) * radius * 0.6,
      z: z + 7 + i * 1.5,
      alpha: (1 - scatter) * (0.72 + 0.27 * Math.sin(time * 6 + i * 1.7)),
    };
    out.push(
      { ...fly, shape: "glow", width: 8, color: "#ffcf68" },
      { ...fly, shape: "square", width: 1.6, color: "#fff4b3" },
    );
  }
}

function pop(
  out: WorldQuestSpark[],
  jets: WorldQuestJet[],
  burst: QuestBurstNow,
  world: Options["world"],
) {
  const { at, age, effect, origin, height } = burst;
  const z = height ?? terrainZ(world, at.wx, at.wy) + POP;
  const from = origin && { ...origin, z: terrainZ(world, origin.wx, origin.wy) + ORIGIN_HEIGHT };
  if (effect === "starlight") starlight(out, at, z, age);
  else if (effect === "spray" && from) spray(out, jets, at, z, from, age);
  else if (effect === "sand") sand(out, at, z, from, age);
  else stars(out, at, z, age);
}

type Lifted = PositionComponent & { readonly z: number };

/** Eight things flung out round a spot, fading as they go. */
function ring(at: PositionComponent, age: number) {
  const reach = 4 + 16 * Math.sqrt(age);
  const alpha = Math.max(0, 1 - age * age);
  return Array.from({ length: 8 }, (_, i) => {
    const turn = (i / 8) * Math.PI * 2 + 0.3;
    return { wx: at.wx + Math.cos(turn) * reach, wy: at.wy + Math.sin(turn) * reach, alpha, i };
  });
}

function stars(out: WorldQuestSpark[], at: PositionComponent, z: number, age: number) {
  for (const { i, ...spot } of ring(at, age))
    out.push({ shape: "star", ...spot, z, width: i % 2 ? 4 : 6, color: "#ffd43b", glow: true });
}

/** Sand poured from its load, then kicked up where it lands. */
function sand(
  out: WorldQuestSpark[],
  at: PositionComponent,
  z: number,
  from: Lifted | undefined,
  age: number,
) {
  const alpha = Math.max(0, 1 - age * age);
  for (let i = 0; from && i < 12; i++) {
    const fall = age * 2 - i * 0.08;
    if (fall < 0 || fall > 1) continue;
    out.push({
      shape: "square",
      wx: from.wx + (at.wx - from.wx) * fall,
      wy: from.wy + (at.wy - from.wy) * fall,
      z: from.z + (z - from.z) * fall * fall,
      side: ((i % 3) - 1) * 3,
      width: 3,
      color: i % 2 ? "#ac7044" : "#cf9e66",
      alpha,
    });
  }
  for (const { i, ...spot } of ring(at, age))
    out.push({
      shape: "square",
      ...spot,
      z: z + Math.sin(age * Math.PI) * 8,
      width: i % 2 ? 2 : 3,
      color: i % 2 ? "#fae2ad" : "#cb9a61",
    });
}

/** A fan of sparks rises from the stargazer, then falls and twinkles out. */
function starlight(out: WorldQuestSpark[], at: PositionComponent, z: number, age: number) {
  for (let i = 0; i < 21; i++) {
    const flight = age - (i % 5) * 0.034;
    if (flight < 0 || flight >= 1) continue;
    const speed = 95 + ((i * 47) % 70);
    const big = i % 3 === 0;
    const spark = {
      wx: at.wx,
      wy: at.wy,
      z: z + speed * flight - 128 * flight * flight,
      side: (((i * 29) % 73) - 36) * flight * 1.7,
      alpha: (1 - flight) * (0.66 + 0.34 * Math.sin(flight * 38 + i)),
      glow: true,
    } as const;
    out.push({
      ...spark,
      shape: "spark",
      width: big ? 5 : 3,
      color: i % 2 ? "#fff6cd" : "#ffd273",
    });
    if (big) out.push({ ...spark, shape: "square", width: 1, color: "#ffffff" });
  }
}

/** A short blue jet from the actual truck, followed by white steam above the lid. */
function spray(
  out: WorldQuestSpark[],
  jets: WorldQuestJet[],
  at: PositionComponent,
  z: number,
  from: Lifted,
  age: number,
) {
  const top = z + 13;
  if (age < 0.65) {
    const control = [(from.wx + at.wx) / 2, (from.wy + at.wy) / 2, Math.max(from.z, top) + 30];
    const points: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const a = (1 - t) * (1 - t),
        b = 2 * (1 - t) * t,
        c = t * t;
      points.push([
        a * from.wx + b * (control[0] ?? 0) + c * at.wx,
        a * from.wy + b * (control[1] ?? 0) + c * at.wy,
        a * from.z + b * (control[2] ?? 0) + c * top,
      ]);
    }
    const alpha = Math.min(1, (0.65 - age) * 6, age * 18);
    jets.push({ points, width: 5, color: "#46abdc", alpha });
    jets.push({ points, width: 2, color: "#d9faff", alpha });
  }
  const alpha = Math.max(0, (1 - age) * Math.min(1, age * 7));
  for (let i = -2; i <= 2; i++)
    out.push({
      shape: "puff",
      wx: at.wx,
      wy: at.wy,
      z: top + 8 + age * 16 - Math.abs(i) * 2,
      side: i * (2 + age * 10),
      width: 2 * (3 + age * 6),
      color: STEAM,
      alpha,
    });
}
