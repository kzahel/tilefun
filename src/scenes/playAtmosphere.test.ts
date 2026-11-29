import { describe, expect, it } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { MAX_VIEW_LIGHTS } from "../rendering/firstperson/FirstPersonAtmosphere.js";
import { DAY_SECONDS, START_SECONDS } from "../sky/Sky.js";
import { type AtmosphereView, playAtmosphere } from "./playAtmosphere.js";

const body = (type: string, wx: number, wy: number, wz = 0) =>
  ({ id: 1, type, position: { wx, wy }, wz }) as unknown as Entity;
const view = (overrides: Partial<AtmosphereView> = {}): AtmosphereView => ({
  entities: [body("player", 100, 200), body("chicken", 100, 200), body("player", 5000, 200)],
  eye: { x: 100, y: 200, z: 0, yaw: 0, pitch: 0 },
  scale: 3,
  region: { width: 1280, height: 800 },
  indoors: false,
  headset: false,
  seconds: 12,
  ...overrides,
});
const noon = { seed: 42, time: START_SECONDS, held: undefined };
const midnight = { seed: 42, time: DAY_SECONDS, held: "storm" as const };

describe("the sky over a view of play", () => {
  it("leaves a clear day as it is drawn", () => {
    const atmosphere = playAtmosphere(noon, view());
    expect(atmosphere).toMatchObject({ tint: [1, 1, 1], rain: 0, flash: 0, glow: 0 });
    expect(atmosphere.lights).toBeUndefined();
  });

  it("gives each player in sight a lantern at night, top-down", () => {
    const atmosphere = playAtmosphere(midnight, view());
    expect(atmosphere.rain).toBe(1);
    expect(atmosphere.glow).toBeGreaterThan(0.5);
    expect(atmosphere.seconds).toBe(12);
    // The player at the eye, held above its feet; the far player is out of sight.
    expect(atmosphere.lights).toEqual([{ x: 640, y: 370, radius: 360 }]);
    // A body in the air carries its lantern up the screen.
    const raised = playAtmosphere(midnight, view({ entities: [body("player", 110, 200, 20)] }));
    expect(raised.lights).toEqual([{ x: 670, y: 310, radius: 360 }]);
    // Zoomed far out, a lantern still reaches a readable distance on screen.
    expect(playAtmosphere(midnight, view({ scale: 0.25 })).lights?.[0]?.radius).toBe(96);
  });

  it("lights the middle of a first-person view", () => {
    const { lights } = playAtmosphere(midnight, view({ scale: undefined }));
    expect(lights).toHaveLength(1);
    expect(lights?.[0]?.x).toBe(640);
  });

  it("keeps player lanterns first, then the nearest 22 world lights whose glow reaches the view", () => {
    expect(MAX_VIEW_LIGHTS).toBe(24);
    const worldLights = () => [
      ...Array.from({ length: 30 }, (_, i) => ({ wx: 140 - i, wy: 200, radius: 32 })),
      { wx: 315, wy: 200, radius: 12 },
      { wx: 90, wy: 2000, radius: 12 },
    ];
    const { lights } = playAtmosphere(
      midnight,
      view({ entities: [body("player", 100, 200), body("player", 150, 201)], worldLights }),
    );
    expect(lights).toHaveLength(24);
    expect(lights?.slice(0, 3)).toEqual([
      { x: 640, y: 370, radius: 360 },
      { x: 790, y: 373, radius: 360 },
      { x: 673, y: 400, radius: 96 },
    ]);
    expect(lights?.at(-1)?.x).toBe(736);
    expect(
      playAtmosphere(midnight, view({ worldLights: () => worldLights().slice(-2) })).lights,
    ).toContainEqual({ x: 1285, y: 400, radius: 36 });
  });

  it("projects fixtures ahead of the first-person camera and only during the night window", () => {
    const scene = view({
      scale: undefined,
      worldLights: () => [
        { wx: 0, wy: 200, radius: 18 },
        { wx: 200, wy: 200, wz: 10, radius: 18, strength: 0.8 },
      ],
    });
    const { lights } = playAtmosphere(midnight, scene);
    expect(lights).toHaveLength(2);
    expect(lights?.[1]).toMatchObject({ x: 640, strength: 0.8 });
    expect(lights?.[1]?.y).toBeLessThan(400);
    expect(playAtmosphere({ ...noon, time: 19.99 * 60 }, scene).lights).toHaveLength(1);
    expect(playAtmosphere(midnight, { ...scene, indoors: true }).lights).toBeUndefined();
    expect(playAtmosphere(midnight, { ...scene, headset: true }).lights).toBeUndefined();
  });

  it("keeps rooms dry and lit, and a headset's eyes free of screen rain", () => {
    const indoors = playAtmosphere(midnight, view({ indoors: true }));
    expect(indoors.rain).toBe(0);
    expect(indoors.lights).toBeUndefined();
    expect(Math.min(...indoors.tint)).toBeGreaterThan(0.7);
    const headset = playAtmosphere(midnight, view({ headset: true }));
    expect(headset.rain).toBe(0);
    expect(headset.lights).toBeUndefined();
    expect(headset.tint[0]).toBeLessThan(0.5);
  });

  it("brings snow and hail, and the snow that lies, to a view", () => {
    const snowing = { ...noon, held: "snow" as const };
    expect(playAtmosphere(snowing, view())).toMatchObject({
      rain: 0,
      snow: 1,
      hail: 0,
      snowCover: 1,
    });
    expect(playAtmosphere(snowing, view()).cloud).toBeGreaterThan(0.5);
    expect(playAtmosphere({ ...noon, held: "hail" as const }, view())).toMatchObject({
      snow: 0,
      hail: 1,
      snowCover: 0,
    });
    // A room has neither; a headset sees the blanket without the flakes.
    const indoors = playAtmosphere(snowing, view({ indoors: true }));
    expect(indoors.snow ?? 0).toBe(0);
    expect(indoors.snowCover ?? 0).toBe(0);
    const headset = playAtmosphere(snowing, view({ headset: true }));
    expect(headset).toMatchObject({ snow: 0, hail: 0, snowCover: 1 });
  });
});
