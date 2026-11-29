import { describe, expect, it } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { createPerson1 } from "../entities/Person.js";
import type { QuestView } from "../quests/Quest.js";
import { collectWorldQuestHeld } from "../quests/QuestHeld.js";
import { questTrails, trailMarks } from "../quests/QuestTrail.js";
import { collectWorldQuestSpreads, collectWorldQuestThings } from "../quests/QuestWorldItems.js";
import { projectFromEye } from "../rendering/firstperson/FirstPersonCamera.js";
import { createFauna } from "../wildlife/Fauna.js";
import { collectQuestMarkers, collectWorldQuestMarks, questTrackers } from "./QuestMarkers.js";

const marks = (quests: readonly QuestView[]) => questTrails(quests).flatMap(trailMarks);

/** An 800×600 view at zoom 1 shows about 267×200 world pixels. */
const view = (x: number, y: number) => ({
  x,
  y,
  zoom: 1,
  viewportWidth: 800,
  viewportHeight: 600,
});

it("marks each unfinished mailbox and routes each viewer to their closest unfinished one", () => {
  const a = { wx: -100, wy: 0 },
    b = { wx: 0, wy: 0 },
    c = { wx: 100, wy: 0 };
  const south = (at: typeof a) => ({ ...at, wy: 24 });
  const giver = { wx: 0, wy: 70 };
  const quest: QuestView = {
    id: "mail",
    kind: "mail-round",
    offer: "Help me post the letters!",
    picture: "letters",
    progress: 1,
    handed: "letters",
    giver,
    steps: [
      {
        do: "use",
        spot: "place",
        at: giver,
        line: "Post one in each mailbox!",
        trail: [],
        things: [a, b, c],
        item: "letter",
        fixtureHeight: 14,
        result: { item: "mailbox-flag", size: 13 },
        thingTrails: [
          [[giver, south(b), south(a)]],
          [
            [giver, south(b)],
            [south(a), south(b)],
          ],
          [
            [giver, south(b), south(c)],
            [south(a), south(c)],
          ],
        ],
      },
    ],
  };
  const active = { ...quest, got: 2 };
  const target = (q: QuestView, viewer: typeof a) => questTrails([q], viewer)[0]?.points.at(-1);
  expect(target(quest, giver)).toEqual(south(b));
  expect(target(active, south(a))).toEqual(south(a));
  expect(target(active, south(c))).toEqual(south(c));
  expect(questTrails([active], { wx: 55, wy: 24 })[0]?.points).toEqual([south(b), south(c)]);
  const markers = collectQuestMarkers(view(0, 0), [active], [], b, 1);
  expect(markers).toHaveLength(2);
  for (const marker of markers)
    expect(marker).toMatchObject({ glyph: "?", tone: "gold", offscreen: false });
  expect(collectWorldQuestThings([{ ...quest, progress: 0 }])).toEqual([]);
  expect(collectWorldQuestThings([active])).toEqual([
    expect.objectContaining({ done: true, item: "mailbox-flag", fixture: true }),
  ]);
  const done = { ...quest, progress: 2 };
  expect(target(done, giver)).toBeUndefined();
  expect(collectWorldQuestThings([done])).toHaveLength(3);
});

const TRAIL = [
  { wx: 0, wy: 0 },
  { wx: 0, wy: 52 },
  { wx: 900, wy: 52 },
  { wx: 900, wy: 0 },
];
/** Progress through the lost pet's two steps: on offer, calling, walking home, done. */
const OFFER = 0,
  SEARCH = 1,
  RETURN = 2,
  DONE = 3;

