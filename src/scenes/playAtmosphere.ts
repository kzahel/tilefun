import type { Entity } from "../entities/Entity.js";
import {
  cameraRight,
  FIRST_PERSON_FOV,
  FIRST_PERSON_NEAR,
  type FirstPersonEye,
  lookDirection,
} from "../rendering/firstperson/FirstPersonCamera.js";
import {
  type Atmosphere,
  atmosphereOf,
  MAX_VIEW_LIGHTS,
  type ViewLight,
  type WorldLight,
} from "../sky/Atmosphere.js";
import { isNightHour, type SkyClockView, skyAt } from "../sky/Sky.js";

/** A lantern's reach in world pixels, and the least it reaches on screen. */
const LANTERN_REACH = 84;
const LANTERN_MIN_PIXELS = 96;
/** The lantern is held at about chest height above a body's feet. */
const LANTERN_HEIGHT = 10;

export interface AtmosphereView {
  /** The presented bodies: players carry lanterns. */
  readonly entities: readonly Entity[];
  readonly eye: FirstPersonEye;
  /** The top-down camera's scale; first person has none. */
  readonly scale: number | undefined;
  readonly region: { readonly width: number; readonly height: number };
  readonly indoors: boolean;
  readonly headset: boolean;
  /** Nearby fixtures are projected only during the outdoor night window. */
  readonly worldLights?: () => readonly WorldLight[];
  /** Presentation seconds, which the rain falls by. */
  readonly seconds: number;
}

/**
 * The sky over one view of play. Top-down, each player in sight carries a
 * lantern; in first person the viewer's own lights the middle of the view.
 * A headset has neither lanterns nor rain: both are placed on a flat screen.
 */
export function playAtmosphere(clock: SkyClockView, view: AtmosphereView): Atmosphere {
  const sky = skyAt(clock.seed, clock.time, clock.held);
  const atmosphere = atmosphereOf(sky, view.indoors, !view.headset);
  const lights = atmosphere.glow > 0 && !view.headset ? lanterns(view) : undefined;
  if (lights && lights.length < MAX_VIEW_LIGHTS && view.worldLights && isNightHour(sky.hour))
    lights.push(...nearbyLights(view, view.worldLights(), MAX_VIEW_LIGHTS - lights.length));
  return { ...atmosphere, lights, seconds: view.seconds };
}

function lanterns({ entities, eye, scale, region }: AtmosphereView): ViewLight[] {
  const { width, height } = region;
  if (!scale) return [{ x: width / 2, y: height * 0.62, radius: Math.max(width, height) * 0.42 }];
  const radius = Math.max(LANTERN_MIN_PIXELS, LANTERN_REACH * scale);
  const lights: ViewLight[] = [];
  for (const entity of entities) {
    if (entity.type !== "player") continue;
    const { wx, wy } = entity.position;
    const x = width / 2 + (wx - eye.x) * scale;
    const y = height / 2 + (wy - (entity.wz ?? 0) - LANTERN_HEIGHT - eye.y) * scale;
    const light = { x, y, radius };
    if (!overlapsView(light, region)) continue;
    lights.push(light);
    if (lights.length === MAX_VIEW_LIGHTS) break;
  }
  return lights;
}

function overlapsView({ x, y, radius }: ViewLight, { width, height }: AtmosphereView["region"]) {
  return x >= -radius && y >= -radius && x <= width + radius && y <= height + radius;
}

function nearbyLights(view: AtmosphereView, worldLights: readonly WorldLight[], budget: number) {
  const { eye, scale, region } = view;
  const project = scale ? undefined : perspectiveLights(eye, region);
  const { width, height } = region;
  return worldLights
    .flatMap((world) => {
      const { wx, wy, wz = 0, radius, strength } = world;
      const dx = wx - eye.x;
      const dy = wy - eye.y;
      const dz = wz - eye.z;
      const light = scale
        ? { x: width / 2 + dx * scale, y: height / 2 + (dy - wz) * scale, radius: radius * scale }
        : project?.(dx, dy, dz, radius);
      if (!light || !overlapsView(light, region)) return [];
      return [
        {
          light: strength === undefined ? light : { ...light, strength },
          distance: dx * dx + dy * dy + dz * dz,
        },
      ];
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, budget)
    .map(({ light }) => light);
}

function perspectiveLights(eye: FirstPersonEye, { width, height }: AtmosphereView["region"]) {
  const forward = lookDirection(eye.yaw, eye.pitch);
  const right = cameraRight(eye.yaw);
  const up = lookDirection(eye.yaw, eye.pitch + Math.PI / 2);
  const focal = height / (2 * Math.tan((FIRST_PERSON_FOV * Math.PI) / 360));
  return (dx: number, dy: number, dz: number, radius: number): ViewLight | undefined => {
    const depth = dx * forward.x + dy * forward.y + dz * forward.z;
    if (depth < FIRST_PERSON_NEAR) return undefined;
    const scale = focal / depth;
    return {
      x: width / 2 + (dx * right.x + dy * right.y) * scale,
      y: height / 2 - (dx * up.x + dy * up.y + dz * up.z) * scale,
      radius: Math.min(radius * scale, Math.max(width, height) * 0.65),
    };
  };
}
