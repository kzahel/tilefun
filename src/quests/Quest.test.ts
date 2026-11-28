import { describe, expect, it } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { createPerson1 } from "../entities/Person.js";
import { createPlayer } from "../entities/Player.js";
import { AXE, EMPTY_INVENTORY, type ItemId, STICK } from "../inventory/Inventory.js";
import { createFauna } from "../wildlife/Fauna.js";
import {
  type QuestStepView,
  type QuestView,
  questBitCount,
  questBitSpots,
  questCarried,
  questDone,
  questGot,
  questHolding,
  questOffered,
  questPartBits,
  questPartDone,
  questStepNow,
  questWants,
} from "./Quest.js";
import { questChoice } from "./QuestChoices.js";

const player = (): Entity => ({ ...createPlayer(100, 100), id: 1 });
const giver: Entity = { ...createPerson1(120, 100), id: 2 };
const other: Entity = { ...createPerson1(400, 100), id: 3 };
const pet: Entity = { ...createFauna("dog", 400, 100), id: 4 };
const TREE = { wx: 700, wy: 100 };
const entities = (me: Entity) => [me, giver, other, pet];
const at = (me: Entity, wx: number) => {
  me.position.wx = wx;
  return me;
};

const step = (
  verb: QuestStepView["do"],
  spot: QuestStepView["spot"],
  line: string,
  more: Partial<QuestStepView> = {},
): QuestStepView => ({
  do: verb,
  spot,
  at: { ...(spot === "giver" ? giver : spot === "place" ? { position: TREE } : other).position },
  ...(spot === "place" ? {} : { actorId: spot === "giver" ? giver.id : other.id }),
  trail: [],
  line,
  ...more,
});

const base = { giver: { ...giver.position }, giverId: giver.id };
const lostPet = (progress: number): QuestView => ({
  ...base,
  id: "quest:lost-pet:town",
  kind: "lost-pet",
  offer: "Find my dog!",
  picture: pet.type,
  progress,
  pet: { type: pet.type, at: { ...pet.position }, id: pet.id },
  steps: [
    step("call", "pet", "Follow the paws!", { actorId: pet.id }),
    step("home", "giver", "Bring the dog home!"),
  ],
});
const delivery = (progress: number): QuestView => ({
  ...base,
  id: "quest:delivery:town",
  kind: "delivery",
  offer: "A present for my friend!",
  picture: "present",
  progress,
  handed: "present",
  steps: [step("give", "person", "Take it to my friend!")],
});
const fetch = (progress: number): QuestView => ({
  ...base,
  id: "quest:fetch:town:ice-cream",
  kind: "fetch",
  offer: "Ice cream, please!",
  picture: "ice-cream",
  progress,
  steps: [
    step("take", "person", "Go and get it!", { item: "ice-cream" }),
    step("give", "giver", "Bring it back!"),
  ],
});
const rescue = (progress: number): QuestView => ({
  ...base,
  id: "quest:tree:town",
  kind: "tree-rescue",
  offer: "My cat is stuck!",
  picture: "wildlife-cat-provisional-v1",
  progress,
  pet: { type: "wildlife-cat-provisional-v1", at: TREE, treed: true },
  steps: [
    step("take", "person", "Get a ladder!", { item: "ladder" }),
    step("use", "place", "Put it by the tree!"),
  ],
});

