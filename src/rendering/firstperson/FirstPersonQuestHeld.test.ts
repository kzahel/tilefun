import * as THREE from "three";
import { expect, it, vi } from "vitest";
import type { WorldQuestHeld } from "../../quests/QuestHeld.js";
import { FirstPersonQuestHeld } from "./FirstPersonQuestHeld.js";

function stubCanvas() {
  let draws = 0;
  const ctx = {
    setTransform() {},
    clearRect() {
      draws++;
    },
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    roundRect() {},
    ellipse() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    closePath() {},
    stroke() {},
    fill() {},
    fillRect() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  });
  return { getDraws: () => draws };
}

it("places world-space depth-tested billboards relative to the character and reuses cached art", () => {
  const { getDraws } = stubCanvas();
  const root = new THREE.Group();
  const shaded = new WeakSet<THREE.Material>();
  const held = new FirstPersonQuestHeld(root, (material) => {
    shaded.add(material);
    return material;
  });
  const item: WorldQuestHeld = { item: "present", wx: 100, wy: 50, z: 36, spread: 0, size: 12 };
  const fireflies: WorldQuestHeld = {
    item: "firefly-jar",
    wx: 120,
    wy: 60,
    z: 38,
    spread: 6.5,
    size: 18,
  };

  try {
    // Empty update touches no DOM and leaves no visible meshes.
    held.update([], { x: 1, y: 0 }, 0, true);
    expect(held.count).toBe(0);
    expect(getDraws()).toBe(0);

    // Top-down: quad aligns with east (1, 0), lifts 0.5 px south of actor card, and writes solid-core depth.
    held.update([item], { x: 1, y: 0 }, 0, true);
    expect(held.count).toBe(1);
    expect(getDraws()).toBe(1);

    const group = root.children[0] as THREE.Group;
    const [depthMesh, colorMesh] = group.children as [THREE.Mesh, THREE.Mesh];
    const depthMat = depthMesh.material as THREE.MeshBasicMaterial;
    const colorMat = colorMesh.material as THREE.MeshBasicMaterial;
    expect(depthMat.depthTest).toBe(true);
    expect(depthMat.depthWrite).toBe(true);
    expect(depthMat.colorWrite).toBe(false);
    expect(depthMat.alphaTest).toBeGreaterThan(0.5);
    expect(depthMesh.renderOrder).toBe(0);

    expect(colorMat.transparent).toBe(true);
    expect(colorMat.depthTest).toBe(true);
    expect(colorMat.depthWrite).toBe(false);
    expect(colorMat.depthFunc).toBe(THREE.LessEqualDepth);
    // Non-glowing carried items receive sun shadows.
    expect(shaded.has(colorMat)).toBe(true);
    // Strictly before fading cutaway decks (renderOrder 3..4).
    expect(colorMesh.renderOrder).toBeGreaterThanOrEqual(2);
    expect(colorMesh.renderOrder).toBeLessThan(3);

    const pos = depthMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    // Bottom-left and top-right corners span +/- size (padding=2 => half=size=12) around (100, 50.5, 36).
    expect(pos.getX(0)).toBeCloseTo(100 - 12);
    expect(pos.getY(0)).toBeCloseTo(50.5);
    expect(pos.getZ(0)).toBeCloseTo(36 - 12);
    expect(pos.getX(2)).toBeCloseTo(100 + 12);
    expect(pos.getZ(2)).toBeCloseTo(36 + 12);

    // Static item texture is cached across frames while bobbing updates vertex Z only.
    held.update([item], { x: 1, y: 0 }, 0.25, true);
    expect(getDraws()).toBe(1);
    expect(pos.getZ(0)).toBeCloseTo(36 + Math.sin(0.25 * 6) * 12 * 0.03 - 12);

    // First-person rotated camera right (0, 1): spreads and expands quad along camera right, without top-down lift.
    held.update([fireflies], { x: 0, y: 1 }, 0, false);
    expect(held.count).toBe(1);
    expect(getDraws()).toBe(2);
    // Glowing firefly jar uses the unshaded emissive material.
    expect(shaded.has(colorMesh.material as THREE.Material)).toBe(false);
    expect(pos.getX(0)).toBeCloseTo(120);
    expect(pos.getY(0)).toBeCloseTo(60 + 6.5 - 18);
    expect(pos.getY(2)).toBeCloseTo(60 + 6.5 + 18);

    // Animated item redraws when advancing past an animation frame boundary.
    held.update([fireflies], { x: 0, y: 1 }, 0.1, false);
    expect(getDraws()).toBe(3);

    // Clearing hides meshes without reallocating them.
    held.update(undefined, { x: 1, y: 0 }, 0.2, true);
    expect(held.count).toBe(0);
    expect(depthMesh.visible).toBe(false);
    expect(colorMesh.visible).toBe(false);
  } finally {
    held.dispose();
    expect(root.children).toHaveLength(0);
    vi.unstubAllGlobals();
  }
});
