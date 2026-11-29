import * as THREE from "three";
import type {
  QuestSparkShape,
  WorldQuestEffects,
  WorldQuestJet,
  WorldQuestSpark,
} from "../../quests/QuestWorldEffects.js";
import { INK } from "../../ui/QuestItemArt.js";
import { type PaintViewer, writeRibbon } from "./FirstPersonQuestPaint.js";

/** Cells of the shapes' alpha map, left to right. */
const SHAPES: readonly QuestSparkShape[] = ["square", "puff", "glow", "spark", "ring", "star"];
const CELL = 32;
/** A star's ink outline, as wide again as its gold by this share. */
const OUTLINE = 1.45;
const SAMPLES = 4;

const clamp = (value: number) => Math.max(0, Math.min(1, value));

function inStar(x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = 9; i < 10; j = i++) {
    const corner = (k: number) => {
      const turn = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 ? 0.45 : 1;
      return [Math.cos(turn) * r, Math.sin(turn) * r] as const;
    };
    const [xi, yi] = corner(i);
    const [xj, yj] = corner(j);
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** How much of a shape covers a point, for x and y in −1…1 (y down the picture). */
function coverage(shape: QuestSparkShape, x: number, y: number): number {
  const r = Math.hypot(x, y);
  switch (shape) {
    case "square":
      return 1;
    case "puff":
      return clamp((1 - r) / 0.15);
    case "glow":
      return r < 0.42 ? 1 - 0.48 * (r / 0.42) : clamp((0.52 * (1 - r)) / 0.58);
    case "spark":
      return Math.abs(x) < 0.2 || Math.abs(y) < 0.2 ? 1 : 0;
    case "ring":
      return clamp((0.1 - Math.abs(r - 0.86)) / 0.05);
    case "star": {
      let hits = 0;
      for (let i = 0; i < SAMPLES; i++)
        for (let j = 0; j < SAMPLES; j++)
          if (
            inStar(
              x + ((i + 0.5) / SAMPLES - 0.5) / (CELL / 2),
              y + ((j + 0.5) / SAMPLES - 0.5) / (CELL / 2),
            )
          )
            hits++;
      return hits / SAMPLES ** 2;
    }
  }
}

function shapeTexture(): THREE.DataTexture {
  const width = CELL * SHAPES.length;
  const data = new Uint8Array(width * CELL * 4);
  SHAPES.forEach((shape, cell) => {
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) {
        const a = coverage(shape, (x + 0.5) / (CELL / 2) - 1, (y + 0.5) / (CELL / 2) - 1);
        const i = (y * width + cell * CELL + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = data[i + 3] = Math.round(a * 255);
      }
  });
  const texture = new THREE.DataTexture(data, width, CELL);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** U of a shape's cell, for `u` 0…1 across it, half a texel inside. */
function cellU(shape: QuestSparkShape, u: number): number {
  const inset = 0.5 / CELL;
  return (SHAPES.indexOf(shape) + inset + u * (1 - 2 * inset)) / SHAPES.length;
}

const CORNERS = [
  [-1, -1, 0, 1],
  [1, -1, 1, 1],
  [1, 1, 1, 0],
  [-1, 1, 0, 0],
] as const;

/** One frame's sparks and jets in one mesh, rewritten every frame. */
class SparkBatch {
  readonly mesh: THREE.Mesh;
  private positions = new Float32Array(0);
  private colors = new Float32Array(0);
  private uvs = new Float32Array(0);
  private index = new Uint32Array(0);
  private vertices = 0;
  private indices = 0;
  private readonly palette = new Map<string, THREE.Color>();
  private ribbon = new Float32Array(0);

  constructor(
    parent: THREE.Object3D,
    readonly material: THREE.MeshBasicMaterial,
  ) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  get count(): number {
    return this.indices / 6;
  }

  begin(): void {
    this.vertices = this.indices = 0;
  }

  spark(spark: WorldQuestSpark, right: { readonly x: number; readonly y: number }): void {
    if (spark.alpha <= 0) return;
    if (spark.shape === "star")
      this.quad(spark, spark.width * OUTLINE, spark.width * OUTLINE, INK, right);
    this.quad(spark, spark.width, spark.height ?? spark.width, spark.color, right);
  }

  jet({ points, width, color, alpha }: WorldQuestJet, viewer: PaintViewer): void {
    if (alpha <= 0 || points.length < 2) return;
    if (this.ribbon.length < points.length * 6) this.ribbon = new Float32Array(points.length * 6);
    writeRibbon(this.ribbon, points, width / 2, viewer);
    const colour = this.colour(color);
    const u = cellU("square", 0.5);
    const first = this.reserve(points.length * 2, (points.length - 1) * 6);
    for (let i = 0; i < points.length * 2; i++)
      this.vertex(
        this.ribbon[i * 3] ?? 0,
        this.ribbon[i * 3 + 1] ?? 0,
        this.ribbon[i * 3 + 2] ?? 0,
        colour,
        alpha,
        u,
        0.5,
      );
    for (let i = 0; i < points.length - 1; i++) {
      const a = first + i * 2;
      this.square(a, a + 1, a + 3, a + 2);
    }
  }

  end(): void {
    this.mesh.visible = this.indices > 0;
    if (!this.indices) return;
    const geometry = this.mesh.geometry;
    for (const name of ["position", "color", "uv"])
      (geometry.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true;
    (geometry.getIndex() as THREE.BufferAttribute).needsUpdate = true;
    geometry.setDrawRange(0, this.indices);
  }

  /** Facing the camera along `right` and standing upright, or lying level. */
  private quad(
    spark: WorldQuestSpark,
    width: number,
    height: number,
    color: string,
    right: { readonly x: number; readonly y: number },
  ): void {
    const side = spark.side ?? 0;
    const x = spark.wx + right.x * side;
    const y = spark.wy + right.y * side;
    const colour = this.colour(color);
    const first = this.reserve(4, 6);
    for (const [a, b, u, v] of CORNERS) {
      const across = (a * width) / 2;
      const up = (b * height) / 2;
      if (spark.flat)
        // North is the picture's top.
        this.vertex(x + across, y - up, spark.z, colour, spark.alpha, cellU(spark.shape, u), v);
      else
        this.vertex(
          x + right.x * across,
          y + right.y * across,
          spark.z + up,
          colour,
          spark.alpha,
          cellU(spark.shape, u),
          v,
        );
    }
    this.square(first, first + 1, first + 2, first + 3);
  }

  private colour(css: string): THREE.Color {
    let colour = this.palette.get(css);
    if (!colour) {
      colour = new THREE.Color(css);
      this.palette.set(css, colour);
    }
    return colour;
  }

  private reserve(vertices: number, indices: number): number {
    if (
      this.vertices + vertices > this.positions.length / 3 ||
      this.indices + indices > this.index.length
    )
      this.grow(this.vertices + vertices, this.indices + indices);
    return this.vertices;
  }

  private vertex(
    x: number,
    y: number,
    z: number,
    colour: THREE.Color,
    alpha: number,
    u: number,
    v: number,
  ): void {
    const n = this.vertices++;
    this.positions.set([x, y, z], n * 3);
    this.colors.set([colour.r, colour.g, colour.b, alpha], n * 4);
    this.uvs.set([u, v], n * 2);
  }

  private square(a: number, b: number, c: number, d: number): void {
    this.index.set([a, b, c, a, c, d], this.indices);
    this.indices += 6;
  }

  private grow(vertices: number, indices: number): void {
    const capacity = 2 ** Math.ceil(Math.log2(Math.max(128, vertices, this.positions.length / 3)));
    const indexCapacity = 2 ** Math.ceil(Math.log2(Math.max(256, indices, this.index.length)));
    const keep = <T extends Float32Array | Uint32Array>(old: T, next: T) => {
      next.set(old);
      return next;
    };
    this.positions = keep(this.positions, new Float32Array(capacity * 3));
    this.colors = keep(this.colors, new Float32Array(capacity * 4));
    this.uvs = keep(this.uvs, new Float32Array(capacity * 2));
    this.index = keep(this.index, new Uint32Array(indexCapacity));
    const geometry = new THREE.BufferGeometry();
    const dynamic = (array: Float32Array, size: number) =>
      new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", dynamic(this.positions, 3));
    geometry.setAttribute("color", dynamic(this.colors, 4));
    geometry.setAttribute("uv", dynamic(this.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh.geometry.dispose();
    this.mesh.geometry = geometry;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }
}

const sparkMaterial = (alphaMap: THREE.Texture, fog: boolean) =>
  new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    alphaMap,
    fog,
  });

/**
 * Quest effects in the world, for every 3D camera: steam, spray and sand are
 * lit by the scene and hidden by what stands in front; stars, sparks, rings
 * and a glowing pet's lights shine by themselves, drawn after the night tint
 * against the scene's depth.
 */
export class FirstPersonQuestEffects {
  private readonly texture = shapeTexture();
  private readonly lit: SparkBatch;
  private readonly glowing: SparkBatch;
  private readonly scene = new THREE.Scene();

  constructor(
    worldRoot: THREE.Object3D,
    shade: <T extends THREE.Material>(material: T) => T = (m) => m,
  ) {
    this.lit = new SparkBatch(worldRoot, shade(sparkMaterial(this.texture, true)));
    // After grass, effects and held items.
    this.lit.mesh.renderOrder = 2.6;
    const root = new THREE.Group();
    // Game axes, mirrored into Three's as the view's world root is.
    root.scale.set(1, -1, 1);
    this.scene.add(root);
    this.glowing = new SparkBatch(root, sparkMaterial(this.texture, false));
  }

  /** Quads drawn in the scene and after it. */
  get counts(): { lit: number; glowing: number } {
    return { lit: this.lit.count, glowing: this.glowing.count };
  }

  update(
    effects: WorldQuestEffects | undefined,
    right: { readonly x: number; readonly y: number },
    viewer: PaintViewer,
  ): void {
    this.lit.begin();
    this.glowing.begin();
    for (const spark of effects?.sparks ?? [])
      (spark.glow ? this.glowing : this.lit).spark(spark, right);
    for (const jet of effects?.jets ?? []) this.lit.jet(jet, viewer);
    this.lit.end();
    this.glowing.end();
  }

  /** After the scene and its atmosphere, against the scene's depth. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (this.glowing.mesh.visible) renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.lit.dispose();
    this.glowing.dispose();
    this.texture.dispose();
  }
}
