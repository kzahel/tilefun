import { describe, expect, it } from "vitest";
import { ELEVATION_PX } from "../config/constants.js";
import type { QuestView } from "./Quest.js";
import { collectWorldQuestSpreads, collectWorldQuestThings } from "./QuestWorldItems.js";

describe("collectWorldQuestThings and collectWorldQuestSpreads", () => {
  it("places ground items and blankets on elevated terrain and snaps to top-down pixel grid", () => {
    const picnic: QuestView = {
      id: "quest:picnic:town",
      kind: "picnic",
      offer: "",
      picture: "picnic",
      progress: 0,
      giver: { wx: 0, wy: 0 },
      spread: { wx: 64.1, wy: 48.1 },
      steps: [
        {
          do: "gather",
          spot: "place",
          at: { wx: 64, wy: 48 },
          parts: [
            {
              do: "collect",
              at: { wx: 32, wy: 32 },
              item: "apple",
              things: [{ wx: 32.1, wy: 16.1 }],
            },
          ],
          trail: [],
          line: "",
        },
      ],
    };
    const world = { getHeightAt: () => 2 };
    const [apple] = collectWorldQuestThings([picnic], { world, pixelGrid: 3 });
    const [blanket] = collectWorldQuestSpreads([picnic], { world, pixelGrid: 3 });

    expect(apple).toMatchObject({
      item: "apple",
      wx: Math.round(32.1 * 3) / 3,
      wy: Math.round(16.1 * 3) / 3,
      z: 2 * ELEVATION_PX,
      size: 12,
      done: false,
    });
    expect(blanket).toMatchObject({
      wx: Math.round(64.1 * 3) / 3,
      wy: Math.round(48.1 * 3) / 3,
      z: 2 * ELEVATION_PX,
      laid: false,
    });
  });

  it("culls distant ground items and blankets outside the view bounds", () => {
    const picnic: QuestView = {
      id: "quest:picnic:far",
      kind: "picnic",
      offer: "",
      picture: "picnic",
      progress: 2,
      giver: { wx: 0, wy: 0 },
      spread: { wx: 1000, wy: 1000 },
      steps: [
        {
          do: "collect",
          spot: "place",
          at: { wx: 50, wy: 50 },
          item: "flower",
          things: [
            { wx: 50, wy: 50 },
            { wx: 900, wy: 900 },
          ],
          trail: [],
          line: "",
        },
      ],
    };
    const cull = { left: 0, right: 200, top: 0, bottom: 200 };
    expect(collectWorldQuestThings([picnic], { cull })).toHaveLength(1);
    expect(collectWorldQuestSpreads([picnic], { cull })).toEqual([]);
  });
});
