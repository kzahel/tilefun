import { expect, it } from "vitest";
import { Direction, type Entity } from "../entities/Entity.js";
import { createVehicle } from "../traffic/Vehicle.js";
import type { QuestStepView, QuestView } from "./Quest.js";
import { collectWorldQuestHeld } from "./QuestHeld.js";
import { collectWorldQuestEffects, type QuestEffectsNow } from "./QuestWorldEffects.js";

const step = (extra: Partial<QuestStepView>): QuestStepView => ({
  do: "use",
  spot: "place",
  at: { wx: 0, wy: 0 },
  trail: [],
  line: "",
  ...extra,
});
const quest = (extra: Partial<QuestView>): QuestView => ({
  id: "quest:a",
  kind: "delivery",
  offer: "",
  picture: "present",
  progress: 1,
  giver: { wx: 0, wy: 0 },
  steps: [step({})],
  ...extra,
});
const car = (id: number, wx: number, wy: number, wz = 0): Entity => ({
  ...createVehicle("compact-1", wx, wy, Direction.Right),
  id,
  wz,
});
const now = (bursts: QuestEffectsNow["bursts"], calledAgo = Infinity): QuestEffectsNow => ({
  bursts,
  calledAgo: () => calledAgo,
});

it("pops gold stars round a finished spot, shining by themselves, and fades them out", () => {
  const at = { wx: 50, wy: 60 };
  const world = { getHeightAt: () => 1 };
  const early = collectWorldQuestEffects([], [], 1, {
    time: 0,
    now: now([{ at, age: 0.2 }]),
    world,
  });
  expect(early.sparks).toHaveLength(8);
  for (const spark of early.sparks) {
    expect(spark).toMatchObject({ shape: "star", glow: true });
    expect(Math.hypot(spark.wx - 50, spark.wy - 60)).toBeCloseTo(4 + 16 * Math.sqrt(0.2));
    // Over the ground, not at sea level.
    expect(spark.z).toBeGreaterThan(6);
  }
  const late = collectWorldQuestEffects([], [], 1, { time: 0, now: now([{ at, age: 0.9 }]) });
  expect(late.sparks[0]?.alpha).toBeLessThan(early.sparks[0]?.alpha ?? 0);
});

it("sprays a jet from the engine to the bin, then steam over it, lit by the scene", () => {
  const burst = { at: { wx: 100, wy: 0 }, origin: { wx: 0, wy: 0 }, effect: "spray" as const };
  const jetting = collectWorldQuestEffects([], [], 1, {
    time: 0,
    now: now([{ ...burst, age: 0.3 }]),
  });
  const [outer, inner] = jetting.jets;
  expect(outer?.points[0]).toEqual([0, 0, 32]);
  expect(outer?.points.at(-1)).toEqual([100, 0, 19]);
  // Arcing over both ends.
  expect(Math.max(...(outer?.points ?? []).map(([, , z]) => z))).toBeGreaterThan(32);
  expect(inner?.width).toBeLessThan(outer?.width ?? 0);
  expect(jetting.sparks.every(({ shape, glow }) => shape === "puff" && !glow)).toBe(true);
  const after = collectWorldQuestEffects([], [], 1, {
    time: 0,
    now: now([{ ...burst, age: 0.8 }]),
  });
  expect(after.jets).toEqual([]);
});

it("showers starlight up and down from the stargazer's height", () => {
  const { sparks } = collectWorldQuestEffects([], [], 1, {
    time: 0,
    now: now([{ at: { wx: 0, wy: 0 }, age: 0.3, effect: "starlight", height: 28 }]),
  });
  expect(sparks.length).toBeGreaterThan(0);
  expect(sparks.every(({ glow }) => glow)).toBe(true);
  expect(Math.max(...sparks.map(({ z }) => z))).toBeGreaterThan(28);
  expect(new Set(sparks.map(({ side }) => Math.sign(side ?? 0)))).toEqual(new Set([-1, 1]));
});