function scene(progress: number) {
  const giver: Entity = { ...createPerson1(0, 0), id: 2 };
  const pet: Entity = { ...createFauna("dog-golden", 900, 0), id: 3 };
  const quest: QuestView = {
    id: "quest:lost-pet:town",
    kind: "lost-pet",
    offer: "Find my dog!",
    picture: pet.type,
    progress,
    giver: { ...giver.position },
    giverId: giver.id,
    pet: { type: pet.type, at: { ...pet.position }, id: pet.id },
    steps: [
      { do: "call", spot: "pet", at: { ...pet.position }, actorId: pet.id, trail: TRAIL, line: "" },
      { do: "home", spot: "giver", at: { ...giver.position }, actorId: 2, trail: [], line: "" },
    ],
  };
  return { giver, pet, quest };
}

describe("quest markers", () => {
  it("marks an offer with ! and opens a picture bubble for a player close by", () => {
    const { giver, pet, quest } = scene(OFFER);
    const far = collectQuestMarkers(view(0, 0), [quest], [giver, pet], { wx: 0, wy: 130 }, 1);
    expect(far).toEqual([expect.objectContaining({ glyph: "!", tone: "gold", offscreen: false })]);
    expect(far[0]?.bubble).toBeUndefined();
    const near = collectQuestMarkers(view(0, 0), [quest], [giver, pet], { wx: 20, wy: 10 }, 1);
    expect(near).toEqual([
      expect.objectContaining({ glyph: "?", bubble: true, picture: pet.type, offscreen: false }),
    ]);
  });

  it("points an off-screen offer out from nearby, but not from across the region", () => {
    const { quest } = scene(OFFER);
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
    const { giver, pet, quest } = scene(SEARCH);
    const home = collectQuestMarkers(view(0, 0), [quest], [giver], { wx: 0, wy: 20 }, 1);
    expect(home).toEqual([
      expect.objectContaining({ glyph: "?", tone: "grey", offscreen: false }),
      expect.objectContaining({ glyph: "!", picture: pet.type, offscreen: true }),
    ]);
    const park = collectQuestMarkers(view(900, 0), [quest], [pet], { wx: 880, wy: 0 }, 1);
    expect(park).toEqual([expect.objectContaining({ glyph: "!", tone: "gold", offscreen: false })]);
  });

  it("on the way home: a gold ? leads to the giver and a heart rides with the pet", () => {
    const { pet, quest } = scene(RETURN);
    expect(collectQuestMarkers(view(900, 0), [quest], [pet], { wx: 880, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true }),
      expect.objectContaining({ glyph: "heart", offscreen: false }),
    ]);
  });

  it("draws marks in the world wherever they are, leaving edge-only marks to the screen", () => {
    const { giver, pet, quest } = scene(SEARCH);
    // Far from both: the grey ? over the giver and the ! over the pet stand in the world.
    expect(collectWorldQuestMarks([quest], [giver, pet], { wx: 400, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "grey", wx: 0, z: 36 }),
      expect.objectContaining({ glyph: "!", tone: "gold", wx: 900, z: 24 }),
    ]);
    // A collect step's mark only points the way, so the world has none.
    const apple: QuestView = {
      ...quest,
      steps: [{ ...quest.steps[0], do: "collect", spot: "place", things: [{ wx: 50, wy: 0 }] }],
    } as QuestView;
    expect(collectWorldQuestMarks([apple], [], { wx: 0, wy: 0 }, 1)).toEqual([]);
  });

  it("places edge marks through a first-person eye, toward something behind it", () => {
    const { giver, pet, quest } = scene(SEARCH);
    // Standing by the giver and facing west, away from the pet in the east.
    const eye = { x: 0, y: 20, z: 30, yaw: Math.PI, pitch: 0 };
    const screen = {
      viewportWidth: 800,
      viewportHeight: 600,
      project: (wx: number, wy: number, z: number) => projectFromEye(eye, 800, 600, wx, wy, z),
    };
    const marks = collectQuestMarkers(screen, [quest], [giver, pet], { wx: 0, wy: 20 }, 1);
    expect(marks).toContainEqual(
      expect.objectContaining({ glyph: "!", picture: pet.type, offscreen: true }),
    );
    const edge = marks.find((mark) => mark.offscreen);
    // Behind: on the bottom edge, to the right (the pet is north-east of west-facing).
    expect(edge?.y).toBeGreaterThan(300);
  });

  it("a finished quest draws nothing and leaves the tracker", () => {
    const { giver, pet, quest } = scene(DONE);
    expect(collectQuestMarkers(view(0, 0), [quest], [giver, pet], { wx: 0, wy: 0 }, 1)).toEqual([]);
    expect(marks([quest])).toEqual([]);
    expect(questTrackers([quest])).toEqual([]);
    // One chip for each quest under way: what is in hand first, then what is looked for.
    const looking = scene(SEARCH).quest,
      leading = scene(RETURN).quest;
    expect(questTrackers([quest, looking, leading])).toEqual([leading, looking]);
  });
});

