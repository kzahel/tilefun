import { describe, expect, it, vi } from "vitest";
import { createTestSetup, TestTransport } from "../../tests-support/RealmBrowser.test-helper.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { createDescriptor } from "../generation/GenerationDescriptor.js";
import { createGenerator } from "../generation/Generator.js";
import { setBodyPose } from "../physics/PhysicalEdits.js";
import {
  QUEST_REWARD_GEMS,
  type QuestAction,
  type QuestKind,
  type QuestPlan,
  type QuestView,
} from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { GameServer } from "./GameServer.js";

type Setup = Awaited<ReturnType<typeof createTestSetup>>;

/**
 * A playing local client with replication on, where a new world really starts
 * (or where the saved one was left). `quest` reads a quest as the replica last
 * heard it: the one of its kind nearest the player until an id is given.
 */
async function openWorld(seed: number, saved?: Pick<Setup, "registry" | "createStore">) {
  const generation = createDescriptor("regional", seed);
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
  await server.loadWorld(meta.id);
  server.getLocalSession().editorEnabled = false;
  server.broadcasting = true;
  const quest = <K extends QuestKind = "lost-pet">(id?: string, kind = "lost-pet" as K) => {
    const { position } = server.getLocalSession().player;
    const known = (transport.messagesOfType("local", "sync-quests").at(-1)?.quests ?? []).filter(
      (q): q is QuestView & { kind: K } => q.kind === kind,
    );
    return id
      ? known.find((q) => q.id === id)
      : [...known].sort((a, b) => gap(a.giver, position) - gap(b.giver, position))[0];
  };
  return { ...setup, quest, generation, meta };
}

/** The generator's plan for a quest the replica knows. */
function planOf<K extends QuestKind>(
  seed: number,
  view: QuestView & { kind: K },
): QuestPlan & { kind: K } {
  const plans = createGenerator(createDescriptor("regional", seed)).quests?.(
    Math.floor(view.giver.wx / 256),
    Math.floor(view.giver.wy / 256),
  );
  const plan = plans?.find((p): p is QuestPlan & { kind: K } => p.id === view.id);
  if (!plan) throw new Error(`No plan for ${view.id}`);
  return plan;
}

const featured = (server: GameServer, id: string) =>
  server.entityManager.entities.find((entity) => entity.proceduralId === id);

/** Walk the player at an ordinary pace, ticking authority and letting chunks stream. */
async function walk(
  server: GameServer,
  player: Entity,
  to: PositionComponent,
  speed = 64,
  each?: () => void,
) {
  for (let guard = 0; gap(player.position, to) > 1 && guard < 6000; guard++) {
    const distance = gap(player.position, to);
    const step = Math.min(distance, speed / 60);
    setBodyPose(player, {
      wx: player.position.wx + ((to.wx - player.position.wx) / distance) * step,
      wy: player.position.wy + ((to.wy - player.position.wy) / distance) * step,
    });
    server.tick(1 / 60);
    each?.();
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
  action: QuestAction,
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

describe("the lost-pet quest of the town a new world starts in", () => {
  // Seeds 1 and 42 start beside a lost cat, seed 7 beside a lost dog.
  it.each([1, 42, 7])(
    "seed %i: is offered, accepted, walked home, rewarded once and saved with the world",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let plan: QuestPlan & { kind: "lost-pet" };
      try {
        await wait(server, 90);
        // Standing where the world begins, the quest is already on offer, close
        // enough to point itself out from the screen edge.
        const offered = setup.quest();
        if (!offered) throw new Error("No quest is offered near the start");
        expect(offered.stage).toBe("offer");
        expect(gap(offered.giver, server.getLocalSession().player.position)).toBeLessThan(3200);
        plan = planOf(seed, offered);
        const quest = () => setup.quest(plan.id);

        // The Map's "Lost dog" travel: to the sidewalk in front of the neighbour.
        await server.loadWorld(setup.meta.id, {
          x: plan.giver.wx / 16 - 1,
          y: plan.giver.wy / 16 + 2,
          generation: setup.generation,
        });
        const player = server.getLocalSession().player;
        await wait(server, 30);
        const giver = featured(server, plan.giver.featureId);
        if (!giver) throw new Error("The neighbour must be resident");
        expect(gap(player.position, giver.position)).toBeLessThan(120);
        expect(quest()).toMatchObject({ id: plan.id, stage: "offer", giverId: giver.id });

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
        await wait(server, 30);
        const pet = featured(server, plan.petFeatureId);
        if (!pet) throw new Error("The park dog must be resident at the end of the trail");
        expect(quest()).toMatchObject({ petId: pet.id, petType: pet.type });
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
          await walk(server, player, point, 64, () => {
            furthest = Math.max(furthest, gap(player.position, pet.position));
          });
        }
        await wait(server, 240);
        // It keeps up the whole way: never left waiting behind a lamp post, a corner
        // or (seed 42) a neighbour strolling the same way along the sidewalk.
        expect(furthest).toBeLessThan(120);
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
      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        expect(again.quest(plan.id)?.stage).toBe("done");
        const pet = featured(again.server, plan.petFeatureId);
        expect(pet?.fauna?.habitatBounds).toEqual(plan.yard);
        expect(gap(pet?.position ?? { wx: 0, wy: 0 }, plan.giver)).toBeLessThan(200);
      } finally {
        await again.server.destroy();
      }
    },
    120_000,
  );
});

