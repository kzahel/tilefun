import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { drawQuestEdgeMarkers } from "../ui/QuestMarkerArt.js";
import type { QuestMarker } from "../ui/QuestMarkers.js";

/** A 2D context that only counts what would reach the canvas. */
function countingCtx() {
  let drawn = 0;
  const ctx = new Proxy(
    {},
    {
      get: (_, name) =>
        name === "save" || name === "restore"
          ? () => {}
          : typeof name === "string" && /^(fill|stroke|draw|clear|put)/.test(name)
            ? () => {
                drawn++;
              }
            : () => ({ width: 10 }),
      set: () => true,
    },
  ) as CanvasRenderingContext2D;
  return { ctx, drawn: () => drawn };
}

const marker = (offscreen: boolean): QuestMarker => ({
  glyph: "!",
  tone: "gold",
  x: 40,
  y: 40,
  angle: 0,
  offscreen,
});

it("draws no mark in view on the screen overlay: the 3D scene draws those", () => {
  const inView = countingCtx();
  drawQuestEdgeMarkers(inView.ctx, [marker(false)], () => {});
  expect(inView.drawn()).toBe(0);
  const atEdge = countingCtx();
  drawQuestEdgeMarkers(atEdge.ctx, [marker(true)], () => {});
  expect(atEdge.drawn()).toBeGreaterThan(0);
});

it("keeps the quest overlay to edge marks and the tracker chip", () => {
  const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const overlay = source("./questPlay.ts");
  // Only screen-space art: world things belong to `questWorldFrame` and the 3D scene.
  const art = [...overlay.matchAll(/import\s*\{([^}]*)\}\s*from\s*"\.\.\/ui\/[^"]*Art\.js"/g)]
    .flatMap(([, names]) => (names ?? "").split(","))
    .map((name) => name.replace(/^\s*type\s+/, "").trim())
    .filter(Boolean)
    .sort();
  expect(art).toEqual([
    "DrawPet",
    "TRACKER_WIDTH",
    "drawQuestEdgeMarkers",
    "drawQuestTracker",
    "petPictureSource",
  ]);
  // Nothing projects world points to draw them flat over the scene.
  for (const module of [overlay, source("../ui/QuestMarkerArt.ts")])
    expect(module).not.toMatch(/rendering\/(Projection|ProjectedDecals|Canvas2DRenderer)\.js/);
});
