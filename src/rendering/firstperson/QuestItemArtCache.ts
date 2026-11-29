import * as THREE from "three";
import { PIXEL_SCALE } from "../../config/constants.js";
import type { QuestItem } from "../../quests/Quest.js";
import { drawQuestItem, GOLD, INK } from "../../ui/QuestItemArt.js";
import { pixelTexture } from "./FirstPersonImages.js";

/** Canvas covers twice the nominal item size so radial glows, outlines and rotated ladders never clip. */
export const QUEST_ART_PADDING = 2;
/** Checked picnic blanket dimensions in world pixels (plus border padding). */
export const BLANKET_WORLD = { width: 48, height: 30, pad: 2, cols: 8, rows: 5 } as const;

const MIN_ART_PX = 64;
const MAX_ART_PX = 256;
const MAX_CACHED_ART = 96;
const ANIMATION_HZ = 20;

/** Items whose procedural artwork animates with time (flickering fireflies, steam, starlight,
 * a cheering finish flag). */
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
  "race-flag",
]);

/** Self-lit quest items that emit light and stay unshaded by sun shadows. */
const GLOWING_ITEMS: ReadonlySet<QuestItem> = new Set([
  "lit-lantern",
  "lit-park-lamp",
  "lit-porch-light",
  "nightlight",
  "owl-watch-lamp",
  "lit-snack-bowl",
  "lit-fire-circle",
  "lit-midnight-fire-circle",
  "firefly",
  "firefly-jar",
  "star-shard",
  "gathered-stars",
  "starlight-stand",
]);

export function isGlowingQuestItem(item: QuestItem): boolean {
  return GLOWING_ITEMS.has(item);
}

interface CachedArt {
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.Texture;
  readonly pixels: number;
  readonly drawSize: number;
  readonly scale: number;
  readonly animated: boolean;
  lastFrame: number;
}

export interface QuestArtKey {
  readonly standing?: boolean | undefined;
  readonly rotateLadder?: boolean | undefined;
  readonly todo?: boolean | undefined;
  /** Bucketed phase offset for staggered firefly / star-shard twinkling. */
  readonly phaseBucket?: number | undefined;
  /** Painted once at rest, though the picture can move. */
  readonly still?: boolean | undefined;
}

/** Shared bounded texture cache for procedural quest items, blankets and ground rings. */
export class QuestItemArtCache {
  private readonly items = new Map<string, CachedArt>();
  private readonly blankets = new Map<boolean, THREE.Texture>();
  private ringTexture: THREE.Texture | undefined;
  private ovalTexture: THREE.Texture | undefined;

  item(
    item: QuestItem,
    size: number,
    time: number,
    options: QuestArtKey = {},
  ): THREE.Texture | undefined {
    const todo = !!options.todo && item === "flower";
    const rotateLadder = !!options.rotateLadder && item === "ladder";
    const standing = rotateLadder && !!options.standing;
    const phaseBucket =
      item === "firefly" || item === "star-shard" ? (options.phaseBucket ?? 0) : 0;
    const still = !!options.still;
    const key = `${item}|${size}|${rotateLadder ? (standing ? "ls" : "lh") : ""}|${todo ? 1 : 0}|${phaseBucket}${still ? "|s" : ""}`;
    const itemTime = still ? 0 : phaseBucket ? time + phaseBucket * 0.7 : time;
    const frame = Math.floor(itemTime * ANIMATION_HZ);
    let entry = this.items.get(key);
    if (entry) {
      this.items.delete(key);
      this.items.set(key, entry);
      if (entry.animated && entry.lastFrame !== frame) {
        paintItem(entry, item, rotateLadder, standing, todo, itemTime);
        entry.lastFrame = frame;
        entry.texture.needsUpdate = true;
      }
      return entry.texture;
    }
    if (typeof document === "undefined") return undefined;
    const drawSize = Math.max(1, size * PIXEL_SCALE);
    const pixels = Math.min(
      MAX_ART_PX,
      Math.max(MIN_ART_PX, Math.ceil(drawSize * QUEST_ART_PADDING * 2)),
    );
    const scale = pixels / (drawSize * QUEST_ART_PADDING);
    const canvas = document.createElement("canvas");
    canvas.width = pixels;
    canvas.height = pixels;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const texture = smoothTexture(canvas);
    entry = {
      ctx,
      texture,
      pixels,
      drawSize,
      scale,
      animated: !still && ANIMATED_ITEMS.has(item),
      lastFrame: frame,
    };
    paintItem(entry, item, rotateLadder, standing, todo, itemTime);
    texture.needsUpdate = true;

    if (this.items.size >= MAX_CACHED_ART) this.evictOldest();
    this.items.set(key, entry);
    return texture;
  }

