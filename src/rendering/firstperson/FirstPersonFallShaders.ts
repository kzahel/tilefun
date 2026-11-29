/**
 * What falls from the sky, as shaders: rain, snow and hail. Each kind is a few
 * quads per drop, placed by the vertex shader from the drop's square, its lane
 * and the clock (see `FallingWeather`), through whichever camera draws the view.
 * Quads that face the viewer are spread along the view's `right` and `up`, and
 * sizes given in screen pixels follow the camera's distance (`pixelPerW`), so
 * the same drops serve the top-down camera and an eye.
 */

export type FallKind = "rain" | "snow" | "hail";
export const FALL_KINDS: readonly FallKind[] = ["rain", "snow", "hail"];

/** Drops falling in turn on one square, for the top-down camera. An eye stands
 * among them and sees few at a time, so some kinds give it more (`lanes`). */
const LANES = 5;
/** A drop is drawn through at most this much height above its landing, at level 1. */
export const FALL_HEIGHT = 176;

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

interface Pace {
  /** World pixels a second for the usual drop, and the slowest as a share of it. */
  readonly speed: number;
  readonly slowest: number;
  /** Seconds of a drop's turn that follow its landing. */
  readonly after: number;
  /** Keeps a kind's drops apart from another's on the same square. */
  readonly salt: number;
}

const PACE: Record<FallKind, Pace> = {
  rain: { speed: 300, slowest: 0.85, after: 0.5, salt: 0 },
  snow: { speed: 38, slowest: 0.85, after: 0.25, salt: 1000 },
  hail: { speed: 520, slowest: 0.9, after: 1, salt: 2000 },
};

/** Seconds into its turn that a square's drop lands. */
const landing = ({ speed, slowest }: Pace) => FALL_HEIGHT / (speed * slowest);

// `range` is the eye (x, y), then the distances between which drops thin out;
// an end of 0 shows them everywhere (the top-down camera, whose `w` is 1).
const HEAD = `
uniform mat4 viewProjection;
uniform vec2 base;
uniform float columns;
uniform float cell;
uniform float level;
uniform float time;
uniform float density;
uniform float lean;
uniform float pixelPerW;
uniform vec2 right;
uniform vec3 up;
uniform vec4 range;
uniform vec3 size;
uniform int lanes;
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
// Scene axes: north is up.
vec4 place(vec3 p) {
  return viewProjection * vec4(p.x, -p.y, p.z, 1.0);
}
vec4 spread(vec3 d) {
  return viewProjection * vec4(d.x, -d.y, d.z, 0.0);
}
float inRange(vec2 land) {
  return range.w > 0.0 ? 1.0 - smoothstep(range.z, range.w, distance(land, range.xy)) : 1.0;
}
// Nothing is drawn right in front of an eye.
float clearOfEye(float w) {
  return range.w > 0.0 ? smoothstep(5.0, 16.0, w) : 1.0;
}`;

/** The start of `main`: which drop of its square this instance is, where it
 * lands and how long ago (`since`, negative while it falls). */
function turn(kind: FallKind): string {
  const pace = PACE[kind];
  const land = landing(pace);
  return `
  int wide = int(columns);
  int index = gl_InstanceID / lanes;
  int lane = (gl_InstanceID - index * lanes) * 16 + ${pace.salt};
  ivec2 square = ivec2(base) + ivec2(index % wide, index / wide);
  float turnFor = ${(land + pace.after).toFixed(4)} * (1.0 + 0.3 * rnd(square, lane + 1));
  float beat = time / turnFor + rnd(square, lane + 2) * 16.0;
  int turn = int(floor(beat));
  // Seconds since this turn's drop landed; negative while it falls.
  float since = fract(beat) * turnFor - ${land.toFixed(4)};
  float kind = ground.y;
  float z = ground.x;
  vec2 land = (vec2(square) + vec2(rnd(square, turn, lane + 4), rnd(square, turn, lane + 5))) * cell;
  // Heavier weather fills more squares, and it comes over the ground in sheets:
  // a drop belongs to the sheet that is over its landing as it lands.
  float sheet = rainSheet(land / level, time - since);
  float shown = step(rnd(square, turn, lane + 3), density * (0.55 + 0.9 * sheet)) * inRange(land);
  float seed = rnd(square, turn, lane + 8);
  float speed = ${pace.speed.toFixed(1)} * level * (${pace.slowest} + 0.3 * rnd(square, turn, lane + 6));
  float reach = ${FALL_HEIGHT.toFixed(1)} * level * (0.45 + 0.55 * rnd(square, turn, lane + 7));`;
}

