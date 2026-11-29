import * as THREE from "three";
import { expect, it } from "vitest";
import type { WorldQuestEffects } from "../../quests/QuestWorldEffects.js";
import { FirstPersonQuestEffects } from "./FirstPersonQuestEffects.js";
import { TOP_DOWN_VIEWER } from "./FirstPersonQuestPaint.js";

const visibleMesh = (root: THREE.Object3D) =>
  root.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh);
const corners = (mesh: THREE.Mesh) => {
  const p = mesh.geometry.getAttribute("position");
  return [0, 1, 2, 3].map((i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
};

it("keeps lit effects in the scene and glowing ones for after the night tint", () => {
  const root = new THREE.Group();
  const shaded: THREE.Material[] = [];
  const effects = new FirstPersonQuestEffects(root, (m) => {
    shaded.push(m);
    return m;
  });
  const frame: WorldQuestEffects = {
    sparks: [
      { shape: "puff", wx: 10, wy: 20, z: 30, side: 5, width: 4, color: "#fff", alpha: 0.5 },
      { shape: "star", wx: 0, wy: 0, z: 6, width: 6, color: "#ffd43b", alpha: 1, glow: true },
      {
        shape: "ring",
        wx: 0,
        wy: 0,
        z: 40,
        width: 20,
        color: "#fff",
        alpha: 0.5,
        glow: true,
        flat: true,
      },
    ],
    jets: [
      {
        points: [
          [0, 0, 0],
          [10, 0, 10],
          [20, 0, 0],
        ],
        width: 4,
        color: "#46abdc",
        alpha: 1,
      },
    ],
  };
  effects.update(frame, { x: 1, y: 0 }, TOP_DOWN_VIEWER);
  // The puff and two jet segments in the scene; the star (with its ink) and the ring after it.
  expect(effects.counts).toEqual({ lit: 3, glowing: 3 });
  const lit = visibleMesh(root);
  if (!lit) throw new Error("no lit mesh");
  expect(lit.visible).toBe(true);
  expect(shaded).toContain(lit.material);
  expect((lit.material as THREE.MeshBasicMaterial).depthWrite).toBe(false);
  // The puff stands upright facing the camera, moved along its right by `side`.
  const puff = corners(lit);
  expect(puff.map(([x]) => x)).toEqual([13, 17, 17, 13]);
  expect(puff.map(([, y]) => y)).toEqual([20, 20, 20, 20]);
  expect(puff.map(([, , z]) => z)).toEqual([28, 28, 32, 32]);

  effects.update({ sparks: [], jets: [] }, { x: 1, y: 0 }, TOP_DOWN_VIEWER);
  expect(effects.counts).toEqual({ lit: 0, glowing: 0 });
  expect(lit.visible).toBe(false);
  effects.dispose();
  expect(root.children).toHaveLength(0);
});