describe("paw prints", () => {
  it("keeps even spacing around corners and alternates feet along the route", () => {
    const { quest } = scene(SEARCH);
    const all = marks([quest]);
    const along = all.filter((p) => p.angle === 0);
    expect(all).toHaveLength(39);
    expect(along.at(0)).toMatchObject({ wx: 13, wy: 48.5 });
    expect(along.at(1)).toMatchObject({ wx: 39, wy: 55.5 });
    expect(marks([scene(RETURN).quest])).toEqual([]);
  });
});

describe("a present to deliver", () => {
  const friend: Entity = { ...createPerson1(900, 0), id: 4 };
  const delivery = (progress: number): QuestView => ({
    id: "quest:delivery:town",
    kind: "delivery",
    offer: "A present for my friend!",
    picture: "present",
    progress,
    giver: { wx: 0, wy: 0 },
    giverId: 2,
    handed: "present",
    holderId: 9,
    steps: [
      {
        do: "give",
        spot: "person",
        at: { ...friend.position },
        actorId: friend.id,
        trail: TRAIL,
        line: "",
      },
    ],
  });

  it("is offered with the present's picture and nothing over the friend", () => {
    const { giver } = scene(OFFER);
    const offer = delivery(0);
    expect(collectQuestMarkers(view(0, 0), [offer], [giver], { wx: 20, wy: 10 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", bubble: true, picture: "present" }),
    ]);
    expect(collectQuestMarkers(view(900, 0), [offer], [friend], { wx: 5000, wy: 0 }, 1)).toEqual(
      [],
    );
    expect(marks([offer])).toEqual([]);
  });

  it("while carried: a gold ? leads to the friend along a dotted trail", () => {
    const { giver } = scene(RETURN);
    const carried = delivery(1);
    expect(collectQuestMarkers(view(0, 0), [carried], [giver], { wx: 0, wy: 20 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true }),
    ]);
    expect(collectQuestMarkers(view(900, 0), [carried], [friend], { wx: 880, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: false }),
    ]);
    const dots = marks([carried]);
    expect(dots.length).toBeGreaterThan(5);
    expect(dots.every((mark) => mark.dot)).toBe(true);
    // Dots sit on the line itself; only paws step from side to side.
    expect(new Set(dots.filter((mark) => mark.angle === 0).map((mark) => mark.wy))).toEqual(
      new Set([52]),
    );
    expect(questTrackers([carried])).toEqual([carried]);
  });

  it("shows in the hands of the player who holds it, and of nobody once given", () => {
    const holder: Entity = { ...createPerson1(10, 0), id: 9 };
    const carried = delivery(1);
    const [held] = collectWorldQuestHeld([carried], [holder], 1);
    expect(held).toMatchObject({ item: "present", wx: 10, wy: 0 });
    // Over the head in world Z: above a 32 px character.
    expect(held?.z).toBeGreaterThan(30);
    expect(held?.standing).toBeUndefined();
    // A shorter appearance holds it lower: just over its own head.
    const short = { ...holder, sprite: holder.sprite && { ...holder.sprite, spriteHeight: 16 } };
    const [low] = collectWorldQuestHeld([carried], [short], 1);
    expect(low?.z).toBeLessThan((held?.z ?? 0) - 10);
    expect(low?.z).toBeGreaterThan(16);
    expect(collectWorldQuestHeld([carried], [], 1)).toEqual([]);
    expect(collectWorldQuestHeld([delivery(0)], [holder], 1)).toEqual([]);
    expect(
      collectWorldQuestHeld([delivery(2)], [holder], 1, { thanked: "quest:delivery:town" }),
    ).toEqual([]);
  });

  it("thanks with hearts over both friends", () => {
    const done = delivery(2);
    const { giver } = scene(DONE);
    expect(collectQuestMarkers(view(900, 0), [done], [giver, friend], friend.position, 1)).toEqual(
      [],
    );
    expect(
      collectQuestMarkers(view(900, 0), [done], [friend], friend.position, 1, done.id),
    ).toEqual([expect.objectContaining({ glyph: "heart", offscreen: false })]);
  });
});

