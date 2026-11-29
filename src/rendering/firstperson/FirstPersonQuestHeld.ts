import * as THREE from "three";
import type { WorldQuestHeld } from "../../quests/QuestHeld.js";
import { isGlowingQuestItem, QUEST_ART_PADDING, QuestItemArtCache } from "./QuestItemArtCache.js";

/** Half a world pixel south in top-down so a carried glow never z-fights with a flat 2D actor card
 * while staying well inside the character's footprint for building/tree/wall occlusion. */
const TOP_DOWN_HELD_LIFT = 0.5;
const QUAD_INDICES = [0, 1, 2, 0, 2, 3];
// Canvas origin is top-left (`flipY = false`): bottom-left, bottom-right, top-right, top-left.
const QUAD_UVS = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);

interface HeldSlot {
  readonly positions: Float32Array;
  readonly positionAttr: THREE.BufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly depthMaterial: THREE.MeshBasicMaterial;
  readonly litMaterial: THREE.MeshBasicMaterial;
  readonly emissiveMaterial: THREE.MeshBasicMaterial;
  readonly depthMesh: THREE.Mesh;
  readonly colorMesh: THREE.Mesh;
}

/**
 * World-space held, handed and standing quest items drawn inside `FirstPersonView`'s
 * 3D scene (`worldRoot`), so buildings, trees, walls, roofs, vehicles and scene
 * lighting (sun shadows and night atmosphere) treat them like real world objects.
 */
export class FirstPersonQuestHeld {
  count = 0;
  private readonly root = new THREE.Group();
  private readonly slots: HeldSlot[] = [];
  private readonly ownsArt: boolean;
  private readonly art: QuestItemArtCache;

  constructor(
    parent: THREE.Object3D,
    private readonly shade: <T extends THREE.Material>(material: T) => T = (m) => m,
    art?: QuestItemArtCache,
  ) {
    parent.add(this.root);
    this.ownsArt = !art;
    this.art = art ?? new QuestItemArtCache();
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
      const texture = this.art.item(item.item, item.size, time, {
        rotateLadder: true,
        standing: item.standing,
      });
      if (!texture) continue;
      const slot = this.slotAt(drawn);
      const half = (item.size * QUEST_ART_PADDING) / 2;
      const bob = item.standing ? 0 : Math.sin(time * 6) * item.size * 0.03;
      const cx = item.wx + right.x * item.spread;
      const cy =
        item.wy + right.y * item.spread + (topDown && !item.standing ? TOP_DOWN_HELD_LIFT : 0);
      const cz = item.z + bob;
      const rx = right.x * half;
      const ry = right.y * half;

      const p = slot.positions;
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

      const colorMaterial = isGlowingQuestItem(item.item)
        ? slot.emissiveMaterial
        : slot.litMaterial;
      slot.colorMesh.material = colorMaterial;
      if (slot.depthMaterial.map !== texture) {
        slot.depthMaterial.map = texture;
        slot.depthMaterial.needsUpdate = true;
      }
      if (colorMaterial.map !== texture) {
        colorMaterial.map = texture;
        colorMaterial.needsUpdate = true;
      }
      // Keep colour pass strictly between grass/effects (1..2) and fading cutaway decks (3..4).
      slot.colorMesh.renderOrder = 2.5 + drawn * 0.001;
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

    const depthMaterial = new THREE.MeshBasicMaterial({
      alphaTest: 0.85,
      colorWrite: false,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const baseColor = () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthTest: true,
        depthWrite: false,
        depthFunc: THREE.LessEqualDepth,
        side: THREE.DoubleSide,
      });
    const litMaterial = this.shade(baseColor());
    const emissiveMaterial = baseColor();
    const depthMesh = new THREE.Mesh(geometry, depthMaterial);
    depthMesh.frustumCulled = false;
    depthMesh.renderOrder = 0;
    const colorMesh = new THREE.Mesh(geometry, litMaterial);
    colorMesh.frustumCulled = false;
    colorMesh.renderOrder = 2.5;

    this.root.add(depthMesh, colorMesh);
    slot = {
      positions,
      positionAttr,
      geometry,
      depthMaterial,
      litMaterial,
      emissiveMaterial,
      depthMesh,
      colorMesh,
    };
    this.slots.push(slot);
    return slot;
  }

  dispose(): void {
    for (const slot of this.slots) {
      slot.geometry.dispose();
      slot.depthMaterial.dispose();
      slot.litMaterial.dispose();
      slot.emissiveMaterial.dispose();
    }
    this.slots.length = 0;
    if (this.ownsArt) this.art.dispose();
    this.root.clear();
    this.root.removeFromParent();
  }
}
