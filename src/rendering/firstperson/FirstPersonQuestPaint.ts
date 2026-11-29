import * as THREE from "three";
import type {
  WorldQuestGate,
  WorldQuestPaint,
  WorldQuestSquare,
} from "../../quests/QuestGroundPaint.js";
import { GOLD, INK } from "../../ui/QuestItemArt.js";
import { drawChecks } from "../../ui/QuestRacePictures.js";
import { smoothTexture } from "./QuestItemArtCache.js";

const QUAD_INDICES = [0, 1, 2, 0, 2, 3];
const QUAD_UVS = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
/** Over rings and blankets, under flat items lying on the paint. */
const PAINT_ORDER = -0.5;
/** Texture pixels per world pixel, within the largest texture side. */
const TEXELS = 4;
const MAX_TEXTURE = 1024;
/** A crossing line's depth along the road and its border, in world pixels. */
const LINE_DEPTH = 10;
const LINE_BORDER = 2;
/** The jump arch: least post height, headroom over the height a jump must
 * clear, how far its top leans back toward the driver, and its stroke (shade,
 * gold, highlight) in world pixels. */
const ARCH = { lift: 62, headroom: 28, lean: 42, weight: 5, segments: 16 } as const;
const ARCH_LAYERS = [
  { color: "#965922", weight: ARCH.weight * 1.4 },
  { color: "#ffc84d", weight: ARCH.weight },
  { color: "#fff1a3", weight: ARCH.weight * 0.27 },
] as const;
/** Where the camera looks from: a point (an eye) or, for the top-down camera, a direction. */
export type PaintViewer =
  | { readonly x: number; readonly y: number; readonly z: number }
  | { readonly direction: readonly [x: number, y: number, z: number] };
/** The fixed top-down camera looks north and down at 45°: toward it is south and up. */
export const TOP_DOWN_VIEWER: PaintViewer = { direction: [0, Math.SQRT1_2, Math.SQRT1_2] };

type Vec = readonly [x: number, y: number, z: number];

interface Quad {
  readonly positions: Float32Array;
  readonly attr: THREE.BufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshBasicMaterial;
  readonly mesh: THREE.Mesh;
}

/** A ribbon's strokes are meshes like a quad's, just longer. */
type Ribbon = Quad;

/**
 * What quests paint on the ground and raise over roads, inside a 3D view's world
 * for every camera: delivery squares, chequered crossing lines with the next
 * gate's arrow, and the gold arch over a jump. Lit and hidden like the ground and
 * props they belong to; gates other than the next are faint.
 */
export class FirstPersonQuestPaint {
  quadCount = 0;
  archCount = 0;
  private readonly root = new THREE.Group();
  private readonly quads: Quad[] = [];
  private readonly ribbons: Ribbon[][] = [];
  private readonly textures = new Map<string, THREE.Texture>();

  constructor(
    parent: THREE.Object3D,
    private readonly shade: <T extends THREE.Material>(material: T) => T = (m) => m,
  ) {
    parent.add(this.root);
  }

  update(paint: WorldQuestPaint | undefined, time: number, viewer: PaintViewer): void {
    this.quadCount = 0;
    let arches = 0;
    for (const square of paint?.squares ?? []) this.square(square);
    const pulse = 0.78 + 0.22 * Math.sin(time * 5);
    for (const gate of paint?.gates ?? []) {
      if (gate.airborne) this.arch(arches++, gate, viewer);
      else this.line(gate, pulse);
      if (gate.next) this.arrow(gate);
    }
    for (let i = this.quadCount; i < this.quads.length; i++) {
      const quad = this.quads[i];
      if (quad) quad.mesh.visible = false;
    }
    for (let i = arches; i < this.ribbons.length; i++)
      for (const ribbon of this.ribbons[i] ?? []) ribbon.mesh.visible = false;
    this.archCount = arches;
  }

