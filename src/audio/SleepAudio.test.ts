import { describe, expect, it } from "vitest";
import { renderSleepMelody, SLEEP_MELODY_SECONDS } from "./SleepAudio.js";

function rms(samples: Float32Array, start: number, end: number): number {
  let sum = 0;
  const clampedStart = Math.max(0, start);
  const clampedEnd = Math.min(samples.length, end);
  for (let i = clampedStart; i < clampedEnd; i++) {
    const v = samples[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / Math.max(1, clampedEnd - clampedStart));
}

describe("sleep melody synthesis", () => {
  it("renders a clean, bounded stereo lullaby-to-morning melody", () => {
    const sampleRate = 22_050;
    const [left, right] = renderSleepMelody(sampleRate);
    expect(left.length).toBe(Math.floor(sampleRate * SLEEP_MELODY_SECONDS));
    expect(right.length).toBe(left.length);

    let peak = 0;
    let stereoDiff = 0;
    for (let i = 0; i < left.length; i++) {
      const l = left[i] ?? 0;
      const r = right[i] ?? 0;
      expect(Number.isFinite(l)).toBe(true);
      expect(Number.isFinite(r)).toBe(true);
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
      stereoDiff += Math.abs(l - r);
    }
    expect(peak).toBeGreaterThan(0.15);
    expect(peak).toBeLessThanOrEqual(0.75);
    expect(stereoDiff / left.length).toBeGreaterThan(0.002);

    // Audible lullaby phrase (first second) and morning sunrise phrase (second half).
    expect(rms(left, Math.floor(0.1 * sampleRate), Math.floor(1.1 * sampleRate))).toBeGreaterThan(
      0.04,
    );
    expect(rms(right, Math.floor(1.5 * sampleRate), Math.floor(2.8 * sampleRate))).toBeGreaterThan(
      0.04,
    );
    // Quiet tail at the very end so there is no click on stop.
    expect(rms(left, left.length - 64, left.length)).toBeLessThan(0.01);
  });
});
