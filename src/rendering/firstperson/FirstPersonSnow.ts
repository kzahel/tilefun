import type * as THREE from "three";
import { CHUNK_SIZE } from "../../config/constants.js";
import { RoadType } from "../../road/RoadType.js";
import { CollisionFlag, TileId } from "../../world/TileRegistry.js";
import { RAIN_HASH } from "./FirstPersonFallShaders.js";

/**
 * Snow lying in the world: a share of the scene's own shading, not geometry
 * and not a pass. The ground's tiles that take snow (grass, sand, soil; not
 * roads, paving or water) turn white pixel by pixel as it settles, standing
 * cards (trees, hedges, posts, signs) gather it along their upper edges and on
 * their leaves, and grass blades frost over. With no snow lying the shaders
 * skip all of it.
 */

/** How much snow lies, 0–1, for every material that shows it. Shared by every
 * view; each sets it before it draws. */
export const SNOW_COVER = { value: 0 };

/** What a material is, to the snow: the ground's tile tops, a standing card of
 * the static world, or a grass blade. */
export type SnowSurface = "ground" | "card" | "blade";

/** Seconds a view takes to show a blanket that came or went at once (held
 * weather, a clock moved by a phone or a bed). */
const SNOW_EASE_SECONDS = 5;

/** The cover a view shows, moving towards the sky's at a steady pace. */
export class SnowCover {
  private shown = 0;
  private seconds: number | undefined;

  /** `seconds` is the frame's presentation clock; without one the cover is the sky's. */
  at(cover: number, seconds: number | undefined): number {
    const elapsed =
      seconds === undefined || this.seconds === undefined ? Infinity : seconds - this.seconds;
    this.seconds = seconds;
    // A clock that jumped or ran back is a new start, not a long step.
    const step = elapsed >= 0 && elapsed < 1 ? elapsed / SNOW_EASE_SECONDS : 1;
    this.shown += Math.max(-step, Math.min(step, cover - this.shown));
    return this.shown;
  }

  /** The next frame shows the sky's cover as it is (another world). */
  reset(): void {
    this.seconds = undefined;
  }
}

/** The chunk layers that decide where snow lies; `Chunk` satisfies it. */
export interface SnowChunk {
  getTerrain(lx: number, ly: number): number;
  getRoad(lx: number, ly: number): number;
  getCollision(lx: number, ly: number): number;
}

/** Whether snow lies on a tile: on open ground, not on roads, paving or water. */
export function tileTakesSnow(chunk: SnowChunk, lx: number, ly: number): boolean {
  if (chunk.getRoad(lx, ly) !== RoadType.None) return false;
  if (chunk.getCollision(lx, ly) & CollisionFlag.Water) return false;
  const terrain = chunk.getTerrain(lx, ly);
  return (
    terrain !== TileId.Empty &&
    terrain !== TileId.Water &&
    terrain !== TileId.DeepWater &&
    terrain !== TileId.Curb
  );
}

/**
 * A chunk's `groundSnow` attribute: for each vertex of its tile tops (a quad of
 * six a tile, corners in `TriangleWriter.quad`'s order), 2 where the tile takes
 * snow, plus the share of the four tiles around that corner that do. The
 * shader lays snow only on tiles that take it and thins it towards corners
 * shared with tiles that do not, so a blanket ends raggedly beside a road
 * instead of along the tile's edge. `takesAt` answers tiles outside the chunk
 * (local coordinates past its edges); where it cannot, the edge tile repeats.
 */
export function chunkGroundSnow(
  chunk: SnowChunk,
  takesAt?: (lx: number, ly: number) => boolean | undefined,
): Float32Array {
  const side = CHUNK_SIZE + 2;
  const takes = new Uint8Array(side * side);
  const clamp = (l: number) => Math.max(0, Math.min(CHUNK_SIZE - 1, l));
  for (let y = -1; y <= CHUNK_SIZE; y++)
    for (let x = -1; x <= CHUNK_SIZE; x++) {
      const inside = x >= 0 && y >= 0 && x < CHUNK_SIZE && y < CHUNK_SIZE;
      const answer = inside ? undefined : takesAt?.(x, y);
      takes[(y + 1) * side + x + 1] = (answer ?? tileTakesSnow(chunk, clamp(x), clamp(y))) ? 1 : 0;
    }
  const tile = (x: number, y: number) => takes[(y + 1) * side + x + 1] ?? 0;
  // The corner at the north-west of tile (x, y).
  const corner = (x: number, y: number) =>
    (tile(x - 1, y - 1) + tile(x, y - 1) + tile(x - 1, y) + tile(x, y)) / 4;
  const out = new Float32Array(CHUNK_SIZE * CHUNK_SIZE * 6);
  let at = 0;
  for (let y = 0; y < CHUNK_SIZE; y++)
    for (let x = 0; x < CHUNK_SIZE; x++) {
      const own = 2 * tile(x, y);
      const a = own + corner(x, y),
        b = own + corner(x + 1, y),
        c = own + corner(x + 1, y + 1),
        d = own + corner(x, y + 1);
      out[at++] = a;
      out[at++] = b;
      out[at++] = c;
      out[at++] = a;
      out[at++] = c;
      out[at++] = d;
    }
  return out;
}

