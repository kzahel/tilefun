import { describe, expect, it } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { createPerson1 } from "../entities/Person.js";
import { PRESENT, type QuestStage, type QuestView } from "../quests/Quest.js";
import { createFauna } from "../wildlife/Fauna.js";
import { collectQuestMarkers, collectQuestPaws, questTracker } from "./QuestMarkers.js";

/** An 800×600 view at zoom 1 shows about 267×200 world pixels. */
const view = (x: number, y: number) => ({
  x,
  y,
  zoom: 1,
  viewportWidth: 800,
  viewportHeight: 600,
});

function scene(stage: QuestStage) {
  const giver: Entity = { ...createPerson1(0, 0), id: 2 };
  const pet: Entity = { ...createFauna("dog-golden", 900, 0), id: 3 };
  const quest: QuestView = {
    id: "quest:lost-pet:town",
    kind: "lost-pet",
    stage,
    giver: { ...giver.position },
    petType: pet.type,
    pet: { ...pet.position },
    trail: [
      { wx: 0, wy: 0 },
      { wx: 0, wy: 52 },
      { wx: 900, wy: 52 },
      { wx: 900, wy: 0 },
    ],
    giverId: giver.id,
    petId: pet.id,
  };
  return { giver, pet, quest };
}

describe("quest markers", () => {
  it("marks an offer with ! and opens a picture bubble for a player close by", () => {
    const { giver, pet, quest } = scene("offer");
    const far = collectQuestMarkers(view(0, 0), [quest], [giver, pet], { wx: 0, wy: 130 }, 1);
    expect(far).toEqual([expect.objectContaining({ glyph: "!", tone: "gold", offscreen: false })]);
    expect(far[0]?.bubble).toBeUndefined();
    const near = collectQuestMarkers(view(0, 0), [quest], [giver, pet], { wx: 20, wy: 10 }, 1);
    expect(near).toEqual([
      expect.objectContaining({ glyph: "?", bubble: true, picture: pet.type, offscreen: false }),
    ]);
  });

  it("points an off-screen offer out from nearby, but not from across the region", () => {
    const { quest } = scene("offer");
    const [edge] = collectQuestMarkers(view(600, 0), [quest], [], { wx: 600, wy: 0 }, 1);
    expect(edge).toMatchObject({ glyph: "!", offscreen: true });
    // On the inset left edge, a little above the middle: the mark sits at head height.
    expect(edge?.x).toBe(34);
    expect(edge?.y).toBeGreaterThan(270);
    expect(edge?.y).toBeLessThan(300);
    expect(Math.abs(edge?.angle ?? 0)).toBeCloseTo(Math.PI, 0);
    expect(collectQuestMarkers(view(5000, 0), [quest], [], { wx: 5000, wy: 0 }, 1)).toEqual([]);
  });

  it("while searching: a grey ? at home, the pet's picture at the edge, then ! over the pet", () => {
    const { giver, pet, quest } = scene("search");
    const home = collectQuestMarkers(view(0, 0), [quest], [giver], { wx: 0, wy: 20 }, 1);
    expect(home).toEqual([
      expect.objectContaining({ glyph: "?", tone: "grey", offscreen: false }),
      expect.objectContaining({ glyph: "!", picture: pet.type, offscreen: true }),
    ]);
    const park = collectQuestMarkers(view(900, 0), [quest], [pet], { wx: 880, wy: 0 }, 1);
    expect(park).toEqual([expect.objectContaining({ glyph: "!", tone: "gold", offscreen: false })]);
  });

  it("on the way home: a gold ? leads to the giver and a heart rides with the pet", () => {
    const { pet, quest } = scene("return");
    expect(collectQuestMarkers(view(900, 0), [quest], [pet], { wx: 880, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true }),
      expect.objectContaining({ glyph: "heart", offscreen: false }),
    ]);
  });

  it("a finished quest draws nothing and leaves the tracker", () => {
    const { giver, pet, quest } = scene("done");
    expect(collectQuestMarkers(view(0, 0), [quest], [giver, pet], { wx: 0, wy: 0 }, 1)).toEqual([]);
    expect(collectQuestPaws(view(0, 0), [quest])).toEqual([]);
    expect(questTracker([quest])).toBeUndefined();
    expect(questTracker([quest, scene("search").quest])?.stage).toBe("search");
  });
});

describe("paw prints", () => {
  it("follow the trail's corners, alternate feet and only draw in view", () => {
    const { quest } = scene("search");
    const all = collectQuestPaws({ ...view(450, 26), zoom: 0.25 }, [quest]);
    // 52 + 900 + 52 world pixels at 26 pixel spacing.
    expect(all.length).toBeGreaterThanOrEqual(37);
    expect(all.length).toBeLessThanOrEqual(39);
    const along = all.filter((p) => Math.abs(p.angle) < 0.01);
    expect(along.length).toBeGreaterThan(30);
    // Left and right feet sit either side of the line.
    expect(new Set(along.map((p) => Math.round(p.y))).size).toBe(2);
    const some = collectQuestPaws(view(450, 52), [quest]);
    expect(some.length).toBeGreaterThan(5);
    expect(some.length).toBeLessThan(all.length);
    expect(collectQuestPaws(view(450, 52), [scene("return").quest])).toEqual([]);
  });
});

describe("a present to deliver", () => {
  const friend: Entity = { ...createPerson1(900, 0), id: 4 };
  const delivery = (stage: QuestStage): QuestView => ({
    id: "quest:delivery:town",
    kind: "delivery",
    stage,
    giver: { wx: 0, wy: 0 },
    recipient: { ...friend.position },
    trail: scene(stage).quest.trail,
    giverId: 2,
    recipientId: friend.id,
  });

  it("is offered with the present's picture and nothing over the friend", () => {
    const { giver } = scene("offer");
    const offer = delivery("offer");
    expect(collectQuestMarkers(view(0, 0), [offer], [giver], { wx: 20, wy: 10 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", bubble: true, picture: PRESENT }),
    ]);
    expect(collectQuestMarkers(view(900, 0), [offer], [friend], { wx: 5000, wy: 0 }, 1)).toEqual(
      [],
    );
    expect(collectQuestPaws(view(450, 52), [offer])).toEqual([]);
  });

  it("while carried: a gold ? leads to the friend along a dotted trail", () => {
    const { giver } = scene("return");
    const carried = delivery("return");
    expect(collectQuestMarkers(view(0, 0), [carried], [giver], { wx: 0, wy: 20 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true }),
    ]);
    expect(collectQuestMarkers(view(900, 0), [carried], [friend], { wx: 880, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: false }),
    ]);
    const dots = collectQuestPaws(view(450, 52), [carried]);
    expect(dots.length).toBeGreaterThan(5);
    expect(dots.every((mark) => mark.dot)).toBe(true);
    // Dots sit on the line itself; only paws step from side to side.
    expect(new Set(dots.map((mark) => Math.round(mark.y))).size).toBe(1);
    expect(questTracker([carried])).toBe(carried);
  });

  it("thanks with hearts over both friends", () => {
    const done = delivery("done");
    const { giver } = scene("done");
    expect(collectQuestMarkers(view(900, 0), [done], [giver, friend], friend.position, 1)).toEqual(
      [],
    );
    expect(
      collectQuestMarkers(view(900, 0), [done], [friend], friend.position, 1, done.id),
    ).toEqual([expect.objectContaining({ glyph: "heart", offscreen: false })]);
  });
});
