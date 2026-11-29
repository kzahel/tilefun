import { describe, expect, it } from "vitest";
import { ELEVATION_PX } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import { Direction } from "../entities/Entity.js";
import { createPerson1 } from "../entities/Person.js";
import { createPlayer } from "../entities/Player.js";
import { createVehicle } from "../traffic/Vehicle.js";
import type { QuestView } from "./Quest.js";
import { collectWorldQuestHeld } from "./QuestHeld.js";

const delivery = (holderId: number, handed: "present" | "suitcase" = "present"): QuestView => ({
  id: "quest:delivery:town",
  kind: "delivery",
  offer: "",
  picture: handed,
  progress: 1,
  giver: { wx: 0, wy: 0 },
  giverId: 2,
  holderId,
  handed,
  steps: [{ do: "give", spot: "person", at: { wx: 200, wy: 0 }, actorId: 3, trail: [], line: "" }],
});

describe("collectWorldQuestHeld", () => {
  it("anchors carried items in world space above the holder's head and clears short/3D heads", () => {
    const person: Entity = { ...createPerson1(100, 50), id: 9, wz: 10 };
    const classic: Entity = { ...createPlayer(100, 50), id: 9, wz: 10 };
    const [tallHeld] = collectWorldQuestHeld([delivery(9, "suitcase")], [person], 1);
    const [shortHeld] = collectWorldQuestHeld([delivery(9, "suitcase")], [classic], 1);
    expect(tallHeld).toMatchObject({ item: "suitcase", wx: 100, wy: 50, spread: 0, size: 18 });
    expect(shortHeld).toMatchObject({ item: "suitcase", wx: 100, wy: 50, spread: 0, size: 18 });
    // Suitcase (size 18, half-height 9) must stay above the 16 px classic head at wz=10.
    expect((shortHeld?.z ?? 0) - 9).toBeGreaterThan(10 + 16);
    expect(tallHeld?.z).toBeGreaterThan(shortHeld?.z ?? 0);
  });

  it("lifts carried items above a closed vehicle's roof when driving", () => {
    const car: Entity = { ...createVehicle("compact-1", 40, 80, Direction.Right), id: 20, wz: 0 };
    const driver: Entity = { ...createPlayer(40, 80), id: 9, parentId: 20, wz: 0 };
    const [driving] = collectWorldQuestHeld([delivery(9, "present")], [car, driver], 1);
    const roof = car.collider?.physicalHeight ?? 24;
    expect((driving?.z ?? 0) - 6).toBeGreaterThan(roof);
  });

  it("snaps held positions to the shared top-down pixel grid and excludes first-person own body", () => {
    const holder: Entity = { ...createPerson1(10.1, 20.1), id: 9, wz: 0 };
    const other: Entity = { ...createPerson1(30, 40), id: 10, wz: 0 };
    const snapped = collectWorldQuestHeld([delivery(9)], [holder], 1, { pixelGrid: 3 });
    expect(snapped[0]?.wx).toBe(Math.round(10.1 * 3) / 3);
    expect(snapped[0]?.wy).toBe(Math.round(20.1 * 3) / 3);
    // In first-person eye view, own body is excluded while another player's held item stays visible.
    const fp = collectWorldQuestHeld(
      [delivery(9), { ...delivery(10), id: "q2" }],
      [holder, other],
      1,
      {
        excludeEntityId: 9,
      },
    );
    expect(fp).toHaveLength(1);
    expect(fp[0]).toMatchObject({ wx: 30, wy: 40 });
  });

  it("places standing items on elevated terrain and spaces multiple carried items side by side", () => {
    const holder: Entity = { ...createPerson1(16, 32), id: 9 };
    const picnic: QuestView = {
      id: "quest:picnic:town",
      kind: "picnic",
      offer: "",
      picture: "picnic",
      progress: 2,
      giver: { wx: 0, wy: 0 },
      holderId: 9,
      steps: [
        {
          do: "gather",
          spot: "place",
          at: { wx: 0, wy: 0 },
          parts: [
            { do: "collect", at: { wx: 0, wy: 0 }, item: "apple", things: [{ wx: 1, wy: 1 }] },
            { do: "take", at: { wx: 2, wy: 2 }, item: "cake" },
          ],
          trail: [],
          line: "",
        },
        { do: "use", spot: "place", at: { wx: 64, wy: 64 }, trail: [], line: "" },
      ],
    };
    const [first, second] = collectWorldQuestHeld([picnic], [holder], 1);
    expect(first?.spread).toBeLessThan(0);
    expect(second?.spread).toBeGreaterThan(0);
    expect((second?.spread ?? 0) - (first?.spread ?? 0)).toBe(13);
    expect(first?.z).toBe(second?.z);

    const rescue: QuestView = {
      id: "quest:tree:town",
      kind: "tree-rescue",
      offer: "",
      picture: "cat",
      progress: 3,
      giver: { wx: 0, wy: 0 },
      holderId: 9,
      steps: [
        { do: "take", spot: "person", at: { wx: 100, wy: 0 }, item: "ladder", trail: [], line: "" },
        { do: "use", spot: "place", at: { wx: 48, wy: 64 }, trail: [], line: "" },
      ],
    };
    const [stood] = collectWorldQuestHeld([rescue], [holder], 1, {
      thanked: rescue.id,
      world: { getHeightAt: () => 2 },
    });
    expect(stood).toMatchObject({
      item: "ladder",
      wx: 48 + 15,
      wy: 64 + 2,
      z: 2 * ELEVATION_PX + 17,
      standing: true,
    });
  });
});
