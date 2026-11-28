import { playSleepMelody } from "../audio/SleepAudio.js";
import type { SleepNightEvent } from "../sky/BedSleep.js";

const SVG = (body: string) =>
  `<svg viewBox="0 0 16 16" width="56" height="56" aria-hidden="true" shape-rendering="crispEdges">${body}</svg>`;

const MOON_SVG = SVG(
  '<path fill="#f4f0c8" d="M6 2h4v1h1v1h1v2H9V5H8v5h1v1h3v1h-1v1h-1v1H6v-1H5v-1H4V4h1V3h1z"/><path fill="#fff" d="M13 3h1v1h-1zM2 13h1v1H2z"/>',
);

const SUN_SVG = SVG(
  '<path fill="#ffd94a" d="M5 5h6v6H5z"/><path fill="#ffb52e" d="M7 1h2v2H7zM7 13h2v2H7zM1 7h2v2H1zM13 7h2v2h-2zM3 3h1v1H3zM12 3h1v1h-1zM3 12h1v1H3zM12 12h1v1h-1z"/>',
);

function smoothstep(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

interface ActiveSleep {
  readonly event: SleepNightEvent;
  readonly start: number;
}

/**
 * Full-viewport cozy sleep transition: smooth fade out into night indigo, a
 * peaceful rest while the moon gives way to the morning sun, and a smooth fade
 * back into daylight alongside the sleep melody.
 */
export class SleepPresentation {
  private readonly veil = document.createElement("div");
  private readonly moon = document.createElement("div");
  private readonly sun = document.createElement("div");
  private active: ActiveSleep | null = null;
  private stopAudio: (() => void) | null = null;
  busy = false;

  constructor(private readonly playMelody: (output: AudioNode) => () => void = playSleepMelody) {
    this.veil.style.cssText =
      "position:fixed;inset:0;background:#070b1a;opacity:0;pointer-events:none;z-index:85;display:flex;align-items:center;justify-content:center";
    this.veil.dataset.sleepFade = "true";
    this.veil.dataset.stage = "idle";

    const badge = document.createElement("div");
    badge.style.cssText = "position:relative;width:56px;height:56px";
    const iconStyle =
      "position:absolute;inset:0;opacity:0;display:flex;align-items:center;justify-content:center";
    this.moon.style.cssText = iconStyle;
    this.moon.innerHTML = MOON_SVG;
    this.sun.style.cssText = iconStyle;
    this.sun.innerHTML = SUN_SVG;
    badge.append(this.moon, this.sun);
    this.veil.append(badge);
    document.body.append(this.veil);
  }

  start(event: SleepNightEvent, output: AudioNode | null, now = performance.now()): void {
    this.stopMelody();
    this.active = { event, start: now };
    this.busy = true;
    this.veil.dataset.stage = "fade-out";
    if (output && !document.hidden) {
      this.stopAudio = this.playMelody(output);
    }
  }

  update(now = performance.now()): void {
    const active = this.active;
    if (!active) return;

    const { fadeOutMs, holdMs, fadeInMs } = active.event;
    const elapsed = Math.max(0, now - active.start);
    const total = fadeOutMs + holdMs + fadeInMs;

    if (elapsed >= total) {
      this.active = null;
      this.busy = false;
      this.veil.style.opacity = "0";
      this.moon.style.opacity = "0";
      this.sun.style.opacity = "0";
      this.veil.dataset.stage = "idle";
      return;
    }

    let opacity = 1;
    let moonOpacity = 0;
    let sunOpacity = 0;
    let stage = "resting";

    if (elapsed < fadeOutMs) {
      stage = "fade-out";
      const t = fadeOutMs > 0 ? elapsed / fadeOutMs : 1;
      opacity = smoothstep(t);
      moonOpacity = smoothstep((t - 0.45) / 0.55) * 0.9;
    } else if (elapsed < fadeOutMs + holdMs) {
      stage = "resting";
      opacity = 1;
      const t = holdMs > 0 ? (elapsed - fadeOutMs) / holdMs : 1;
      // Moon rests softly, then yields to the rising morning sun right as dawn breaks.
      moonOpacity = (1 - smoothstep((t - 0.25) / 0.4)) * 0.9;
      sunOpacity = smoothstep((t - 0.42) / 0.4) * 0.95;
    } else {
      stage = "fade-in";
      const t = fadeInMs > 0 ? (elapsed - fadeOutMs - holdMs) / fadeInMs : 1;
      opacity = 1 - smoothstep(t);
      sunOpacity = (1 - smoothstep(t / 0.55)) * 0.95;
    }

    // Subtle shift from deep midnight indigo toward warm predawn plum before reveal.
    const dawnMix = smoothstep((elapsed - fadeOutMs - holdMs * 0.45) / Math.max(1, holdMs * 0.55));
    const r = Math.round(7 + dawnMix * 24);
    const g = Math.round(11 + dawnMix * 12);
    const b = Math.round(26 + dawnMix * 16);
    this.veil.style.background = `rgb(${r}, ${g}, ${b})`;
    this.veil.style.opacity = String(opacity);
    this.moon.style.opacity = String(moonOpacity);
    this.sun.style.opacity = String(sunOpacity);
    this.veil.dataset.stage = stage;
  }

  cancel(): void {
    this.stopMelody();
    this.active = null;
    this.busy = false;
    this.veil.style.opacity = "0";
    this.moon.style.opacity = "0";
    this.sun.style.opacity = "0";
    this.veil.dataset.stage = "idle";
  }

  destroy(): void {
    this.cancel();
    this.veil.remove();
  }

  private stopMelody(): void {
    this.stopAudio?.();
    this.stopAudio = null;
  }
}

export function isTransitionBusy(host: {
  readonly doorPresentation?: { readonly busy: boolean } | undefined;
  readonly sleepPresentation?: { readonly busy: boolean } | undefined;
}): boolean {
  return Boolean(host.doorPresentation?.busy || host.sleepPresentation?.busy);
}