describe("something to fetch", () => {
  const keeper: Entity = { ...createPerson1(900, 0), id: 5 };
  const fetch = (progress: number): QuestView => ({
    id: "quest:fetch:town:bread",
    kind: "fetch",
    offer: "Bread, please!",
    picture: "bread",
    progress,
    giver: { wx: 0, wy: 0 },
    giverId: 2,
    steps: [
      {
        do: "take",
        spot: "person",
        at: { ...keeper.position },
        actorId: keeper.id,
        item: "bread",
        trail: TRAIL,
        line: "",
      },
      { do: "give", spot: "giver", at: { wx: 0, wy: 0 }, actorId: 2, trail: TRAIL, line: "" },
    ],
  });

  it("while fetching: a grey ? at home, the item at the edge, ! over the keeper, dots between", () => {
    const { giver } = scene(SEARCH);
    const looking = fetch(1);
    expect(collectQuestMarkers(view(0, 0), [looking], [giver], { wx: 0, wy: 20 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "grey", offscreen: false }),
      expect.objectContaining({ glyph: "!", picture: "bread", offscreen: true }),
    ]);
    expect(collectQuestMarkers(view(900, 0), [looking], [keeper], { wx: 880, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "!", tone: "gold", offscreen: false }),
    ]);
    expect(marks([looking]).every((mark) => mark.dot)).toBe(true);
  });

  it("on the way back: a gold ? leads to the giver, with dots and no heart on the keeper", () => {
    const carrying = fetch(2);
    expect(collectQuestMarkers(view(900, 0), [carrying], [keeper], { wx: 880, wy: 0 }, 1)).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true }),
    ]);
    expect(marks([carrying]).length).toBeGreaterThan(5);
  });
});

