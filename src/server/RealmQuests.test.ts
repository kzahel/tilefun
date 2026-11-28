import { describe, expect, it, vi } from "vitest";
import { createTestSetup, TestTransport } from "../../tests-support/RealmBrowser.test-helper.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { createDescriptor } from "../generation/GenerationDescriptor.js";
import { createGenerator } from "../generation/Generator.js";
import { regionalStart } from "../generation/regional/RegionalSpawn.js";
import { regionalWorld } from "../generation/regional/WorldDescriptor.js";
import { setBodyPose } from "../physics/PhysicalEdits.js";
import { QUEST_REWARD_GEMS, type QuestPlan } from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { GameServer } from "./GameServer.js";

const SEED = 1;
const generation = createDescriptor("regional", SEED);

/** The starting town's quest, found the way a realm finds it: by the giver's chunk. */
function startQuest(): QuestPlan {
  const generator = createGenerator(generation);
  const start = regionalStart(regionalWorld(SEED));
  for (let cy = Math.floor(start.y / 16) - 6; cy <= Math.floor(start.y / 16) + 6; cy++)
    for (let cx = Math.floor(start.x / 16) - 6; cx <= Math.floor(start.x / 16) + 6; cx++) {
      const [quest] = generator.quests?.(cx, cy) ?? [];
      if (quest) return quest;
    }
  throw new Error("The starting town offers no quest");
}

type Setup = Awaited<ReturnType<typeof createTestSetup>>;

/** A playing local client beside the quest's giver, with replication on. */
async function openWorld(plan: QuestPlan, saved?: Pick<Setup, "registry" | "createStore">) {
  let setup: Pick<Setup, "server" | "transport" | "registry" | "createStore">;
  if (saved) {
    const transport = new TestTransport();
    const server = new GameServer(transport, saved);
    await server.init();
    setup = { ...saved, server, transport };
  } else setup = await createTestSetup();
  const { server, transport, registry } = setup;
  transport.connect("local");
  await vi.waitFor(() => expect(server.getLocalSession().realmId).not.toBeNull());
  const meta =
    (await registry.listWorlds()).find((world) => world.name === "Quest") ??
    (await registry.createWorld("Quest", undefined, undefined, undefined, generation));
  await server.loadWorld(meta.id, {
    x: plan.giver.wx / 16,
    y: plan.giver.wy / 16 + 1.5,
    generation,
  });
  server.getLocalSession().editorEnabled = false;
  server.broadcasting = true;
  /** The quest as the replica last heard it. */
  const quest = () => transport.messagesOfType("local", "sync-quests").at(-1)?.quests[0];
  return { ...setup, quest };
}

const featured = (server: GameServer, id: string) =>
  server.entityManager.entities.find((entity) => entity.proceduralId === id);

/** Walk the player at an ordinary pace, ticking authority and letting chunks stream. */
async function walk(server: GameServer, player: Entity, to: PositionComponent, speed = 64) {
  for (let guard = 0; gap(player.position, to) > 1 && guard < 6000; guard++) {
    const distance = gap(player.position, to);
    const step = Math.min(distance, speed / 60);
    setBodyPose(player, {
      wx: player.position.wx + ((to.wx - player.position.wx) / distance) * step,
      wy: player.position.wy + ((to.wy - player.position.wy) / distance) * step,
    });
    server.tick(1 / 60);
    if (guard % 30 === 0) await server.settle();
  }
}

async function wait(server: GameServer, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    server.tick(1 / 60);
    if (i % 30 === 0) await server.settle();
  }
}

let nextRequest = 1;
/** Ask as the prompt does, then tick so the reply and the quest's sync are out. */
async function request(
  { server, transport }: Pick<Setup, "server" | "transport">,
  action: "quest-accept" | "quest-find",
  entityId: number,
) {
  transport.clientSend("local", {
    type: "farm-action",
    action,
    entityId,
    requestId: nextRequest++,
  });
  await wait(server, 16);
}

describe("the starting town's lost-dog quest", () => {
  it("is offered, accepted, walked home, rewarded once and saved with the world", async () => {
    const plan = startQuest();
    const setup = await openWorld(plan);
    const { server, quest } = setup;
    try {
      const player = server.getLocalSession().player;
      await wait(server, 30);
      const giver = featured(server, plan.giver.featureId);
      const pet = featured(server, plan.petFeatureId);
      if (!giver || !pet) throw new Error("The giver and the park dog must both be resident");
      expect(quest()).toMatchObject({
        id: plan.id,
        stage: "offer",
        giverId: giver.id,
        petId: pet.id,
        petType: pet.type,
      });

      // Out of reach nothing is accepted; beside the neighbour it is.
      setBodyPose(player, { wx: giver.position.wx - 120, wy: giver.position.wy + 12 });
      await request(setup, "quest-accept", giver.id);
      expect(quest()?.stage).toBe("offer");
      setBodyPose(player, { wx: giver.position.wx - 14, wy: giver.position.wy + 12 });
      await request(setup, "quest-accept", giver.id);
      expect(quest()?.stage).toBe("search");
      // The neighbour stays where they are.
      expect(gap(giver.position, plan.giver)).toBeLessThan(6);

      // The dog only comes once it has been found.
      for (const point of plan.trail.slice(1, -1)) await walk(server, player, point, 128);
      await walk(server, player, { wx: pet.position.wx - 20, wy: pet.position.wy }, 128);
      // Walking right up to it does not scare a dog that is being looked for.
      const moods = new Set<string | undefined>();
      for (let i = 0; i < 90; i++) {
        setBodyPose(player, { wx: pet.position.wx - 9, wy: pet.position.wy + 1 });
        server.tick(1 / 60);
        moods.add(pet.fauna?.state).add(pet.wanderAI?.state);
      }
      expect([...moods].filter((mood) => mood === "flee" || mood === "scared")).toEqual([]);
      setBodyPose(player, { wx: pet.position.wx - 20, wy: pet.position.wy });
      await request(setup, "quest-find", pet.id);
      expect(quest()?.stage).toBe("return");

      // It follows the walk home along the trail, and the quest finishes on arrival.
      // The reward lands beside the neighbour; a player standing there collects some at once.
      const gems = () =>
        server.getLocalSession().gameplaySession.gemsCollected +
        server.entityManager.entities.filter(
          (e) => e.type === "gem" && gap(e.position, plan.giver) < 48,
        ).length;
      const before = gems();
      let furthest = 0;
      for (const point of [...plan.trail].reverse().slice(1)) {
        await walk(server, player, point);
        furthest = Math.max(furthest, gap(player.position, pet.position));
      }
      await wait(server, 240);
      expect(furthest).toBeLessThan(176);
      expect(quest()?.stage).toBe("done");
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(pet.fauna?.habitatBounds).toEqual(plan.yard);
      // Finished for good: nothing can be accepted again.
      await request(setup, "quest-accept", giver.id);
      expect(quest()?.stage).toBe("done");
    } finally {
      await server.destroy();
    }

    // The same world, opened again: still done, with the dog living at home.
    const again = await openWorld(plan, setup);
    try {
      await wait(again.server, 30);
      expect(again.quest()?.stage).toBe("done");
      const pet = featured(again.server, plan.petFeatureId);
      expect(pet?.fauna?.habitatBounds).toEqual(plan.yard);
      expect(gap(pet?.position ?? { wx: 0, wy: 0 }, plan.giver)).toBeLessThan(200);
    } finally {
      await again.server.destroy();
    }
  }, 120_000);
});
