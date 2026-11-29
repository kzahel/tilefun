import * as THREE from "three";
import type { QuestItem } from "../../quests/Quest.js";
import type { WorldQuestHeld } from "../../quests/QuestHeld.js";
import type { WorldQuestSpread, WorldQuestThing } from "../../quests/QuestWorldItems.js";
import { FirstPersonQuestHeld } from "./FirstPersonQuestHeld.js";
import {
  BLANKET_WORLD,
  isGlowingQuestItem,
  QUEST_ART_PADDING,
  QuestItemArtCache,
} from "./QuestItemArtCache.js";

const QUAD_INDICES = [0, 1, 2, 0, 2, 3];
const QUAD_UVS = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
/** Half a world pixel south in top-down for fixture-mounted items (e.g. mailbox flags). */
const FIXTURE_LIFT = 0.5;
/** Pure flat ground marks that characters and grass stand over. */
const FLAT_GROUND_ITEMS: ReadonlySet<QuestItem> = new Set([
  "sand-x",
  "dirt-hole",
  "filled-hole",
  "snack-spot",
]);

/** Laid picnic blanket upright food offsets relative to blanket centre (world px). */
const PICNIC_FOOD: readonly { item: QuestItem; dx: number; dy: number; size: number }[] = [
  { item: "cake", dx: 0, dy: 1.6, size: 11 * 1.2 },
  { item: "apple", dx: -15, dy: -2, size: 11 * 0.7 },
  { item: "apple", dx: 14, dy: -3, size: 11 * 0.7 },
  { item: "apple", dx: 6, dy: 11, size: 11 * 0.7 },
];

interface GroundSlot {
  readonly positions: Float32Array;
  readonly positionAttr: THREE.BufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly litMaterial: THREE.MeshBasicMaterial;
  readonly emissiveMaterial: THREE.MeshBasicMaterial;
  readonly mesh: THREE.Mesh;
}

interface UprightSlot {
  readonly positions: Float32Array;
  readonly positionAttr: THREE.BufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly depthMaterial: THREE.MeshBasicMaterial;
  readonly litMaterial: THREE.MeshBasicMaterial;
  readonly emissiveMaterial: THREE.MeshBasicMaterial;
  readonly depthMesh: THREE.Mesh;
  readonly colorMesh: THREE.Mesh;
}

interface UprightEntry {
  readonly item: QuestItem;
  readonly wx: number;
  readonly wy: number;
  readonly z: number;
  readonly size: number;
  readonly todo: boolean;
  readonly phaseBucket: number;
  readonly still?: true | undefined;
}

/**
 * World-space ground-placed quest items (apples, flowers, branches, lamps, campfires,
 * dig holes, pulsing gold rings) and picnic blankets drawn inside `FirstPersonView`'s
 * 3D scene (`worldRoot`). Flat items and blankets lie on the ground beneath actors and
 * grass; upright items depth-sort with characters, buildings, trees and vehicles, and
 * non-glowing items receive sun shadows and night atmosphere lighting.
 */
export class FirstPersonQuestWorld {
  groundCount = 0;
  uprightCount = 0;
  private readonly root = new THREE.Group();
  private readonly groundSlots: GroundSlot[] = [];
  private readonly uprightSlots: UprightSlot[] = [];
  private readonly ownsArt: boolean;
  private readonly art: QuestItemArtCache;
  private readonly held: FirstPersonQuestHeld;

  constructor(
    parent: THREE.Object3D,
    private readonly shade: <T extends THREE.Material>(material: T) => T = (m) => m,
    art?: QuestItemArtCache,
  ) {
    parent.add(this.root);
    this.ownsArt = !art;
    this.art = art ?? new QuestItemArtCache();
    this.held = new FirstPersonQuestHeld(parent, shade, this.art);
  }

