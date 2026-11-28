import { expect, it, vi } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { createProp } from "../entities/PropFactories.js";
import { createFauna } from "./Fauna.js";
import { startleFauna } from "./faunaInteractions.js";
import { tendQuestPet } from "./PetLead.js";
import { climbTrees } from "./TreeClimbing.js";
import type { WildlifeEnvironment } from "./WildlifeEnvironment.js";

const DT = 1 / 60;
const OAK = { wx: 200, wy: 100 };
const [tree] = climbTrees([createProp("prop-oak-tree", OAK.wx, OAK.wy)], () => 0);
const environment = (trees = tree ? [tree] : []): WildlifeEnvironment => ({
  canOccupy: () => true,
  isWater: () => false,
  climbTrees: () => trees,
});

/** One decision, then the body moved as the shared step would move it. */
function tick(pet: Entity, down: boolean, landed: () => void, env = environment()) {
  const owned = tendQuestPet(
    { part: "treed", tree: OAK, down },
    pet,
    [],
    env,
    () => {},
    landed,
    DT,
  );
  const intent = pet.motionIntent;
  if (intent) {
    pet.position.wx += intent.vx * DT;
    pet.position.wy += intent.vy * DT;
    if (intent.altitude !== undefined) pet.wz = intent.altitude;
  }
  return owned;
}

it("a treed pet sits on the crown, unafraid, until it may come down the ladder's side", () => {
  if (!tree) throw new Error("An oak has a crown to sit on");
  const pet: Entity = { ...createFauna("cat", 150, 140), id: 2 };
  const landed = vi.fn();
  expect(tick(pet, false, landed)).toBe(true);
  expect(pet.position).toEqual({ wx: tree.wx, wy: tree.wy });
  expect(pet.wz).toBe(tree.z);
  expect(tree.z).toBeGreaterThan(20);
  // A scare does not move it, and it stays where it was put.
  startleFauna(pet, { wx: 190, wy: 100 });
  for (let i = 0; i < 120; i++) tick(pet, false, landed);
  expect(pet.fauna?.state).toBe("rest");
  expect(pet.position).toEqual({ wx: tree.wx, wy: tree.wy });
  expect(landed).not.toHaveBeenCalled();

  // Down: out over the east edge, then lower, never back up.
  let highest = pet.wz ?? 0;
  for (let i = 0; i < 600 && !landed.mock.calls.length; i++) {
    tick(pet, true, landed);
    expect(pet.wz).toBeLessThanOrEqual(highest + 2.01);
    highest = Math.min(highest, pet.wz ?? 0);
  }
  expect(landed).toHaveBeenCalledOnce();
  expect(pet.wz).toBeCloseTo(tree.ground, 0);
  expect(pet.position.wx).toBeGreaterThan(OAK.wx + 8);
  expect(pet.motionIntent?.altitude).toBeUndefined();
});

it("a tree that is gone leaves the pet to its ordinary life, and counts as landed", () => {
  const pet: Entity = { ...createFauna("cat", 150, 140), id: 2 };
  const landed = vi.fn();
  expect(tick(pet, false, landed, environment([]))).toBe(false);
  expect(pet.position).toEqual({ wx: 150, wy: 140 });
  expect(landed).not.toHaveBeenCalled();
  expect(tick(pet, true, landed, environment([]))).toBe(false);
  expect(landed).toHaveBeenCalledOnce();
});
