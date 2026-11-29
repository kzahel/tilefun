import { describe, expect, it } from "vitest";
import type { Prop } from "../../entities/Prop.js";
import {
  BOOM_HIDES_BODY,
  CameraBoom,
  clearBoom,
  easeBoom,
  orbitEye,
  THIRD_PERSON_DISTANCE,
  THIRD_PERSON_TILT,
} from "./CameraBoom.js";
import { NORTH_YAW } from "./FirstPersonCamera.js";

const flat = { getHeightAt: () => 0 };
const pivot = { x: 100, y: 200, z: 22 };
/** Facing north with a level orbit: the camera is due south of the pivot. */
const level = { yaw: NORTH_YAW, pitch: THIRD_PERSON_TILT };

function solid(wx: number, wy: number, width: number, height: number, zHeight?: number): Prop {
  return {
    id: 1,
    type: "wall",
    position: { wx, wy },
    sprite: { sheetKey: "", frameCol: 0, frameRow: 0, spriteWidth: 0, spriteHeight: 0 },
    collider: { offsetX: 0, offsetY: 0, width, height, ...(zHeight !== undefined && { zHeight }) },
    walls: null,
    isProp: true,
  };
}

describe("third-person camera boom", () => {
  it("puts the eye behind and above the player, looking down at it", () => {
    const eye = orbitEye(pivot, { yaw: NORTH_YAW, pitch: 0 }, THIRD_PERSON_DISTANCE);
    expect(eye.x).toBeCloseTo(100);
    expect(eye.y).toBeGreaterThan(200); // south of a player who faces north
    expect(eye.z).toBeGreaterThan(pivot.z);
    expect(eye.pitch).toBeCloseTo(-THIRD_PERSON_TILT);
    // The pivot is on the eye's line of sight, at the boom's length.
    expect(Math.hypot(eye.x - pivot.x, eye.y - pivot.y, eye.z - pivot.z)).toBeCloseTo(
      THIRD_PERSON_DISTANCE,
    );
  });

  it("stops at the last clear point before an obstruction", () => {
    expect(clearBoom(pivot, level, 72, () => false)).toBe(72);
    const reach = clearBoom(pivot, level, 72, (_x, y) => y > 230);
    expect(reach).toBeLessThanOrEqual(30);
    expect(reach).toBeGreaterThan(24);
    expect(clearBoom(pivot, level, 72, () => true)).toBe(0);
  });

  it("shortens at once and lets out over time", () => {
    expect(easeBoom(72, 20, 0.016)).toBe(20);
    const out = easeBoom(20, 72, 0.1);
    expect(out).toBeGreaterThan(20);
    expect(out).toBeLessThan(72);
    expect(easeBoom(undefined, 72, 0)).toBe(72);
  });

  it("is shortened by a wall behind the player, and let out when it has gone", () => {
    const boom = new CameraBoom();
    expect(boom.reach(flat, [], pivot, level, 0)).toBe(THIRD_PERSON_DISTANCE);
    // A wall whose north face is 30 px south of the player.
    const wall = [solid(100, 250, 200, 20)];
    const blocked = boom.reach(flat, wall, pivot, level, 0.016);
    expect(blocked).toBeLessThan(30);
    expect(blocked).toBeGreaterThan(BOOM_HIDES_BODY);
    const freed = boom.reach(flat, [], pivot, level, 0.032);
    expect(freed).toBeGreaterThan(blocked);
    expect(freed).toBeLessThan(THIRD_PERSON_DISTANCE);
    // A long gap between frames (a pause) counts as one slow frame.
    expect(boom.reach(flat, [], pivot, level, 5)).toBeLessThan(THIRD_PERSON_DISTANCE);
    for (let i = 1; i <= 4; i++) boom.reach(flat, [], pivot, level, 5 + i * 0.1);
    expect(boom.reach(flat, [], pivot, level, 5.5)).toBe(THIRD_PERSON_DISTANCE);
  });

  it("passes over low solids and ignores posts and trunks", () => {
    const boom = new CameraBoom();
    // A fence lower than the camera, and a tree trunk of unlimited height.
    expect(boom.reach(flat, [solid(100, 250, 200, 20, 12)], pivot, level, 0)).toBe(
      THIRD_PERSON_DISTANCE,
    );
    expect(new CameraBoom().reach(flat, [solid(100, 240, 12, 8)], pivot, level, 0)).toBe(
      THIRD_PERSON_DISTANCE,
    );
  });

  it("stays above the ground when the seat looks up, and out of raised ground", () => {
    // Looking up: the camera drops toward the ground behind the player.
    const up = new CameraBoom().reach(flat, [], pivot, { yaw: NORTH_YAW, pitch: 0.9 }, 0);
    expect(up).toBeLessThan(THIRD_PERSON_DISTANCE);
    expect(orbitEye(pivot, { yaw: NORTH_YAW, pitch: 0.9 }, up).z).toBeGreaterThanOrEqual(3);
    // A cliff three levels high (24 px) from tile row 14 south (y ≥ 224).
    const cliff = { getHeightAt: (_tx: number, ty: number) => (ty >= 14 ? 3 : 0) };
    const reach = new CameraBoom().reach(cliff, [], pivot, level, 0);
    expect(reach).toBeLessThan(24);
  });
});
