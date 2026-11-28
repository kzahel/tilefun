import * as THREE from "three";
import { type Atmosphere, atmosphereShows, MAX_VIEW_LIGHTS } from "../../sky/Atmosphere.js";
import type { World } from "../../world/World.js";
import { RAIN_HASH, RAIN_SHEET, type RainFall, RainField } from "./FirstPersonRain.js";
import { obliqueGround } from "./ObliqueCamera.js";

export { MAX_VIEW_LIGHTS } from "../../sky/Atmosphere.js";

/** Rain's clock wraps here; every first-person streak rate times it is whole. */
const RAIN_LOOP_SECONDS = 3600;

// One triangle over the view, whatever camera draws it (a headset's eyes too).
const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Sunlight: the view is multiplied by the tint, less so around lanterns.
const TINT = `
uniform vec3 tint;
uniform vec2 size;
uniform float glow;
uniform int lightCount;
uniform vec4 lights[${MAX_VIEW_LIGHTS}];
varying vec2 vUv;
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size;
  float lit = 0.0;
  for (int i = 0; i < ${MAX_VIEW_LIGHTS}; i++) {
    if (i >= lightCount) break;
    float reach = distance(p, lights[i].xy) / max(lights[i].z, 1.0);
    lit = max(lit, lights[i].w * (1.0 - smoothstep(0.15, 1.0, reach)));
  }
  vec3 lantern = max(tint, vec3(1.0, 0.94, 0.8));
  gl_FragColor = vec4(mix(tint, lantern, lit * glow), 1.0);
}`;

// The air of a top-down rain, under the tint so night and lanterns light it:
// rain too fine to see as drops, falling in drifting sheets; the flecks it makes
// on everything it lands on; and a few drops close to the eye. The flecks keep
// their place on the ground as the camera moves. The camera has no perspective,
// so they keep it on a roof or a car as well.
const AIR = `
uniform vec2 size;
uniform vec2 origin;
uniform float scale;
uniform float level;
uniform float time;
uniform float rain;
uniform float density;
uniform float lean;
varying vec2 vUv;
${RAIN_HASH}
${RAIN_SHEET}
// Thin lines falling along the rain's lean; 'p' is ground, in world pixels.
float fine(vec2 p, float wide, float tall, float speed) {
  return smoothstep(0.6, 0.95, rainNoise(vec2((p.x + lean * p.y) / wide, (p.y - time * speed) / tall)));
}
// One world pixel lit for a moment where a small drop lands.
float flecks(vec2 p, float cell) {
  ivec2 id = ivec2(floor(p / cell));
  float beat = time * 2.4 + rnd(id, 1) * 9.0;
  int turn = int(floor(beat));
  ivec2 drop = id + ivec2(turn * 7919, turn * 104729);
  vec2 spot = floor((vec2(id) + vec2(rnd(drop, 2), rnd(drop, 3))) * cell);
  vec2 from = abs(floor(p) - spot);
  float lit = 1.0 - smoothstep(0.0, 0.4, fract(beat));
  return step(max(from.x, from.y), 0.5) * lit * step(rnd(drop, 4), 0.55 * density);
}
// A drop near the eye: long, soft and quick, and it passes the ground faster.
float close(vec2 pixel) {
  vec2 p = pixel + origin * scale * 1.7;
  float column = floor((p.x + lean * p.y) / 100.0);
  ivec2 id = ivec2(int(column), 0);
  float fall = p.y / 560.0 - time * 3.6 - rnd(id, 5) * 23.0;
  ivec2 drop = ivec2(int(column), int(floor(fall)));
  float along = fract(fall);
  float across = fract((p.x + lean * p.y) / 100.0) - (0.15 + 0.7 * rnd(drop, 6));
  float line = 1.0 - smoothstep(0.0, 2.6 / 100.0, abs(across));
  float body = smoothstep(0.0, 0.3, along) * (1.0 - smoothstep(0.3, 0.42, along));
  return line * body * step(rnd(drop, 7), 0.7 * density);
}
void main() {
  vec2 pixel = vec2(vUv.x, 1.0 - vUv.y) * size;
  // Rain keeps its size on screen when the view shows more ground.
  vec2 p = (pixel / scale + origin) / level;
  float sheet = rainSheet(p, time);
  float mist = (fine(p, 2.3, 85.0, 430.0) * 0.6 + fine(p + 57.0, 3.4, 60.0, 310.0) * 0.4)
    * (0.3 + 0.7 * sheet);
  float water = mist * 0.13 * density
    + flecks(p, 7.0) * 0.22
    + close(pixel) * 0.13
    + rain * (0.03 + 0.045 * sheet);
  gl_FragColor = vec4(vec3(0.84, 0.91, 1.0), clamp(water, 0.0, 1.0) * clamp(rain * 4.0, 0.0, 1.0));
}`;

