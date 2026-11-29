import * as THREE from "three";
import { requestGameSprite } from "../../assets/GameAssets.js";
import type { Spritesheet } from "../../assets/Spritesheet.js";
import { PIXEL_SCALE } from "../../config/constants.js";
import {
  type DrawPet,
  drawQuestMark,
  petPictureSource,
  QUEST_MARK_BOX,
  type QuestMarkPicture,
  questMarkBounce,
} from "../../ui/QuestMarkerArt.js";
import type { WorldQuestMark } from "../../ui/QuestMarkers.js";
import { FIRST_PERSON_FOV, type FirstPersonEye } from "./FirstPersonCamera.js";
import { pixelTexture } from "./FirstPersonImages.js";

const QUAD_INDICES = [0, 1, 2, 0, 2, 3];
const QUAD_UVS = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
/** Texture pixels per screen pixel of `QUEST_MARK_BOX`. */
const RESOLUTION = 2;
const MAX_CACHED = 48;
/** How strongly a mark shows through whatever stands in front of it. */
const GHOST_OPACITY = 0.32;
/** Away from a 3D eye, marks keep at least this share of their top-down size on
 * screen, so a giver across the park can still be picked out. */
const FAR_SCREEN_SHARE = 0.6;
/** The view height a headset's marks are sized for. */
const HEADSET_HEIGHT = 900;

/** How a frame's camera shows a mark: top-down at its fixed scale, or from an eye. */
export type QuestMarkCamera =
  | { readonly topDownScale: number }
  | { readonly eye: FirstPersonEye; readonly height: number | undefined };

interface Slot {
  readonly positions: Float32Array;
  readonly positionAttr: THREE.BufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly frontMaterial: THREE.MeshBasicMaterial;
  readonly ghostMaterial: THREE.MeshBasicMaterial;
  readonly front: THREE.Mesh;
  readonly ghost: THREE.Mesh;
}

interface Art {
  readonly texture: THREE.Texture;
  /** A pet's sheet had not loaded when it was painted: paint it again later. */
  complete: boolean;
}

/**
 * Quest marks in the world (the `!`, `?` and hearts over people, pets and places,
 * and a nearby offer's bubble), for every 3D camera. They are signals rather
 * than things, so they stay self-lit: drawn after the scene's night tint, without
 * fog, at a size that stays readable from afar. Nearer things hide them, and a
 * faint ghost still shows where a hidden mark is. Edge marks toward things off
 * screen stay on the UI canvas (`drawQuestEdgeMarkers`).
 */
export class FirstPersonQuestMarkers {
  count = 0;
  private readonly scene = new THREE.Scene();
  private readonly root = new THREE.Group();
  private readonly slots: Slot[] = [];
  private readonly art = new Map<string, Art>();

  constructor(private readonly sheets: ReadonlyMap<string, Spritesheet>) {
    // Game axes, mirrored into Three's as the view's world root is.
    this.root.scale.set(1, -1, 1);
    this.scene.add(this.root);
  }

