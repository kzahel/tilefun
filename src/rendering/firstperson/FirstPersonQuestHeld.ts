import * as THREE from "three";
import { PIXEL_SCALE } from "../../config/constants.js";
import type { QuestItem } from "../../quests/Quest.js";
import type { WorldQuestHeld } from "../../quests/QuestHeld.js";
import { drawQuestItem } from "../../ui/QuestItemArt.js";
import { pixelTexture } from "./FirstPersonImages.js";

/** Canvas covers twice the nominal item size so radial glows, outlines and rotated ladders never clip. */
const ART_PADDING = 2;
const MIN_ART_PX = 64;
const MAX_ART_PX = 256;
const MAX_CACHED_ART = 64;
const ANIMATION_HZ = 20;
/** Half a world pixel south in top-down so a carried glow never z-fights with a flat 2D actor card
 * while staying well inside the character's footprint for building/tree/wall occlusion. */
const TOP_DOWN_HELD_LIFT = 0.5;
const QUAD_INDICES = [0, 1, 2, 0, 2, 3];
// Canvas origin is top-left (`flipY = false`): bottom-left, bottom-right, top-right, top-left.
const QUAD_UVS = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);

/** Items whose procedural artwork animates with time (flickering fireflies, steam, starlight). */
const ANIMATED_ITEMS: ReadonlySet<QuestItem> = new Set([
  "firefly",
  "firefly-jar",
  "star-shard",
  "gathered-stars",
  "starlight-stand",
  "hot-cocoa",
  "lit-fire-circle",
  "lit-midnight-fire-circle",
  "smoking-bin",
  "jump-star",
]);

interface CachedArt {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.Texture;
  readonly pixels: number;
  readonly drawSize: number;
  readonly scale: number;
  readonly animated: boolean;
  lastFrame: number;
}

interface HeldSlot {
  readonly positions: Float32Array;
  readonly positionAttr: THREE.BufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly depthMaterial: THREE.MeshBasicMaterial;
  readonly colorMaterial: THREE.MeshBasicMaterial;
  readonly depthMesh: THREE.Mesh;
  readonly colorMesh: THREE.Mesh;
}

/**
 * World-space held, handed and standing quest items drawn inside `FirstPersonView`'s
 * 3D scene (`worldRoot`), so buildings, trees, walls, roofs and vehicles occlude them
 * with the same depth buffer as the characters who carry them.
 */