/** Three things in a row east of the tree, 24 apart. */
const THINGS = [0, 24, 48].map((dx) => ({ wx: TREE.wx + dx, wy: TREE.wy }));
const highFive = (progress: number): QuestView => ({
  ...base,
  id: "quest:greet:town",
  kind: "greet",
  offer: "High five!",
  word: "High five",
  picture: "hand",
  progress,
  steps: [],
});
const dropped = (progress: number, got = 0): QuestView => ({
  ...base,
  id: "quest:collect:town",
  kind: "collect",
  offer: "I dropped my apples!",
  picture: "apple",
  progress,
  got,
  steps: [
    step("collect", "place", "Pick them up!", { item: "apple", things: THINGS }),
    step("give", "giver", "Bring them back!"),
  ],
});
const thirsty = (progress: number, got = 0): QuestView => ({
  ...base,
  id: "quest:tend:town",
  kind: "tend",
  offer: "My flowers are thirsty!",
  picture: "flower",
  handed: "watering-can",
  progress,
  got,
  steps: [
    step("use", "place", "Water the flowers!", { item: "flower", things: THINGS, word: "Water" }),
  ],
});
const mess = (progress: number, got = 0): QuestView => ({
  ...base,
  id: "quest:clear:town",
  kind: "clear",
  offer: "Branches fell down!",
  picture: "branch",
  progress,
  got,
  steps: [
    step("use", "place", "Chop them up!", {
      item: "branch",
      things: THINGS,
      tool: "axe",
      word: "Chop",
    }),
  ],
});
const holding = (item: ItemId) => ({
  slots: [{ item, count: 1 }, ...EMPTY_INVENTORY.slots.slice(1)],
  selected: 0,
});

const choice = (quest: QuestView, wx = 100) => {
  const me = at(player(), wx);
  return questChoice(me, entities(me), [quest]);
};
const stepRequest = (quest: QuestView) => ({
  type: "farm-action",
  action: "quest-step",
  questId: quest.id,
});

describe("quest progress", () => {
  it("is on offer, then one step at a time, then done", () => {
    expect(questOffered(fetch(0))).toBe(true);
    expect(questStepNow(fetch(0))).toBeUndefined();
    expect(questStepNow(fetch(1))?.do).toBe("take");
    expect(questStepNow(fetch(2))?.do).toBe("give");
    expect(questDone(fetch(2))).toBe(false);
    expect(questDone(fetch(3))).toBe(true);
    expect(questStepNow(fetch(3))).toBeUndefined();
  });

  it("carries what was handed over or taken until it is given or used", () => {
    expect([0, 1, 2].map((p) => questCarried(delivery(p)))).toEqual([
      undefined,
      "present",
      undefined,
    ]);
    expect([0, 1, 2, 3].map((p) => questCarried(fetch(p)))).toEqual([
      undefined,
      undefined,
      "ice-cream",
      undefined,
    ]);
    expect(questCarried(rescue(2))).toBe("ladder");
  });

  it("pictures what each step is about", () => {
    expect([0, 1, 2].map((p) => questWants(lostPet(p)))).toEqual([pet.type, pet.type, pet.type]);
    // The cat is what the quest is known by; the ladder is what its steps want.
    expect([0, 1, 2, 3].map((p) => questWants(rescue(p)))).toEqual([
      "wildlife-cat-provisional-v1",
      "ladder",
      "ladder",
      "wildlife-cat-provisional-v1",
    ]);
  });
});