// Lightning over the tinted view, and first person's rain: streaks over the
// screen (top-down rain is drawn in the world, by `RainField` and the air).
const WEATHER = `
uniform vec2 size;
uniform float time;
uniform float rain;
uniform float flash;
varying vec2 vUv;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float streaks(vec2 p, float cell, float len, float speed, float density) {
  p.x += p.y * 0.2;
  float column = floor(p.x / cell);
  float fall = p.y / len - time * speed - hash(vec2(column, 7.0)) * 31.0;
  float row = floor(fall);
  float along = fall - row;
  float on = step(1.0 - density, hash(vec2(column, row)));
  float across = fract(p.x / cell) - (0.2 + 0.6 * hash(vec2(row, column)));
  float line = 1.0 - smoothstep(0.3 / cell, 0.8 / cell, abs(across));
  return on * line * smoothstep(0.0, 0.4, along) * (1.0 - step(0.45, along));
}
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size;
  float drops =
    streaks(p, 9.0, 46.0, 3.5, 0.2 + 0.5 * rain) * 0.5 +
    streaks(p * 1.7 + 31.0, 9.0, 40.0, 2.5, 0.15 + 0.45 * rain) * 0.28;
  float wet = clamp(rain * 4.0, 0.0, 1.0);
  float water = clamp(drops * wet + 0.07 * rain, 0.0, 1.0);
  float light = flash * 0.42;
  gl_FragColor = vec4(
    vec3(0.8, 0.88, 1.0) * water * (1.0 - light) + vec3(light),
    1.0 - (1.0 - water) * (1.0 - light)
  );
}`;

/**
 * The sky over a drawn view, after everything else and in one render: top-down
 * rain in the world and its air, sunlight's tint by multiplication, then
 * lightning and first person's rain. Nothing on a clear day.
 */
export class FirstPersonAtmosphere {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly geometry = new THREE.BufferGeometry();
  private readonly tint = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: TINT,
    uniforms: {
      tint: { value: new THREE.Vector3(1, 1, 1) },
      size: { value: new THREE.Vector2(1, 1) },
      glow: { value: 0 },
      lightCount: { value: 0 },
      lights: {
        value: Array.from({ length: MAX_VIEW_LIGHTS }, () => new THREE.Vector4(0, 0, 1, 0)),
      },
    },
    ...OVER_THE_VIEW,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  private readonly air = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: AIR,
    uniforms: {
      size: { value: new THREE.Vector2(1, 1) },
      origin: { value: new THREE.Vector2(0, 0) },
      scale: { value: 1 },
      level: { value: 1 },
      time: { value: 0 },
      rain: { value: 0 },
      density: { value: 0 },
      lean: { value: 0 },
    },
    ...OVER_THE_VIEW,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  private readonly weather = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: WEATHER,
    uniforms: {
      size: { value: new THREE.Vector2(1, 1) },
      time: { value: 0 },
      rain: { value: 0 },
      flash: { value: 0 },
    },
    ...OVER_THE_VIEW,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  private readonly drops = new RainField();
  private readonly airMesh = new THREE.Mesh(this.geometry, this.air);
  private readonly tintMesh = new THREE.Mesh(this.geometry, this.tint);
  private readonly weatherMesh = new THREE.Mesh(this.geometry, this.weather);
  /** Whether the last frame drew any of it. */
  drawn = false;

