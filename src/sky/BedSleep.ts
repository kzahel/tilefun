import { ELEVATION_PX, TILE_SIZE } from "../config/constants.js";
import { type AABB, getEntityAABB } from "../entities/collision.js";
import type { Entity } from "../entities/Entity.js";
import type { Prop } from "../entities/Prop.js";

/** Morning wake-up hour: 8 AM, matching `START_SECONDS` and `time morning`. */
export const MORNING_HOUR = 8;

/** Sleep transition timings in milliseconds. */
export const SLEEP_FADE_OUT_MS = 950;
export const SLEEP_HOLD_MS = 1100;
export const SLEEP_FADE_IN_MS = 950;

const BED_REACH = 24;

const BED_TYPES: ReadonlySet<string> = new Set([
  "prop-interior-furniture:single-bed",
  "prop-interior-furniture:bunk-bed",
  "prop-park-sleepingBag",
  "prop-civic-stretcher",
]);

export type SleepRequest = { type: "sleep-bed"; propId: number };

export interface SleepChoice {
  readonly request: SleepRequest;
  readonly label: string;
}

export interface SleepNightEvent {
  readonly fadeOutMs: number;
  readonly holdMs: number;
  readonly fadeInMs: number;
}

export function isBedProp(type: string): boolean {
  return BED_TYPES.has(type);
}

/** Footprint bounds of a bed prop in world pixels. */
export function bedBounds(bed: Pick<Prop, "position" | "collider" | "sprite">): AABB {
  if (bed.collider) return getEntityAABB(bed.position, bed.collider);
  const halfW = bed.sprite.spriteWidth / 2;
  return {
    left: bed.position.wx - halfW,
    right: bed.position.wx + halfW,
    top: bed.position.wy - bed.sprite.spriteHeight,
    bottom: bed.position.wy,
  };
}

/** Ground elevation under a bed in world pixels (0 indoors). */
export function bedBaseZ(
  bed: Pick<Prop, "position">,
  world?: { getHeightAt(tx: number, ty: number): number },
  interior?: boolean,
): number {
  if (interior || !world) return 0;
  return (
    world.getHeightAt(
      Math.floor(bed.position.wx / TILE_SIZE),
      Math.floor(bed.position.wy / TILE_SIZE),
    ) * ELEVATION_PX
  );
}

function distanceToBounds(position: { wx: number; wy: number }, box: AABB): number {
  return Math.hypot(
    Math.max(box.left - position.wx, position.wx - box.right, 0),
    Math.max(box.top - position.wy, position.wy - box.bottom, 0),
  );
}

/** Shared prompt/authority reach: beside the bed or standing on its mattress/bunk. */
export function canReachBed(
  player: Pick<Entity, "position" | "wz" | "parentId">,
  bed: Pick<Prop, "type" | "position" | "collider" | "sprite">,
  baseZ = 0,
): boolean {
  if (!isBedProp(bed.type) || player.parentId !== undefined) return false;
  const z = player.wz ?? 0;
  const top = baseZ + (bed.collider?.zHeight ?? 0);
  if (z < baseZ - 8 || z > top + 8) return false;
  return distanceToBounds(player.position, bedBounds(bed)) <= BED_REACH;
}

/** Nearest reachable bed when the realm has a world clock. */
export function bedChoice(
  view: {
    readonly playerEntity: Pick<Entity, "position" | "wz" | "parentId">;
    readonly props: readonly Prop[];
    readonly world?: { getHeightAt(tx: number, ty: number): number } | undefined;
    readonly interior?: unknown;
    readonly hasSky?: boolean | undefined;
  },
  hasSky = view.hasSky,
): SleepChoice | undefined {
  if (!hasSky) return undefined;
  let nearest: Prop | undefined;
  let best = Infinity;
  const indoor = Boolean(view.interior);
  for (const prop of view.props) {
    if (!isBedProp(prop.type)) continue;
    const baseZ = bedBaseZ(prop, view.world, indoor);
    if (!canReachBed(view.playerEntity, prop, baseZ)) continue;
    const distance = distanceToBounds(view.playerEntity.position, bedBounds(prop));
    if (distance < best || (distance === best && nearest && prop.id < nearest.id)) {
      best = distance;
      nearest = prop;
    }
  }
  if (!nearest) return undefined;
  return {
    request: { type: "sleep-bed", propId: nearest.id },
    label: "Sleep until morning",
  };
}
