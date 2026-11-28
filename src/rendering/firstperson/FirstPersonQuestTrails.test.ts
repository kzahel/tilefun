import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { ELEVATION_PX } from "../../config/constants.js";
import type { QuestView } from "../../quests/Quest.js";
import { FirstPersonQuestTrails } from "./FirstPersonQuestTrails.js";

it("batches marks across ground chunks and retains geometry through unrelated quest syncs", () => {
  const getContext = () => ({
    setTransform() {},
    beginPath() {},
    ellipse() {},
    moveTo() {},
    arc() {},
    stroke() {},
    fill() {},
  });
  vi.stubGlobal("document", { createElement: () => ({ getContext }) });
  const root = new THREE.Group();
  const trails = new FirstPersonQuestTrails(root);
  const from = { wx: 243, wy: 16 };
  const to = { wx: 269, wy: 16 };
  // The only dot is centred on a chunk border and a tile edge.
  const quest: QuestView = {
    id: "medicine",
    kind: "fetch",
    offer: "Medicine, please!",
    picture: "medicine",
    giver: from,
    progress: 1,
    steps: [{ do: "take", spot: "person", at: to, trail: [from, to], line: "Go and get it!" }],
  };
  const chunk = (getHeight: (lx: number, ly: number) => number) => ({
    terrain: { chunk: { getHeight } },
  });
  const ground = new Map([
    ["0,0", chunk(() => 0)],
    ["1,0", chunk((_lx, ly) => ly + 1)],
  ]);
  const geometry = () => {
    expect(root.children).toHaveLength(1);
    const mesh = root.children[0];
    if (!(mesh instanceof THREE.Mesh)) throw Error("Expected the trail mesh");
    return mesh.geometry as THREE.BufferGeometry;
  };
  const heights = (g: THREE.BufferGeometry) => {
    const positions = g.getAttribute("position");
    return new Set(Array.from({ length: positions.count }, (_, i) => positions.getZ(i)));
  };
  try {
    trails.update([quest], ground);
    const first = geometry();
    expect(first.getAttribute("position").count).toBe(24);
    expect(heights(first)).toEqual(new Set([0, ELEVATION_PX, 2 * ELEVATION_PX]));

    trails.update([structuredClone(quest)], ground);
    expect(geometry()).toBe(first);

    ground.set(
      "1,0",
      chunk(() => 3),
    );
    trails.update([quest], ground);
    expect(geometry()).not.toBe(first);
    expect(heights(geometry())).toEqual(new Set([0, 3 * ELEVATION_PX]));

    ground.delete("0,0");
    trails.update([quest], ground);
    expect(geometry().getAttribute("position").count).toBe(12);

    trails.update([{ ...quest, progress: 2 }], ground);
    expect(root.children).toHaveLength(0);
  } finally {
    trails.dispose();
    vi.unstubAllGlobals();
  }
});
