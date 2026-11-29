import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Direction } from "../../entities/Entity.js";
import {
  angleDelta,
  apparentDirection,
  cameraRelativeMovement,
  cameraRight,
  chaseEye,
  FIRST_PERSON_FOV,
  lookDirection,
  NORTH_YAW,
  projectFromEye,
} from "./FirstPersonCamera.js";

const close = (actual: { dx: number; dy: number }, dx: number, dy: number) => {
  expect(actual.dx).toBeCloseTo(dx, 9);
  expect(actual.dy).toBeCloseTo(dy, 9);
};

describe("camera-relative movement", () => {
  it("is the identity when facing north, matching the fixed view", () => {
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [-0.6, 0.8],
    ] as const)
      close(cameraRelativeMovement(dx, dy, NORTH_YAW), dx, dy);
  });

  it("sends forward along the heading and right to its clockwise side", () => {
    close(cameraRelativeMovement(0, -1, 0), 1, 0); // facing east, forward → east
    close(cameraRelativeMovement(1, 0, 0), 0, 1); // facing east, right → south
    close(cameraRelativeMovement(0, -1, Math.PI / 2), 0, 1); // facing south, forward → south
    close(cameraRelativeMovement(0, 1, Math.PI), 1, 0); // facing west, back → east
  });

  it("preserves analog magnitude for every heading", () => {
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += 0.37) {
      const turned = cameraRelativeMovement(0.3, -0.4, yaw);
      expect(Math.hypot(turned.dx, turned.dy)).toBeCloseTo(0.5, 9);
    }
  });
});

describe("look vectors", () => {
  it("agree with movement axes and the camera right vector", () => {
    const dir = lookDirection(0.7, 0);
    const forward = cameraRelativeMovement(0, -1, 0.7);
    expect(dir.x).toBeCloseTo(forward.dx, 9);
    expect(dir.y).toBeCloseTo(forward.dy, 9);
    const right = cameraRight(0.7);
    const strafe = cameraRelativeMovement(1, 0, 0.7);
    expect(right.x).toBeCloseTo(strafe.dx, 9);
    expect(right.y).toBeCloseTo(strafe.dy, 9);
    expect(lookDirection(0, Math.PI / 4).z).toBeCloseTo(Math.SQRT1_2, 9);
  });

  it("wraps signed turns into (-π, π]", () => {
    expect(angleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(-0.2, 9);
    expect(angleDelta(0.25, 0.1)).toBeCloseTo(0.15, 9);
  });

  it("places the chase camera behind and above its target", () => {
    const eye = chaseEye({ x: 100, y: 100, z: 10 }, { yaw: 0, pitch: 0 }, 96, 28);
    expect(eye.x).toBeLessThan(100);
    expect(eye.y).toBeCloseTo(100, 9);
    expect(eye.z).toBeGreaterThan(38);
    expect(eye.pitch).toBeLessThan(0);
  });
});

describe("Doom-style sprite rows", () => {
  it("keeps the authored row when looking north, like the fixed view", () => {
    for (const facing of [Direction.Down, Direction.Up, Direction.Left, Direction.Right])
      expect(apparentDirection(facing, NORTH_YAW)).toBe(facing);
  });

  it("shows the side that faces the viewer", () => {
    // Looking east at an actor facing east: its back.
    expect(apparentDirection(Direction.Right, 0)).toBe(Direction.Up);
    // Looking east at an actor facing west: its front.
    expect(apparentDirection(Direction.Left, 0)).toBe(Direction.Down);
    // Looking east at an actor facing south: it faces the viewer's right.
    expect(apparentDirection(Direction.Down, 0)).toBe(Direction.Right);
    // Looking south at an actor facing north: its front.
    expect(apparentDirection(Direction.Up, Math.PI / 2)).toBe(Direction.Down);
  });
});

describe("projectFromEye", () => {
  it("matches the eye camera ViewCameras draws through, including pitch", () => {
    const eye = { x: 100, y: 40, z: 30, yaw: 0.9, pitch: -0.35 };
    const [width, height] = [800, 500];
    const camera = new THREE.PerspectiveCamera(FIRST_PERSON_FOV, width / height, 2, 4000);
    camera.up.set(0, 0, 1);
    const dir = lookDirection(eye.yaw, eye.pitch);
    camera.position.set(eye.x, -eye.y, eye.z);
    camera.lookAt(eye.x + dir.x, -(eye.y + dir.y), eye.z + dir.z);
    camera.updateMatrixWorld();
    for (const [x, y, z] of [
      [180, 120, 0],
      [160, 70, 50],
      [130, 140, 12],
    ] as const) {
      const ndc = new THREE.Vector3(x, -y, z).project(camera);
      const got = projectFromEye(eye, width, height, x, y, z);
      expect(got.behind).toBe(false);
      expect(got.sx).toBeCloseTo(((ndc.x + 1) / 2) * width, 6);
      expect(got.sy).toBeCloseTo(((1 - ndc.y) / 2) * height, 6);
    }
  });

  it("sends a point behind the eye off the bottom, toward the side to turn", () => {
    const eye = { x: 0, y: 0, z: 20, yaw: NORTH_YAW, pitch: 0 };
    const right = projectFromEye(eye, 800, 600, 30, 100, 20);
    expect(right.behind).toBe(true);
    expect(right.sy).toBeGreaterThan(600);
    expect(right.sx).toBeGreaterThan(400);
    expect(projectFromEye(eye, 800, 600, -30, 100, 20).sx).toBeLessThan(400);
  });
});