  private square({ wx, wy, z, half, alpha }: WorldQuestSquare) {
    const texture = this.texture(`square|${half}`, half * 2 + 4, half * 2 + 4, (ctx) => {
      for (const [color, width] of [
        [INK, 2],
        [GOLD, 1],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.strokeRect(2, 2, half * 2, half * 2);
      }
    });
    const extent = half + 2;
    this.quad([wx, wy, z], [extent, 0], [0, extent], texture, alpha);
  }

  /** A chequered strip across the road, gold under the next gate. */
  private line(gate: WorldQuestGate, pulse: number) {
    const { halfWidth, next } = gate;
    const width = halfWidth * 2 + LINE_BORDER * 2;
    const depth = LINE_DEPTH + LINE_BORDER * 2;
    const columns = Math.ceil(halfWidth / 4);
    const texture = this.texture(`line|${halfWidth}|${next}`, width, depth, (ctx) => {
      ctx.fillStyle = next ? GOLD : INK;
      ctx.fillRect(0, 0, width, depth);
      ctx.translate(LINE_BORDER, LINE_BORDER);
      drawChecks(ctx, halfWidth * 2, LINE_DEPTH, columns);
    });
    const [fx, fy] = gate.forward;
    this.quad(
      [gate.wx, gate.wy, gate.z],
      [-fy * (width / 2), fx * (width / 2)],
      [fx * (depth / 2), fy * (depth / 2)],
      texture,
      next ? pulse : 0.3,
    );
  }

  /** A chevron on the approach pointing the way through; over a jump, at the
   * height the jump must clear. */
  private arrow(gate: WorldQuestGate) {
    const texture = this.texture("arrow", 14, 24, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(12, 12);
      ctx.lineTo(2, 22);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    });
    const [fx, fy] = gate.forward;
    const z = gate.airborne ? Math.max(gate.z, gate.minHeight) : gate.z;
    // The texture's x runs along travel and its y across, as the canvas drew it.
    this.quad(
      [gate.wx - fx * 23, gate.wy - fy * 23, z],
      [fx * 7, fy * 7],
      [-fy * 12, fx * 12],
      texture,
      1,
    );
  }

  /** Both verge posts and the arch between them, leaning back toward the
   * approach; stroked as ribbons turned toward the camera. */
  private arch(index: number, gate: WorldQuestGate, viewer: PaintViewer) {
    const [fx, fy] = gate.forward;
    const tx = -fy * gate.halfWidth;
    const ty = fx * gate.halfWidth;
    // Tall enough that a car clearing the jump flies through, not over it.
    const lift = Math.max(ARCH.lift, gate.minHeight - gate.z + ARCH.headroom);
    const top = gate.z + lift;
    const from: Vec = [gate.wx - tx, gate.wy - ty, top];
    const to: Vec = [gate.wx + tx, gate.wy + ty, top];
    const bend: Vec = [gate.wx - fx * ARCH.lean, gate.wy - fy * ARCH.lean, gate.z + lift * 1.3];
    const points: Vec[] = [[from[0], from[1], gate.z]];
    for (let i = 0; i <= ARCH.segments; i++) {
      const t = i / ARCH.segments;
      const a = (1 - t) ** 2;
      const b = 2 * t * (1 - t);
      const c = t * t;
      points.push([
        a * from[0] + b * bend[0] + c * to[0],
        a * from[1] + b * bend[1] + c * to[1],
        a * from[2] + b * bend[2] + c * to[2],
      ]);
    }
    points.push([to[0], to[1], gate.z]);
    const layers = this.ribbonsAt(index, points.length);
    for (const [layer, { weight }] of ARCH_LAYERS.entries()) {
      const ribbon = layers[layer];
      if (!ribbon) continue;
      writeRibbon(ribbon.positions, points, weight / 2, viewer);
      ribbon.attr.needsUpdate = true;
      ribbon.material.opacity = gate.next ? 1 : 0.3;
      ribbon.mesh.visible = true;
    }
  }

