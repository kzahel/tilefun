import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import type { Spritesheet } from "../../assets/Spritesheet.js";
import { PIXEL_SCALE } from "../../config/constants.js";
import { QUEST_MARK_BOX } from "../../ui/QuestMarkerArt.js";
import type { WorldQuestMark } from "../../ui/QuestMarkers.js";
import { faunaType } from "../../wildlife/Fauna.js";
import { NORTH_YAW } from "./FirstPersonCamera.js";
import { FirstPersonQuestMarkers, worldPerScreenPixel } from "./FirstPersonQuestMarkers.js";

function stubCanvas() {
  const calls = { paints: 0, images: 0 };
  const noop = () => {};
  const ctx = new Proxy(
    {
      clearRect: () => calls.paints++,
      drawImage: () => calls.images++,
    } as Record<string, unknown>,
    { get: (target, key) => (key in target ? target[key as string] : noop), set: () => true },
  );
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const meshes = (markers: FirstPersonQuestMarkers) => {
  const slots = markers["slots"];
  return slots.map((slot) => ({ front: slot.front, ghost: slot.ghost, p: slot.positions }));
};

const giver: WorldQuestMark = { wx: 100, wy: 50, z: 36, glyph: "!", tone: "gold" };

it("stands a mark over its anchor at the top-down view's own size", () => {
  stubCanvas();
  const markers = new FirstPersonQuestMarkers(new Map());
  markers.update([giver], { x: 1, y: 0 }, 0, { topDownScale: 3 });
  expect(markers.count).toBe(1);
  const [slot] = meshes(markers);
  if (!slot) throw new Error("no slot");
  // Bottom-left and top-right corners: the box's anchor lands on the mark's anchor.
  expect(slot.p[0]).toBeCloseTo(100 - QUEST_MARK_BOX.anchorX / 3);
  expect(slot.p[2]).toBeCloseTo(36 - (QUEST_MARK_BOX.height - QUEST_MARK_BOX.anchorY) / 3);
  expect(slot.p[6]).toBeCloseTo(100 + (QUEST_MARK_BOX.width - QUEST_MARK_BOX.anchorX) / 3);
  expect(slot.p[8]).toBeCloseTo(36 + QUEST_MARK_BOX.anchorY / 3);
  expect([slot.p[1], slot.p[4]]).toEqual([50, 50]);
});

it("is hidden by nearer things, with a faint ghost where it is hidden, and stays self-lit", () => {
  stubCanvas();
  const markers = new FirstPersonQuestMarkers(new Map());
  markers.update([giver], { x: 1, y: 0 }, 0, { topDownScale: 3 });
  const [slot] = meshes(markers);
  const front = slot?.front.material as THREE.MeshBasicMaterial;
  const ghost = slot?.ghost.material as THREE.MeshBasicMaterial;
  expect(front.depthTest && ghost.depthTest).toBe(true);
  expect(front.depthFunc).toBe(THREE.LessEqualDepth);
  expect(ghost.depthFunc).toBe(THREE.GreaterDepth);
  expect(ghost.opacity).toBeLessThan(0.5);
  expect([front.fog, ghost.fog, front.depthWrite]).toEqual([false, false, false]);
  expect(slot && slot.front.renderOrder > slot.ghost.renderOrder).toBe(true);

  markers.update([], { x: 1, y: 0 }, 0, { topDownScale: 3 });
  expect(markers.count).toBe(0);
  expect(slot?.front.visible || slot?.ghost.visible).toBe(false);
});

it("keeps marks readable from afar in an eye's view and world-sized close by", () => {
  const eye = { x: 0, y: 0, z: 20, yaw: NORTH_YAW, pitch: 0 };
  const near = worldPerScreenPixel({ eye, height: 600 }, { wx: 0, wy: -40, z: 36 });
  expect(near).toBe(1 / PIXEL_SCALE);
  const far = worldPerScreenPixel({ eye, height: 600 }, { wx: 0, wy: -2000, z: 36 });
  const farther = worldPerScreenPixel({ eye, height: 600 }, { wx: 0, wy: -4000, z: 36 });
  expect(far).toBeGreaterThan(near);
  expect(farther / far).toBeCloseTo(2, 1);
});

it("paints a pet's bubble again once its sheet has loaded", () => {
  const calls = stubCanvas();
  const sheets = new Map<string, Spritesheet>();
  const markers = new FirstPersonQuestMarkers(sheets);
  const offer: WorldQuestMark = { ...giver, glyph: "?", picture: faunaType("cat"), bubble: true };
  markers.update([offer], { x: 1, y: 0 }, 0, { topDownScale: 3 });
  markers.update([offer], { x: 1, y: 0 }, 0.1, { topDownScale: 3 });
  expect([calls.paints, calls.images]).toEqual([2, 0]);
  sheets.set(faunaType("cat"), { image: { width: 1, height: 1 } } as unknown as Spritesheet);
  markers.update([offer], { x: 1, y: 0 }, 0.2, { topDownScale: 3 });
  markers.update([offer], { x: 1, y: 0 }, 0.3, { topDownScale: 3 });
  expect([calls.paints, calls.images]).toEqual([3, 1]);
});
