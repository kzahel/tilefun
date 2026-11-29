import * as THREE from "three";
import {
  type Atmosphere,
  atmosphereFalls,
  atmosphereShows,
  MAX_VIEW_LIGHTS,
} from "../../sky/Atmosphere.js";
import type { World } from "../../world/World.js";
import { FIRST_PERSON_FOV, type FirstPersonEye } from "./FirstPersonCamera.js";
import { type FallKind, RAIN_HASH, RAIN_SHEET } from "./FirstPersonFallShaders.js";
import { eyeRainGround, FallingWeather, type RainFall } from "./FirstPersonRain.js";
import { SNOW_COVER, SnowCover } from "./FirstPersonSnow.js";
import { obliqueGround } from "./ObliqueCamera.js";

export { MAX_VIEW_LIGHTS } from "../../sky/Atmosphere.js";

/** The clock that drops fall by wraps here, so a shader's seconds stay exact. */
const RAIN_LOOP_SECONDS = 3600;
/** The sky an eye sees under full cloud, before the sky's tint darkens it. */
const OVERCAST_SKY = new THREE.Color(0xc2ccd8);
/** How much nearer an eye's fog begins in the heaviest rain, snow or hail. */
const WEATHER_FOG = 0.55;
/** Beyond an eye's field of view, the ground whose drops are kept: a drop high
 * above its landing leans into the view. Radians each side. */
const EYE_RAIN_MARGIN = 0.14;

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

// Lightning over the tinted view, and the air of an eye's weather: what falls
// too far off to see as drops pales the view a little.
const WEATHER = `
uniform float veil;
uniform float flash;
varying vec2 vUv;
void main() {
  float light = flash * 0.42;
  gl_FragColor = vec4(
    vec3(0.8, 0.88, 1.0) * veil * (1.0 - light) + vec3(light),
    1.0 - (1.0 - veil) * (1.0 - light)
  );
}`;

/**
 * The sky over a drawn view, after everything else and in one render: what
 * falls in the world (rain, snow, hail) and top-down rain's air, sunlight's
 * tint by multiplication, then lightning. Nothing on a clear day.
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
      veil: { value: 0 },
      flash: { value: 0 },
    },
    ...OVER_THE_VIEW,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  private readonly drops = new FallingWeather();
  private readonly snow = new SnowCover();
  /** The world and realm the snow was last shown in. */
  private world: unknown;
  private realm: string | null | undefined;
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
    const passes = [this.drops.meshes, [this.airMesh], [this.tintMesh], [this.weatherMesh]];
    for (const [order, meshes] of passes.entries())
      for (const mesh of meshes) {
        mesh.frustumCulled = false;
        mesh.renderOrder = order;
        this.scene.add(mesh);
      }
  }

  /**
   * Before the view is drawn, with its camera placed: the snow that lies in it
   * (`SNOW_COVER`), and for an eye, whose `fog` is given, the sky. The sky
   * clouds over, the fog is the colour of that sky and begins nearer in rain,
   * snow or hail. A room has neither weather nor snow.
   */
  prepare(
    frame: SkyFrame & { readonly realm?: string | null; readonly interior?: unknown },
    fog: THREE.Fog | null,
    background: THREE.Color,
  ): void {
    const sky = frame.interior ? undefined : frame.atmosphere;
    if (frame.world !== this.world || frame.realm !== this.realm) this.snow.reset();
    this.world = frame.world;
    this.realm = frame.realm;
    SNOW_COVER.value = this.snow.at(sky?.snowCover ?? 0, sky?.seconds);
    if (!fog) return;
    fog.color.copy(background.lerp(OVERCAST_SKY, sky?.cloud ?? 0));
    if (sky) fog.near *= 1 - WEATHER_FOG * Math.max(sky.rain, sky.snow ?? 0, 0.8 * (sky.hail ?? 0));
  }

  /**
   * Over a view already drawn through `camera`: what falls, falls in its world.
   * A top-down frame looks at its eye.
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
    const falls = weatherFalls(atmosphere);
    if (!atmosphereFalls(atmosphere)) this.drops.hide();
    else if (topDown) {
      const ground = obliqueGround({ ...frame.eye, scale: topDown.scale }, width, height);
      this.drops.place({ camera, height, ground }, frame.world, time, falls);
    } else {
      const { eye } = frame;
      // Half the eye's field of view across, and what leans in from beside it.
      const half =
        Math.atan(Math.tan((FIRST_PERSON_FOV * Math.PI) / 360) * (width / Math.max(1, height))) +
        EYE_RAIN_MARGIN;
      const ground = eyeRainGround(eye, half);
      this.drops.place({ camera, height, ground, eye }, frame.world, time, falls);
    }
    this.airMesh.visible = raining && !!topDown;
    if (raining && topDown) {
      const { scale } = topDown;
      const ground = obliqueGround({ ...frame.eye, scale }, width, height);
      const air = this.air.uniforms as AirUniforms;
      air.size.value.set(width, height);
      air.origin.value.set(ground.left, ground.top);
      air.scale.value = scale;
      air.level.value = this.drops.level;
      air.time.value = time;
      air.rain.value = atmosphere.rain;
      air.density.value = falls.rain.density;
      air.lean.value = falls.rain.lean;
    }
    const weather = this.weather.uniforms as WeatherUniforms;
    weather.veil.value = topDown ? 0 : eyeVeil(atmosphere);
    weather.flash.value = atmosphere.flash;
    this.weatherMesh.visible = weather.flash.value > 0.001 || weather.veil.value > 0.001;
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
  readonly eye: FirstPersonEye;
  readonly world: Pick<World, "getChunkIfLoaded">;
  readonly topDown?: { readonly scale: number } | undefined;
}

/**
 * How each kind falls. Rain leans further and falls thicker in a gust, and
 * further still in a storm. Snow drifts a long way on the wind. Hail is sparse
 * and comes down nearly straight.
 */
export function weatherFalls(atmosphere: Atmosphere): Record<FallKind, RainFall> {
  const gust = atmosphere.gust ?? 0.5;
  const { rain, snow = 0, hail = 0 } = atmosphere;
  return {
    rain: {
      density: Math.min(1, rain * (0.5 + 0.6 * gust)),
      lean: 0.08 + gust * (0.14 + 0.16 * rain),
    },
    snow: { density: Math.min(1, snow * (0.6 + 0.4 * gust)), lean: 0.2 + 0.6 * gust },
    hail: { density: Math.min(1, hail * (0.4 + 0.35 * gust)), lean: 0.05 + 0.2 * gust },
  };
}

/** How much an eye's weather pales its view: the drops too far off to draw. */
function eyeVeil(atmosphere: Atmosphere): number {
  return Math.min(
    0.2,
    0.09 * atmosphere.rain + 0.07 * (atmosphere.snow ?? 0) + 0.05 * (atmosphere.hail ?? 0),
  );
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
  veil: { value: number };
  flash: { value: number };
  [name: string]: THREE.IUniform;
}
