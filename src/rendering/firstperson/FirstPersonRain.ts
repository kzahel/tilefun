import * as THREE from "three";
import { CHUNK_SIZE, ELEVATION_PX, TILE_SIZE } from "../../config/constants.js";
import { isRoad } from "../../road/RoadType.js";
import { CollisionFlag } from "../../world/TileRegistry.js";
import type { World } from "../../world/World.js";
import type { WorldRect } from "./ObliqueCamera.js";

/**
 * Rain in the top-down view as drops in the world, not streaks over the screen.
 * The ground is divided into squares; each square has one drop at a time, which
 * falls to a point in it, splashes there and is followed by the next. A drop is
 * a function of its square and the clock, so nothing is simulated or stored:
 * the vertex shader places every drop. They are drawn through the view's own
 * camera against its depth, so a wall, a tree or a body hides the rain behind
 * it and a drop ends where it meets a roof.
 */

/** A square's side in world pixels at level 1. */
export const RAIN_CELL = TILE_SIZE;
/** The most squares one view has drops for. */
export const RAIN_COLUMNS = 96;
export const RAIN_ROWS = 64;
/** Drops falling in turn on one square. */
const LANES = 5;
/** A drop is drawn through at most this much height above its landing, at level 1. */
const FALL = 176;
/** World pixels a second, for the slowest and the usual drop. */
const SPEED = 300;
const SLOWEST = 0.85;
/** The farthest east a drop is drawn from its landing per unit of height. */
export const RAIN_MAX_LEAN = 0.4;
/** Seconds into its turn that a square's drop lands, and the least a turn lasts. */
const LAND = FALL / (SPEED * SLOWEST);
const TURN = LAND + 0.5;
/** Squares kept beyond the ground on screen: a drop high above its landing is
 * drawn north and east of it, and a ring reaches into the next square. */
const WEST = Math.ceil((FALL * RAIN_MAX_LEAN) / RAIN_CELL) + 1;
const SOUTH = Math.ceil(FALL / RAIN_CELL) + 1;
const RING = 1;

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