  update(
    marks: readonly WorldQuestMark[] | undefined,
    right: { readonly x: number; readonly y: number },
    time: number,
    camera: QuestMarkCamera,
  ): void {
    let drawn = 0;
    const bounce = questMarkBounce(time);
    for (const mark of marks ?? []) {
      const texture = this.texture(mark);
      if (!texture) continue;
      const unit = worldPerScreenPixel(camera, mark);
      const lift = mark.bubble && mark.picture ? 0 : -bounce * unit;
      const left = QUEST_MARK_BOX.anchorX * unit;
      const rightReach = (QUEST_MARK_BOX.width - QUEST_MARK_BOX.anchorX) * unit;
      const top = mark.z + lift + QUEST_MARK_BOX.anchorY * unit;
      const bottom = mark.z + lift - (QUEST_MARK_BOX.height - QUEST_MARK_BOX.anchorY) * unit;
      const slot = this.slotAt(drawn++);
      const p = slot.positions;
      p[0] = mark.wx - right.x * left;
      p[1] = mark.wy - right.y * left;
      p[2] = bottom;
      p[3] = mark.wx + right.x * rightReach;
      p[4] = mark.wy + right.y * rightReach;
      p[5] = bottom;
      p[6] = p[3];
      p[7] = p[4];
      p[8] = top;
      p[9] = p[0];
      p[10] = p[1];
      p[11] = top;
      slot.positionAttr.needsUpdate = true;
      for (const material of [slot.frontMaterial, slot.ghostMaterial])
        if (material.map !== texture) {
          material.map = texture;
          material.needsUpdate = true;
        }
      // Later marks over earlier ones, as the UI canvas drew them.
      slot.front.renderOrder = 2 + drawn * 0.001;
      slot.ghost.renderOrder = 1 + drawn * 0.001;
      slot.front.visible = slot.ghost.visible = true;
    }
    for (let i = drawn; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot) slot.front.visible = slot.ghost.visible = false;
    }
    this.count = drawn;
  }

  /** After the scene and its atmosphere, against the scene's depth. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (this.count) renderer.render(this.scene, camera);
  }

  private texture(mark: QuestMarkPicture): THREE.Texture | undefined {
    const key = `${mark.glyph}|${mark.tone}|${mark.bubble ? 1 : 0}|${mark.picture ?? ""}|${mark.timeWindow ?? ""}`;
    const cached = this.art.get(key);
    if (cached?.complete) return cached.texture;
    if (typeof document === "undefined") return undefined;
    const canvas = (cached?.texture.image as HTMLCanvasElement | undefined) ?? makeCanvas();
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    let complete = true;
    const drawPet: DrawPet = (petType, to) => {
      const sheet = this.sheets.get(petType);
      const source = petPictureSource(petType);
      if (!sheet) {
        complete = false;
        void requestGameSprite(this.sheets, petType);
        return;
      }
      if (!source) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sheet.image,
        source.srcX,
        source.srcY,
        source.srcWidth,
        source.srcHeight,
        to.x,
        to.y,
        to.width,
        to.height,
      );
    };
    ctx.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0);
    ctx.clearRect(0, 0, QUEST_MARK_BOX.width, QUEST_MARK_BOX.height);
    drawQuestMark(ctx, mark, QUEST_MARK_BOX.anchorX, QUEST_MARK_BOX.anchorY, drawPet);
    if (cached) {
      cached.complete = complete;
      cached.texture.needsUpdate = true;
      return cached.texture;
    }
    const texture = pixelTexture(canvas);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    if (this.art.size >= MAX_CACHED) this.evictOldest();
    this.art.set(key, { texture, complete });
    return texture;
  }

  private evictOldest(): void {
    for (const [key, entry] of this.art) {
      entry.texture.dispose();
      this.art.delete(key);
      return;
    }
  }

  private slotAt(index: number): Slot {
    const existing = this.slots[index];
    if (existing) return existing;
    const positions = new Float32Array(12);
    const positionAttr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", positionAttr);
    geometry.setAttribute("uv", new THREE.BufferAttribute(QUAD_UVS, 2));
    geometry.setIndex(QUAD_INDICES);
    const material = (ghost: boolean) =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: ghost ? GHOST_OPACITY : 1,
        depthTest: true,
        depthWrite: false,
        depthFunc: ghost ? THREE.GreaterDepth : THREE.LessEqualDepth,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      });
    const frontMaterial = material(false);
    const ghostMaterial = material(true);
    const front = new THREE.Mesh(geometry, frontMaterial);
    const ghost = new THREE.Mesh(geometry, ghostMaterial);
    front.frustumCulled = ghost.frustumCulled = false;
    this.root.add(ghost, front);
    const slot = { positions, positionAttr, geometry, frontMaterial, ghostMaterial, front, ghost };
    this.slots.push(slot);
    return slot;
  }

  dispose(): void {
    for (const slot of this.slots) {
      slot.geometry.dispose();
      slot.frontMaterial.dispose();
      slot.ghostMaterial.dispose();
    }
    this.slots.length = 0;
    for (const { texture } of this.art.values()) texture.dispose();
    this.art.clear();
    this.root.clear();
  }
}

/**
 * World pixels per screen pixel of a mark's picture. Top-down shows it at the
 * size the UI canvas drew it. An eye shows it at its size in the world at zoom
 * 1 close by, and further away at no less than `FAR_SCREEN_SHARE` of that.
 */
export function worldPerScreenPixel(
  camera: QuestMarkCamera,
  at: { readonly wx: number; readonly wy: number; readonly z: number },
): number {
  if ("topDownScale" in camera) return 1 / camera.topDownScale;
  const { eye } = camera;
  const distance = Math.hypot(at.wx - eye.x, at.wy - eye.y, at.z - eye.z);
  const height = camera.height ?? HEADSET_HEIGHT;
  const spread = (2 * Math.tan(((FIRST_PERSON_FOV / 2) * Math.PI) / 180)) / Math.max(1, height);
  return Math.max(1 / PIXEL_SCALE, distance * spread * FAR_SCREEN_SHARE);
}

function makeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = QUEST_MARK_BOX.width * RESOLUTION;
  canvas.height = QUEST_MARK_BOX.height * RESOLUTION;
  return canvas;
}