/** Added to a card quad's `cardTop` when its artwork goes on above the quad, in
 * another page of the atlas: what is over its top edge is then unknown. */
export const CARD_TOP_CUT = 4096;

// Lying snow in display colours: lit, and in the blue shade of its own hollows.
const SNOW_COLORS = `
const vec3 SNOW_LIGHT = vec3(0.93, 0.96, 1.0);
const vec3 SNOW_SHADE = vec3(0.74, 0.82, 0.95);`;

/**
 * `groundSnow(colour)`: a ground fragment under the snow that lies on it.
 * Snow comes in patches a tile or two across with a grain of single world
 * pixels, so a blanket gathers and melts raggedly; far from an eye the grain
 * gives way to the patches, which do not shimmer. `shade` darkens raised
 * ground's artwork and the snow on it alike.
 */
const GROUND = `
uniform float snowCover;
varying float vSnowTake;
varying vec2 vSnowAt;
${RAIN_HASH}
${SNOW_COLORS}
float snowPatch(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(rnd(i, 11), rnd(i + ivec2(1, 0), 11), f.x),
    mix(rnd(i + ivec2(0, 1), 11), rnd(i + ivec2(1, 1), 11), f.x),
    f.y
  );
}
vec3 groundSnow(vec3 colour, float shade) {
  // World pixels a screen pixel spans; before the branch, as derivatives must be.
  float spans = max(fwidth(vSnowAt.x), fwidth(vSnowAt.y));
  if (snowCover <= 0.0) return colour;
  float own = step(1.5, vSnowTake);
  if (own < 0.5) return colour;
  // 1 with snow-taking tiles all round, down to a quarter at a lone tile's corner.
  float around = vSnowTake - 2.0;
  float take = mix(0.55, 1.0, smoothstep(0.5, 1.0, around));
  vec2 at = floor(vSnowAt);
  float drift = snowPatch(vSnowAt / 21.0);
  float grain = rnd(ivec2(at), 12);
  float fine = clamp(2.0 - spans, 0.0, 1.0);
  float needs = mix(drift, grain, 0.32 * fine);
  float soft = mix(0.2, 0.012, fine);
  float lies = smoothstep(needs - soft, needs + soft, snowCover * take * 1.25 - 0.08);
  // Deep snow is lit; thin snow and the hollows between drifts are in shade.
  float deep = smoothstep(0.0, 0.5, snowCover * take * 1.25 - needs);
  vec3 snow = mix(SNOW_SHADE, SNOW_LIGHT, 0.35 + 0.65 * deep - 0.12 * grain * fine);
  return mix(colour, sRGBTransferEOTF(vec4(snow * shade, 1.0)).rgb, lies * 0.96);
}
`;

/**
 * `cardSnow(art)`: a card's artwork with snow on it. Snow caps every upper
 * edge of the picture (a texel with nothing over it a row or three up), and it
 * whitens the lit shades of leaves, which the artwork lights from above.
 * `vCardTop` counts texel rows down from the quad's top edge (`CARD_TOP_CUT`).
 */
const CARD = `
uniform float snowCover;
varying float vCardTop;
${RAIN_HASH}
${SNOW_COLORS}
vec4 cardSnow(vec4 art) {
  if (snowCover <= 0.0 || art.a < 0.5) return art;
  vec2 texel = floor(vCardPage.xy);
  float layer = floor(vCardPage.z + 0.5);
  float grain = rnd(ivec2(texel), 13);
  // A cap's thickness varies from column to column.
  float rows = floor(snowCover * (1.4 + 2.2 * rnd(ivec2(int(texel.x), 0), 14)) + 0.4);
  bool cut = vCardTop > ${(CARD_TOP_CUT / 2).toFixed(1)};
  float below = cut ? vCardTop - ${CARD_TOP_CUT.toFixed(1)} : vCardTop;
  float cap = 0.0;
  if (rows > 0.5) {
    if (rows > below) cap = cut ? 0.0 : 1.0;
    else {
      vec2 over = (texel + vec2(0.5, 0.5 + rows)) / vec2(textureSize(cardAtlas, 0).xy);
      cap = 1.0 - step(0.5, textureLod(cardAtlas, vec3(over, layer), 0.0).a);
    }
  }
  // Leaves: green or teal artwork. Their lit shades whiten, the brightest
  // first and those high in the picture before those under them, and their
  // shaded ones stay green, so a crown keeps its shape under the snow.
  vec3 seen = sRGBTransferOETF(vec4(art.rgb, 1.0)).rgb;
  float leaf = step(seen.r * 1.08, seen.g) * step(seen.b * 0.98, seen.g);
  float light = dot(seen, vec3(0.3, 0.59, 0.11));
  float under = cut ? 1.0 : min(below / 96.0, 1.0);
  float settles = mix(0.75, 0.33, snowCover) + 0.1 * under + (grain - 0.5) * 0.07;
  float dusted = leaf * step(settles, light) * step(0.05, snowCover);
  float snow = max(cap, dusted);
  float lit = cap > 0.5 ? 0.75 + 0.25 * grain : clamp(0.45 + (light - settles) * 4.0, 0.3, 1.0);
  vec3 white = mix(SNOW_SHADE, SNOW_LIGHT, lit);
  return vec4(mix(art.rgb, sRGBTransferEOTF(vec4(white, 1.0)).rgb, snow), art.a);
}
`;

