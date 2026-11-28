import { describe, expect, it } from "vitest";
import { atDoorThreshold, DoorApproach, doorwayReached, towardDoor } from "./DoorTraversal.js";

describe("deliberate door approaches", () => {
  it("requires entering the narrow threshold in the correct direction", () => {
    const door = { wx: 100, wy: 200 };
    expect(atDoorThreshold({ wx: 100, wy: 210 }, door, true)).toBe(true);
    expect(atDoorThreshold({ wx: 112, wy: 210 }, door, true)).toBe(true);
    expect(atDoorThreshold({ wx: 113, wy: 210 }, door, true)).toBe(false);
    expect(atDoorThreshold({ wx: 100, wy: 220 }, door, true)).toBe(false);
    expect(atDoorThreshold({ wx: 100, wy: 220 }, door, true, 16)).toBe(true);
    expect(atDoorThreshold({ wx: 113, wy: 220 }, door, true, 16)).toBe(false);
    expect(towardDoor(1, 0, true)).toBe(false);
    expect(towardDoor(1, -0.7, true)).toBe(false);
    expect(towardDoor(0, 1, true)).toBe(false);
    expect(towardDoor(0, -1, true)).toBe(true);
    expect(towardDoor(0.7, -0.7, true)).toBe(true);
    expect(towardDoor(0.05, -0.3, true)).toBe(true);
    expect(towardDoor(0, -0.1, true)).toBe(false);
    expect(towardDoor(0, 1, false)).toBe(true);
  });
  it("waits for a grounded authority within one tile along the approach", () => {
    const door = { wx: 100, wy: 200 };
    const at = (wx: number, wy: number, wz = 0) => ({
      playerEntity: { position: { wx: 100, wy: 205 } },
      serverPlayerPosition: { wx, wy, wz },
    });
    expect(doorwayReached({ playerEntity: { position: { wx: 100, wy: 205 } } }, door, true)).toBe(
      true,
    );
    expect(doorwayReached(at(100, 228), door, true)).toBe(true);
    expect(doorwayReached(at(100, 247), door, true)).toBe(false);
    expect(doorwayReached(at(113, 228), door, true)).toBe(false);
    expect(doorwayReached(at(100, 228, 4), door, true)).toBe(false);
  });
  it("does not enter on spawn or reload, and re-arms only after leaving the doorway", () => {
    const approach = new DoorApproach();
    const a = { key: "a", reached: true };
    for (let i = 0; i < 10; i++) expect(approach.update(["a"], a, true, 0.05)).toBe(false);
    approach.update([], null, false, 0.05);
    expect(approach.update(["a"], a, true, 0.05)).toBe(false);
    expect(approach.update(["a"], a, true, 0.05)).toBe(true);
    expect(approach.update(["a"], a, true, 0.05)).toBe(false);
    approach.reset();
    expect(approach.update(["b"], { key: "b", reached: true }, true, 0.05)).toBe(false);
  });
  it("resets intent when passing sideways, changing doors or releasing movement", () => {
    const approach = new DoorApproach();
    const a = { key: "a", reached: true };
    const b = { key: "b", reached: true };
    approach.update([], { ...a, reached: false }, true, 0.05);
    expect(approach.update(["a"], a, false, 0.05)).toBe(false);
    expect(approach.update(["a"], a, true, 0.05)).toBe(false);
    expect(approach.update(["a", "b"], b, true, 0.05)).toBe(false);
    expect(approach.update(["a", "b"], b, true, 0.05)).toBe(true);
  });
});