describe("quest prompts", () => {
  it("offers a quest beside its giver with one word, a picture and a line to read aloud", () => {
    expect(choice(lostPet(0))).toEqual({
      request: { type: "farm-action", action: "quest-accept", questId: "quest:lost-pet:town" },
      label: "🐶❓ Help",
      status: "Find my dog!",
    });
    expect(choice(delivery(0))?.label).toBe("🎁❓ Help");
    expect(choice(rescue(0))).toMatchObject({ label: "🐱❓ Help", status: "My cat is stuck!" });
    // Nothing away from the giver, or beside the others before it is accepted.
    for (const quest of [lostPet(0), delivery(0), fetch(0), rescue(0)])
      for (const wx of [20, 390, TREE.wx]) expect(choice(quest, wx)).toBeUndefined();
  });

  it("calls the lost pet once the quest has been accepted, and walks it home without a button", () => {
    expect(choice(lostPet(1), 390)).toEqual({
      request: stepRequest(lostPet(1)),
      label: "🐶💛 Come",
    });
    expect(choice(lostPet(1))).toEqual({ request: null, label: "🐾 Follow the paws!" });
    expect(choice(lostPet(2), 390)).toBeUndefined();
    expect(choice(lostPet(2))).toEqual({ request: null, label: "🐶 Bring the dog home!" });
  });

  it("gives the carried present to the friend, and only hints beside the giver", () => {
    expect(choice(delivery(1))).toEqual({ request: null, label: "🎁 Take it to my friend!" });
    expect(choice(delivery(1), 390)).toEqual({
      request: stepRequest(delivery(1)),
      label: "🎁💛 Give",
    });
  });

  it("takes it from the keeper, then gives it to the giver", () => {
    expect(choice(fetch(1))).toEqual({ request: null, label: "🍦 Go and get it!" });
    expect(choice(fetch(1), 390)).toEqual({ request: stepRequest(fetch(1)), label: "🍦💛 Take" });
    expect(choice(fetch(2))).toEqual({ request: stepRequest(fetch(2)), label: "🍦💛 Give" });
    // The keeper has already handed it over.
    expect(choice(fetch(2), 390)).toBeUndefined();
  });

  it("takes the ladder, then uses it at the tree, which is a place and not a body", () => {
    expect(choice(rescue(1), 390)).toEqual({ request: stepRequest(rescue(1)), label: "🪜💛 Take" });
    expect(choice(rescue(1), TREE.wx)).toBeUndefined();
    expect(choice(rescue(2), TREE.wx - 30)).toEqual({
      request: stepRequest(rescue(2)),
      label: "🪜💛 Use",
    });
    expect(choice(rescue(2), TREE.wx - 60)).toBeUndefined();
    const riding = { ...at(player(), TREE.wx), parentId: 9 };
    expect(questChoice(riding, entities(riding), [rescue(2)])).toBeUndefined();
  });

  it("offers a quest with no steps under its own word", () => {
    expect(choice(highFive(0))).toMatchObject({ label: "🖐️❓ High five", status: "High five!" });
    expect(questDone(highFive(1))).toBe(true);
    expect(choice(highFive(1))).toBeUndefined();
  });

  it("has no button for things to collect: they are walked over, then handed in", () => {
    expect(questWants(dropped(1))).toBe("apple");
    expect(choice(dropped(1), THINGS[0]?.wx)).toBeUndefined();
    expect(choice(dropped(1))).toEqual({ request: null, label: "🍎 Pick them up!" });
    expect(questGot(dropped(1, 0b101), 0)).toBe(true);
    expect(questGot(dropped(1, 0b101), 1)).toBe(false);
    expect(questCarried(dropped(2))).toBe("apple");
    expect(choice(dropped(2))).toEqual({ request: stepRequest(dropped(2)), label: "🍎💛 Give" });
  });

  it("waters each flower with one press beside it, until none is left in reach", () => {
    expect(questCarried(thirsty(1))).toBe("watering-can");
    const water = { request: stepRequest(thirsty(1)), label: "💧💛 Water" };
    expect(choice(thirsty(1), TREE.wx)).toEqual(water);
    expect(choice(thirsty(1), TREE.wx - 60)).toBeUndefined();
    // The first two are done: only the third, 48 away, is left.
    expect(choice(thirsty(1, 0b011), TREE.wx + 20)).toEqual(water);
    expect(choice(thirsty(1, 0b011), TREE.wx - 10)).toBeUndefined();
  });

  it("clears a mess with the tool it wants in hand, and says so otherwise", () => {
    const me = at(player(), TREE.wx);
    const ask = (inventory?: Parameters<typeof questChoice>[3]) =>
      questChoice(me, entities(me), [mess(1)], inventory);
    expect(questWants(mess(1))).toBe("branch");
    expect(ask()).toEqual({ request: null, label: "🪓 Hold the axe!" });
    expect(ask(holding(STICK))).toEqual({ request: null, label: "🪓 Hold the axe!" });
    expect(ask(holding(AXE))).toEqual({
      request: stepRequest(mess(1)),
      label: "🪓💛 Chop",
      use: true,
    });
  });

  it("says nothing once done", () => {
    for (const quest of [lostPet(3), delivery(2), fetch(3), rescue(3)])
      for (const wx of [100, 390, TREE.wx]) expect(choice(quest, wx)).toBeUndefined();
  });

  it("needs the actors in view and a player on foot at their level", () => {
    const me = player();
    const quest = lostPet(0);
    expect(questChoice(me, [me], [quest])).toBeUndefined();
    expect(questChoice({ ...me, parentId: 9 }, entities(me), [quest])).toBeUndefined();
    expect(questChoice({ ...me, wz: 40 }, entities(me), [quest])).toBeUndefined();
    const { giverId: _, ...unresolved } = quest;
    expect(questChoice(me, entities(me), [unresolved])).toBeUndefined();
  });
});

