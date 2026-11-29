import type { RequestOf } from "../shared/requests.js";
import type { SkyClockView } from "../sky/Sky.js";
import { type PhoneIcon, type PhoneScreen, phoneScreen } from "./phoneScreen.js";
import "./Phone.css";

const SVG = (body: string) =>
  `<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">${body}</svg>`;
const CLOUD = (fill: string) =>
  `<path fill="${fill}" d="M4 6h1V5h1V4h4v1h1v1h2v1h1v3h-1v1H3v-1H2V8h1V7h1z"/>`;
const DROPS = '<path fill="#8fd0ff" d="M4 12h1v2H4zM8 12h1v2H8zM12 12h1v2h-1z"/>';
/** Flakes are small crosses; hailstones are squares with a shaded side. */
const FLAKES =
  '<path fill="#fff" d="M4 12h1v1H4zM3 13h3v1H3zM4 14h1v1H4zM11 12h1v1h-1zM10 13h3v1h-3zM11 14h1v1h-1zM7 13h2v1H7z"/>';
const STONES =
  '<path fill="#f4f8ff" d="M3 12h2v2H3zM7 13h2v2H7zM11 12h2v2h-2z"/><path fill="#9db4d8" d="M4 13h1v1H4zM8 14h1v1H8zM12 13h1v1h-1z"/>';
/** Pixel icons: they do not depend on the device's emoji font. */
const ICONS: Record<PhoneIcon, string> = {
  sun: SVG(
    '<path fill="#ffd94a" d="M5 5h6v6H5z"/><path fill="#ffb52e" d="M7 1h2v2H7zM7 13h2v2H7zM1 7h2v2H1zM13 7h2v2h-2zM3 3h1v1H3zM12 3h1v1h-1zM3 12h1v1H3zM12 12h1v1h-1z"/>',
  ),
  moon: SVG(
    '<path fill="#f4f0c8" d="M6 2h4v1h1v1h1v2H9V5H8v5h1v1h3v1h-1v1h-1v1H6v-1H5v-1H4V4h1V3h1z"/><path fill="#fff" d="M13 3h1v1h-1zM2 13h1v1H2z"/>',
  ),
  cloud: SVG(CLOUD("#eef3f7")),
  rain: SVG(`${CLOUD("#b9c6d3")}${DROPS}`),
  storm: SVG(`${CLOUD("#8d98a8")}<path fill="#ffe14a" d="M8 10h3v2H9v1h1v1H8v1H7v-2h1v-1H7z"/>`),
  snow: SVG(`${CLOUD("#dfe7ee")}${FLAKES}`),
  hail: SVG(`${CLOUD("#8d98a8")}${STONES}`),
};
const HANDSET = SVG(
  '<path fill="currentColor" d="M4 1h8v14H4z"/><path fill="#7fd1ff" d="M5 3h6v9H5z"/><path fill="#243a32" d="M7 13h2v1H7z"/>',
);

/**
 * The player's phone: the world's clock, forecast and skips. Play
 * continues under it, and only the buttons receive pointer input.
 */
export class Phone {
  readonly button = document.createElement("button");
  private readonly element = document.createElement("div");
  private readonly screen = document.createElement("div");
  private readonly time = document.createElement("div");
  private readonly day = document.createElement("div");
  private readonly weather = document.createElement("div");
  private readonly later = document.createElement("ul");
  private readonly hint = document.createElement("span");
  private readonly skip = document.createElement("button");
  private readonly skipLabel = document.createElement("span");
  private readonly skipHint = document.createElement("kbd");
  private readonly skipWeatherButton = document.createElement("button");
  private readonly weatherHint = document.createElement("kbd");
  private destination: NonNullable<PhoneScreen["skip"]>["to"] | undefined;
  private pending = false;
  /** What the screen last showed. */
  private shown = "";

