import { describe, expect, it } from "vitest";
import {
  clockLabel,
  DAY_SECONDS,
  forecast,
  isNightHour,
  nextHour,
  nextWeatherOffset,
  periodWeather,
  START_SECONDS,
  skyAt,
  strikesBetween,
  WEATHER_HOURS,
  WEATHER_KINDS,
} from "./Sky.js";

const HOUR = DAY_SECONDS / 24;
const SEEDS = [0, 1, 42, 2026, 987654321];

describe("the sky from a world's seed and clock", () => {
  it("opens the night window at 8 PM and closes it at 4:30 AM", () => {
    expect([undefined, 0, 4.49, 4.5, 8, 19.99, 20, 23.99].map(isNightHour)).toEqual([
      false,
      true,
      true,
      false,
      false,
      false,
      true,
      true,
    ]);
  });
  it("starts a new world on a clear morning that stays clear until noon", () => {
    for (const seed of SEEDS) {
      for (let time = START_SECONDS; time < 11.5 * HOUR; time += 7) {
        const sky = skyAt(seed, time);
        expect(sky.day).toBe(1);
        expect(sky.kind).toBe("clear");
        expect(sky.tint).toEqual([1, 1, 1]);
        expect(sky.rain + sky.cloud + sky.flash).toBe(0);
      }
    }
    expect(skyAt(42, START_SECONDS).hour).toBe(8);
  });

  it("darkens to a blue night and counts days", () => {
    const midnight = skyAt(42, DAY_SECONDS, "clear");
    expect(midnight).toMatchObject({ day: 2, hour: 0, daylight: 0 });
    const [red, green, blue] = midnight.tint;
    expect(red).toBeLessThan(0.5);
    expect(blue).toBeGreaterThan(Math.max(red, green));
    // Dusk and dawn pass through every brightness in between.
    let previous = 1;
    for (let hour = 17.5; hour <= 20; hour += 0.05) {
      const { daylight } = skyAt(42, hour * HOUR, "clear");
      expect(daylight).toBeLessThanOrEqual(previous);
      expect(previous - daylight).toBeLessThan(0.05);
      previous = daylight;
    }
    expect(skyAt(42, 20.5 * HOUR, "clear").daylight).toBe(0);
  });

  it("forecasts the weather that then happens", () => {
    for (const seed of SEEDS) {
      const now = START_SECONDS + 5 * DAY_SECONDS + 100;
      const entries = forecast(seed, now, 12);
      expect(entries[0]?.kind).toBe(skyAt(seed, now).kind);
      for (const entry of entries) {
        // The middle of the period, away from where weather turns.
        const middle = ((entry.day - 1) * 24 + entry.hour + WEATHER_HOURS / 2) * HOUR;
        const sky = skyAt(seed, middle);
        expect(sky.kind).toBe(entry.kind);
        expect(sky.rain > 0).toBe(["rain", "storm", "hail"].includes(entry.kind));
        expect(sky.snow > 0).toBe(entry.kind === "snow");
        expect(sky.hail > 0).toBe(entry.kind === "hail");
        expect(sky.cloud > 0).toBe(entry.kind !== "clear");
      }
    }
  });

  it("skips repeated weather, keeps daylight, and forecasts on the world clock", () => {
    // The first forecast row after 8 AM is still clear.
    const seed = 42;
    const time = START_SECONDS + 0.5;
    const forecastBefore = forecast(seed, time, 12);
    expect(forecastBefore[1]?.kind).toBe("clear");
    const next = forecastBefore.find((entry) => entry.kind !== "clear")?.kind;
    expect(next).toBeDefined();
    const offset = nextWeatherOffset({ seed, time, held: undefined });
    const after = skyAt(seed, time, undefined, offset);
    expect(after).toMatchObject({ kind: next, day: 1, hour: time / HOUR, daylight: 1 });
    for (const entry of forecast(seed, time, 8, offset)) {
      const middle = ((entry.day - 1) * 24 + entry.hour + WEATHER_HOURS / 2) * HOUR;
      expect(skyAt(seed, middle, undefined, offset).kind).toBe(entry.kind);
    }
  });

  it("brings every kind of weather, and storms and hail never out of a clear sky", () => {
    for (const seed of SEEDS) {
      const seen = new Map<string, number>();
      for (let period = 0; period < 400; period++) {
        const kind = periodWeather(seed, period);
        seen.set(kind, (seen.get(kind) ?? 0) + 1);
        if (kind === "storm" || kind === "hail")
          expect(periodWeather(seed, period - 1)).not.toBe("clear");
      }
      expect([...seen.keys()].sort()).toEqual([...WEATHER_KINDS].sort());
      // Nearly half of the periods are clear, and snow is no rarity.
      expect(seen.get("clear")).toBeGreaterThan(140);
      expect(seen.get("snow")).toBeGreaterThan(25);
    }
  });

  it("lays snow while it falls and melts it in the period after", () => {
    const period = WEATHER_HOURS * HOUR;
    let settled = 0;
    for (let index = 4; index < 400; index++) {
      if (periodWeather(1, index) !== "snow" || periodWeather(1, index - 1) === "snow") continue;
      settled++;
      const start = index * period;
      // None lies as the first flakes fall; it has settled well before the period ends.
      expect(skyAt(1, start).snowCover).toBe(0);
      expect(skyAt(1, start + 0.2 * period).snowCover).toBeGreaterThan(0.2);
      expect(skyAt(1, start + 0.5 * period).snowCover).toBe(1);
      // It lies through the snow that follows and is gone a period after the last.
      let last = index;
      while (periodWeather(1, last + 1) === "snow") last++;
      expect(skyAt(1, (last + 0.5) * period).snowCover).toBe(1);
      expect(skyAt(1, (last + 1) * period + 1).snowCover).toBe(1);
      expect(skyAt(1, (last + 1.5) * period).snowCover).toBeGreaterThan(0);
      expect(skyAt(1, (last + 1.5) * period).snowCover).toBeLessThan(1);
      expect(skyAt(1, (last + 1.9) * period).snowCover).toBe(0);
    }
    expect(settled).toBeGreaterThan(10);
    // It comes and goes without a jump.
    for (let time = 0; time < 12 * DAY_SECONDS; time += 0.5)
      expect(Math.abs(skyAt(1, time + 0.5).snowCover - skyAt(1, time).snowCover)).toBeLessThan(
        0.02,
      );
  });

  it("holds snow with its blanket and hail with some rain and thunder", () => {
    const snow = skyAt(42, START_SECONDS, "snow");
    expect(snow).toMatchObject({ kind: "snow", snow: 1, rain: 0, hail: 0, snowCover: 1 });
    // Snow is as bright as its cloud: rain under the same cloud would be darker.
    expect(snow.tint[0]).toBeGreaterThan(skyAt(42, START_SECONDS, "storm").tint[0]);
    const hail = skyAt(42, START_SECONDS, "hail");
    expect(hail).toMatchObject({ kind: "hail", hail: 1, snow: 0, snowCover: 0 });
    expect(hail.rain).toBeGreaterThan(0);
    expect(hail.rain).toBeLessThan(0.5);
    const from = 30 * HOUR;
    const strikes = [];
    for (let time = from; time < from + 180; time += 10)
      strikes.push(...strikesBetween(42, time, time + 10, "hail"));
    expect(strikes.length).toBeGreaterThan(1);
    expect(strikesBetween(42, from, from + 15, "snow")).toEqual([]);
    expect(skyAt(42, START_SECONDS, "clear").snowCover).toBe(0);
  });

  it("turns weather gradually between periods", () => {
    for (let time = 0; time < 6 * DAY_SECONDS; time += 0.5) {
      const step = Math.abs(skyAt(1, time + 0.5).rain - skyAt(1, time).rain);
      expect(step).toBeLessThan(0.05);
    }
  });

  it("strikes lightning in storms only, as soft flashes at the same moments for everyone", () => {
    const from = 30 * HOUR;
    expect(strikesBetween(42, from, from + 60, "rain")).toEqual([]);
    expect(skyAt(42, from + 3, "clear").flash).toBe(0);
    const strikes = [];
    for (let time = from; time < from + 180; time += 10)
      strikes.push(...strikesBetween(42, time, time + 10, "storm"));
    // A few a minute: thunder is an event, not a strobe.
    expect(strikes.length).toBeGreaterThan(8);
    expect(strikes.length).toBeLessThan(40);
    // Asked tick by tick, as a client does, the strikes are the same.
    const ticks = [];
    for (let tick = 0; tick < 180 * 60; tick++)
      ticks.push(...strikesBetween(42, from + tick / 60, from + (tick + 1) / 60, "storm"));
    expect(ticks).toEqual(strikes);
    for (const strike of strikes) {
      expect(skyAt(42, strike.time - 0.01, "storm").flash).toBeLessThan(0.3);
      const peak = skyAt(42, strike.time + 0.08, "storm").flash;
      expect(peak).toBeGreaterThan(0.25);
      expect(peak).toBeLessThanOrEqual(1);
      expect(skyAt(42, strike.time + 1.6, "storm").flash).toBeLessThan(0.05);
    }
    // A clock that jumps (a command, a new realm) is not a minute of thunder at once.
    expect(strikesBetween(42, from, from + 3600, "storm")).toEqual([]);
    expect(strikesBetween(42, from + 60, from, "storm")).toEqual([]);
  });

  it("holds weather a command asked for", () => {
    const sky = skyAt(42, START_SECONDS, "storm");
    expect(sky).toMatchObject({ kind: "storm", rain: 1, cloud: 1 });
    expect(sky.tint[0]).toBeLessThan(0.7);
  });

  it("blows in gusts that come and go smoothly, the same for every replica", () => {
    let low = 1,
      high = 0;
    for (let time = START_SECONDS; time < START_SECONDS + 120; time += 0.05) {
      const { gust } = skyAt(42, time, "storm");
      expect(gust).toBeGreaterThanOrEqual(0);
      expect(gust).toBeLessThanOrEqual(1);
      expect(Math.abs(skyAt(42, time + 0.05, "storm").gust - gust)).toBeLessThan(0.05);
      low = Math.min(low, gust);
      high = Math.max(high, gust);
    }
    // Two minutes hold both a lull and a gust.
    expect(low).toBeLessThan(0.3);
    expect(high).toBeGreaterThan(0.7);
    expect(skyAt(42, START_SECONDS + 3, "storm").gust).toBe(skyAt(42, START_SECONDS + 3).gust);
    expect(skyAt(43, START_SECONDS + 3).gust).not.toBe(skyAt(42, START_SECONDS + 3).gust);
  });

  it("moves the clock forward to an hour, never back", () => {
    expect(nextHour(START_SECONDS, 21)).toBe(21 * HOUR);
    expect(nextHour(START_SECONDS, 8)).toBe(DAY_SECONDS + 8 * HOUR);
    expect(nextHour(START_SECONDS, 0)).toBe(DAY_SECONDS);
    expect(nextHour(3 * DAY_SECONDS + 10 * HOUR, 6)).toBe(4 * DAY_SECONDS + 6 * HOUR);
  });

  it("labels the clock", () => {
    expect(clockLabel(0)).toBe("12:00 AM");
    expect(clockLabel(8.09)).toBe("8:05 AM");
    expect(clockLabel(12)).toBe("12:00 PM");
    expect(clockLabel(23.99)).toBe("11:59 PM");
  });
});