// Each square's lane draws three quads: 0 the falling streak, 1 the ring on the
// ground and 2 the droplets thrown up. `corner` is −1…1 across, and 0…1 up a
// streak or a crown. `size` is the least half-width of a streak in world
// pixels, how tall a ring is for its width, and a splash's pixel in world
// pixels: an eye stands close enough to want them finer than the ground's.
const RAIN_VERTEX = `${HEAD}
void main() {${turn("rain")}
  vec4 clip;
  float fade;
  vAge = 0.0;
  if (part < 0.5) {
    float height = -since * speed;
    // A drop comes into sight as it nears the ground, as if into the light.
    fade = shown * step(since, 0.0) * (1.0 - smoothstep(0.5, 1.0, height / reach));
    float tail = speed * (0.034 + 0.02 * seed);
    float high = height + corner.y * tail;
    clip = place(vec3(land.x + lean * high, land.y, z + high));
    float pixel = pixelPerW * clip.w;
    fade *= clearOfEye(clip.w);
    // Half the line's width in screen pixels, in a quad with room for its shade.
    float line = max(0.5 + 0.35 * seed, size.x / pixel);
    float across = corner.x * (line + 2.0);
    clip += spread(vec3(right * across * pixel, 0.0));
    vAt = vec2(across, corner.y);
    vSize = vec2(line, tail / pixel);
  } else {
    float life = kind > 1.5 ? min(turnFor - ${landing(PACE.rain).toFixed(4)}, 0.95) : kind > 0.5 ? 0.42 : 0.3;
    vAge = since / life;
    fade = shown * step(0.0, since) * step(vAge, 1.0);
    // Every drop throws droplets up; fewer leave a ripple, and fewest in soil.
    if (part < 1.5) fade *= step(fract(seed * 31.0), kind > 1.5 ? 0.7 : kind > 0.5 ? 0.55 : 0.18);
    // Splashes are drawn in whole world pixels around the middle of one.
    vec2 spot = (floor(land / level) + 0.5) * level;
    if (part < 1.5) {
      vSize = (kind > 1.5 ? 9.0 : kind > 0.5 ? 6.5 : 4.0) * vec2(1.0, size.y) * (0.8 + 0.4 * seed);
      vAt = corner * (vSize + 1.5);
      clip = place(vec3(spot + vAt * level * size.z, z + 0.3));
    } else {
      vSize = kind > 1.5 ? vec2(3.0, 3.0) : kind > 0.5 ? vec2(4.5, 6.0) : vec2(3.0, 3.5);
      vAt = vec2(corner.x * (vSize.x + 0.5), corner.y * (vSize.y + 1.0));
      // Standing half a pixel nearer the viewer than the spot, so its pixels
      // meet the ground's.
      vec2 nearer = vec2(-right.y, right.x) * 0.5;
      float grain = level * size.z;
      clip = place(vec3(spot + (right * vAt.x + nearer) * grain, z + 0.3 + vAt.y * grain));
    }
  }
  vDrop = vec4(part, fade, seed, kind);
  gl_Position = fade > 0.0 ? clip : vec4(2.0, 2.0, 2.0, 1.0);
}`;

