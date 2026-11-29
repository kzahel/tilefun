import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import type { WorldQuestGate, WorldQuestPaint } from "../../quests/QuestGroundPaint.js";
import { FirstPersonQuestPaint, TOP_DOWN_VIEWER, writeRibbon } from "./FirstPersonQuestPaint.js";

function stubCanvas() {
  const noop = () => {};
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: () => noop,
    set: () => true,
  });
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const meshes = (root: THREE.Object3D) =>
  (root.children[0]?.children ?? []).filter(
    (child): child is THREE.Mesh => child instanceof THREE.Mesh && child.visible,
  );
const corners = (mesh: THREE.Mesh) => {
  const p = mesh.geometry.getAttribute("position");
  return [0, 1, 2, 3].map((i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
};

const line: WorldQuestGate = {
  wx: 100,
  wy: 0,
  z: 8,
  forward: [0, 1],
  halfWidth: 20,
  airborne: false,
  minHeight: 0,
  next: false,
};

it("lays squares and crossing lines flat on the ground, lit, under what stands on them", () => {
  stubCanvas();
  const root = new THREE.Group();
  const shaded: THREE.Material[] = [];
  const paint = new FirstPersonQuestPaint(root, (m) => {
    shaded.push(m);
    return m;
  });
  const frame: WorldQuestPaint = {
    squares: [{ wx: 10, wy: 20, z: 4, half: 12, alpha: 0.95 }],
    gates: [line],
  };
  paint.update(frame, 0, TOP_DOWN_VIEWER);
  expect(paint.quadCount).toBe(2);
  const [square, crossing] = meshes(root);
  if (!square || !crossing) throw new Error("no quads");
  expect(shaded).toContain(square.material);
  for (const [x, y, z] of corners(square)) {
    expect(Math.abs(x - 10)).toBe(14);
    expect(Math.abs(y - 20)).toBe(14);
    expect(z).toBe(4);
  }
  // The strip runs across the road (east-west for a southbound gate), 14 deep along it.
  const xs = corners(crossing).map(([x]) => x);
  const ys = corners(crossing).map(([, y]) => y);
  expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(44);
  expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(14);
  const material = crossing.material as THREE.MeshBasicMaterial;
  expect([material.depthTest, material.depthWrite, material.opacity]).toEqual([true, false, 0.3]);
  expect(crossing.renderOrder).toBeLessThan(0);
});

it("points the way through the next gate, pulsing, and raises an arch over a jump", () => {
  stubCanvas();
  const root = new THREE.Group();
  const paint = new FirstPersonQuestPaint(root);
  const jump: WorldQuestGate = { ...line, airborne: true, minHeight: 80, next: true };
  paint.update({ squares: [], gates: [{ ...line, next: true }, jump] }, 0.3, {
    x: 100,
    y: -200,
    z: 20,
  });
  // A line and its arrow, then the jump's arrow (at the height it must clear).
  expect([paint.quadCount, paint.archCount]).toEqual([3, 1]);
  const visible = meshes(root);
  const [, arrow, jumpArrow] = visible.filter((mesh) => mesh.geometry.getAttribute("uv"));
  expect(corners(arrow as THREE.Mesh).every(([, y]) => y < 0)).toBe(true);
  expect(corners(jumpArrow as THREE.Mesh).every(([, , z]) => z === 80)).toBe(true);
  const strokes = visible.filter((mesh) => !mesh.geometry.getAttribute("uv"));
  expect(strokes).toHaveLength(3);
  const zs = Array.from(strokes[1]?.geometry.getAttribute("position").array ?? []).filter(
    (_, i) => i % 3 === 2,
  );
  expect(Math.min(...zs)).toBeCloseTo(8, 0);
  // Over the height the jump must clear, so the car flies through it.
  expect(Math.max(...zs)).toBeGreaterThan(80 + 28);

  paint.update(undefined, 0, TOP_DOWN_VIEWER);
  expect(meshes(root)).toHaveLength(0);
});

it("turns a ribbon's width across the line of sight", () => {
  const out = new Float32Array(12);
  // A post straight up, seen from the south at eye height: its width runs east-west.
  writeRibbon(
    out,
    [
      [0, 0, 0],
      [0, 0, 10],
    ],
    2,
    { x: 0, y: 50, z: 5 },
  );
  expect(Math.abs(out[0] ?? 0)).toBeCloseTo(2);
  expect(Math.abs(out[1] ?? 0)).toBeCloseTo(0);
});