export class FirstPersonQuestHeld {
  count = 0;
  private readonly root = new THREE.Group();
  private readonly artCache = new Map<string, CachedArt>();
  private readonly slots: HeldSlot[] = [];

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
  }

  update(
    items: readonly WorldQuestHeld[] | undefined,
    right: { readonly x: number; readonly y: number },
    time: number,
    topDown: boolean,
  ): void {
    if (!items?.length) {
      this.count = 0;
      for (const slot of this.slots) slot.depthMesh.visible = slot.colorMesh.visible = false;
      return;
    }

    const ordered = topDown ? [...items].sort((a, b) => a.wy + a.z - (b.wy + b.z)) : items;

    let drawn = 0;
    for (const item of ordered) {
      const texture = this.artwork(item.item, item.size, !!item.standing, time);
      if (!texture) continue;
      const slot = this.slotAt(drawn);
      const half = (item.size * ART_PADDING) / 2;
      const bob = item.standing ? 0 : Math.sin(time * 6) * item.size * 0.03;
      const cx = item.wx + right.x * item.spread;
      const cy =
        item.wy + right.y * item.spread + (topDown && !item.standing ? TOP_DOWN_HELD_LIFT : 0);
      const cz = item.z + bob;
      const rx = right.x * half;
      const ry = right.y * half;

      const p = slot.positions;
      // Bottom-left, bottom-right, top-right, top-left.
      p[0] = cx - rx;
      p[1] = cy - ry;
      p[2] = cz - half;
      p[3] = cx + rx;
      p[4] = cy + ry;
      p[5] = cz - half;
      p[6] = cx + rx;
      p[7] = cy + ry;
      p[8] = cz + half;
      p[9] = cx - rx;
      p[10] = cy - ry;
      p[11] = cz + half;
      slot.positionAttr.needsUpdate = true;

      if (slot.depthMaterial.map !== texture) {
        slot.depthMaterial.map = texture;
        slot.depthMaterial.needsUpdate = true;
      }
      if (slot.colorMaterial.map !== texture) {
        slot.colorMaterial.map = texture;
        slot.colorMaterial.needsUpdate = true;
      }
      // Keep colour pass strictly between grass/effects (1..2) and fading cutaway decks (3..4).
      slot.colorMesh.renderOrder = 2 + drawn * 0.001;
      slot.depthMesh.visible = true;
      slot.colorMesh.visible = true;
      drawn++;
    }

    for (let i = drawn; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot) slot.depthMesh.visible = slot.colorMesh.visible = false;
    }
    this.count = drawn;
  }

  private slotAt(index: number): HeldSlot {
    let slot = this.slots[index];
    if (slot) return slot;
    const positions = new Float32Array(12);
    const positionAttr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", positionAttr);
    geometry.setAttribute("uv", new THREE.BufferAttribute(QUAD_UVS, 2));
    geometry.setIndex(QUAD_INDICES);

    // Solid-core depth prepass: keeps carried items in front of vehicles behind the player
    // without blocking soft radial glow halos or letting items poke through buildings in front.
    const depthMaterial = new THREE.MeshBasicMaterial({
      alphaTest: 0.85,
      colorWrite: false,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const colorMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      side: THREE.DoubleSide,
    });
    const depthMesh = new THREE.Mesh(geometry, depthMaterial);
    depthMesh.frustumCulled = false;
    depthMesh.renderOrder = 0;
    const colorMesh = new THREE.Mesh(geometry, colorMaterial);
    colorMesh.frustumCulled = false;
    colorMesh.renderOrder = 2;

    this.root.add(depthMesh, colorMesh);
    slot = {
      positions,
      positionAttr,
      geometry,
      depthMaterial,
      colorMaterial,
      depthMesh,
      colorMesh,
    };
    this.slots.push(slot);
    return slot;
  }

  private artwork(
    item: QuestItem,
    size: number,
    standing: boolean,
    time: number,
  ): THREE.Texture | undefined {
    const key = `${item}|${size}|${standing ? 1 : 0}`;
    const frame = Math.floor(time * ANIMATION_HZ);
    let entry = this.artCache.get(key);
    if (entry) {
      // Refresh LRU position.
      this.artCache.delete(key);
      this.artCache.set(key, entry);
      if (entry.animated && entry.lastFrame !== frame) {
        paintArt(entry, item, standing, time);
        entry.lastFrame = frame;
        entry.texture.needsUpdate = true;
      }
      return entry.texture;
    }
    if (typeof document === "undefined") return undefined;
    const drawSize = Math.max(1, size * PIXEL_SCALE);
    const pixels = Math.min(
      MAX_ART_PX,
      Math.max(MIN_ART_PX, Math.ceil(drawSize * ART_PADDING * 2)),
    );
    const scale = pixels / (drawSize * ART_PADDING);
    const canvas = document.createElement("canvas");
    canvas.width = pixels;
    canvas.height = pixels;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const texture = pixelTexture(canvas);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;

    entry = {
      canvas,
      ctx,
      texture,
      pixels,
      drawSize,
      scale,
      animated: ANIMATED_ITEMS.has(item),
      lastFrame: frame,
    };
    paintArt(entry, item, standing, time);
    texture.needsUpdate = true;

    if (this.artCache.size >= MAX_CACHED_ART) this.evictOldest();
    this.artCache.set(key, entry);
    return texture;
  }

  private evictOldest(): void {
    for (const [key, entry] of this.artCache) {
      entry.texture.dispose();
      this.artCache.delete(key);
      return;
    }
  }

  dispose(): void {
    for (const slot of this.slots) {
      slot.geometry.dispose();
      slot.depthMaterial.dispose();
      slot.colorMaterial.dispose();
    }
    this.slots.length = 0;
    for (const entry of this.artCache.values()) entry.texture.dispose();
    this.artCache.clear();
    this.root.clear();
    this.root.removeFromParent();
  }
}

function paintArt(entry: CachedArt, item: QuestItem, standing: boolean, time: number): void {
  const { ctx, pixels, drawSize, scale } = entry;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixels, pixels);
  ctx.save();
  ctx.translate(pixels / 2, pixels / 2);
  ctx.scale(scale, scale);
  if (item === "ladder") ctx.rotate(standing ? 0.14 : Math.PI / 2 - 0.12);
  drawQuestItem(ctx, item, 0, 0, drawSize, false, time);
  ctx.restore();
}
