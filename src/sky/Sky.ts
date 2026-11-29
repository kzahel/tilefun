// Day, night and weather as pure functions of a world's seed and its clocks.
// Authority owns the clock; every replica evaluates the same sky from it, so a
// forecast is the weather that will happen and lightning strikes for everyone at
// the same moment. Changing a constant here changes every world's weather.

/** Real seconds in one game day: a game hour passes in a real minute. */
export const DAY_SECONDS = 24 * 60;
const HOUR_SECONDS = DAY_SECONDS / 24;
/** A new world's clock starts here: 8 in the morning of day 1. */
export const START_SECONDS = 8 * HOUR_SECONDS;
export const NIGHT_HOUR = 20;
const DAWN_HOUR = 4.5;

export function hourOfDay(time: number): number {
  return (Math.max(0, time) % DAY_SECONDS) / HOUR_SECONDS;
}

/** Night quests and tawny owls share the window from 8 PM until 4:30 AM. */
export function isNightHour(hour: number | undefined): boolean {
  return hour !== undefined && (hour >= NIGHT_HOUR || hour < DAWN_HOUR);
}

/** The same window for clocks measured in elapsed world seconds. */
export function isNightTime(time: number | undefined): boolean {
  return time !== undefined && isNightHour(hourOfDay(time));
}
/** Weather is chosen once per period of this many game hours. */
export const WEATHER_HOURS = 3;
const PERIOD_SECONDS = WEATHER_HOURS * HOUR_SECONDS;
/** A new world stays clear until noon of its first day. */
const FIRST_WEATHER_PERIOD = 12 / WEATHER_HOURS;
/** Half the share of a period over which weather turns into its neighbour's. */
const TURN = 0.08;
/** At most one lightning strike per window of this many seconds. */
const STRIKE_WINDOW = 5;
/** Land past the previous weather's blend and the thunder replay window. */
const SKIP_INTO_PERIOD = 30;

