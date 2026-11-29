import * as THREE from "three";
import { CHUNK_SIZE, ELEVATION_PX, TILE_SIZE } from "../../config/constants.js";
import { isRoad } from "../../road/RoadType.js";
import { CollisionFlag } from "../../world/TileRegistry.js";
import type { World } from "../../world/World.js";
import {
  FALL_HEIGHT,
  FALL_KINDS,
  FALL_MAX_LEAN,
  FALL_SHADERS,
  type FallKind,
} from "./FirstPersonFallShaders.js";
import type { WorldRect } from "./ObliqueCamera.js";

/**
 * Rain, snow and hail as drops in the world, not streaks over the screen. The
 * ground is divided into squares; each square has a few drops in turn, each of
 * which falls to a point in it, lands there (a splash, a bounce) and is
 * followed by the next. A drop is a function of its square and the clock, so
 * nothing is simulated or stored: the vertex shader places every drop
 * (`FirstPersonFallShaders`). They are drawn through the view's own camera
 * against its depth, so a wall, a tree or a body hides what falls behind it
 * and a drop ends where it meets a roof. The top-down camera and an eye draw
 * the same drops.
 */

/** A square's side in world pixels at level 1. */
export const RAIN_CELL = TILE_SIZE;
/** The most squares one view has drops for. */
export const RAIN_COLUMNS = 96;
export const RAIN_ROWS = 64;
/** Squares the top-down camera keeps beyond the ground on screen: a drop high
 * above its landing is drawn north and east of it, and a ring reaches into the
 * next square. */
const WEST = Math.ceil((FALL_HEIGHT * FALL_MAX_LEAN) / RAIN_CELL) + 1;
const SOUTH = Math.ceil(FALL_HEIGHT / RAIN_CELL) + 1;
const RING = 1;
/** How far from an eye drops fall, and from where they thin out. World pixels. */
export const EYE_RAIN_RANGE = 28 * RAIN_CELL;
const EYE_RAIN_THINS = 0.55;
/** Ground kept around an eye itself: it can look down past its own feet. */
const EYE_SURROUND = 3 * RAIN_CELL;

/** The squares a view has drops for. */
export interface RainWindow {
  /** 1, 2, 4…: squares and drops grow as the view shows more ground, so rain
   * keeps its size on screen and its count stays bounded. */
  readonly level: number;
  /** The north-west square, in squares of `RAIN_CELL × level`. */
  readonly column: number;
  readonly row: number;
  readonly columns: number;
  readonly rows: number;
}

/**
 * The squares whose drops can show over `ground`. For the top-down camera it
 * is the view's ground rectangle, and squares west and south of it are kept
 * for drops still high above their landings (`oblique`).
 */
export function rainWindow(ground: WorldRect, oblique = true): RainWindow {
  const west = oblique ? WEST : RING,
    south = oblique ? SOUTH : RING;
  for (let level = 1; ; level *= 2) {
    const cell = RAIN_CELL * level;
    const column = Math.floor(ground.left / cell) - west,
      row = Math.floor(ground.top / cell) - RING;
    const columns = Math.floor(ground.right / cell) + RING - column + 1,
      rows = Math.floor(ground.bottom / cell) + south - row + 1;
    if (columns <= RAIN_COLUMNS && rows <= RAIN_ROWS) return { level, column, row, columns, rows };
  }
}

/**
 * The ground an eye can see drops on: the part of a circle of `EYE_RAIN_RANGE`
 * around it that lies within `halfAngle` of its heading, and a little around
 * the eye itself. Half the squares of the whole circle or fewer.
 */
export function eyeRainGround(
  eye: { readonly x: number; readonly y: number; readonly yaw: number },
  halfAngle: number,
): WorldRect {
  const rect = {
    left: eye.x - EYE_SURROUND,
    right: eye.x + EYE_SURROUND,
    top: eye.y - EYE_SURROUND,
    bottom: eye.y + EYE_SURROUND,
  };
  const half = Math.min(Math.PI, halfAngle);
  const steps = 8;
  for (let step = 0; step <= steps; step++) {
    const angle = eye.yaw - half + (2 * half * step) / steps;
    const x = eye.x + Math.cos(angle) * EYE_RAIN_RANGE,
      y = eye.y + Math.sin(angle) * EYE_RAIN_RANGE;
    rect.left = Math.min(rect.left, x);
    rect.right = Math.max(rect.right, x);
    rect.top = Math.min(rect.top, y);
    rect.bottom = Math.max(rect.bottom, y);
  }
  return rect;
}

/** What a drop lands on: it soaks into soil, splashes on paving and rings on water. */
export const RAIN_SOFT = 0;
export const RAIN_HARD = 1;
export const RAIN_WATER = 2;

