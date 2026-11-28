import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { required } from "../shared/required.js";
import { SleepPresentation } from "./SleepPresentation.js";

interface FakeEl {
  style: Record<string, string>;
  dataset: Record<string, string>;
  innerHTML: string;
  children: FakeEl[];
  removed: boolean;
  append(...nodes: FakeEl[]): void;
  remove(): void;
}

function makeEl(): FakeEl {
  const el: FakeEl = {
    style: {},
    dataset: {},
    innerHTML: "",
    children: [],
    removed: false,
    append(...nodes: FakeEl[]) {
      this.children.push(...nodes);
    },
    remove() {
      this.removed = true;
    },
  };
  return el;
}

let created: FakeEl[] = [];

beforeEach(() => {
  created = [];
  const body = makeEl();
  vi.stubGlobal("document", {
    hidden: false,
    body,
    createElement: () => {
      const el = makeEl();
      created.push(el);
      return el;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SleepPresentation", () => {
  it("fades out, rests with moon-to-sun crossfade, fades in, and plays the melody", () => {
    const stop = vi.fn();
    const play = vi.fn(() => stop);
    const presentation = new SleepPresentation(play);
    const veil = required(created[0]);
    const output = {} as AudioNode;

    expect(presentation.busy).toBe(false);
    presentation.start({ fadeOutMs: 1000, holdMs: 1000, fadeInMs: 1000 }, output, 100);
    expect(presentation.busy).toBe(true);
    expect(play).toHaveBeenCalledWith(output);

    presentation.update(600); // midpoint of fade-out
    expect(veil.dataset.stage).toBe("fade-out");
    expect(Number(veil.style.opacity)).toBeCloseTo(0.5, 2);

    presentation.update(1500); // midpoint of resting hold
    expect(veil.dataset.stage).toBe("resting");
    expect(Number(veil.style.opacity)).toBe(1);

    presentation.update(2600); // fade-in
    expect(veil.dataset.stage).toBe("fade-in");
    expect(Number(veil.style.opacity)).toBeGreaterThan(0);
    expect(Number(veil.style.opacity)).toBeLessThan(1);

    presentation.update(3200); // finished
    expect(presentation.busy).toBe(false);
    expect(veil.dataset.stage).toBe("idle");
    expect(veil.style.opacity).toBe("0");

    presentation.destroy();
    expect(veil.removed).toBe(true);
  });

  it("stops the melody and clears the veil on cancel", () => {
    const stop = vi.fn();
    const presentation = new SleepPresentation(() => stop);
    const veil = required(created[0]);

    presentation.start({ fadeOutMs: 900, holdMs: 900, fadeInMs: 900 }, {} as AudioNode, 0);
    presentation.update(450);
    expect(presentation.busy).toBe(true);

    presentation.cancel();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(presentation.busy).toBe(false);
    expect(veil.style.opacity).toBe("0");
    expect(veil.dataset.stage).toBe("idle");
  });
});