/** The squares whose drops can show over `ground`, the view's ground rectangle. */
export function rainWindow(ground: WorldRect): RainWindow {
  for (let level = 1; ; level *= 2) {
    const cell = RAIN_CELL * level;
    const column = Math.floor(ground.left / cell) - WEST,
      row = Math.floor(ground.top / cell) - RING;
    const columns = Math.floor(ground.right / cell) + RING - column + 1,
      rows = Math.floor(ground.bottom / cell) + SOUTH - row + 1;
    if (columns <= RAIN_COLUMNS && rows <= RAIN_ROWS) return { level, column, row, columns, rows };
  }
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

/** Integer hashing: world coordinates are too large for the usual `fract(sin)`. */
export const RAIN_HASH = `
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
float rnd(ivec2 c, int k) {
  uint h = pcg(uint(c.x) + pcg(uint(c.y) + pcg(uint(k))));
  return float(h >> 8u) * (1.0 / 16777216.0);
}`;

/** Where rain is heavier, 0–1: soft patches a few hundred pixels across that
 * drift with the wind. `p` is ground in world pixels over the level. */
export const RAIN_SHEET = `
float rainNoise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(rnd(i, 0), rnd(i + ivec2(1, 0), 0), f.x),
    mix(rnd(i + ivec2(0, 1), 0), rnd(i + ivec2(1, 1), 0), f.x),
    f.y
  );
}
float rainSheet(vec2 p, float time) {
  return smoothstep(0.2, 0.8, rainNoise(vec2(p.x / 150.0 - time * 0.3, p.y / 210.0 - time * 0.45)));
}`;

// Each square draws three quads: 0 the falling streak, 1 the ring on the ground
// and 2 the droplets thrown up. `corner` is −1…1 across, and 0…1 up a streak or
// a crown.
const VERTEX = `
uniform mat4 viewProjection;
uniform vec2 base;
uniform float columns;
uniform float cell;
uniform float level;
uniform float time;
uniform float density;
uniform float lean;
uniform float pixel;
attribute vec2 corner;
attribute float part;
attribute vec2 ground;
varying vec2 vAt;
varying vec2 vSize;
varying vec4 vDrop;
varying float vAge;
${RAIN_HASH}
float rnd(ivec2 c, int turn, int k) {
  return rnd(c + ivec2(turn * 7919, turn * 104729), k);
}
${RAIN_SHEET}
void main() {
  int wide = int(columns);
  int index = gl_InstanceID / ${LANES};
  int lane = (gl_InstanceID - index * ${LANES}) * 16;
  ivec2 square = ivec2(base) + ivec2(index % wide, index / wide);
  float turnFor = ${TURN.toFixed(4)} * (1.0 + 0.3 * rnd(square, lane + 1));
  float beat = time / turnFor + rnd(square, lane + 2) * 16.0;
  int turn = int(floor(beat));
  // Seconds since this turn's drop landed; negative while it falls.
  float since = fract(beat) * turnFor - ${LAND.toFixed(4)};
  float kind = ground.y;
  float z = ground.x;
  vec2 land = (vec2(square) + vec2(rnd(square, turn, lane + 4), rnd(square, turn, lane + 5))) * cell;
  // Heavier rain fills more squares, and it comes over the ground in sheets:
  // a drop belongs to the sheet that is over its landing as it lands.
  float sheet = rainSheet(land / level, time - since);
  float shown = step(rnd(square, turn, lane + 3), density * (0.55 + 0.9 * sheet));
  float seed = rnd(square, turn, lane + 8);
  vec3 p;
  float fade;
  vAge = 0.0;
  if (part < 0.5) {
    float speed = ${SPEED.toFixed(1)} * level * (${SLOWEST} + 0.3 * rnd(square, turn, lane + 6));
    float reach = ${FALL.toFixed(1)} * level * (0.45 + 0.55 * rnd(square, turn, lane + 7));
    float height = -since * speed;
    // A drop comes into sight as it nears the ground, as if into the light.
    fade = shown * step(since, 0.0) * (1.0 - smoothstep(0.5, 1.0, height / reach));
    float tail = speed * (0.034 + 0.02 * seed);
    float up = height + corner.y * tail;
    // Half the line's width in screen pixels, in a quad with room for its shade.
    float line = 0.5 + 0.35 * seed;
    float across = corner.x * (line + 2.0);
    p = vec3(land.x + lean * up + across * pixel, land.y, z + up);
    vAt = vec2(across, corner.y);
    vSize = vec2(line, tail / pixel);
  } else {
    float life = kind > 1.5 ? min(turnFor - ${LAND.toFixed(4)}, 0.95) : kind > 0.5 ? 0.42 : 0.3;
    vAge = since / life;
    fade = shown * step(0.0, since) * step(vAge, 1.0);
    // Every drop throws droplets up; fewer leave a ripple, and fewest in soil.
    if (part < 1.5) fade *= step(fract(seed * 31.0), kind > 1.5 ? 0.7 : kind > 0.5 ? 0.55 : 0.18);
    // Splashes are drawn in whole world pixels around the middle of one.
    vec2 spot = (floor(land / level) + 0.5) * level;
    if (part < 1.5) {
      vSize = (kind > 1.5 ? vec2(9.0, 5.4) : kind > 0.5 ? vec2(6.5, 3.9) : vec2(4.0, 2.4)) * (0.8 + 0.4 * seed);
      vAt = corner * (vSize + 1.5);
      p = vec3(spot + vAt * level, z + 0.3);
    } else {
      vSize = kind > 1.5 ? vec2(3.0, 3.0) : kind > 0.5 ? vec2(4.5, 6.0) : vec2(3.0, 3.5);
      vAt = vec2(corner.x * (vSize.x + 0.5), corner.y * (vSize.y + 1.0));
      // Standing on the row south of the spot, so its pixels meet the ground's.
      p = vec3(spot.x + vAt.x * level, spot.y + 0.5 * level, z + 0.3 + vAt.y * level);
    }
  }
  vDrop = vec4(part, fade, seed, kind);
  // Scene axes: north is up.
  gl_Position = fade > 0.0 ? viewProjection * vec4(p.x, -p.y, p.z, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

// `vDrop` is the part, its strength, a number of the drop's own and the kind of
// ground; `vAt` is the place in the quad, in world pixels for a splash.
const FRAGMENT = `
uniform vec3 color;
varying vec2 vAt;
varying vec2 vSize;
varying vec4 vDrop;
varying float vAge;
const vec3 DARK = vec3(0.1, 0.14, 0.24);
float inside(vec2 at, vec2 radii) {
  vec2 p = at / max(radii, vec2(0.001));
  return step(dot(p, p), 1.0) * step(0.5, radii.x);
}
// The pixels of an oval that have a pixel outside it beside them.
float outline(vec2 at, vec2 out1, vec2 out2, vec2 radii) {
  return inside(at, radii) * (1.0 - inside(at + out1, radii) * inside(at + out2, radii));
}
void main() {
  float part = vDrop.x, seed = vDrop.z, kind = vDrop.w;
  float age = vAge;
  float alpha;
  if (part < 0.5) {
    // A thin line, bright at its head and fading up its tail, with a dark line
    // beside it so that it shows over pale ground too.
    float line = clamp(vSize.x + 0.5 - abs(vAt.x + 0.5), 0.0, 1.0);
    float shade = clamp(vSize.x + 0.5 - abs(vAt.x - 0.9), 0.0, 1.0) * (1.0 - line) * 0.3;
    float along = pow(1.0 - vAt.y, 1.6) * smoothstep(0.0, 1.5 / vSize.y, vAt.y);
    float strength = along * (0.45 + 0.4 * seed) * vDrop.y;
    gl_FragColor = vec4(mix(color, DARK, shade / max(line + shade, 0.001)), (line + shade) * strength);
    return;
  } else if (part < 1.5) {
    // A ripple spreading over the ground, seen from above the south: a pixel
    // outline of an oval, light on its crest and dark in the trough behind it.
    vec2 at = floor(vAt + 0.5);
    vec2 out1 = vec2(at.x < 0.0 ? -1.0 : 1.0, 0.0), out2 = vec2(0.0, at.y < 0.0 ? -1.0 : 1.0);
    float grown = 1.0 - (1.0 - age) * (1.0 - age);
    vec2 crest = max(vSize * mix(0.2, 1.0, grown), vec2(0.6));
    vec2 trough = crest - vec2(1.0, 0.8);
    // Water carries a second ripple inside the first.
    vec2 second = kind > 1.5 && age > 0.35 ? crest * 0.5 : vec2(0.0);
    float light = max(outline(at, out1, out2, crest), outline(at, out1, out2, second) * 0.6);
    float dark = outline(at, out1, out2, trough) * (1.0 - light);
    float strength = (kind > 1.5 ? 0.6 : kind > 0.5 ? 0.62 : 0.34) * (1.0 - age);
    gl_FragColor = vec4(mix(color, DARK, dark), (light + dark * 0.4) * strength * vDrop.y);
    return;
  } else {
    // Droplets thrown up and falling back, a world pixel each.
    vec2 at = vec2(floor(vAt.x + 0.5), floor(vAt.y));
    alpha = 0.0;
    for (int i = 0; i < 3; i++) {
      float side = float(i - 1) * 0.62 + (fract(seed * (7.0 + float(i) * 3.0)) - 0.5) * 0.5;
      float high = 0.55 + 0.45 * fract(seed * (13.0 + float(i) * 5.0));
      vec2 drop = vec2(side * vSize.x * age, 4.0 * high * vSize.y * age * (1.0 - age));
      vec2 from = abs(at - vec2(floor(drop.x + 0.5), floor(drop.y)));
      alpha = max(alpha, step(max(from.x, from.y), 0.25));
    }
    alpha *= (1.0 - age * age) * (kind > 1.5 ? 0.3 : kind > 0.5 ? 0.62 : 0.36);
  }
  gl_FragColor = vec4(color, alpha * vDrop.y);
}`;

/** Corners of the three quads, and which quad each belongs to. */
const CORNERS = [-1, 0, 1, 0, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, -1, 0, 1, 0, 1, 1, -1, 1];
const PARTS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2];
const QUADS = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11];
/** Frames between looks at the ground under a window that has not moved. */
const GROUND_FRAMES = 30;

export interface RainFall {
  /** Seconds on the clock the rain falls by. */
  readonly time: number;
  /** The share of squares with a drop, 0–1. */
  readonly density: number;
  /** How far east a drop is drawn from its landing per unit of height. */
  readonly lean: number;
}

/** The drops of one top-down view: one mesh, drawn against the view's depth. */
export class RainField {
  readonly mesh: THREE.Mesh;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly ground = new THREE.InstancedBufferAttribute(
    new Float32Array(RAIN_COLUMNS * RAIN_ROWS * 2),
    2,
    false,
    LANES,
  );
  private readonly material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      viewProjection: { value: new THREE.Matrix4() },
      base: { value: new THREE.Vector2() },
      columns: { value: 1 },
      cell: { value: RAIN_CELL },
      level: { value: 1 },
      time: { value: 0 },
      density: { value: 0 },
      lean: { value: 0 },
      pixel: { value: 1 },
      color: { value: new THREE.Vector3(0.86, 0.92, 1) },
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
  private window: RainWindow | undefined;
  private world: unknown;
  /** The size of the last placed drops: 1, 2, 4… (`RainWindow.level`). */
  level = 1;
  private frames = 0;

  constructor() {
    this.geometry.setAttribute("corner", new THREE.Float32BufferAttribute(CORNERS, 2));
    this.geometry.setAttribute("part", new THREE.Float32BufferAttribute(PARTS, 1));
    this.geometry.setIndex(QUADS);
    this.ground.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute("ground", this.ground);
    this.geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
  }

  /** Before the view is drawn through `camera`, whose ground on screen is `ground`. */
  place(
    camera: THREE.Camera,
    ground: WorldRect,
    scale: number,
    world: Pick<World, "getChunkIfLoaded">,
    fall: RainFall,
  ): void {
    const window = rainWindow(ground);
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
      sampleRainGround(world, window, this.ground.array as Float32Array);
      this.ground.clearUpdateRanges();
      this.ground.addUpdateRange(0, window.columns * window.rows * 2);
      this.ground.needsUpdate = true;
      this.geometry.instanceCount = window.columns * window.rows * LANES;
    }
    const uniforms = this.material.uniforms as RainUniforms;
    uniforms.viewProjection.value.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    uniforms.base.value.set(window.column, window.row);
    uniforms.columns.value = window.columns;
    uniforms.cell.value = RAIN_CELL * window.level;
    uniforms.level.value = window.level;
    uniforms.time.value = fall.time;
    uniforms.density.value = fall.density;
    uniforms.lean.value = fall.lean;
    uniforms.pixel.value = 1 / scale;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

interface RainUniforms {
  viewProjection: { value: THREE.Matrix4 };
  base: { value: THREE.Vector2 };
  columns: { value: number };
  cell: { value: number };
  level: { value: number };
  time: { value: number };
  density: { value: number };
  lean: { value: number };
  pixel: { value: number };
  [name: string]: THREE.IUniform;
}