// `vDrop` is the part, its strength, a number of the drop's own and the kind of
// ground; `vAt` is the place in the quad, in world pixels for a splash.
const RAIN_FRAGMENT = `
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

// One quad a flake, facing the viewer; `corner` is −1…1 both ways. `size` is a
// flake's pixel in world pixels and the least it is in screen pixels. A flake
// wanders as it falls, comes to its landing as it nears the ground and is gone
// when it lands.
const SNOW_VERTEX = `${HEAD}
void main() {${turn("snow")}
  float height = -since * speed;
  float fade = shown * step(since, 0.0) * (1.0 - smoothstep(0.55, 1.0, height / reach));
  float loose = smoothstep(0.0, 28.0 * level, height) * level;
  float swing = time * (0.9 + 1.4 * seed) + seed * 40.0;
  vec2 wander = vec2(sin(swing), 0.6 * cos(swing * 0.73 + 2.0))
    * (2.0 + 3.5 * rnd(square, turn, lane + 9)) * loose;
  vec4 clip = place(vec3(land.x + lean * height + wander.x, land.y + wander.y, z + height));
  fade *= clearOfEye(clip.w) * (0.72 + 0.28 * seed);
  float pixel = max(size.x * level, size.y * pixelPerW * clip.w);
  // One flake in four is larger: a cross of five pixels.
  float cells = rnd(square, turn, lane + 10) < 0.26 ? 1.5 : 0.5;
  clip += spread((vec3(right, 0.0) * corner.x + up * corner.y) * cells * pixel);
  vAt = corner * cells;
  vSize = vec2(0.0);
  vAge = 0.0;
  vDrop = vec4(0.0, fade, seed, kind);
  gl_Position = fade > 0.0 ? clip : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const SNOW_FRAGMENT = `
uniform vec3 color;
varying vec2 vAt;
varying vec4 vDrop;
void main() {
  vec2 at = floor(vAt + 0.5);
  gl_FragColor = vec4(color, step(abs(at.x) + abs(at.y), 1.0) * vDrop.y);
}`;

/** Seconds a hailstone's first hop lasts, before the randomness of each. */
const HOP = 0.3;

// Two quads a stone, facing the viewer: 0 as it falls, with its blur behind
// it, and 1 as it hops twice away from where it struck and lies there.
// `corner` is −1…1 both ways; `size` is as for snow. A stone is two pixels
// square, standing on its place.
const HAIL_VERTEX = `${HEAD}
void main() {${turn("hail")}
  // Paving throws a stone up, soil deadens it and water swallows it.
  float spring = kind > 1.5 ? 0.0 : kind > 0.5 ? 1.0 : 0.45;
  vec3 at;
  float fade;
  float blur = 0.0;
  if (part < 0.5) {
    float height = -since * speed;
    fade = shown * step(since, 0.0) * (1.0 - smoothstep(0.6, 1.0, height / reach));
    at = vec3(land.x + lean * height, land.y, z + height);
    blur = 3.0 + 3.0 * seed;
  } else {
    float hop = ${HOP} * (0.7 + 0.6 * seed);
    float high = (5.0 + 8.0 * rnd(square, turn, lane + 9)) * spring * level;
    float first = since / hop;
    float second = (since - hop) / (0.6 * hop);
    float lift = first < 1.0 ? 4.0 * high * first * (1.0 - first)
      : second < 1.0 ? 1.2 * high * second * (1.0 - second) : 0.0;
    float heading = 6.2832 * rnd(square, turn, lane + 10);
    float gone = (8.0 + 12.0 * rnd(square, turn, lane + 11)) * spring * level * min(since, 1.6 * hop);
    fade = shown * step(0.0, since) * step(0.01, spring)
      * (1.0 - smoothstep(0.7, 1.0, since / ${PACE.hail.after.toFixed(2)}));
    at = vec3(land + vec2(cos(heading), sin(heading)) * gone, z + 0.3 + lift);
  }
  vec4 clip = place(at);
  fade *= clearOfEye(clip.w);
  float pixel = max(size.x * level, size.y * pixelPerW * clip.w);
  vAt = vec2(corner.x, corner.y < 0.0 ? 0.0 : 2.0 + blur);
  clip += spread((vec3(right, 0.0) * vAt.x + up * vAt.y) * pixel);
  vSize = vec2(blur, 0.0);
  vAge = 0.0;
  vDrop = vec4(part, fade, seed, kind);
  gl_Position = fade > 0.0 ? clip : vec4(2.0, 2.0, 2.0, 1.0);
}`;

// A stone lit from the upper left: one bright pixel, one in shade.
const HAIL_FRAGMENT = `
uniform vec3 color;
varying vec2 vAt;
varying vec2 vSize;
varying vec4 vDrop;
const vec3 SHADE = vec3(0.5, 0.6, 0.82);
void main() {
  vec2 at = floor(vec2(vAt.x + 1.0, vAt.y));
  if (at.y > 1.5) {
    float along = (vAt.y - 2.0) / max(vSize.x, 0.001);
    gl_FragColor = vec4(color, 0.4 * (1.0 - along) * vDrop.y);
    return;
  }
  float lit = at.x < 0.5 && at.y > 0.5 ? 1.0 : at.x > 0.5 && at.y < 0.5 ? 0.0 : 0.6;
  gl_FragColor = vec4(mix(SHADE, color, lit), vDrop.y);
}`;

/** One quad's four corners per part: a streak or a crown stands on its lower edge. */
const SQUARE = [-1, -1, 1, -1, 1, 1, -1, 1];
const STANDING = [-1, 0, 1, 0, 1, 1, -1, 1];

export interface FallShader {
  readonly vertex: string;
  readonly fragment: string;
  /** Corners of each part's quad, in part order. */
  readonly quads: readonly (readonly number[])[];
  readonly color: readonly [number, number, number];
  /** The farthest east a drop is drawn from its landing per unit of height. */
  readonly maxLean: number;
  /** The `size` uniform for the top-down camera and for an eye. */
  readonly size: Record<FallCamera, readonly [number, number, number]>;
  /** Drops falling in turn on one square. */
  readonly lanes: Record<FallCamera, number>;
}

export type FallCamera = "oblique" | "eye";

export const FALL_SHADERS: Record<FallKind, FallShader> = {
  rain: {
    vertex: RAIN_VERTEX,
    fragment: RAIN_FRAGMENT,
    quads: [STANDING, SQUARE, STANDING],
    color: [0.86, 0.92, 1],
    maxLean: 0.4,
    size: { oblique: [0, 0.6, 1], eye: [0.07, 1, 0.4] },
    lanes: { oblique: LANES, eye: 2 * LANES },
  },
  snow: {
    vertex: SNOW_VERTEX,
    fragment: SNOW_FRAGMENT,
    quads: [SQUARE],
    color: [1, 1, 1],
    maxLean: 0.8,
    size: { oblique: [1, 1.5, 0], eye: [0.42, 1.6, 0] },
    lanes: { oblique: LANES, eye: 8 },
  },
  hail: {
    vertex: HAIL_VERTEX,
    fragment: HAIL_FRAGMENT,
    quads: [SQUARE, SQUARE],
    color: [0.96, 0.98, 1],
    maxLean: 0.4,
    size: { oblique: [1, 1.5, 0], eye: [0.3, 1.2, 0] },
    lanes: { oblique: LANES, eye: LANES },
  },
};

/** The farthest any kind leans. */
export const FALL_MAX_LEAN = Math.max(...FALL_KINDS.map((kind) => FALL_SHADERS[kind].maxLean));
