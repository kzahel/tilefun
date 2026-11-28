import { describe, expect, it } from "vitest";
import { CHUNK_SIZE, ELEVATION_PX, TILE_SIZE } from "../../config/constants.js";
import { RoadType } from "../../road/RoadType.js";
import { Chunk } from "../../world/Chunk.js";
import { CollisionFlag } from "../../world/TileRegistry.js";
import { rainFall } from "./FirstPersonAtmosphere.js";
import {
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
    const lull = rainFall({ ...sky, rain: 1, gust: 0 }, 5);
    const gust = rainFall({ ...sky, rain: 1, gust: 1 }, 5);
    expect(lull.time).toBe(5);
    expect(gust.density).toBeGreaterThan(lull.density);
    expect(gust.density).toBeLessThanOrEqual(1);
    expect(gust.lean).toBeGreaterThan(lull.lean);
    expect(gust.lean).toBeLessThanOrEqual(0.4);
    // Light rain is thinner and leans less, and has a breeze when none is given.
    const light = rainFall({ ...sky, rain: 0.55 }, 5);
    expect(light.density).toBeGreaterThan(0.2);
    expect(light.density).toBeLessThan(lull.density + 0.1);
    expect(light.lean).toBeLessThan(gust.lean);
  });
});