export const WEATHER_KINDS = ["clear", "cloudy", "rain", "storm", "snow", "hail"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

/** How much of each a kind of weather brings, 0–1. */
interface Levels {
  readonly cloud: number;
  readonly rain: number;
  readonly snow: number;
  readonly hail: number;
  readonly thunder: number;
}
const LEVELS: Record<WeatherKind, Levels> = {
  clear: { cloud: 0, rain: 0, snow: 0, hail: 0, thunder: 0 },
  cloudy: { cloud: 0.6, rain: 0, snow: 0, hail: 0, thunder: 0 },
  rain: { cloud: 0.8, rain: 0.55, snow: 0, hail: 0, thunder: 0 },
  storm: { cloud: 1, rain: 1, snow: 0, hail: 0, thunder: 1 },
  snow: { cloud: 0.85, rain: 0, snow: 1, hail: 0, thunder: 0 },
  // Hail comes down through a little rain, under a storm's cloud and some of its thunder.
  hail: { cloud: 1, rain: 0.3, snow: 0, hail: 1, thunder: 0.4 },
};
/** The share of a period that falling snow takes to cover the ground, and the
 * part of the next period over which it melts once the snow has stopped. */
const SNOW_SETTLES = 0.4;
const SNOW_MELTS = [0.15, 0.85] as const;

export type Rgb = readonly [number, number, number];

/** A world's clock as a replica knows it. */
export interface SkyClockView {
  readonly seed: number;
  /** Seconds on the world's clock. */
  readonly time: number;
  /** Seconds skipped on the weather timeline. */
  readonly weatherOffset?: number;
  /** Weather kept by a command instead of the seed's own. */
  readonly held: WeatherKind | undefined;
}

export interface SkyState {
  /** Days start at 1. */
  readonly day: number;
  /** Hour of the day, 0 up to 24. */
  readonly hour: number;
  /** 1 in full daylight, 0 in the middle of the night. */
  readonly daylight: number;
  /** The weather of the current period, or the one held by a command. */
  readonly kind: WeatherKind;
  readonly cloud: number;
  readonly rain: number;
  readonly snow: number;
  readonly hail: number;
  /** Snow lying on the ground, from none at 0 to a full blanket at 1. */
  readonly snowCover: number;
  /** The wind right now, from a lull at 0 to a gust at 1: rain leans and thickens with it. */
  readonly gust: number;
  /** Brightness of a lightning flash right now, 0–1. */
  readonly flash: number;
  /** What the lit world is multiplied by: sunlight through the clouds. */
  readonly tint: Rgb;
}

/** A 0–1 value for an integer pair under a seed. */
function hash(seed: number, a: number, b: number): number {
  let h = (seed ^ Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** The weather chosen for a period (period 0 starts at midnight of day 1). */
export function periodWeather(seed: number, period: number): WeatherKind {
  if (period < FIRST_WEATHER_PERIOD) return "clear";
  const roll = hash(seed, period, 1);
  if (roll < 0.44) return "clear";
  if (roll < 0.59) return "cloudy";
  if (roll < 0.72) return "rain";
  if (roll < 0.85) return "snow";
  // A storm or hail grows out of rain, snow or cloud, never out of a clear sky.
  if (periodWeather(seed, period - 1) === "clear") return "rain";
  return roll < 0.93 ? "storm" : "hail";
}

function weatherPeriod(time: number): number {
  return Math.floor(Math.max(0, time) / PERIOD_SECONDS);
}

/** Jump into the next period with different weather, skipping repeats of the current kind. */
export function nextWeatherOffset({ seed, time, held, weatherOffset = 0 }: SkyClockView): number {
  const current = weatherPeriod(time + weatherOffset);
  const kind = held ?? periodWeather(seed, current);
  for (let period = current + 1; period <= current + 32; period++) {
    if (periodWeather(seed, period) !== kind)
      return period * PERIOD_SECONDS + SKIP_INTO_PERIOD - Math.floor(time);
  }
  return weatherOffset;
}

function levelsAt(seed: number, time: number, held: WeatherKind | undefined): Levels {
  if (held) return LEVELS[held];
  // Between the middles of two periods, turning near their boundary.
  const position = Math.max(0, time) / PERIOD_SECONDS - 0.5;
  const before = Math.floor(position);
  const a = LEVELS[periodWeather(seed, before)];
  const b = LEVELS[periodWeather(seed, before + 1)];
  const k = smooth((position - before - (0.5 - TURN)) / (2 * TURN));
  return {
    cloud: a.cloud + (b.cloud - a.cloud) * k,
    rain: a.rain + (b.rain - a.rain) * k,
    snow: a.snow + (b.snow - a.snow) * k,
    hail: a.hail + (b.hail - a.hail) * k,
    thunder: a.thunder + (b.thunder - a.thunder) * k,
  };
}

/**
 * Snow lying on the ground. It settles over the first part of a snowy period,
 * stays through snowy periods that follow and melts during the first period
 * without snow, so it needs no more history than the period before. Held snow
 * lies at once and other held weather has none: a view eases what it shows.
 */
function snowCoverAt(seed: number, time: number, held: WeatherKind | undefined): number {
  if (held) return held === "snow" ? 1 : 0;
  const position = Math.max(0, time) / PERIOD_SECONDS;
  const period = Math.floor(position);
  const snowing = periodWeather(seed, period) === "snow";
  const lying = period > 0 && periodWeather(seed, period - 1) === "snow";
  if (snowing) return lying ? 1 : smooth((position - period) / SNOW_SETTLES);
  if (!lying) return 0;
  const [from, to] = SNOW_MELTS;
  return 1 - smooth((position - period - from) / (to - from));
}

/** Sunlight by hour: night, a pink dawn, day, an orange sunset, night. */
const LIGHT: readonly (readonly [number, Rgb, number])[] = [
  [0, [0.42, 0.48, 0.78], 0],
  [DAWN_HOUR, [0.42, 0.48, 0.78], 0],
  [5.75, [0.8, 0.66, 0.74], 0.5],
  [7, [1, 1, 1], 1],
  [17.5, [1, 1, 1], 1],
  [18.75, [1, 0.76, 0.58], 0.5],
  [NIGHT_HOUR, [0.42, 0.48, 0.78], 0],
  [24, [0.42, 0.48, 0.78], 0],
];
/** What full cloud, and full rain under it, multiply daylight by. */
const OVERCAST: Rgb = [0.8, 0.83, 0.88];
const DOWNPOUR: Rgb = [0.74, 0.78, 0.86];

function sunlight(hour: number): { tint: Rgb; daylight: number } {
  let i = 1;
  while (i < LIGHT.length - 1 && (LIGHT[i] as (typeof LIGHT)[number])[0] <= hour) i++;
  const [h0, c0, d0] = LIGHT[i - 1] as (typeof LIGHT)[number];
  const [h1, c1, d1] = LIGHT[i] as (typeof LIGHT)[number];
  const k = (hour - h0) / (h1 - h0);
  return {
    tint: [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k],
    daylight: d0 + (d1 - d0) * k,
  };
}

/** One lightning strike: when it flashes and how far away it is, 0 near to 1 far. */
export interface Strike {
  readonly time: number;
  readonly distance: number;
}

function strikeIn(seed: number, window: number, held: WeatherKind | undefined): Strike | undefined {
  const start = window * STRIKE_WINDOW;
  const { thunder } = levelsAt(seed, start, held);
  if (thunder <= 0 || hash(seed, window, 2) >= thunder * 0.6) return undefined;
  return {
    time: start + hash(seed, window, 3) * (STRIKE_WINDOW - 1),
    distance: hash(seed, window, 4),
  };
}

/** Strikes that flash in `[from, to)`, for thunder. */
export function strikesBetween(
  seed: number,
  from: number,
  to: number,
  held?: WeatherKind,
): Strike[] {
  const strikes: Strike[] = [];
  // A turned-back or far-jumped clock is not a storm's worth of thunder.
  if (!(to > from) || to - from > 4 * STRIKE_WINDOW) return strikes;
  for (
    let window = Math.floor(Math.max(0, from) / STRIKE_WINDOW);
    window * STRIKE_WINDOW < to;
    window++
  ) {
    const strike = strikeIn(seed, window, held);
    if (strike && strike.time >= from && strike.time < to) strikes.push(strike);
  }
  return strikes;
}

/** A flash and a dimmer second one: two slow pulses, not a strobe. */
function flashAt(seed: number, time: number, held: WeatherKind | undefined): number {
  const window = Math.floor(Math.max(0, time) / STRIKE_WINDOW);
  let flash = 0;
  for (const strike of [strikeIn(seed, window - 1, held), strikeIn(seed, window, held)]) {
    if (!strike) continue;
    const since = time - strike.time;
    if (since < 0 || since > 1.5) continue;
    const first = smooth(since / 0.06) * Math.exp(-since * 7);
    const second = since > 0.3 ? smooth((since - 0.3) / 0.06) * Math.exp(-(since - 0.3) * 6) : 0;
    flash = Math.max(flash, (first + 0.55 * second) * (1 - 0.5 * strike.distance));
  }
  return Math.min(1, flash);
}

/** Wind comes and goes over several seconds, with a quicker flutter on top. */
function gustAt(seed: number, time: number): number {
  const wave = (seconds: number, salt: number) => {
    const at = time / seconds;
    const from = Math.floor(at);
    const a = hash(seed, from, salt);
    return a + (hash(seed, from + 1, salt) - a) * smooth(at - from);
  };
  return 0.7 * wave(9, 5) + 0.3 * wave(2.7, 6);
}

/** The sky at `time` seconds on a world's clock. `held` is weather kept by a command. */
export function skyAt(seed: number, time: number, held?: WeatherKind, weatherOffset = 0): SkyState {
  const clock = Math.max(0, time);
  const weatherTime = clock + weatherOffset;
  const hour = hourOfDay(clock);
  const { cloud, rain, snow, hail } = levelsAt(seed, weatherTime, held);
  const sun = sunlight(hour);
  // Cloud dims the day more than the night, which is already dark. Rain and
  // hail darken it further; snow is as bright as its cloud.
  const dim = cloud * (0.45 + 0.55 * sun.daylight);
  const downpour = Math.max(rain, 0.7 * hail);
  const tint = sun.tint.map(
    (light, channel) =>
      light *
      (1 + ((OVERCAST[channel] as number) - 1) * dim) *
      (1 + ((DOWNPOUR[channel] as number) - 1) * downpour * dim),
  ) as unknown as Rgb;
  return {
    day: Math.floor(clock / DAY_SECONDS) + 1,
    hour,
    daylight: sun.daylight,
    kind: held ?? periodWeather(seed, weatherPeriod(weatherTime)),
    cloud,
    rain,
    snow,
    hail,
    snowCover: snowCoverAt(seed, weatherTime, held),
    gust: gustAt(seed, weatherTime),
    flash: flashAt(seed, weatherTime, held),
    tint,
  };
}

export interface ForecastEntry {
  /** Day and hour on the world clock when the period starts. */
  readonly day: number;
  readonly hour: number;
  readonly kind: WeatherKind;
  /** The sun is down for most of the period. */
  readonly night: boolean;
}

/** The current weather period and the `count - 1` after it. */
export function forecast(
  seed: number,
  time: number,
  count: number,
  weatherOffset = 0,
): ForecastEntry[] {
  const first = weatherPeriod(time + weatherOffset);
  return Array.from({ length: count }, (_, index) => {
    const period = first + index;
    const start = period * PERIOD_SECONDS - weatherOffset;
    const hour = (start % DAY_SECONDS) / HOUR_SECONDS;
    return {
      day: Math.floor(start / DAY_SECONDS) + 1,
      hour,
      kind: periodWeather(seed, period),
      night: sunlight((hour + WEATHER_HOURS / 2) % 24).daylight < 0.5,
    };
  });
}

/** The clock time of the next `hour` o'clock strictly after `time`. */
export function nextHour(time: number, hour: number): number {
  const day = Math.floor(Math.max(0, time) / DAY_SECONDS);
  const today = day * DAY_SECONDS + hour * HOUR_SECONDS;
  return today > time ? today : today + DAY_SECONDS;
}

/** "8:05 AM". */
export function clockLabel(hour: number): string {
  // Whole minutes can round slightly down when converted through fractional hours.
  const minutes = Math.floor(hour * 60 + 1e-9) % (24 * 60);
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