describe("a cat in a tree", () => {
  const keeper: Entity = { ...createPerson1(900, 0), id: 5 };
  const owner: Entity = { ...createPerson1(-20, 12), id: 2 };
  const cat: Entity = { ...createFauna("cat", 0, -2), id: 6, wz: 32 };
  const TREE = { wx: 0, wy: 0 };
  const rescue = (progress: number): QuestView => ({
    id: "quest:tree:town",
    kind: "tree-rescue",
    offer: "My cat is stuck!",
    picture: cat.type,
    progress,
    giver: { ...owner.position },
    giverId: owner.id,
    holderId: 9,
    pet: { type: cat.type, at: TREE, id: cat.id, treed: true },
    steps: [
      {
        do: "take",
        spot: "person",
        at: { ...keeper.position },
        actorId: keeper.id,
        item: "ladder",
        trail: TRAIL,
        line: "",
      },
      { do: "use", spot: "place", at: TREE, trail: TRAIL, line: "" },
    ],
  });
  const holder: Entity = { ...createPerson1(40, 20), id: 9 };

  it("is offered with the cat's picture, then sends for the ladder", () => {
    const offer = collectQuestMarkers(view(0, 0), [rescue(0)], [owner, cat], { wx: 0, wy: 30 }, 1);
    expect(offer).toEqual([
      expect.objectContaining({ glyph: "?", bubble: true, picture: cat.type }),
    ]);
    const fetching = collectQuestMarkers(view(0, 0), [rescue(1)], [owner, cat], TREE, 1);
    expect(fetching).toEqual([
      expect.objectContaining({ glyph: "?", tone: "grey", offscreen: false }),
      expect.objectContaining({ glyph: "!", picture: "ladder", offscreen: true }),
    ]);
    expect(collectWorldQuestHeld([rescue(1)], [holder], 1)).toEqual([]);
  });

  it("with the ladder in hand: a gold ? at the tree, dots back to it, the ladder overhead", () => {
    const back = collectQuestMarkers(view(900, 0), [rescue(2)], [keeper], { wx: 880, wy: 0 }, 1);
    expect(back).toEqual([expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true })]);
    const there = collectQuestMarkers(view(0, 0), [rescue(2)], [owner, cat], { wx: 40, wy: 20 }, 1);
    expect(there).toEqual([
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: false }),
    ]);
    expect(marks([rescue(2)]).every((mark) => mark.dot)).toBe(true);
    expect(collectWorldQuestHeld([rescue(2)], [holder], 1)).toEqual([
      expect.objectContaining({ item: "ladder" }),
    ]);
    expect(questTrackers([rescue(1), rescue(2)])).toEqual([rescue(2), rescue(1)]);
  });

  it("once used: the ladder stands by the trunk while everyone is thanked, then goes", () => {
    const done = rescue(3);
    const stood = collectWorldQuestHeld([done], [holder], 1, { thanked: done.id });
    expect(stood).toEqual([expect.objectContaining({ item: "ladder", standing: true })]);
    // East of the trunk and taller than a ladder in the hand.
    expect(stood[0]?.wx).toBeGreaterThan(TREE.wx);
    const inHand = collectWorldQuestHeld([rescue(2)], [holder], 1)[0];
    expect(stood[0]?.size).toBeGreaterThan(inHand?.size ?? Infinity);
    expect(collectWorldQuestHeld([done], [holder], 1)).toEqual([]);
    expect(collectQuestMarkers(view(0, 0), [done], [owner, cat], TREE, 1, done.id)).toEqual([
      expect.objectContaining({ glyph: "heart" }),
      expect.objectContaining({ glyph: "heart" }),
    ]);
  });
});