  update(
    things: readonly WorldQuestThing[] | undefined,
    spreads: readonly WorldQuestSpread[] | undefined,
    right: { readonly x: number; readonly y: number },
    time: number,
    topDown: boolean,
    held?: readonly WorldQuestHeld[] | undefined,
  ): void {
    this.held.update(held, right, time, topDown);
    const hasWork = !!(things?.length || spreads?.length);
    if (!hasWork) {
      this.hideAll();
      return;
    }

    let groundIndex = 0;
    const upright: UprightEntry[] = [];

    if (spreads?.length) {
      const halfW = BLANKET_WORLD.width / 2 + BLANKET_WORLD.pad;
      const halfH = BLANKET_WORLD.height / 2 + BLANKET_WORLD.pad;
      for (const spread of spreads) {
        const tex = this.art.blanket(spread.laid);
        if (tex) {
          this.writeGround(
            groundIndex++,
            spread.wx,
            spread.wy,
            spread.z,
            halfW,
            halfH,
            tex,
            1,
            true,
            -0.8,
          );
        }
        if (spread.laid) {
          for (const food of PICNIC_FOOD) {
            upright.push({
              item: food.item,
              wx: spread.wx + food.dx,
              wy: spread.wy + food.dy,
              z: spread.z + food.size * 0.54,
              size: food.size,
              todo: false,
              phaseBucket: 0,
            });
          }
        }
      }
    }

    if (things?.length) {
      for (const thing of things) {
        groundIndex = this.appendThing(thing, right, time, topDown, groundIndex, upright);
      }
    }

    this.flushUpright(upright, right, time, topDown);

    for (let i = groundIndex; i < this.groundSlots.length; i++) {
      const slot = this.groundSlots[i];
      if (slot) slot.mesh.visible = false;
    }
    this.groundCount = groundIndex;
  }

