import type { Rgb, SkyState } from "./Sky.js";

/** The most lights the atmosphere pass draws in one view. */
export const MAX_VIEW_LIGHTS = 24;

/** The world-pixel radius of a player’s lantern and its escort reach. */
export const PLAYER_LANTERN_REACH = 120;

/** A light in a view: its centre and reach in view pixels from the top left. */
export interface ViewLight {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly strength?: number;
}

/** A light anchored to a world point, with its radius in world pixels. */
export interface WorldLight {
  readonly wx: number;
  readonly wy: number;
  readonly wz?: number;
  readonly radius: number;
  readonly strength?: number;
}

/** What the sky does to one drawn view of the world. */
export interface Atmosphere {
  /** What the drawn view is multiplied by; white leaves it as drawn. */
  readonly tint: Rgb;
  /** Rainfall, 0–1. */
  readonly rain: number;
  /** Snowfall and hail, 0–1; none when absent. */
  readonly snow?: number | undefined;
  readonly hail?: number | undefined;
  /** Snow lying on the ground and on what stands on it, 0–1; none when absent. */
  readonly snowCover?: number | undefined;
  /** Cloud over the sky, 0–1: it greys what an eye sees of the sky. Clear when absent. */
  readonly cloud?: number | undefined;
  /** The wind, from a lull at 0 to a gust at 1; a steady breeze when absent. */
  readonly gust?: number | undefined;
  /** Lightning, 0–1. */
  readonly flash: number;
  /** How far lights undo the tint at their centres, 0–1. */
  readonly glow: number;
  /** Player lanterns and nearby world lights. */
  readonly lights?: readonly ViewLight[] | undefined;
  /** Seconds on the clock the rain falls by. */
  readonly seconds?: number | undefined;
}

/** How much of the outdoor tint and lightning reach inside a lit room. */
const INDOOR_TINT = 0.3;
const INDOOR_FLASH = 0.25;
/** A lantern's share of full light in the middle of the night. */
const NIGHT_GLOW = 0.85;

/** The sky as a view shows it. Rooms are lit and dry; nothing falls on a headset's eyes. */
export function atmosphereOf(sky: SkyState, indoors: boolean, falling = true): Atmosphere {
  if (indoors)
    return {
      tint: sky.tint.map((light) => 1 + (light - 1) * INDOOR_TINT) as unknown as Rgb,
      rain: 0,
      flash: sky.flash * INDOOR_FLASH,
      glow: 0,
    };
  return {
    tint: sky.tint,
    rain: falling ? sky.rain : 0,
    snow: falling ? sky.snow : 0,
    hail: falling ? sky.hail : 0,
    snowCover: sky.snowCover,
    cloud: sky.cloud,
    gust: sky.gust,
    flash: sky.flash,
    glow: (1 - sky.daylight) * NIGHT_GLOW,
  };
}

/** Whether a view shows any of it: a clear day draws nothing. */
export function atmosphereShows(atmosphere: Atmosphere): boolean {
  return (
    atmosphereFalls(atmosphere) ||
    atmosphere.flash > 0.001 ||
    atmosphere.tint.some((c) => c < 0.999)
  );
}

/** Whether rain, snow or hail falls through a view. */
export function atmosphereFalls(atmosphere: Atmosphere): boolean {
  return Math.max(atmosphere.rain, atmosphere.snow ?? 0, atmosphere.hail ?? 0) > 0.001;
}