/**
 * Writes each square's ground into `out`, two numbers a square, rows first: its
 * height in world pixels and what it is. A square is sampled at its middle.
 */
export function sampleRainGround(
  world: Pick<World, "getChunkIfLoaded">,
  window: RainWindow,
  out: Float32Array,
): void {
  const tiles = (RAIN_CELL * window.level) / TILE_SIZE;
  let at = 0;
  for (let j = 0; j < window.rows; j++) {
    const ty = Math.floor((window.row + j + 0.5) * tiles);
    for (let i = 0; i < window.columns; i++) {
      const tx = Math.floor((window.column + i + 0.5) * tiles);
      const chunk = world.getChunkIfLoaded(
        Math.floor(tx / CHUNK_SIZE),
        Math.floor(ty / CHUNK_SIZE),
      );
      const lx = tx & (CHUNK_SIZE - 1),
        ly = ty & (CHUNK_SIZE - 1);
      out[at++] = chunk ? chunk.getHeight(lx, ly) * ELEVATION_PX : 0;
      out[at++] = !chunk
        ? RAIN_SOFT
        : isRoad(chunk.getRoad(lx, ly))
          ? RAIN_HARD
          : chunk.getCollision(lx, ly) & CollisionFlag.Water
            ? RAIN_WATER
            : RAIN_SOFT;
    }
  }
}

/** Frames between looks at the ground under a window that has not moved. */
const GROUND_FRAMES = 30;

/** How one kind falls right now. */
export interface RainFall {
  /** The share of squares with a drop, 0–1. */
  readonly density: number;
  /** How far east a drop is drawn from its landing per unit of height. */
  readonly lean: number;
}

/** The camera a view's drops are drawn through. */
export interface FallView {
  readonly camera: THREE.Camera;
  /** The view's height in pixels. */
  readonly height: number;
  /** The ground whose drops can show (`obliqueGround`, `eyeRainGround`). */
  readonly ground: WorldRect;
  /** An eye, in game axes; the top-down camera when absent. */
  readonly eye?:
    | { readonly x: number; readonly y: number; readonly yaw: number; readonly pitch: number }
    | undefined;
}

/** One kind's drops: a mesh over the squares they share. */
class FallMesh {
  readonly mesh: THREE.Mesh;
  readonly geometry = new THREE.InstancedBufferGeometry();
  readonly material: THREE.ShaderMaterial;