describe("a list of parts gathered in any order", () => {
  const friend: Entity = { ...createPerson1(900, 100), id: 5 };
  const APPLES = [
    { wx: 700, wy: 100 },
    { wx: 720, wy: 100 },
    { wx: 740, wy: 100 },
  ];
  const picnic = (progress: number, got = 0, led = 0): QuestView => ({
    ...base,
    id: "quest:picnic:town",
    kind: "picnic",
    offer: "Let's have a picnic!",
    picture: "picnic",
    progress,
    ...(got ? { got } : {}),
    ...(led ? { led } : {}),
    spread: { wx: 160, wy: 100 },
    steps: [
      step("gather", "giver", "Get apples, a cake and a friend!", {
        parts: [
          { do: "collect", at: { ...TREE }, item: "apple", things: APPLES },
          { do: "take", at: { ...other.position }, actorId: other.id, item: "cake" },
          { do: "bring", at: { ...friend.position }, actorId: friend.id, item: "friend" },
        ],
      }),
      step("give", "giver", "Come and sit down!"),
    ],
  });
  const list = () => picnic(1).steps[0] as QuestStepView;
  const all = (me: Entity) => [...entities(me), friend];

  it("gives each part its own bits: one for each thing, one for anybody asked", () => {
    expect(questPartBits(list())).toEqual([
      { from: 0, count: 3 },
      { from: 3, count: 1 },
      { from: 4, count: 1 },
    ]);
    expect(questBitCount(list())).toBe(5);
    expect([0, 1, 2].map((i) => questPartDone(list(), 0b01011, i))).toEqual([false, true, false]);
    expect([0, 1, 2].map((i) => questPartDone(list(), 0b10111, i))).toEqual([true, false, true]);
    // A pop for each bit: the apples, the keeper, and the blanket the friend reached.
    expect(questBitSpots(list(), { wx: 160, wy: 100 })).toEqual([
      ...APPLES,
      other.position,
      { wx: 160, wy: 100 },
    ]);
  });

  it("fills the hands part by part, and hands it all in as the picnic", () => {
    expect(questHolding(picnic(1))).toEqual([]);
    // Two apples are not the apples yet; a friend is never carried.
    expect(questHolding(picnic(1, 0b10011))).toEqual([]);
    expect(questHolding(picnic(1, 0b01000))).toEqual(["cake"]);
    expect(questHolding(picnic(1, 0b01111))).toEqual(["apple", "cake"]);
    expect(questHolding(picnic(2))).toEqual(["apple", "cake"]);
    expect(questCarried(picnic(2))).toBe("cake");
    expect(questWants(picnic(2))).toBe("picnic");
    expect(questHolding(picnic(3))).toEqual([]);
  });

  it("asks the keeper and the friend in either order, each once", () => {
    const me = player();
    expect(questChoice(at(me, 380), all(me), [picnic(1)])).toMatchObject({
      label: "🎂💛 Take",
      request: { action: "quest-step" },
    });
    expect(questChoice(at(me, 880), all(me), [picnic(1)])?.label).toBe("🧒💛 Come");
    // Done or already walking along, there is nothing more to ask of them.
    expect(questChoice(at(me, 380), all(me), [picnic(1, 0b01000)])).toBeUndefined();
    expect(questChoice(at(me, 880), all(me), [picnic(1, 0, 0b100)])).toBeUndefined();
    expect(questChoice(at(me, 880), all(me), [picnic(1, 0b10000)])).toBeUndefined();
    // Apples have no button, and the giver only reminds until the list is done.
    expect(questChoice(at(me, 700), all(me), [picnic(1)])).toBeUndefined();
    expect(questChoice(at(me, 100), all(me), [picnic(1)])).toMatchObject({ request: null });
    expect(questChoice(at(me, 100), all(me), [picnic(2)])?.label).toBe("🧺💛 Give");
  });
});