  private quad(
    [cx, cy, z]: Vec,
    [ux, uy]: readonly [number, number],
    [vx, vy]: readonly [number, number],
    texture: THREE.Texture | undefined,
    opacity: number,
  ) {
    if (!texture) return;
    const quad = this.quadAt(this.quadCount++);
    const p = quad.positions;
    // Corners as the UVs run: canvas bottom-left, bottom-right, top-right, top-left.
    p.set(
      [
        cx - ux + vx,
        cy - uy + vy,
        z,
        cx + ux + vx,
        cy + uy + vy,
        z,
        cx + ux - vx,
        cy + uy - vy,
        z,
        cx - ux - vx,
        cy - uy - vy,
        z,
      ],
      0,
    );
    quad.attr.needsUpdate = true;
    if (quad.material.map !== texture) {
      quad.material.map = texture;
      quad.material.needsUpdate = true;
    }
    quad.material.opacity = opacity;
    quad.mesh.visible = true;
  }

  private quadAt(index: number): Quad {
    const existing = this.quads[index];
    if (existing) return existing;
    const positions = new Float32Array(12);
    const attr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", attr);
    geometry.setAttribute("uv", new THREE.BufferAttribute(QUAD_UVS, 2));
    geometry.setIndex(QUAD_INDICES);
    const material = this.shade(
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = PAINT_ORDER;
    this.root.add(mesh);
    const quad = { positions, attr, geometry, material, mesh };
    this.quads.push(quad);
    return quad;
  }

  private ribbonsAt(index: number, points: number): Ribbon[] {
    const existing = this.ribbons[index];
    if (existing) return existing;
    const indices: number[] = [];
    for (let i = 0; i < points - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    const layers = ARCH_LAYERS.map(({ color }, layer) => {
      const positions = new Float32Array(points * 6);
      const attr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", attr);
      geometry.setIndex(indices);
      const material = this.shade(
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          depthWrite: false,
          // A beacon down the run-up: haze must not grey it out.
          fog: false,
          side: THREE.DoubleSide,
        }),
      );
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      // With the upright quest items, each stroke over the last.
      mesh.renderOrder = 2.02 + layer * 0.001;
      this.root.add(mesh);
      return { positions, attr, geometry, material, mesh };
    });
    this.ribbons[index] = layers;
    return layers;
  }

  private texture(
    key: string,
    width: number,
    height: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ): THREE.Texture | undefined {
    const cached = this.textures.get(key);
    if (cached) return cached;
    if (typeof document === "undefined") return undefined;
    const scale = Math.min(TEXELS, MAX_TEXTURE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.scale(scale, scale);
    paint(ctx);
    const texture = smoothTexture(canvas);
    this.textures.set(key, texture);
    return texture;
  }

  dispose(): void {
    for (const quad of this.quads) {
      quad.geometry.dispose();
      quad.material.dispose();
    }
    for (const ribbon of this.ribbons.flat()) {
      ribbon.geometry.dispose();
      ribbon.material.dispose();
    }
    for (const texture of this.textures.values()) texture.dispose();
    this.quads.length = 0;
    this.ribbons.length = 0;
    this.textures.clear();
    this.root.clear();
    this.root.removeFromParent();
  }
}

/** A polyline stroked `half` wide either side, across both its run and the
 * line of sight, so it keeps its width from every side. */
export function writeRibbon(
  out: Float32Array,
  points: readonly Vec[],
  half: number,
  viewer: PaintViewer,
): void {
  for (const [i, point] of points.entries()) {
    const before = points[Math.max(0, i - 1)] ?? point;
    const after = points[Math.min(points.length - 1, i + 1)] ?? point;
    const run = [after[0] - before[0], after[1] - before[1], after[2] - before[2]] as const;
    const sight =
      "direction" in viewer
        ? viewer.direction
        : ([viewer.x - point[0], viewer.y - point[1], viewer.z - point[2]] as const);
    let sx = run[1] * sight[2] - run[2] * sight[1];
    let sy = run[2] * sight[0] - run[0] * sight[2];
    let sz = run[0] * sight[1] - run[1] * sight[0];
    const length = Math.hypot(sx, sy, sz);
    if (length < 1e-6) [sx, sy, sz] = [1, 0, 0];
    else [sx, sy, sz] = [sx / length, sy / length, sz / length];
    out.set(
      [
        point[0] - sx * half,
        point[1] - sy * half,
        point[2] - sz * half,
        point[0] + sx * half,
        point[1] + sy * half,
        point[2] + sz * half,
      ],
      i * 6,
    );
  }
}
