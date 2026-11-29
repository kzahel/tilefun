import { describe, expect, it } from "vitest";
import { CHUNK_SIZE, ELEVATION_PX, TILE_SIZE } from "../../config/constants.js";
import { RoadType } from "../../road/RoadType.js";
import { Chunk } from "../../world/Chunk.js";
import { CollisionFlag } from "../../world/TileRegistry.js";
import { weatherFalls } from "./FirstPersonAtmosphere.js";
import { FALL_KINDS, FALL_MAX_LEAN, FALL_SHADERS } from "./FirstPersonFallShaders.js";
import {
  EYE_RAIN_RANGE,
  eyeRainGround,
  RAIN_CELL,
  RAIN_COLUMNS,
  RAIN_HARD,
  RAIN_ROWS,
  RAIN_SOFT,
  RAIN_WATER,
  rainWindow,
  sampleRainGround,
} from "./FirstPersonRain.js";
import { obliqueGround } from "./ObliqueCamera.js";

describe("rain in the world of a top-down view", () => {
  it("keeps drops for the ground on screen and for those still falling into it", () => {
    const ground = obliqueGround({ x: 1000, y: -500, scale: 3 }, 1280, 800);
    const window = rainWindow(ground);
    expect(window.level).toBe(1);
    // A drop high above its landing is drawn north and east of it.
    expect(window.column * RAIN_CELL).toBeLessThan(ground.left - 64);
    expect(window.row * RAIN_CELL).toBeLessThanOrEqual(ground.top - RAIN_CELL);
    expect((window.column + window.columns) * RAIN_CELL).toBeGreaterThan(ground.right);
    expect((window.row + window.rows) * RAIN_CELL).toBeGreaterThan(ground.bottom + 176);
  });

  it("grows its drops instead of their number as the view shows more ground", () => {
    for (const scale of [6, 3, 1.5, 0.75, 0.3, 0.05]) {
      const ground = obliqueGround({ x: -40000, y: 70000, scale }, 3840, 2160);
      const { level, column, row, columns, rows } = rainWindow(ground);
      expect(columns).toBeLessThanOrEqual(RAIN_COLUMNS);
      expect(rows).toBeLessThanOrEqual(RAIN_ROWS);
      expect(Math.log2(level) % 1).toBe(0);
      expect(column * RAIN_CELL * level).toBeLessThan(ground.left);
      expect((column + columns) * RAIN_CELL * level).toBeGreaterThan(ground.right);
      expect((row + rows) * RAIN_CELL * level).toBeGreaterThan(ground.bottom);
    }
    // No larger than they have to be.
    expect(rainWindow(obliqueGround({ x: 0, y: 0, scale: 1.5 }, 1280, 800)).level).toBe(1);
    expect(rainWindow(obliqueGround({ x: 0, y: 0, scale: 0.3 }, 1280, 800)).level).toBe(4);
  });

  it("reads the height and kind of ground under each square", () => {
    const chunk = new Chunk();
    chunk.setHeight(2, 1, 3);
    chunk.setRoad(3, 1, RoadType.Sidewalk);
    chunk.setCollision(4, 1, CollisionFlag.Water);
    // A bridge's road over water is paving.
    chunk.setCollision(5, 1, CollisionFlag.Water);
    chunk.setRoad(5, 1, RoadType.Asphalt);
    const world = { getChunkIfLoaded: (cx: number, cy: number) => (cx || cy ? undefined : chunk) };
    const window = { level: 1, column: -1, row: 1, columns: 8, rows: 1 };
    const out = new Float32Array(16);
    sampleRainGround(world, window, out);
    expect(TILE_SIZE).toBe(RAIN_CELL);
    expect([...out]).toEqual(
      [
        [0, RAIN_SOFT], // not loaded
        [0, RAIN_SOFT],
        [0, RAIN_SOFT],
        [3 * ELEVATION_PX, RAIN_SOFT],
        [0, RAIN_HARD],
        [0, RAIN_WATER],
        [0, RAIN_HARD],
        [0, RAIN_SOFT],
      ].flat(),
    );
    // A larger square is read at its middle.
    const wide = { level: 4, column: 0, row: 0, columns: 2, rows: 1 };
    chunk.setHeight(6, 2, 5);
    sampleRainGround(world, wide, out);
    expect(CHUNK_SIZE).toBeGreaterThan(6);
    expect([...out.subarray(0, 4)]).toEqual([0, RAIN_SOFT, 5 * ELEVATION_PX, RAIN_SOFT]);
  });

  it("leans and thickens with the wind", () => {
    const sky = { tint: [1, 1, 1], flash: 0, glow: 0 } as const;
    const lull = weatherFalls({ ...sky, rain: 1, gust: 0 }).rain;
    const gust = weatherFalls({ ...sky, rain: 1, gust: 1 }).rain;
    expect(gust.density).toBeGreaterThan(lull.density);
    expect(gust.density).toBeLessThanOrEqual(1);
    expect(gust.lean).toBeGreaterThan(lull.lean);
    expect(gust.lean).toBeLessThanOrEqual(FALL_SHADERS.rain.maxLean);
    // Light rain is thinner and leans less, and has a breeze when none is given.
    const light = weatherFalls({ ...sky, rain: 0.55 }).rain;
    expect(light.density).toBeGreaterThan(0.2);
    expect(light.density).toBeLessThan(lull.density + 0.1);
    expect(light.lean).toBeLessThan(gust.lean);
  });
});

