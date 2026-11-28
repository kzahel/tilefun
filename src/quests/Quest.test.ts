import { describe, expect, it } from "vitest";
import type { Entity } from "../entities/Entity.js";
import { createPerson1 } from "../entities/Person.js";
import { createPlayer } from "../entities/Player.js";
import { createFauna } from "../wildlife/Fauna.js";
import { QUEST_LINES, type QuestStage, type QuestView, questChoice } from "./Quest.js";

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
      status: QUEST_LINES["lost-pet"].offer,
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
      expect(choice?.label).toContain(QUEST_LINES["lost-pet"][stage]);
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
      status: QUEST_LINES.delivery.offer,
    });
    player.position.wx = 390;
    expect(questChoice(player, entities, [quest])).toBeUndefined();
  });

  it("gives the carried present to the friend, and only hints beside the giver", () => {
    const { player, friend, entities, quest } = delivery("return");
    expect(questChoice(player, entities, [quest])).toEqual({
      request: null,
      label: `🎁 ${QUEST_LINES.delivery.return}`,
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