  private appendThing(
    thing: WorldQuestThing,
    right: { readonly x: number; readonly y: number },
    time: number,
    topDown: boolean,
    groundIndex: number,
    upright: UprightEntry[],
  ): number {
    let nextGround = groundIndex;
    const { item, wx, wy, z, size, done, fixed, hideRing, wobble, fixture, index, still } = thing;
    if (done && (item === "firefly-jar" || item === "starlight-stand")) {
      const oval = this.art.contactOval();
      if (oval) {
        this.writeGround(nextGround++, wx, wy, z, size * 0.34, size * 0.12, oval, 1, true, -0.7);
      }
    }
    if (!done && !hideRing) {
      const ring = this.art.goldRing();
      if (ring) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4 + index);
        this.writeGround(
          nextGround++,
          wx,
          wy,
          z,
          (size * (0.62 + 0.1 * pulse)) / 0.84,
          (size * (0.3 + 0.05 * pulse)) / 0.84,
          ring,
          0.45 + 0.4 * pulse,
          false,
          -0.6,
        );
      }
    }
    if (!item) return nextGround;

    if (FLAT_GROUND_ITEMS.has(item)) {
      const tex = this.art.item(item, size, time);
      if (tex) {
        const half = (size * QUEST_ART_PADDING) / 2;
        const offsetY = size * (item === "sand-x" ? 0.04 : 0.5);
        this.writeGround(
          nextGround++,
          wx,
          wy - offsetY,
          z,
          half,
          half,
          tex,
          1,
          !isGlowingQuestItem(item),
          -0.4,
        );
      }
      return nextGround;
    }

    const bobAmount = item === "firefly" ? 0.2 : 0.08;
    const bob =
      done || fixed || item === "star-shard"
        ? 0
        : Math.abs(Math.sin(time * 3 + index)) * size * bobAmount;
    const sway =
      wobble === undefined ? 0 : Math.sin(wobble * Math.PI * 6) * (1 - wobble) * size * 0.23;
    upright.push({
      item,
      wx: wx + right.x * sway,
      wy: wy + right.y * sway + (topDown && fixture ? FIXTURE_LIFT : 0),
      z: z + size * 0.54 + bob,
      size,
      todo: !done,
      phaseBucket: index % 4,
      ...(still ? { still } : {}),
    });
    return nextGround;
  }

  private flushUpright(
    entries: readonly UprightEntry[],
    right: { readonly x: number; readonly y: number },
    time: number,
    topDown: boolean,
  ): void {
    const ordered = topDown ? [...entries].sort((a, b) => a.wy + a.z - (b.wy + b.z)) : entries;

    let drawn = 0;
    for (const entry of ordered) {
      const texture = this.art.item(entry.item, entry.size, time, {
        todo: entry.todo,
        phaseBucket: entry.phaseBucket,
        still: entry.still,
      });
      if (!texture) continue;
      const slot = this.uprightSlotAt(drawn);
      const half = (entry.size * QUEST_ART_PADDING) / 2;
      const rx = right.x * half;
      const ry = right.y * half;
      const p = slot.positions;
      p[0] = entry.wx - rx;
      p[1] = entry.wy - ry;
      p[2] = entry.z - half;
      p[3] = entry.wx + rx;
      p[4] = entry.wy + ry;
      p[5] = entry.z - half;
      p[6] = entry.wx + rx;
      p[7] = entry.wy + ry;
      p[8] = entry.z + half;
      p[9] = entry.wx - rx;
      p[10] = entry.wy - ry;
      p[11] = entry.z + half;
      slot.positionAttr.needsUpdate = true;

      const colorMaterial = isGlowingQuestItem(entry.item)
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
      // Strictly between grass/effects (1..2) and held items / fading decks (2.5 / 3..4).
      slot.colorMesh.renderOrder = 2.05 + drawn * 0.001;
      slot.depthMesh.visible = true;
      slot.colorMesh.visible = true;
      drawn++;
    }

    for (let i = drawn; i < this.uprightSlots.length; i++) {
      const slot = this.uprightSlots[i];
      if (slot) slot.depthMesh.visible = slot.colorMesh.visible = false;
    }
    this.uprightCount = drawn;
  }

  private writeGround(
    index: number,
    cx: number,
    cy: number,
    z: number,
    halfW: number,
    halfH: number,
    texture: THREE.Texture,
    opacity: number,
    lit: boolean,
    renderOrder: number,
  ): void {
    const slot = this.groundSlotAt(index);
    const p = slot.positions;
    // Flat horizontal quad in game axes (X east, Y south, Z up):
    // bottom-left (south-west, uv 0,1), bottom-right (south-east, uv 1,1),
    // top-right (north-east, uv 1,0), top-left (north-west, uv 0,0).
    p[0] = cx - halfW;
    p[1] = cy + halfH;
    p[2] = z;
    p[3] = cx + halfW;
    p[4] = cy + halfH;
    p[5] = z;
    p[6] = cx + halfW;
    p[7] = cy - halfH;
    p[8] = z;
    p[9] = cx - halfW;
    p[10] = cy - halfH;
    p[11] = z;
    slot.positionAttr.needsUpdate = true;

    const material = lit ? slot.litMaterial : slot.emissiveMaterial;
    slot.mesh.material = material;
    if (material.map !== texture) {
      material.map = texture;
      material.needsUpdate = true;
    }
    material.opacity = opacity;
    slot.mesh.renderOrder = renderOrder;
    slot.mesh.visible = true;
  }

  private groundSlotAt(index: number): GroundSlot {
    let slot = this.groundSlots[index];
    if (slot) return slot;
    const positions = new Float32Array(12);
    const positionAttr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", positionAttr);
    geometry.setAttribute("uv", new THREE.BufferAttribute(QUAD_UVS, 2));
    geometry.setIndex(QUAD_INDICES);

    const baseGround = () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
      });
    const litMaterial = this.shade(baseGround());
    const emissiveMaterial = baseGround();
    const mesh = new THREE.Mesh(geometry, litMaterial);
    mesh.frustumCulled = false;
    this.root.add(mesh);

    slot = { positions, positionAttr, geometry, litMaterial, emissiveMaterial, mesh };
    this.groundSlots.push(slot);
    return slot;
  }

  private uprightSlotAt(index: number): UprightSlot {
    let slot = this.uprightSlots[index];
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
    colorMesh.renderOrder = 2.05;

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
    this.uprightSlots.push(slot);
    return slot;
  }

  private hideAll(): void {
    this.groundCount = 0;
    this.uprightCount = 0;
    for (const slot of this.groundSlots) slot.mesh.visible = false;
    for (const slot of this.uprightSlots) slot.depthMesh.visible = slot.colorMesh.visible = false;
  }

  dispose(): void {
    this.held.dispose();
    for (const slot of this.groundSlots) {
      slot.geometry.dispose();
      slot.litMaterial.dispose();
      slot.emissiveMaterial.dispose();
    }
    this.groundSlots.length = 0;
    for (const slot of this.uprightSlots) {
      slot.geometry.dispose();
      slot.depthMaterial.dispose();
      slot.litMaterial.dispose();
      slot.emissiveMaterial.dispose();
    }
    this.uprightSlots.length = 0;
    if (this.ownsArt) this.art.dispose();
    this.root.clear();
    this.root.removeFromParent();
  }
}