it("puffs steam from a towed car's bonnet and rings a spotted owl", () => {
  const tow = quest({
    steps: [
      step({
        do: "deliver",
        delivery: {
          vehicle: { at: { wx: 0, wy: 0 } },
          vehiclePicture: "tow-truck",
          load: { id: 7, at: { wx: 0, wy: 0 } },
          tow: { model: "compact-1" },
        },
      }),
    ],
  });
  const owl = quest({
    id: "quest:owl",
    steps: [step({ do: "spot" })],
    pet: { type: "owl", id: 8, at: { wx: 300, wy: 300 } },
  });
  const perched: Entity = { ...car(8, 200, 100, 40) };
  const { sparks } = collectWorldQuestEffects([tow, owl], [car(7, 100, 50, 4), perched], 1, {
    time: 0.2,
  });
  const steam = sparks.filter(({ shape }) => shape === "puff");
  expect(steam).toHaveLength(3);
  // Right-facing car: the bonnet is east of its middle.
  for (const puff of steam) expect([puff.wx, puff.wy]).toEqual([122, 50]);
  expect(Math.min(...steam.map(({ z }) => z))).toBeGreaterThanOrEqual(19);
  const rings = sparks.filter(({ shape }) => shape === "ring");
  expect(rings.length).toBeGreaterThan(0);
  for (const ring of rings) expect(ring).toMatchObject({ wx: 200, wy: 100, z: 48, flat: true });
});

it("lights a glowing pet only at night, with fireflies that scatter once it is called", () => {
  const pet: Entity = { ...car(5, 10, 10), sprite: null };
  const glowing = (stepDo: QuestStepView["do"]) =>
    quest({
      kind: "firefly-pet",
      steps: [step({ do: stepDo })],
      pet: { type: "dog", id: 5, at: { wx: 10, wy: 10 } },
    });
  const lost = glowing("call");
  expect(collectWorldQuestEffects([lost], [pet], 1, { time: 1, night: false }).sparks).toEqual([]);
  const night = collectWorldQuestEffects([lost], [pet], 1, { time: 1, night: true });
  // Halo and collar, then a glow and a mote for each of three fireflies.
  expect(night.sparks).toHaveLength(9);
  expect(night.sparks.every(({ glow }) => glow)).toBe(true);
  const home = glowing("home");
  const scattering = collectWorldQuestEffects([home], [pet], 1, {
    time: 1,
    night: true,
    now: now([], 0.4),
  });
  expect(scattering.sparks).toHaveLength(9);
  const near = (sparks: typeof night.sparks) =>
    Math.max(...sparks.map(({ wx, wy }) => Math.hypot(wx - 10, wy - 10)));
  expect(near(scattering.sparks)).toBeGreaterThan(near(night.sparks));
  const gone = collectWorldQuestEffects([home], [pet], 1, {
    time: 1,
    night: true,
    now: now([], 2),
  });
  expect(gone.sparks).toHaveLength(3);
});

it("carries the dirt in the dump truck's bed while the hole is being filled", () => {
  const truck: Entity = {
    ...createVehicle("dump-truck", 100, 100, Direction.Right),
    id: 4,
    wz: 0,
  };
  const deliver = {
    vehicle: { id: 4, at: { wx: 100, wy: 100 } },
    vehiclePicture: "dump-truck",
  } as const;
  const fill = quest({
    kind: "fill-hole",
    progress: 2,
    steps: [
      step({ bedUse: { action: "load", reach: 40 } }),
      step({ do: "deliver", bedUse: { action: "tip", reach: 40 }, delivery: deliver }),
    ],
  });
  const [load] = collectWorldQuestHeld([fill], [truck], 1);
  expect(load).toMatchObject({ item: "dirt-pile", standing: true, size: 28, wy: 100 });
  // Behind the cab, over the bed's floor.
  expect(load?.wx).toBeLessThan(100);
  expect(load?.z).toBeGreaterThan(0);
  expect(collectWorldQuestHeld([{ ...fill, progress: 1 }], [truck], 1)).toEqual([]);
});