  constructor(private readonly onSkip: (to: RequestOf<"skip-time">["to"]) => Promise<void>) {
    this.button.type = "button";
    this.button.className = "phone-button";
    this.button.dataset.testid = "phone-button";
    this.button.setAttribute("aria-label", "Phone: time and weather");
    this.button.setAttribute("aria-pressed", "false");
    this.button.innerHTML = HANDSET;
    this.button.append(this.hint);
    this.button.onclick = () => {
      this.toggle();
      // Keys go on to the game, not to a focused button.
      this.button.blur();
    };
    this.element.className = "phone";
    this.element.dataset.testid = "phone";
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", "Phone");
    this.element.hidden = true;
    this.screen.className = "phone-screen";
    const now = document.createElement("div");
    now.className = "phone-now";
    this.time.className = "phone-time";
    this.time.dataset.testid = "phone-time";
    this.day.className = "phone-day";
    this.weather.className = "phone-weather";
    this.weather.dataset.testid = "phone-weather";
    this.later.className = "phone-later";
    this.later.setAttribute("aria-label", "Forecast");
    this.skip.type = "button";
    this.skip.className = "phone-skip";
    this.skip.dataset.testid = "phone-skip";
    this.skip.hidden = true;
    this.skip.onclick = () => {
      this.skip.blur();
      void this.skipTime();
    };
    this.skipWeatherButton.type = "button";
    this.skipWeatherButton.className = "phone-skip";
    this.skipWeatherButton.hidden = true;
    this.skipWeatherButton.textContent = "Skip weather";
    this.skipWeatherButton.setAttribute("aria-label", "Skip weather");
    this.skipWeatherButton.append(this.weatherHint);
    this.skipWeatherButton.onclick = () => {
      this.skipWeatherButton.blur();
      void this.skipWeather();
    };
    now.append(this.time, this.day, this.weather);
    this.screen.append(now, this.skipWeatherButton, this.skip, this.later);
    this.element.append(this.screen);
    document.body.append(this.button, this.element);
  }

  get open(): boolean {
    return !this.element.hidden;
  }

  toggle(): void {
    this.element.hidden = !this.element.hidden;
    this.button.setAttribute("aria-pressed", String(this.open));
  }

  get canSkipWeather(): boolean {
    return this.open && !this.skipWeatherButton.hidden;
  }

  /** The buttons and gameplay shortcuts use the same request. */
  skipTime(): Promise<void> {
    return this.requestSkip(this.destination);
  }

  skipWeather(): Promise<void> {
    return this.requestSkip(this.canSkipWeather ? "weather" : undefined);
  }

  private async requestSkip(to: RequestOf<"skip-time">["to"] | undefined): Promise<void> {
    if (!this.open || !to || this.pending) return;
    this.pending = true;
    this.skip.disabled = true;
    this.skipWeatherButton.disabled = true;
    try {
      await this.onSkip(to);
    } finally {
      this.pending = false;
      this.skip.disabled = false;
      this.skipWeatherButton.disabled = false;
    }
  }

  /** Keep the screen and the button's key or pad hint current. */
  present(
    clock: SkyClockView | undefined,
    hint: string,
    skipHint: string,
    weatherHint: string,
  ): void {
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
    if (!this.open) return;
    if (this.skipHint.textContent !== skipHint) this.skipHint.textContent = skipHint;
    this.skipHint.hidden = !skipHint;
    if (this.weatherHint.textContent !== weatherHint) this.weatherHint.textContent = weatherHint;
    this.weatherHint.hidden = !weatherHint;
    this.skipWeatherButton.hidden = !clock;
    const screen = clock ? phoneScreen(clock) : NO_SIGNAL;
    const key = JSON.stringify(screen);
    if (key === this.shown) return;
    this.shown = key;
    if (this.destination !== screen.skip?.to) {
      this.destination = screen.skip?.to;
      this.skip.hidden = !screen.skip;
      if (screen.skip) {
        this.skip.innerHTML = ICONS[screen.skip.icon];
        this.skipLabel.textContent = screen.skip.label;
        this.skip.setAttribute("aria-label", `Skip to ${screen.skip.to}`);
        this.skip.append(this.skipLabel, this.skipHint);
      }
    }
    this.screen.dataset.sky = screen.sky;
    this.time.textContent = screen.time;
    this.day.textContent = screen.day;
    this.weather.innerHTML = `${ICONS[screen.now.icon]}<span></span>`;
    (this.weather.lastElementChild as HTMLElement).textContent = screen.now.label;
    this.later.replaceChildren(
      ...screen.later.flatMap((entry) => {
        const row = document.createElement("li");
        row.innerHTML = `<span class="phone-when"></span>${ICONS[entry.icon]}<span></span>`;
        (row.firstElementChild as HTMLElement).textContent = entry.when;
        (row.lastElementChild as HTMLElement).textContent = entry.label;
        if (!entry.tomorrow) return [row];
        const heading = document.createElement("li");
        heading.className = "phone-tomorrow";
        heading.textContent = "Tomorrow";
        return [heading, row];
      }),
    );
  }

  destroy(): void {
    this.button.remove();
    this.element.remove();
  }
}

/** A realm without a sky (a lab's world) has nothing to tell. */
const NO_SIGNAL: PhoneScreen = {
  time: "--:--",
  day: "No signal",
  sky: "night",
  now: { icon: "cloud", label: "No forecast" },
  later: [],
};
