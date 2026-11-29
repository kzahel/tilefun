import { describe, expect, it } from "vitest";
import { CHUNK_SIZE } from "../../config/constants.js";
import { RoadType } from "../../road/RoadType.js";
import { Chunk } from "../../world/Chunk.js";
import { CollisionFlag, TileId } from "../../world/TileRegistry.js";
import { chunkGroundSnow, SnowCover, tileTakesSnow } from "./FirstPersonSnow.js";

function grass(): Chunk {
  const chunk = new Chunk();
  for (let y = 0; y < CHUNK_SIZE; y++)
    for (let x = 0; x < CHUNK_SIZE; x++) chunk.setTerrain(x, y, TileId.Grass);
  return chunk;
}
/** A tile's six vertices: its corners north-west, north-east, south-east, north-west, south-east, south-west. */
const tile = (snow: Float32Array, x: number, y: number) => [
  ...snow.subarray((y * CHUNK_SIZE + x) * 6, (y * CHUNK_SIZE + x) * 6 + 6),
];

describe("where snow lies on the ground", () => {
  it("lies on open ground and not on roads, paving or water", () => {
    const chunk = grass();
    chunk.setTerrain(1, 0, TileId.Sand);
    chunk.setTerrain(2, 0, TileId.DirtPath);
    chunk.setRoad(3, 0, RoadType.Asphalt);
    chunk.setRoad(4, 0, RoadType.Sidewalk);
    chunk.setCollision(5, 0, CollisionFlag.Water);
    chunk.setTerrain(6, 0, TileId.DeepWater);
    chunk.setTerrain(7, 0, TileId.Curb);
    chunk.setTerrain(8, 0, TileId.Empty);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => tileTakesSnow(chunk, x, 0))).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("marks a tile that takes snow and how much of what is round each corner does", () => {
    const chunk = grass();
    // A road two tiles wide running south through columns 6 and 7.
    for (let y = 0; y < CHUNK_SIZE; y++) {
      chunk.setRoad(6, y, RoadType.Asphalt);
      chunk.setRoad(7, y, RoadType.Asphalt);
    }
    const snow = chunkGroundSnow(chunk);
    expect(snow).toHaveLength(CHUNK_SIZE * CHUNK_SIZE * 6);
    // Open ground: the tile and everything round its corners.
    expect(tile(snow, 2, 3)).toEqual([3, 3, 3, 3, 3, 3]);
    // Beside the road: its east corners are shared with road tiles.
    expect(tile(snow, 5, 3)).toEqual([3, 2.5, 2.5, 3, 2.5, 3]);
    // The road itself takes none, whatever is beside it.
    expect(tile(snow, 6, 3)).toEqual([0.5, 0, 0, 0.5, 0, 0.5]);
    expect(tile(snow, 7, 3).every((value) => value < 2)).toBe(true);
    // Two tiles share an edge's corners: no seam between them.
    expect(tile(snow, 5, 3)[1]).toBe((tile(snow, 6, 3)[0] ?? 0) + 2);
  });

  it("asks what lies beyond the chunk's edge, and repeats the edge where nothing answers", () => {
    const chunk = grass();
    expect(tile(chunkGroundSnow(chunk), 0, 0)).toEqual([3, 3, 3, 3, 3, 3]);
    const asked: string[] = [];
    // A road along the chunk's west side, in its neighbour; nothing loaded north.
    const snow = chunkGroundSnow(chunk, (lx, ly) => {
      asked.push(`${lx},${ly}`);
      return ly < 0 ? undefined : lx >= 0;
    });
    expect(asked).toContain("-1,0");
    expect(asked).toContain(`${CHUNK_SIZE},${CHUNK_SIZE}`);
    expect(asked).not.toContain("0,0");
    expect(tile(snow, 0, 5)).toEqual([2.5, 3, 3, 2.5, 3, 2.5]);
    // The north-west corner: the west neighbour is road, and the two unanswered
    // tiles north of it repeat the chunk's grass.
    expect(tile(snow, 0, 0)[0]).toBe(2.75);
    expect(tile(snow, 4, 0)).toEqual([3, 3, 3, 3, 3, 3]);
  });
});

describe("the snow a view shows", () => {
  it("shows the sky's blanket at once on a first frame, and eases to one that comes at once", () => {
    const cover = new SnowCover();
    expect(cover.at(1, 100)).toBe(1);
    // Held weather is taken away: it goes over seconds, frame by frame.
    let shown = 1;
    for (let frame = 1; frame <= 60; frame++) {
      const next = cover.at(0, 100 + frame / 60);
      expect(next).toBeLessThanOrEqual(shown);
      expect(shown - next).toBeLessThan(0.01);
      shown = next;
    }
    expect(shown).toBeGreaterThan(0.6);
    expect(shown).toBeLessThan(0.95);
    for (let frame = 61; frame <= 600; frame++) shown = cover.at(0, 100 + frame / 60);
    expect(shown).toBe(0);
    // A blanket that settles slowly is followed exactly.
    expect(cover.at(0.001, 110.02)).toBeCloseTo(0.001, 6);
  });

  it("starts again after another world, a clock that jumped or no clock at all", () => {
    const cover = new SnowCover();
    cover.at(0, 10);
    expect(cover.at(1, 10.016)).toBeLessThan(0.1);
    cover.reset();
    expect(cover.at(1, 10.032)).toBe(1);
    expect(cover.at(0, 500)).toBe(0);
    expect(cover.at(1, 499)).toBe(1);
    // Build mode and labs have no sky: nothing lies.
    expect(cover.at(0, undefined)).toBe(0);
  });
});