  blanket(laid: boolean): THREE.Texture | undefined {
    const existing = this.blankets.get(laid);
    if (existing) return existing;
    if (typeof document === "undefined") return undefined;
    const totalW = BLANKET_WORLD.width + BLANKET_WORLD.pad * 2;
    const totalH = BLANKET_WORLD.height + BLANKET_WORLD.pad * 2;
    const scale = PIXEL_SCALE * 2;
    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    ctx.scale(scale, scale);
    const left = BLANKET_WORLD.pad;
    const top = BLANKET_WORLD.pad;
    const { width, height, cols, rows } = BLANKET_WORLD;
    ctx.lineJoin = "round";
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.strokeRect(left, top, width, height);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = (row + col) % 2 ? "#fff6dc" : "#e8404f";
        ctx.fillRect(
          left + (col * width) / cols,
          top + (row * height) / rows,
          width / cols + 0.15,
          height / rows + 0.15,
        );
      }
    }
    if (laid) {
      const cx = totalW / 2;
      const cy = totalH / 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + side * 17, cy + 6, 5, 3, 0, 0, Math.PI * 2);
        ctx.lineWidth = 0.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
    }
    const texture = smoothTexture(canvas);
    this.blankets.set(laid, texture);
    return texture;
  }

  goldRing(): THREE.Texture | undefined {
    if (this.ringTexture) return this.ringTexture;
    if (typeof document === "undefined") return undefined;
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
    ctx.lineWidth = size * 0.085;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    this.ringTexture = smoothTexture(canvas);
    return this.ringTexture;
  }

  contactOval(): THREE.Texture | undefined {
    if (this.ovalTexture) return this.ovalTexture;
    if (typeof document === "undefined") return undefined;
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.fillStyle = "#35270f60";
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
    ctx.fill();
    this.ovalTexture = smoothTexture(canvas);
    return this.ovalTexture;
  }

  private evictOldest(): void {
    for (const [key, entry] of this.items) {
      entry.texture.dispose();
      this.items.delete(key);
      return;
    }
  }

  dispose(): void {
    for (const entry of this.items.values()) entry.texture.dispose();
    this.items.clear();
    for (const texture of this.blankets.values()) texture.dispose();
    this.blankets.clear();
    this.ringTexture?.dispose();
    this.ringTexture = undefined;
    this.ovalTexture?.dispose();
    this.ovalTexture = undefined;
  }
}

/** A canvas as a mipmapped texture that stays soft from far and close. */
export function smoothTexture(canvas: HTMLCanvasElement): THREE.Texture {
  const texture = pixelTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

function paintItem(
  entry: CachedArt,
  item: QuestItem,
  rotateLadder: boolean,
  standing: boolean,
  todo: boolean,
  time: number,
): void {
  const { ctx, pixels, drawSize, scale } = entry;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixels, pixels);
  ctx.save();
  ctx.translate(pixels / 2, pixels / 2);
  ctx.scale(scale, scale);
  if (rotateLadder) ctx.rotate(standing ? 0.14 : Math.PI / 2 - 0.12);
  drawQuestItem(ctx, item, 0, 0, drawSize, todo, time);
  ctx.restore();
}