  constructor(readonly kind: FallKind) {
    const shader = FALL_SHADERS[kind];
    this.material = new THREE.ShaderMaterial({
      vertexShader: shader.vertex,
      fragmentShader: shader.fragment,
      uniforms: {
        viewProjection: { value: new THREE.Matrix4() },
        base: { value: new THREE.Vector2() },
        columns: { value: 1 },
        cell: { value: RAIN_CELL },
        level: { value: 1 },
        time: { value: 0 },
        density: { value: 0 },
        lean: { value: 0 },
        pixelPerW: { value: 1 },
        right: { value: new THREE.Vector2(1, 0) },
        up: { value: new THREE.Vector3(0, 0, 1) },
        range: { value: new THREE.Vector4() },
        size: { value: new THREE.Vector3() },
        lanes: { value: 1 },
        color: { value: new THREE.Vector3(...shader.color) },
      },
      depthWrite: false,
      // Rings lie on the ground and streaks stand on it: they face different ways.
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
      transparent: true,
      // The canvas keeps its own alpha.
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    const corners: number[] = [],
      parts: number[] = [],
      index: number[] = [];
    for (const [part, quad] of shader.quads.entries()) {
      corners.push(...quad);
      parts.push(part, part, part, part);
      index.push(...[0, 1, 2, 0, 2, 3].map((corner) => part * 4 + corner));
    }
    this.geometry.setAttribute("corner", new THREE.Float32BufferAttribute(corners, 2));
    this.geometry.setAttribute("part", new THREE.Float32BufferAttribute(parts, 1));
    this.geometry.setIndex(index);
    this.geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
}

/** The drops of one view: a mesh a kind, drawn against the view's depth. */
export class FallingWeather {
  readonly meshes: readonly THREE.Mesh[];
  /** Each square's height and kind of ground (`sampleRainGround`). */
  private readonly squares = new Float32Array(RAIN_COLUMNS * RAIN_ROWS * 2);
  /** The squares as an attribute that steps once every so many drops: one for
   * each number of lanes in use. */
  private readonly grounds = new Map<number, THREE.InstancedBufferAttribute>();
  private readonly kinds: readonly FallMesh[];
  private window: RainWindow | undefined;
  private world: unknown;
  /** The size of the last placed drops: 1, 2, 4… (`RainWindow.level`). */
  level = 1;
  private frames = 0;

  constructor() {
    this.kinds = FALL_KINDS.map((kind) => new FallMesh(kind));
    this.meshes = this.kinds.map((kind) => kind.mesh);
  }

  private groundFor(lanes: number): THREE.InstancedBufferAttribute {
    let ground = this.grounds.get(lanes);
    if (!ground) {
      ground = new THREE.InstancedBufferAttribute(this.squares, 2, false, lanes);
      ground.setUsage(THREE.DynamicDrawUsage);
      this.grounds.set(lanes, ground);
    }
    return ground;
  }

  /** Nothing falls: no mesh is drawn. */
  hide(): void {
    for (const { mesh } of this.kinds) mesh.visible = false;
  }

  /** Before the view is drawn through `view`: the kinds in `falls` fall, by the
   * clock at `time` seconds. */
  place(
    view: FallView,
    world: Pick<World, "getChunkIfLoaded">,
    time: number,
    falls: Readonly<Partial<Record<FallKind, RainFall>>>,
  ): void {
    const { camera, eye } = view;
    const window = rainWindow(view.ground, !eye);
    const before = this.window;
    this.level = window.level;
    const moved =
      !before ||
      before.level !== window.level ||
      before.column !== window.column ||
      before.row !== window.row ||
      before.columns !== window.columns ||
      before.rows !== window.rows;
    // Ground arrives and is dug while it rains: look again now and then.
    if (moved || world !== this.world || ++this.frames >= GROUND_FRAMES) {
      this.window = window;
      this.world = world;
      this.frames = 0;
      sampleRainGround(world, window, this.squares);
      for (const ground of this.grounds.values()) ground.needsUpdate = true;
    }
    const through = eye ? "eye" : "oblique";
    // World pixels that a screen pixel spans at clip distance 1.
    const pixelPerW = 2 / ((camera.projectionMatrix.elements[5] ?? 1) * Math.max(1, view.height));
    for (const { kind, mesh, geometry, material } of this.kinds) {
      const fall = falls[kind];
      mesh.visible = !!fall && fall.density > 0;
      if (!fall || !mesh.visible) continue;
      const shader = FALL_SHADERS[kind];
      const lanes = shader.lanes[through];
      const ground = this.groundFor(lanes);
      if (geometry.getAttribute("ground") !== ground) geometry.setAttribute("ground", ground);
      geometry.instanceCount = window.columns * window.rows * lanes;
      const uniforms = material.uniforms as FallUniforms;
      uniforms.viewProjection.value.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      uniforms.base.value.set(window.column, window.row);
      uniforms.columns.value = window.columns;
      uniforms.cell.value = RAIN_CELL * window.level;
      uniforms.level.value = window.level;
      uniforms.time.value = time;
      uniforms.density.value = fall.density;
      uniforms.lean.value = fall.lean;
      uniforms.pixelPerW.value = pixelPerW;
      uniforms.size.value.set(...shader.size[through]);
      uniforms.lanes.value = lanes;
      if (eye) {
        // Game axes: the eye's right is horizontal, its up leans with its pitch.
        const cos = Math.cos(eye.yaw),
          sin = Math.sin(eye.yaw),
          tilt = eye.pitch + Math.PI / 2;
        uniforms.right.value.set(-sin, cos);
        uniforms.up.value.set(Math.cos(tilt) * cos, Math.cos(tilt) * sin, Math.sin(tilt));
        uniforms.range.value.set(
          eye.x,
          eye.y,
          EYE_RAIN_RANGE * EYE_RAIN_THINS,
          EYE_RAIN_RANGE - RAIN_CELL,
        );
      } else {
        uniforms.right.value.set(1, 0);
        uniforms.up.value.set(0, 0, 1);
        uniforms.range.value.set(0, 0, 0, 0);
      }
    }
  }

  dispose(): void {
    for (const { geometry, material } of this.kinds) {
      geometry.dispose();
      material.dispose();
    }
    this.grounds.clear();
  }
}

interface FallUniforms {
  viewProjection: { value: THREE.Matrix4 };
  base: { value: THREE.Vector2 };
  columns: { value: number };
  cell: { value: number };
  level: { value: number };
  time: { value: number };
  density: { value: number };
  lean: { value: number };
  pixelPerW: { value: number };
  right: { value: THREE.Vector2 };
  up: { value: THREE.Vector3 };
  range: { value: THREE.Vector4 };
  size: { value: THREE.Vector3 };
  lanes: { value: number };
  [name: string]: THREE.IUniform;
}