describe("snow and hail in the world", () => {
  const sky = { tint: [1, 1, 1], rain: 0, flash: 0, glow: 0 } as const;

  it("falls only as the sky has it, each kind within the lean its squares are kept for", () => {
    expect(weatherFalls(sky)).toMatchObject({
      rain: { density: 0 },
      snow: { density: 0 },
      hail: { density: 0 },
    });
    for (const gust of [0, 0.5, 1]) {
      const falls = weatherFalls({ ...sky, rain: 1, snow: 1, hail: 1, gust });
      for (const kind of FALL_KINDS) {
        expect(falls[kind].density).toBeGreaterThan(0.3);
        expect(falls[kind].density).toBeLessThanOrEqual(1);
        expect(falls[kind].lean).toBeLessThanOrEqual(FALL_SHADERS[kind].maxLean);
        expect(FALL_SHADERS[kind].maxLean).toBeLessThanOrEqual(FALL_MAX_LEAN);
      }
      // Snow drifts on the wind; hail comes down nearly straight.
      expect(falls.snow.lean).toBeGreaterThan(falls.hail.lean);
    }
  });

  it("draws a kind as quads its shader has corners for", () => {
    for (const kind of FALL_KINDS) {
      const { quads, vertex, fragment, lanes } = FALL_SHADERS[kind];
      expect(quads.length).toBeGreaterThan(0);
      for (const quad of quads) expect(quad).toHaveLength(8);
      expect(vertex).toContain("gl_InstanceID / lanes");
      expect(fragment).toContain("gl_FragColor");
      expect(lanes.eye).toBeGreaterThanOrEqual(lanes.oblique);
    }
  });
});

describe("what falls around an eye", () => {
  const half = 0.9;

  it("keeps the ground ahead of the eye, out to where drops end, and a little round it", () => {
    for (const yaw of [0, 0.7, Math.PI / 2, 2.5, Math.PI, -2, -Math.PI / 2, -0.4]) {
      const eye = { x: 5000, y: -3000, yaw };
      const ground = eyeRainGround(eye, half);
      for (const turn of [-half, 0, half]) {
        const x = eye.x + Math.cos(yaw + turn) * EYE_RAIN_RANGE,
          y = eye.y + Math.sin(yaw + turn) * EYE_RAIN_RANGE;
        expect(x).toBeGreaterThanOrEqual(ground.left - 1e-6);
        expect(x).toBeLessThanOrEqual(ground.right + 1e-6);
        expect(y).toBeGreaterThanOrEqual(ground.top - 1e-6);
        expect(y).toBeLessThanOrEqual(ground.bottom + 1e-6);
      }
      // The ground at its feet, for an eye that looks down.
      expect(ground.left).toBeLessThan(eye.x - RAIN_CELL);
      expect(ground.right).toBeGreaterThan(eye.x + RAIN_CELL);
      expect(ground.top).toBeLessThan(eye.y - RAIN_CELL);
      expect(ground.bottom).toBeGreaterThan(eye.y + RAIN_CELL);
      // Drops stay their own size, and far fewer than the whole circle's.
      const window = rainWindow(ground, false);
      expect(window.level).toBe(1);
      const circle = (2 * EYE_RAIN_RANGE) / RAIN_CELL;
      expect(window.columns * window.rows).toBeLessThan(0.75 * circle * circle);
    }
  });

  it("keeps no squares for drops high above landings beyond the view, as the top-down camera must", () => {
    const ground = { left: 0, right: 320, top: 0, bottom: 320 };
    const oblique = rainWindow(ground);
    const eye = rainWindow(ground, false);
    expect(eye.columns).toBeLessThan(oblique.columns);
    expect(eye.rows).toBeLessThan(oblique.rows);
    expect(eye.column * RAIN_CELL).toBeLessThan(ground.left);
    expect((eye.row + eye.rows) * RAIN_CELL).toBeGreaterThan(ground.bottom);
  });
});