describe("the delivery of the town a new world starts in", () => {
  it.each([1, 42])(
    "seed %i: is offered, carried to the friend, rewarded once and saved with the world",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let plan: QuestPlan & { kind: "delivery" };
      try {
        await wait(server, 90);
        const offered = setup.quest(undefined, "delivery");
        if (!offered) throw new Error("No delivery is offered near the start");
        expect(offered.stage).toBe("offer");
        expect(gap(offered.giver, server.getLocalSession().player.position)).toBeLessThan(3200);
        plan = planOf(seed, offered);
        const quest = () => setup.quest(plan.id, "delivery");

        // The Map's "Present" travel: to the sidewalk in front of the neighbour.
        await server.loadWorld(setup.meta.id, {
          x: plan.giver.wx / 16 - 1,
          y: plan.giver.wy / 16 + 2,
          generation: setup.generation,
        });
        const player = server.getLocalSession().player;
        await wait(server, 30);
        const giver = featured(server, plan.giver.featureId);
        if (!giver) throw new Error("The neighbour must be resident");
        expect(quest()).toMatchObject({ stage: "offer", giverId: giver.id });

        // The friend takes nothing before the present is in hand, and it is not a pet to call.
        await walk(server, player, { wx: plan.recipient.wx - 14, wy: plan.recipient.wy + 12 }, 512);
        await wait(server, 30);
        const friend = featured(server, plan.recipient.featureId);
        if (!friend) throw new Error("The friend must be resident");
        expect(quest()).toMatchObject({ stage: "offer", recipientId: friend.id });
        await request(setup, "quest-give", friend.id);
        expect(quest()?.stage).toBe("offer");

        await walk(server, player, { wx: giver.position.wx - 14, wy: giver.position.wy + 12 }, 512);
        await request(setup, "quest-find", giver.id);
        expect(quest()?.stage).toBe("offer");
        await request(setup, "quest-accept", giver.id);
        expect(quest()?.stage).toBe("return");
        // Giving needs the friend, in reach.
        await request(setup, "quest-give", giver.id);
        await request(setup, "quest-give", friend.id);
        expect(quest()?.stage).toBe("return");

        // Along the trail to the friend, who has waited in place; the reward lands beside them.
        const gems = () =>
          server.getLocalSession().gameplaySession.gemsCollected +
          server.entityManager.entities.filter(
            (e) => e.type === "gem" && gap(e.position, plan.recipient) < 48,
          ).length;
        for (const point of plan.trail.slice(1, -1)) await walk(server, player, point, 128);
        await wait(server, 30);
        expect(gap(friend.position, plan.recipient)).toBeLessThan(6);
        setBodyPose(player, { wx: friend.position.wx - 14, wy: friend.position.wy + 12 });
        const before = gems();
        await request(setup, "quest-give", friend.id);
        expect(quest()?.stage).toBe("done");
        await wait(server, 60);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        // Finished for good: nothing more to give or accept.
        await request(setup, "quest-give", friend.id);
        await request(setup, "quest-accept", giver.id);
        expect(quest()?.stage).toBe("done");
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        // The town's other quest is untouched.
        expect(setup.quest(plan.id.replace("delivery", "lost-pet"))?.stage).toBe("offer");
      } finally {
        await server.destroy();
      }

      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        expect(again.quest(plan.id, "delivery")?.stage).toBe("done");
      } finally {
        await again.server.destroy();
      }
    },
    120_000,
  );
});