describe("several things in sight", () => {
  const owner: Entity = { ...createPerson1(0, 0), id: 2 };
  const holder: Entity = { ...createPerson1(40, 20), id: 9 };
  const things = [32, 56, 80].map((wx) => ({ wx, wy: 10 }));
  const quest = (item: "apple" | "flower" | "branch", progress: number, got = 0): QuestView => ({
    id: `quest:${item}:town`,
    kind: item === "apple" ? "collect" : item === "flower" ? "tend" : "clear",
    offer: "",
    picture: item,
    progress,
    got,
    giver: { ...owner.position },
    giverId: owner.id,
    holderId: holder.id,
    ...(item === "flower" ? { handed: "watering-can" as const } : {}),
    steps: [
      {
        do: item === "apple" ? "collect" : "use",
        spot: "place",
        at: { wx: 56, wy: 10 },
        item,
        things,
        ...(item === "branch" ? { tool: "axe" as const } : {}),
        trail: [],
        line: "",
      },
      ...(item === "apple"
        ? [{ do: "give" as const, spot: "giver" as const, at: owner.position, trail: [], line: "" }]
        : []),
    ],
  });
  const shown = (q: QuestView) =>
    collectWorldQuestThings([q]).map((thing) => (thing.done ? "done" : "todo"));

  it("lie where they are from the offer on, and go as each is picked up or cleared", () => {
    for (const item of ["apple", "branch"] as const) {
      expect(shown(quest(item, 0))).toEqual(["todo", "todo", "todo"]);
      expect(shown(quest(item, 1, 0b010))).toEqual(["todo", "todo"]);
      expect(shown(quest(item, 2))).toEqual([]);
    }
    const [first] = collectWorldQuestThings([quest("apple", 1)]);
    expect(first).toMatchObject({ item: "apple", wx: 32, wy: 10, done: false });
    expect(
      collectWorldQuestThings([quest("apple", 1)], {
        cull: { left: 1800, right: 2200, top: -100, bottom: 100 },
      }),
    ).toEqual([]);
  });

  it("stay in bloom once watered, for good", () => {
    expect(shown(quest("flower", 1, 0b001))).toEqual(["done", "todo", "todo"]);
    expect(shown(quest("flower", 2))).toEqual(["done", "done", "done"]);
  });

  it("mark themselves: nothing over them in view, a picture at the edge from away", () => {
    const here = collectQuestMarkers(view(0, 0), [quest("apple", 1)], [owner], owner.position, 1);
    expect(here).toEqual([expect.objectContaining({ glyph: "?", tone: "grey" })]);
    const away = collectQuestMarkers(view(900, 0), [quest("branch", 1)], [], { wx: 900, wy: 0 }, 1);
    expect(away).toEqual([expect.objectContaining({ picture: "branch", offscreen: true })]);
    expect(
      collectQuestMarkers(view(0, 0), [quest("branch", 1)], [owner], owner.position, 1),
    ).toEqual([]);
  });

  it("show what is in hand: the can while watering, the apples once all are picked up", () => {
    const held = (q: QuestView) => collectWorldQuestHeld([q], [holder], 1).map((h) => h.item);
    expect(held(quest("flower", 1))).toEqual(["watering-can"]);
    // Nothing stands at the flowers afterwards, as a ladder would.
    expect(
      collectWorldQuestHeld([quest("flower", 2)], [holder], 1, { thanked: "quest:flower:town" }),
    ).toEqual([]);
    expect(held(quest("apple", 1))).toEqual([]);
    expect(held(quest("apple", 2))).toEqual(["apple"]);
    expect(questTrackers([quest("apple", 1), quest("apple", 2)]).map((q) => q.progress)).toEqual([
      2, 1,
    ]);
  });
});

describe("several offers", () => {
  it("only the nearest off-screen offer points itself out; those in view all show", () => {
    const near = { ...scene(OFFER).quest, id: "near", giver: { wx: -700, wy: 0 } };
    const far = { ...scene(OFFER).quest, id: "far", giver: { wx: -900, wy: 40 } };
    const { giver: _, giverId: __, ...rest } = scene(OFFER).quest;
    const here = { ...rest, id: "here", giver: { wx: 40, wy: 0 } };
    const marks = collectQuestMarkers(view(0, 0), [far, near, here], [], { wx: 0, wy: 0 }, 1);
    expect(marks.filter((mark) => mark.offscreen)).toHaveLength(1);
    expect(marks.filter((mark) => !mark.offscreen)).toHaveLength(1);
    // The edge mark is the nearer one's: level with the view's middle, not below it.
    const edge = marks.find((mark) => mark.offscreen);
    const alone = collectQuestMarkers(view(0, 0), [near], [], { wx: 0, wy: 0 }, 1)[0];
    expect(edge).toEqual(alone);
  });
});