  constructor() {
    this.geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    const passes = [this.drops.mesh, this.airMesh, this.tintMesh, this.weatherMesh];
    for (const [order, mesh] of passes.entries()) {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.scene.add(mesh);
    }
  }

  /**
   * Over a view already drawn through `camera`. A top-down frame looks at its
   * eye; rain falls in its world.
   */
  draw(
    renderer: THREE.WebGLRenderer,
    frame: SkyFrame,
    { width, height }: { readonly width: number; readonly height: number },
    camera: THREE.Camera,
  ): void {
    const { atmosphere, topDown } = frame;
    this.drawn = !!atmosphere && atmosphereShows(atmosphere);
    if (!atmosphere || !this.drawn) return;
    const tint = this.tint.uniforms as TintUniforms;
    tint.tint.value.set(...atmosphere.tint);
    tint.size.value.set(width, height);
    tint.glow.value = atmosphere.glow;
    tint.lightCount.value = Math.min(MAX_VIEW_LIGHTS, atmosphere.lights?.length ?? 0);
    for (let index = 0; index < tint.lightCount.value; index++) {
      const from = atmosphere.lights?.[index];
      if (from) tint.lights.value[index]?.set(from.x, from.y, from.radius, from.strength ?? 1);
    }
    const raining = atmosphere.rain > 0.001;
    const time = (atmosphere.seconds ?? 0) % RAIN_LOOP_SECONDS;
    this.drops.mesh.visible = this.airMesh.visible = raining && !!topDown;
    if (raining && topDown) {
      const { scale } = topDown;
      const fall = rainFall(atmosphere, time);
      const ground = obliqueGround({ ...frame.eye, scale }, width, height);
      this.drops.place(camera, ground, scale, frame.world, fall);
      const air = this.air.uniforms as AirUniforms;
      air.size.value.set(width, height);
      air.origin.value.set(ground.left, ground.top);
      air.scale.value = scale;
      air.level.value = this.drops.level;
      air.time.value = time;
      air.rain.value = atmosphere.rain;
      air.density.value = fall.density;
      air.lean.value = fall.lean;
    }
    const weather = this.weather.uniforms as WeatherUniforms;
    this.weatherMesh.visible = atmosphere.flash > 0.001 || (raining && !topDown);
    weather.size.value.set(width, height);
    weather.time.value = time;
    weather.rain.value = topDown ? 0 : atmosphere.rain;
    weather.flash.value = atmosphere.flash;
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.geometry.dispose();
    this.tint.dispose();
    this.air.dispose();
    this.weather.dispose();
    this.drops.dispose();
  }
}

/** What of a view's frame its sky needs. */
interface SkyFrame {
  readonly atmosphere?: Atmosphere | undefined;
  readonly eye: { readonly x: number; readonly y: number };
  readonly world: Pick<World, "getChunkIfLoaded">;
  readonly topDown?: { readonly scale: number } | undefined;
}

/** Rain leans further and falls thicker in a gust, and further still in a storm. */
export function rainFall(atmosphere: Atmosphere, time: number): RainFall {
  const gust = atmosphere.gust ?? 0.5;
  return {
    time,
    density: Math.min(1, atmosphere.rain * (0.5 + 0.6 * gust)),
    lean: 0.08 + gust * (0.14 + 0.16 * atmosphere.rain),
  };
}

const OVER_THE_VIEW = {
  depthTest: false,
  depthWrite: false,
  fog: false,
  toneMapped: false,
  transparent: true,
} as const;

interface TintUniforms {
  tint: { value: THREE.Vector3 };
  size: { value: THREE.Vector2 };
  glow: { value: number };
  lightCount: { value: number };
  lights: { value: THREE.Vector4[] };
  [name: string]: THREE.IUniform;
}
interface AirUniforms {
  size: { value: THREE.Vector2 };
  origin: { value: THREE.Vector2 };
  scale: { value: number };
  level: { value: number };
  time: { value: number };
  rain: { value: number };
  density: { value: number };
  lean: { value: number };
  [name: string]: THREE.IUniform;
}
interface WeatherUniforms {
  size: { value: THREE.Vector2 };
  time: { value: number };
  rain: { value: number };
  flash: { value: number };
  [name: string]: THREE.IUniform;
}
