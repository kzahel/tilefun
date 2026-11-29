import { expect, it } from "vitest";
import { aabbsOverlap, getEntityAABB } from "../entities/collision.js";
import { createPerson1 } from "../entities/Person.js";
import { gap } from "../shared/gap.js";
import { required } from "../shared/required.js";
import { createVehicle } from "../traffic/Vehicle.js";
import { type EscortWalk, escortWalk } from "./QuestEscortWalk.js";

it("walks around a parked car instead of pushing into it while the lantern stays close", () => {
  const person = createPerson1(0, 0);
  const leader = { ...createPerson1(108, 0), type: "player" };
  const car = createVehicle("compact-1", 54, 0);
  const blocked = getEntityAABB(car.position, required(car.collider));
  const shape = required(person.collider);
  const ground = { canOccupy: () => true, isWater: () => false };
  const walk: EscortWalk = {};
  const dt = 1 / 60;
  let steppedAround = false;
  for (let i = 0; i < 240; i++) {
    escortWalk(person, leader, undefined, dt, walk, [person, car, leader], ground);
    const motion = required(person.motionIntent);
    person.position.wx += motion.vx * dt;
    person.position.wy += motion.vy * dt;
    expect(aabbsOverlap(getEntityAABB(person.position, shape), blocked)).toBe(false);
    steppedAround ||= Math.abs(person.position.wy) > 20;
  }
  expect(steppedAround).toBe(true);
  expect(gap(person.position, leader.position)).toBeLessThan(25);
});