describe("a list's marks", () => {
  const giver: Entity = { ...createPerson1(0, 0), id: 2 };
  const baker: Entity = { ...createPerson1(-900, 0), id: 3 };
  const friend: Entity = { ...createPerson1(-900, 30), id: 4 };
  const APPLES = [
    { wx: 60, wy: 40 },
    { wx: 80, wy: 40 },
    { wx: 100, wy: 40 },
  ];
  const picnic = (progress: number, got = 0, led = 0): QuestView => ({
    id: "quest:picnic:town",
    kind: "picnic",
    offer: "Let's have a picnic!",
    picture: "picnic",
    progress,
    ...(got ? { got } : {}),
    ...(led ? { led } : {}),
    giver: { ...giver.position },
    giverId: giver.id,
    holderId: 9,
    spread: { wx: 40, wy: 5 },
    steps: [
      {
        do: "gather",
        spot: "giver",
        at: { ...giver.position },
        actorId: giver.id,
        trail: [],
        line: "",
        parts: [
          { do: "collect", at: { wx: 80, wy: 40 }, item: "apple", things: APPLES },
          { do: "take", at: { ...baker.position }, actorId: baker.id, item: "cake" },
          { do: "bring", at: { ...friend.position }, actorId: friend.id, item: "friend" },
        ],
      },
      { do: "give", spot: "giver", at: { ...giver.position }, actorId: 2, trail: [], line: "" },
    ],
  });
  const all = [giver, baker, friend];
  const seen = (quest: QuestView, x = 0) =>
    collectQuestMarkers(view(x, 0), [quest], all, { wx: x, wy: 0 }, 1);

  it("points to each part still to do with its own picture, side by side on the edge", () => {
    const pictured = seen(picnic(1)).filter((marker) => marker.picture);
    // The apples are in sight and show themselves; the keeper and the friend are far west.
    expect(pictured.map((marker) => [marker.picture, marker.offscreen])).toEqual([
      ["cake", true],
      ["friend", true],
    ]);
    const [cake, other] = pictured;
    expect(Math.abs((cake?.y ?? 0) - (other?.y ?? 0))).toBeGreaterThanOrEqual(54);
    // From beside them, the apples are the ones pointed back to.
    expect(
      seen(picnic(1), -900)
        .filter((marker) => marker.offscreen)
        .map((marker) => marker.picture),
    ).toEqual(["apple"]);
    expect(seen(picnic(1, 0b01111)).filter((marker) => marker.picture)).toEqual([
      expect.objectContaining({ picture: "friend" }),
    ]);
  });

  it("gives a friend walking along a heart and points to the blanket", () => {
    const led = seen(picnic(1, 0b01111, 0b100), -900);
    expect(led).toContainEqual(expect.objectContaining({ glyph: "heart", offscreen: false }));
    expect(led).toContainEqual(
      expect.objectContaining({ glyph: "?", tone: "gold", offscreen: true }),
    );
    expect(led.some((marker) => marker.picture === "friend")).toBe(false);
  });

  it("shows the apples until each is picked up, and all that is held side by side", () => {
    expect(collectWorldQuestThings([picnic(0)])).toHaveLength(3);
    expect(collectWorldQuestThings([picnic(1, 0b01010)])).toHaveLength(2);
    expect(collectWorldQuestThings([picnic(2)])).toHaveLength(0);
    const holder: Entity = { ...createPerson1(10, 10), id: 9 };
    const held = collectWorldQuestHeld([picnic(2)], [holder], 1);
    expect(held.map((thing) => thing.item)).toEqual(["apple", "cake"]);
    expect((held[1]?.spread ?? 0) - (held[0]?.spread ?? 0)).toBeGreaterThan(10);
  });

  it("draws the blanket from the offer on, laid once the picnic is done", () => {
    expect(collectWorldQuestSpreads([picnic(0)])).toMatchObject([{ laid: false }]);
    expect(collectWorldQuestSpreads([picnic(3)])).toMatchObject([{ laid: true }]);
    expect(
      collectWorldQuestSpreads([picnic(3)], {
        cull: { left: 1800, right: 2200, top: -100, bottom: 100 },
      }),
    ).toEqual([]);
    // Done: hearts over whoever asked and the friend who came.
    const done = collectQuestMarkers(
      view(0, 0),
      [picnic(3)],
      [giver, { ...friend, position: { wx: 78, wy: 1 } }],
      { wx: 0, wy: 0 },
      1,
      "quest:picnic:town",
    );
    expect(done.filter((marker) => marker.glyph === "heart")).toHaveLength(2);
  });
});
