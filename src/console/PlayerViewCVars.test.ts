import { describe, expect, it } from "vitest";
import type { PlayerView } from "../config/playerView.js";
import { CVar } from "./CVar.js";
import { cvarPlayerView, setCVarPlayerView, stepCVarPlayerView } from "./PlayerViewCVars.js";

function cvars() {
  const make = (name: string) =>
    new CVar<boolean>({
      name,
      description: "",
      type: "boolean",
      defaultValue: false,
      category: "r",
    });
  const first = make("r_firstperson");
  const third = make("r_thirdperson");
  const registry = { get: (name: string) => (name === first.name ? first : third) };
  // The client's wiring: one view at a time, applied on every change.
  const applied: PlayerView[] = [];
  first.onChange((on) => {
    if (on) third.set(false);
    applied.push(cvarPlayerView(registry));
  });
  third.onChange((on) => {
    if (on) first.set(false);
    applied.push(cvarPlayerView(registry));
  });
  return { registry, first, third, applied };
}

describe("seat 0's view in the console's variables", () => {
  it("steps top-down, first person, third person and back", () => {
    const { registry } = cvars();
    const seen: PlayerView[] = [];
    for (let i = 0; i < 4; i++) {
      stepCVarPlayerView(registry);
      seen.push(cvarPlayerView(registry));
    }
    expect(seen).toEqual(["first", "third", "top", "first"]);
  });

  it("never passes through top-down between first and third person", () => {
    const { registry, applied } = cvars();
    setCVarPlayerView(registry, "first");
    setCVarPlayerView(registry, "third");
    setCVarPlayerView(registry, "first");
    expect(applied).not.toContain("top");
    expect(cvarPlayerView(registry)).toBe("first");
  });

  it("keeps one view on when the console turns the other on", () => {
    const { registry, first, third } = cvars();
    third.set(true);
    first.set(true);
    expect([first.get(), third.get()]).toEqual([true, false]);
    first.set(false);
    expect(cvarPlayerView(registry)).toBe("top");
  });
});
