import * as THREE from "three";
import { expect, it, vi } from "vitest";
import type { WorldQuestSpread, WorldQuestThing } from "../../quests/QuestWorldItems.js";
import { FirstPersonQuestWorld } from "./FirstPersonQuestWorld.js";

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
    arc() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    closePath() {},
    stroke() {},
    strokeRect() {},
    fill() {},
    fillRect() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  });
  return { getDraws: () => draws };
}

it("places blankets and flat marks on the ground and upright items in 3D with sun lighting", () => {
  stubCanvas();
  const root = new THREE.Group();
  const shaded = new WeakSet<THREE.Material>();
  const world = new FirstPersonQuestWorld(root, (material) => {
    shaded.add(material);
    return material;
  });

  const apple: WorldQuestThing = {
    item: "apple",
    wx: 100,
    wy: 80,
    z: 0,
    size: 12,
    done: false,
    index: 0,
  };
  const lamp: WorldQuestThing = {
    item: "lit-park-lamp",
    wx: 140,
    wy: 80,
    z: 0,
    size: 20,
    done: true,
    fixed: true,
    index: 1,
  };
  const digX: WorldQuestThing = {
    item: "sand-x",
    wx: 180,
    wy: 90,
    z: 0,
    size: 16,
    done: false,
    fixed: true,
    index: 2,
  };
  const blanket: WorldQuestSpread = { wx: 220, wy: 100, z: 0, laid: true };

  try {
    world.update([], [], { x: 1, y: 0 }, 0, true);
    expect(world.groundCount).toBe(0);
    expect(world.uprightCount).toBe(0);

    world.update([apple, lamp, digX], [blanket], { x: 1, y: 0 }, 0, true);
    // Ground quads: blanket (1) + apple ring (1) + digX ring (1) + digX flat mark (1) = 4.
    expect(world.groundCount).toBe(4);
    // Upright billboards: 4 picnic food items (cake + 3 apples) + apple + lit-park-lamp = 6.
    expect(world.uprightCount).toBe(6);

    const group = root.children[0] as THREE.Group;
    const meshes = group.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
    const groundMeshes = meshes.filter((m) => m.renderOrder < 0);
    const depthMeshes = meshes.filter((m) => m.renderOrder === 0);
    const uprightMeshes = meshes.filter((m) => m.renderOrder >= 2);

    expect(groundMeshes).toHaveLength(4);
    expect(depthMeshes).toHaveLength(6);
    expect(uprightMeshes).toHaveLength(6);

    // Blanket and flat dig mark receive sun shadows; pulsing gold rings stay unshaded.
    const blanketMesh = groundMeshes.find((m) => m.renderOrder === -0.8);
    const ringMeshes = groundMeshes.filter((m) => m.renderOrder === -0.6);
    const flatMarkMesh = groundMeshes.find((m) => m.renderOrder === -0.4);
    expect(shaded.has(blanketMesh?.material as THREE.Material)).toBe(true);
    expect(shaded.has(flatMarkMesh?.material as THREE.Material)).toBe(true);
    for (const ring of ringMeshes) expect(shaded.has(ring.material as THREE.Material)).toBe(false);

    // Non-glowing upright items (5: apple + cake + 3 apples) are sun-shaded; lit-park-lamp is emissive.
    const shadedUpright = uprightMeshes.filter((m) => shaded.has(m.material as THREE.Material));
    const emissiveUpright = uprightMeshes.filter((m) => !shaded.has(m.material as THREE.Material));
    expect(shadedUpright).toHaveLength(5);
    expect(emissiveUpright).toHaveLength(1);

    // All upright colour meshes draw strictly before fading cutaway decks (renderOrder 3..4).
    for (const mesh of uprightMeshes) expect(mesh.renderOrder).toBeLessThan(3);

    // Clearing hides every mesh.
    world.update(undefined, undefined, { x: 1, y: 0 }, 0.1, true);
    expect(world.groundCount).toBe(0);
    expect(world.uprightCount).toBe(0);
    for (const mesh of meshes) expect(mesh.visible).toBe(false);
  } finally {
    world.dispose();
    expect(root.children).toHaveLength(0);
    vi.unstubAllGlobals();
  }
});
