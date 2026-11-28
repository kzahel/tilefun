import { describe, expect, it } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { createPerson1 } from "../entities/Person.js";
import { createPlayer } from "../entities/Player.js";
import { createFauna } from "../wildlife/Fauna.js";
import {
  type QuestStage,
  type QuestView,
  questChoice,
  questLines,
  questName,
  questStep,
} from "./Quest.js";

function scene(stage: QuestStage) {
  const player: Entity = { ...createPlayer(100, 100), id: 1 };
  const giver: Entity = { ...createPerson1(120, 100), id: 2 };
  const pet: Entity = { ...createFauna("dog", 400, 100), id: 3 };
  const quest: QuestView = {
    id: "quest:lost-pet:town",
    kind: "lost-pet",
    stage,
    giver: { ...giver.position },
    petType: pet.type,
    pet: { ...pet.position },
    trail: [giver.position, pet.position],
    giverId: giver.id,
    petId: pet.id,
  };
  return { player, giver, pet, quest, entities: [player, giver, pet] };
}

describe("quest prompts", () => {
  it("offers a quest beside its giver with one word, a picture and a line to read aloud", () => {
    const { player, giver, entities, quest } = scene("offer");
    expect(questChoice(player, entities, [quest])).toEqual({
      request: { type: "farm-action", action: "quest-accept", entityId: giver.id },
      label: "🐶❓ Help",
      status: "Find my dog!",
    });
    player.position.wx = 20;
    expect(questChoice(player, entities, [quest])).toBeUndefined();
  });

  it("calls the lost pet only once the quest has been accepted", () => {
    const offered = scene("offer");
    offered.player.position.wx = 390;
    expect(questChoice(offered.player, offered.entities, [offered.quest])).toBeUndefined();
    const { player, pet, entities, quest } = scene("search");
    player.position.wx = 390;
    expect(questChoice(player, entities, [quest])?.request).toEqual({
      type: "farm-action",
      action: "quest-find",
      entityId: pet.id,
    });
  });

  it("only hints beside the giver while the pet is away, and says nothing once done", () => {
    for (const stage of ["search", "return"] as const) {
      const { player, entities, quest } = scene(stage);
      const choice = questChoice(player, entities, [quest]);
      expect(choice?.request).toBeNull();
      expect(choice?.label).toContain(questLines(quest)[stage]);
    }
    const done = scene("done");
    expect(questChoice(done.player, done.entities, [done.quest])).toBeUndefined();
  });

  it("needs the actors in view and a player on foot at their level", () => {
    const { player, giver, entities, quest } = scene("offer");
    expect(questChoice(player, [player], [quest])).toBeUndefined();
    expect(questChoice({ ...player, parentId: 9 }, entities, [quest])).toBeUndefined();
    expect(questChoice({ ...player, wz: 40 }, entities, [quest])).toBeUndefined();
    const { giverId: _, ...unresolved } = quest;
    expect(questChoice(player, entities, [unresolved])).toBeUndefined();
    expect(giver.id).toBe(quest.giverId);
  });
});

describe("delivery prompts", () => {
  function delivery(stage: QuestStage) {
    const player: Entity = { ...createPlayer(100, 100), id: 1 };
    const giver: Entity = { ...createPerson1(120, 100), id: 2 };
    const friend: Entity = { ...createPerson1(400, 100), id: 3 };
    const quest: QuestView = {
      id: "quest:delivery:town",
      kind: "delivery",
      item: "present",
      stage,
      giver: { ...giver.position },
      recipient: { ...friend.position },
      trail: [giver.position, friend.position],
      giverId: giver.id,
      recipientId: friend.id,
    };
    return { player, giver, friend, quest, entities: [player, giver, friend] };
  }

  it("offers the present beside its giver and says nothing beside the friend yet", () => {
    const { player, giver, entities, quest } = delivery("offer");
    expect(questChoice(player, entities, [quest])).toEqual({
      request: { type: "farm-action", action: "quest-accept", entityId: giver.id },
      label: "🎁❓ Help",
      status: "A present for my friend!",
    });
    player.position.wx = 390;
    expect(questChoice(player, entities, [quest])).toBeUndefined();
  });

  it("gives the carried present to the friend, and only hints beside the giver", () => {
    const { player, friend, entities, quest } = delivery("return");
    expect(questChoice(player, entities, [quest])).toEqual({
      request: null,
      label: "🎁 Take it to my friend!",
    });
    player.position.wx = 390;
    expect(questChoice(player, entities, [quest])).toEqual({
      request: { type: "farm-action", action: "quest-give", entityId: friend.id },
      label: "🎁💛 Give",
    });
    const done = delivery("done");
    done.player.position.wx = 390;
    expect(questChoice(done.player, done.entities, [done.quest])).toBeUndefined();
  });
});