/** `bladeSnow(colour)`: a grass blade frosting over as snow settles round it. */
const BLADE = `
uniform float snowCover;
${SNOW_COLORS}
vec3 bladeSnow(vec3 colour) {
  if (snowCover <= 0.0) return colour;
  vec3 frost = sRGBTransferEOTF(vec4(mix(SNOW_SHADE, SNOW_LIGHT, 0.6), 1.0)).rgb;
  return mix(colour, frost, 0.88 * smoothstep(0.1, 0.75, snowCover));
}
`;

/** What each surface adds to a material's shaders, and the line of the view's
 * own shading (`shadeMaterial`) that its snow goes on at. */
const SPLICE: Record<
  SnowSurface,
  {
    vertex?: { declare: string; main: string };
    fragment: string;
    at: string;
    lay: (at: string) => string;
  }
> = {
  ground: {
    // `transformed` is in game axes.
    vertex: {
      declare: "attribute float groundSnow;\nvarying float vSnowTake;\nvarying vec2 vSnowAt;",
      main: "vSnowTake = groundSnow;\n  vSnowAt = transformed.xy;",
    },
    fragment: GROUND,
    // After the artwork or the flat colour has been chosen.
    at: "#include <alphamap_fragment>",
    lay: (at) => `diffuseColor.rgb = groundSnow(diffuseColor.rgb, vGroundShade);\n  ${at}`,
  },
  card: {
    vertex: {
      declare: "attribute float cardTop;\nvarying float vCardTop;",
      main: "vCardTop = cardTop;",
    },
    fragment: CARD,
    at: "diffuseColor *= cardArt();",
    lay: () => "diffuseColor *= cardSnow(cardArt());",
  },
  blade: {
    fragment: BLADE,
    at: "diffuseColor *= cardArt();",
    lay: () =>
      "vec4 bladeArt = cardArt();\n  diffuseColor *= vec4(bladeSnow(bladeArt.rgb), bladeArt.a);",
  },
};

/**
 * Lying snow on a material the view has shaded (`shadeMaterial`): `ground` on
 * the ground's tile tops, `card` and `blade` on materials that show card
 * artwork. It edits the shaded shader's source, as `bladeDepth` does.
 */
export function snowMaterial<T extends THREE.Material>(material: T, surface: SnowSurface): T {
  const shade = material.onBeforeCompile.bind(material),
    key = material.customProgramCacheKey.bind(material);
  const { vertex, fragment, at, lay } = SPLICE[surface];
  material.customProgramCacheKey = () => `${key()}:snow-${surface}`;
  material.onBeforeCompile = (shader, renderer) => {
    shade(shader, renderer);
    shader.uniforms.snowCover = SNOW_COVER;
    if (vertex)
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${vertex.declare}`)
        .replace("#include <project_vertex>", `#include <project_vertex>\n  ${vertex.main}`);
    // Its declarations read the artwork's, so they come last, before `main`.
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${fragment}\nvoid main() {`)
      .replace(at, lay(at));
  };
  material.needsUpdate = true;
  return material;
}

/** Whether snow lies on a world tile, for a chunk's neighbours; undefined where
 * nothing is loaded. */
export function takesSnowIn(world: {
  getChunkIfLoaded(cx: number, cy: number): SnowChunk | undefined;
}): (tx: number, ty: number) => boolean | undefined {
  return (tx, ty) => {
    const chunk = world.getChunkIfLoaded(Math.floor(tx / CHUNK_SIZE), Math.floor(ty / CHUNK_SIZE));
    return chunk && tileTakesSnow(chunk, tx & (CHUNK_SIZE - 1), ty & (CHUNK_SIZE - 1));
  };
}
