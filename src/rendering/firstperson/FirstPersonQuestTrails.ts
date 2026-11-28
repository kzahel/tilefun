import * as THREE from "three";
import { CHUNK_SIZE, ELEVATION_PX, TILE_SIZE } from "../../config/constants.js";
import type { PositionComponent } from "../../entities/Entity.js";
import { type QuestView, questStepNow } from "../../quests/Quest.js";
import {
  type QuestTrail,
  questTrails,
  sameQuestTrails,
  trailMarks,
} from "../../quests/QuestTrail.js";
import { chunkKey } from "./FirstPersonChunks.js";
import { MergedFaces } from "./FirstPersonFaces.js";
import { pixelTexture } from "./FirstPersonImages.js";

export interface QuestTrailSource {
  readonly quests: readonly QuestView[];
  readonly viewer: PositionComponent;
}

const STAMP_RADIUS = 4;
const CELL_RADIUS = 6; // Leaves room for the corners of a rotated stamp.
const CELL_SIZE = 64;
const QUAD = [0, 1, 2, 0, 2, 3] as const;
type StampCorner = readonly [x: number, y: number, u: number, v: number];

interface TrailTile {
  readonly lx: number;
  readonly ly: number;
  readonly corners: readonly [StampCorner, StampCorner, StampCorner, StampCorner];
}

/** Identity changes with the rendered terrain's height or chunk replacement. */
interface TrailGround {
  readonly chunk: { getHeight(lx: number, ly: number): number };
}

/** Small, world-space stamps batched into one draw. Stable paths keep their geometry
 * through camera movement and quest syncs that only move actors. Only chunks with
 * rendered terrain contribute geometry. */
export class FirstPersonQuestTrails {
  private source: readonly QuestView[] | undefined;
  private guided = false;
  private trails: readonly QuestTrail[] = [];
  private tiles = new Map<string, TrailTile[]>();
  private readonly mounted = new Map<string, { terrain: TrailGround; tiles: TrailTile[] }>();
  private readonly faces = new MergedFaces();
  private readonly material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetUnits: -2,
  });

  constructor(private readonly parent: THREE.Group) {}

  update(
    quests: readonly QuestView[] | undefined,
    chunks: ReadonlyMap<string, { terrain?: TrailGround }>,
    viewer?: PositionComponent,
  ): void {
    const changed = quests !== this.source;
    if (changed) {
      this.source = quests;
      this.guided = quests?.some((quest) => !!questStepNow(quest)?.thingTrails) ?? false;
    }
    if (changed || this.guided) {
      const trails = questTrails(quests ?? [], viewer);
      if (!sameQuestTrails(this.trails, trails)) {
        this.trails = trails;
        this.tiles = indexTiles(trails);
      }
    }
    if (!this.tiles.size && !this.mounted.size) return;
    for (const key of this.mounted.keys()) {
      if (this.tiles.has(key) && chunks.get(key)?.terrain) continue;
      this.faces.remove(key);
      this.mounted.delete(key);
    }
    for (const [key, tiles] of this.tiles) {
      const terrain = chunks.get(key)?.terrain;
      if (!terrain) continue;
      const previous = this.mounted.get(key);
      if (previous?.terrain === terrain && previous.tiles === tiles) continue;
      this.material.map ??= trailTexture();
      const { positions, uvs } = tileFaces(tiles, terrain.chunk);
      this.faces.replace(key, [
        { bucket: 0, material: this.material, parent: this.parent, positions, uvs, colors: [] },
      ]);
      this.mounted.set(key, { terrain, tiles });
    }
    // Depth tests cover the marks with solid scenery, actors and elevated ground.
    // Draw before the transparent grass, shadows and cutaway decks.
    this.faces.flush((mesh) => {
      mesh.renderOrder = -1;
    });
  }

  dispose(): void {
    this.faces.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }
}

/** Split stamps at tile edges so they follow both sides of a step independently. */
function indexTiles(trails: readonly QuestTrail[]): Map<string, TrailTile[]> {
  const chunks = new Map<string, TrailTile[]>();
  for (const trail of trails) {
    for (const { wx, wy, angle, dot } of trailMarks(trail)) {
      const left = wx - STAMP_RADIUS,
        right = wx + STAMP_RADIUS;
      const top = wy - STAMP_RADIUS,
        bottom = wy + STAMP_RADIUS;
      const sin = dot ? 0 : Math.cos(angle),
        cos = dot ? 1 : -Math.sin(angle);
      const corner = (x: number, y: number) => {
        const dx = x - wx,
          dy = y - wy;
        const u = ((dot ? 1.5 : 0.5) + (dx * cos + dy * sin) / (2 * CELL_RADIUS)) / 2;
        const v = 0.5 + (dy * cos - dx * sin) / (2 * CELL_RADIUS);
        return [x, y, u, v] as const;
      };
      for (let ty = Math.floor(top / TILE_SIZE); ty < bottom / TILE_SIZE; ty++) {
        for (let tx = Math.floor(left / TILE_SIZE); tx < right / TILE_SIZE; tx++) {
          const cx = Math.floor(tx / CHUNK_SIZE),
            cy = Math.floor(ty / CHUNK_SIZE);
          const key = chunkKey(cx, cy);
          let tiles = chunks.get(key);
          if (!tiles) {
            tiles = [];
            chunks.set(key, tiles);
          }
          const x0 = Math.max(left, tx * TILE_SIZE),
            x1 = Math.min(right, (tx + 1) * TILE_SIZE);
          const y0 = Math.max(top, ty * TILE_SIZE),
            y1 = Math.min(bottom, (ty + 1) * TILE_SIZE);
          tiles.push({
            lx: tx - cx * CHUNK_SIZE,
            ly: ty - cy * CHUNK_SIZE,
            corners: [corner(x0, y0), corner(x1, y0), corner(x1, y1), corner(x0, y1)],
          });
        }
      }
    }
  }
  return chunks;
}

function tileFaces(tiles: readonly TrailTile[], chunk: TrailGround["chunk"]) {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const { lx, ly, corners } of tiles) {
    const z = chunk.getHeight(lx, ly) * ELEVATION_PX;
    for (const idx of QUAD) {
      const [x, y, u, v] = corners[idx];
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  return { positions, uvs };
}

/** Two stamps in one texture, rasterized once when a trail first draws. */
function trailTexture(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = CELL_SIZE * 2;
  canvas.height = CELL_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Quest trail artwork surface unavailable");
  const scale = (CELL_SIZE / (2 * CELL_RADIUS)) * 0.7;
  ctx.setTransform(scale, 0, 0, scale, CELL_SIZE / 2, CELL_SIZE / 2);
  drawPaw(ctx);
  ctx.setTransform(scale, 0, 0, scale, CELL_SIZE * 1.5, CELL_SIZE / 2);
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "#1c1408";
  ctx.stroke();
  ctx.fillStyle = "#ffd43b";
  ctx.fill();
  const texture = pixelTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

function drawPaw(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.ellipse(0, 1.6, 2.6, 2.1, 0, 0, Math.PI * 2);
  for (const [x, y] of [
    [-2.9, -1.2],
    [-1, -2.9],
    [1, -2.9],
    [2.9, -1.2],
  ] as const) {
    ctx.moveTo(x + 1.05, y);
    ctx.arc(x, y, 1.05, 0, Math.PI * 2);
  }
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#fff6dc";
  ctx.stroke();
  ctx.fillStyle = "#4a2f1b";
  ctx.fill();
}