describe("fetch prompts", () => {
  function fetch(stage: QuestStage) {
    const player: Entity = { ...createPlayer(100, 100), id: 1 };
    const giver: Entity = { ...createPerson1(120, 100), id: 2 };
    const keeper: Entity = { ...createPerson1(400, 100), id: 3 };
    const quest: QuestView = {
      id: "quest:fetch:town:ice-cream",
      kind: "fetch",
      item: "ice-cream",
      stage,
      giver: { ...giver.position },
      keeper: { ...keeper.position },
      trail: [giver.position, keeper.position],
      giverId: giver.id,
      keeperId: keeper.id,
    };
    return { player, giver, keeper, quest, entities: [player, giver, keeper] };
  }

  it("asks for it beside the giver, and the keeper has nothing to say before that", () => {
    const { player, giver, entities, quest } = fetch("offer");
    expect(questChoice(player, entities, [quest])).toEqual({
      request: { type: "farm-action", action: "quest-accept", entityId: giver.id },
      label: "🍦❓ Help",
      status: "Ice cream, please!",
    });
    player.position.wx = 390;
    expect(questChoice(player, entities, [quest])).toBeUndefined();
  });

  it("takes it from the keeper, then gives it to the giver", () => {
    const looking = fetch("search");
    expect(questChoice(looking.player, looking.entities, [looking.quest])).toEqual({
      request: null,
      label: "🍦 Go and get it!",
    });
    looking.player.position.wx = 390;
    expect(questChoice(looking.player, looking.entities, [looking.quest])).toEqual({
      request: { type: "farm-action", action: "quest-find", entityId: looking.keeper.id },
      label: "🍦💛 Take",
    });
    const carrying = fetch("return");
    expect(questChoice(carrying.player, carrying.entities, [carrying.quest])).toEqual({
      request: { type: "farm-action", action: "quest-give", entityId: carrying.giver.id },
      label: "🍦💛 Give",
    });
    // The keeper has already handed it over.
    carrying.player.position.wx = 390;
    expect(questChoice(carrying.player, carrying.entities, [carrying.quest])).toBeUndefined();
  });
});

describe("what a quest is called and how it moves on", () => {
  it("names each quest for the Map and words its lines for what it is about", () => {
    const cat = { kind: "lost-pet", petType: "wildlife-cat-provisional-v1" } as const;
    expect(questName(cat)).toBe("Lost cat");
    expect(questLines(cat)).toMatchObject({ offer: "Find my cat!", return: "Bring the cat home!" });
    expect(questName({ kind: "delivery", item: "flowers" })).toBe("Deliver flowers");
    expect(questLines({ kind: "delivery", item: "letter" }).offer).toBe("A letter for my friend!");
    expect(questName({ kind: "fetch", item: "book" })).toBe("Fetch a book");
    expect(questLines({ kind: "fetch", item: "bread" }).offer).toBe("Bread, please!");
  });

  it("steps each kind through its own stages", () => {
    expect(questStep("lost-pet", "quest-accept")).toEqual({
      of: "giver",
      from: "offer",
      to: "search",
    });
    expect(questStep("lost-pet", "quest-give")).toBeUndefined();
    expect(questStep("delivery", "quest-accept")?.to).toBe("return");
    expect(questStep("delivery", "quest-find")).toBeUndefined();
    expect(questStep("delivery", "quest-give")).toEqual({
      of: "target",
      from: "return",
      to: "done",
    });
    expect(questStep("fetch", "quest-find")).toEqual({
      of: "target",
      from: "search",
      to: "return",
    });
    expect(questStep("fetch", "quest-give")).toEqual({ of: "giver", from: "return", to: "done" });
  });
});