describe("a fetch quest of the town a new world starts in", () => {
  it.each([1, 42])(
    "seed %i: is asked for, taken from the keeper, brought back, rewarded once and saved",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let plan: QuestPlan & { kind: "fetch" };
      try {
        await wait(server, 90);
        const offered = setup.quest(undefined, "fetch");
        if (!offered) throw new Error("Nothing to fetch is offered near the start");
        expect(offered.stage).toBe("offer");
        plan = planOf(seed, offered);
        expect(offered.item).toBe(plan.item);
        const quest = () => setup.quest(plan.id, "fetch");

        await server.loadWorld(setup.meta.id, {
          x: plan.giver.wx / 16 - 1,
          y: plan.giver.wy / 16 + 2,
          generation: setup.generation,
        });
        const player = server.getLocalSession().player;
        await wait(server, 30);
        const giver = featured(server, plan.giver.featureId);
        if (!giver) throw new Error("The neighbour must be resident");
        const beside = (actor: Entity) =>
          setBodyPose(player, { wx: actor.position.wx - 14, wy: actor.position.wy + 12 });

        // Nothing can be handed in before it is asked for, or before it is fetched.
        beside(giver);
        await request(setup, "quest-give", giver.id);
        expect(quest()?.stage).toBe("offer");
        await request(setup, "quest-accept", giver.id);
        expect(quest()?.stage).toBe("search");
        await request(setup, "quest-give", giver.id);
        expect(quest()?.stage).toBe("search");

        // Along the trail to the keeper at the shop's door, who hands it over once.
        for (const point of plan.trail.slice(1, -1)) await walk(server, player, point, 128);
        await wait(server, 30);
        const keeper = featured(server, plan.keeper.featureId);
        if (!keeper) throw new Error("The keeper must be resident");
        expect(quest()).toMatchObject({ keeperId: keeper.id });
        expect(gap(keeper.position, plan.keeper)).toBeLessThan(6);
        beside(keeper);
        await request(setup, "quest-give", keeper.id);
        expect(quest()?.stage).toBe("search");
        await request(setup, "quest-find", keeper.id);
        expect(quest()?.stage).toBe("return");
        await request(setup, "quest-find", keeper.id);
        expect(quest()?.stage).toBe("return");

        // Back the same way; the reward lands beside the neighbour who asked.
        const gems = () =>
          server.getLocalSession().gameplaySession.gemsCollected +
          server.entityManager.entities.filter(
            (e) => e.type === "gem" && gap(e.position, plan.giver) < 48,
          ).length;
        for (const point of [...plan.trail].reverse().slice(1, -1))
          await walk(server, player, point, 128);
        await wait(server, 30);
        beside(giver);
        const before = gems();
        await request(setup, "quest-give", giver.id);
        expect(quest()?.stage).toBe("done");
        await wait(server, 60);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        await request(setup, "quest-give", giver.id);
        await request(setup, "quest-accept", giver.id);
        expect(quest()?.stage).toBe("done");
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      } finally {
        await server.destroy();
      }

      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        expect(again.quest(plan.id, "fetch")?.stage).toBe("done");
      } finally {
        await again.server.destroy();
      }
    },
    120_000,
  );
});
