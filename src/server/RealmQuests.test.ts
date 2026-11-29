import { describe, expect, it, vi } from "vitest";
import { createTestSetup, TestTransport } from "../../tests-support/RealmBrowser.test-helper.js";
import { createCampfire } from "../entities/Campfire.js";
import { CONSTRUCTION_PALLET } from "../entities/ConstructionCargo.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { OPEN_FARM_GATE } from "../farming/FarmGate.js";
import { farmGateChoice } from "../farming/FarmInteraction.js";
import { type PostalAction, postalChoice } from "../farming/PostalInteraction.js";
import { createDescriptor } from "../generation/GenerationDescriptor.js";
import { createGenerator } from "../generation/Generator.js";
import { bigJumpQuest } from "../generation/regional/BigJumpQuest.js";
import { buriedTreasureQuest } from "../generation/regional/BuriedTreasureQuest.js";
import { campfireQuest } from "../generation/regional/CampfireQuest.js";
import { constructionYard } from "../generation/regional/ConstructionYard.js";
import { fillHoleQuest } from "../generation/regional/FillHoleQuest.js";
import { hensOutQuest } from "../generation/regional/HensOutQuest.js";
import { lakeBallQuest } from "../generation/regional/LakeBallQuest.js";
import { lakeBeach } from "../generation/regional/LakeShore.js";
import { MotocrossSource } from "../generation/regional/MotocrossPlanner.js";
import type { NaturalStrategy } from "../generation/regional/NaturalStrategy.js";
import { lapCar, oneLapQuest } from "../generation/regional/OneLapQuest.js";
import { RacetrackSource } from "../generation/regional/RacetrackPlanner.js";
import { rightFlowerQuest } from "../generation/regional/RightFlowerQuest.js";
import { sortPalletQuest } from "../generation/regional/SortPalletQuest.js";
import { towHomeQuest } from "../generation/regional/TowHomeQuest.js";
import { planQuests } from "../generation/regional/TownQuests.js";
import { vehicleDepot } from "../generation/regional/VehicleDepotPlanner.js";
import { regionalWorld } from "../generation/regional/WorldDescriptor.js";
import {
  EMPTY_INVENTORY,
  handUses,
  ITEMS,
  itemCount,
  PARCEL,
  STICK,
} from "../inventory/Inventory.js";
import { actorScope, encodeActor } from "../persistence/ActorRecords.js";
import { yawRotation } from "../physics/BodyRotation.js";
import { setBodyPose, teleportBody } from "../physics/PhysicalEdits.js";
import {
  QUEST_REWARD_GEMS,
  type QuestAction,
  type QuestKind,
  type QuestPlan,
  type QuestStepPlan,
  type QuestView,
  questCarried,
  questHolding,
  questSeat,
  questSpotAt,
} from "../quests/Quest.js";
import { questChoice } from "../quests/QuestChoices.js";
import type { QuestGate } from "../quests/QuestGates.js";
import { collectWorldQuestHeld } from "../quests/QuestHeld.js";
import { questNightLights } from "../quests/QuestLights.js";
import { questTrails } from "../quests/QuestTrail.js";
import { collectWorldQuestSpreads, collectWorldQuestThings } from "../quests/QuestWorldItems.js";
import { railAlignment } from "../railway/RailPath.js";
import { RailwayPlanner } from "../railway/RailwayPlanner.js";
import { playAtmosphere } from "../scenes/playAtmosphere.js";
import { fnv1a32 } from "../shared/Determinism.js";
import { gap } from "../shared/gap.js";
import type { Movement } from "../shared/Movement.js";
import { required } from "../shared/required.js";
import { DAY_SECONDS } from "../sky/Sky.js";
import { DUMP_BED } from "../traffic/DumpBed.js";
import { isForklift } from "../traffic/Forklift.js";
import { collectQuestMarkers } from "../ui/QuestMarkers.js";
import { createFauna } from "../wildlife/Fauna.js";
import { GameServer } from "./GameServer.js";
import { isEntityOnWater } from "./RealmPhysics.js";

const viewCull = (v: {
  x: number;
  y: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
}) => {
  const halfW = v.viewportWidth / (6 * v.zoom);
  const halfH = v.viewportHeight / (6 * v.zoom);
  return { left: v.x - halfW, right: v.x + halfW, top: v.y - halfH, bottom: v.y + halfH };
};
const collectQuestThings = (
  v: { x: number; y: number; zoom: number; viewportWidth: number; viewportHeight: number },
  quests: readonly QuestView[],
  wobbleAge?: (questId: string) => number | undefined,
) => collectWorldQuestThings(quests, { wobbleAge, cull: viewCull(v) });
const collectQuestSpreads = (
  v: { x: number; y: number; zoom: number; viewportWidth: number; viewportHeight: number },
  quests: readonly QuestView[],
) => collectWorldQuestSpreads(quests, { cull: viewCull(v) });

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
  const quest = (id?: string, kind: QuestKind = "lost-pet") => {
    const { position } = server.getLocalSession().player;
    const known = (transport.messagesOfType("local", "sync-quests").at(-1)?.quests ?? []).filter(
      (q) => q.kind === kind,
    );
    return id
      ? known.find((q) => q.id === id)
      : [...known].sort((a, b) => gap(a.giver, position) - gap(b.giver, position))[0];
  };
  return { ...setup, quest, generation, meta };
}

/** The generator's plan for a quest the replica knows. */
function planOf(seed: number, view: QuestView): QuestPlan {
  const plans = createGenerator(createDescriptor("regional", seed)).quests?.(
    Math.floor(view.giver.wx / 256),
    Math.floor(view.giver.wy / 256),
  );
  const plan = plans?.find((p) => p.id === view.id);
  if (!plan) throw new Error(`No plan for ${view.id}`);
  return plan;
}

function stepOf(plan: QuestPlan, index: number): QuestStepPlan {
  const step = plan.steps[index];
  if (!step) throw new Error(`${plan.id} has no step ${index}`);
  return step;
}
/** The generated person a step is asked of. */
function personOf(plan: QuestPlan, index: number) {
  const { spot } = stepOf(plan, index);
  if (spot.who !== "person") throw new Error(`Step ${index} of ${plan.id} is asked of nobody`);
  return spot.actor;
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
  questId: string,
  seat?: number,
) {
  const requestId = nextRequest++;
  const message = { type: "farm-action" as const, action, questId, requestId };
  transport.clientSend("local", seat === undefined ? message : { type: "seat", seat, message });
  await wait(server, 16);
  const replies =
    seat === undefined
      ? transport.messagesOfType("local", "request-error")
      : transport
          .messagesOfType("local", "seat")
          .filter((reply) => reply.seat === seat)
          .map((reply) => reply.message);
  return replies.find((reply) => reply.type === "request-error" && reply.requestId === requestId);
}

/** Gems in the player's pocket or lying beside where a quest ended. */
const gemsNear = (server: GameServer, at: PositionComponent) => () =>
  server.getLocalSession().gameplaySession.gemsCollected +
  server.entityManager.entities.filter((e) => e.type === "gem" && gap(e.position, at) < 48).length;

const SALVAGE_SEED = 2026;

async function openSalvage() {
  const setup = await openWorld(SALVAGE_SEED);
  const { districts } = createGenerator(setup.generation).terrain as NaturalStrategy;
  const plan = required(sortPalletQuest(required(districts.owner(0, 0)), SALVAGE_SEED));
  const delivery = required(stepOf(plan, 0).delivery);
  if (delivery.subject.kind !== "cargo") throw Error("Expected the yard's pallet.");
  await setup.server.loadWorld(setup.meta.id, {
    x: plan.giver.wx / 16 - 1,
    y: plan.giver.wy / 16 + 2,
    generation: setup.generation,
  });
  await wait(setup.server, 90);
  return { ...setup, plan, delivery, cargo: delivery.subject.spawn };
}

function salvageView(setup: Awaited<ReturnType<typeof openWorld>>, id: string) {
  return required(setup.quest(id, "sort-pallet"));
}

describe("Sort the pallet", () => {
  it("lets a guest lift, carry and leave the real pallet, pays once and reopens with it there", async () => {
    const setup = await openSalvage();
    const { server, transport, plan, delivery, cargo } = setup;
    const { id, giver } = plan;
    const at = questSpotAt(plan, stepOf(plan, 0));
    const view = () => salvageView(setup, id);
    const { player } = server.getLocalSession();
    const forklift = required(featured(server, delivery.vehicle.identity));
    const pallet = required(featured(server, cargo.featureId));
    const rest = ({ wx, wy }: PositionComponent) => ({ wx, wy, wz: 0 });
    const drop = { wx: at.wx, wy: at.wy - 8.5 };
    let sortedAt: PositionComponent | undefined;
    try {
      expect(view().progress).toBe(0);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      setBodyPose(player, { wx: giver.wx, wy: giver.wy + 20 });
      expect(questChoice(player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Help",
        picture: { item: "pallet", mark: "?" },
      });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(view().steps[0]).toMatchObject({
        square: delivery.halfSize,
        delivery: { load: { id: pallet.id }, vehicle: { id: forklift.id } },
      });
      const markers = collectQuestMarkers(
        { ...at, x: at.wx, y: at.wy, zoom: 1, viewportWidth: 800, viewportHeight: 600 },
        [view()],
        server.entityManager.entities,
        player.position,
        1,
      );
      expect(markers.some(({ glyph, tone }) => glyph === "!" && tone === "gold")).toBe(true);

      teleportBody(pallet, rest(drop));
      await wait(server, 45);
      expect(view().progress).toBe(1);
      teleportBody(pallet, rest(cargo));
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, { wx: forklift.position.wx, wy: forklift.position.wy + 32 });
      await wait(server, 24);
      transport.clientSend("local", {
        type: "seat",
        seat: 1,
        message: { type: "enter-vehicle", entityId: forklift.id, requestId: nextRequest++ },
      });
      await wait(server, 16);
      expect(guest.player.parentId).toBe(forklift.id);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();

      let seq = 0;
      const sendMovement = (move?: Partial<Movement>) => {
        const idle = { dx: 0, dy: 0, sprinting: false, jump: false };
        transport.clientSend("local", {
          type: "player-input",
          seq: ++seq,
          ...idle,
          seats: [{ seat: 1, ...idle, ...move }],
        });
      };
      const control = async (until: () => boolean, move: Partial<Movement>) => {
        for (let i = 0; i < 600 && !until(); i++) {
          sendMovement(move);
          server.tick(1 / 60);
          if (i % 30 === 0) await server.settle();
        }
        expect(
          until(),
          JSON.stringify({ forklift: forklift.position, pallet: pallet.position, z: pallet.wz }),
        ).toBe(true);
        sendMovement();
        await wait(server, 36);
      };
      await control(() => forklift.position.wx >= delivery.vehicle.wx + 26, {
        dy: -0.35,
        relativeDriving: true,
      });
      await control(() => (pallet.wz ?? 0) > 13, { excavatorAction: "stick-out" });
      await control(() => pallet.position.wx <= at.wx + 5, { dy: 0.45, relativeDriving: true });
      expect(view().progress).toBe(1);
      expect(pallet.wz ?? 0).toBeGreaterThan(10);

      const gems = () => gemsNear(server, at)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      await control(() => (pallet.wz ?? 0) < 1.5, { excavatorAction: "stick-in" });
      await control(() => view().progress === 2, { dy: 0.44, relativeDriving: true });
      expect(view().progress).toBe(2);
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(gap(pallet.position, drop)).toBeLessThan(delivery.halfSize);
      sortedAt = { ...pallet.position };
    } finally {
      await server.destroy();
    }

    const reopened = await openWorld(SALVAGE_SEED, setup);
    try {
      await wait(reopened.server, 75);
      expect(salvageView(reopened, id).progress).toBe(2);
      const placed = required(featured(reopened.server, cargo.featureId));
      expect(gap(placed.position, required(sortedAt))).toBeLessThan(1);
      const gems = gemsNear(reopened.server, at);
      const before = gems();
      await wait(reopened.server, 45);
      expect(gems()).toBe(before);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);

  it("points to moved equipment, offers a spare pallet, and replaces deleted gear on request", async () => {
    const setup = await openSalvage();
    const { server, transport, plan, delivery, cargo } = setup;
    const { id, giver } = plan;
    const view = () => required(salvageView(setup, id).steps[0]?.delivery);
    try {
      const { player } = server.getLocalSession();
      setBodyPose(player, { wx: giver.wx, wy: giver.wy + 20 });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      const forklift = required(featured(server, delivery.vehicle.identity));
      const pallet = required(featured(server, cargo.featureId));
      const spare = required(
        featured(server, cargo.featureId.replace("salvage-pallet", "spare-pallet")),
      );
      teleportBody(forklift, { wx: delivery.vehicle.wx, wy: delivery.vehicle.wy + 218, wz: 0 });
      await wait(server, 30);
      expect(view()).toMatchObject({ recall: true, vehicle: { id: forklift.id } });
      expect(gap(view().vehicle.at, forklift.position)).toBeLessThan(12);
      const marks = collectQuestMarkers(
        { x: giver.wx, y: giver.wy, zoom: 1, viewportWidth: 800, viewportHeight: 600 },
        [salvageView(setup, id)],
        server.entityManager.entities,
        player.position,
        1,
      );
      expect(marks).toContainEqual(
        expect.objectContaining({
          picture: "forklift",
          offscreen: true,
          angle: expect.closeTo(Math.PI / 2, 0),
        }),
      );
      server.entityManager.remove(forklift.id, true);
      server.entityManager.remove(pallet.id, true);
      await wait(server, 20);
      expect(view().load?.id).toBe(spare.id);
      server.entityManager.remove(spare.id, true);
      await wait(server, 20);
      expect(
        questChoice(player, server.entityManager.entities, [salvageView(setup, id)]),
      ).toMatchObject({
        label: "Recall",
        picture: { item: "forklift", mark: "heart" },
      });
      setBodyPose(player, { wx: giver.wx - 52, wy: giver.wy + 20 });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      setBodyPose(player, { wx: giver.wx, wy: giver.wy + 20 });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(view().recall).toBeUndefined();
      const replacement = required(server.entityManager.byId.get(required(view().vehicle.id)));
      const load = required(server.entityManager.byId.get(required(view().load?.id)));
      expect(isForklift(replacement)).toBe(true);
      expect(load.type).toBe(CONSTRUCTION_PALLET);
      expect(load.persistentId).toBeDefined();

      const at = questSpotAt(plan, stepOf(plan, 0));
      teleportBody(replacement, { wx: at.wx + 58, wy: at.wy - 8, wz: 0 });
      teleportBody(load, { wx: at.wx, wy: at.wy - 8.5, wz: 0 });
      await wait(server, 30);
      expect(salvageView(setup, id).progress).toBe(1);
      setBodyPose(player, { wx: replacement.position.wx, wy: replacement.position.wy + 32 });
      await wait(server, 15);
      transport.clientSend("local", {
        type: "enter-vehicle",
        entityId: replacement.id,
        requestId: nextRequest++,
      });
      await wait(server, 30);
      expect(player.parentId).toBe(replacement.id);
      expect(salvageView(setup, id).progress).toBe(2);
    } finally {
      await server.destroy();
    }
  }, 120_000);
});

describe("Big jump", () => {
  it("shares a retryable jump, waits for the guest to land, and saves the star and one reward", async () => {
    const seed = 2026;
    const park = required(new MotocrossSource(regionalWorld(seed)).owner(0, 0));
    const plan = required(bigJumpQuest(park, seed));
    const { id, giver } = plan;
    const step = stepOf(plan, 0);
    const gate = required(step.gateRun?.gates[0]);
    const reward = questSpotAt(plan, step);
    const spawn = required(park.vehicles.find(({ model }) => model === "rally-hatchback"));
    const view = (setup: Awaited<ReturnType<typeof openWorld>>) =>
      required(setup.quest(id, "big-jump"));
    const idle = { dx: 0, dy: 0, sprinting: false, jump: false, relativeDriving: true };
    let seq = 0;
    function drive({ transport }: Pick<Setup, "transport">, moving: boolean, seat?: number) {
      const input = { ...idle, dy: moving ? -1 : 0 };
      transport.clientSend("local", {
        type: "player-input",
        seq: ++seq,
        ...(seat === undefined ? input : idle),
        ...(seat === undefined ? {} : { seats: [{ seat, ...input }] }),
      });
    }
    function parkCar(car: Entity, { wx, wy }: PositionComponent) {
      teleportBody(car, { wx, wy, wz: 0 });
      car.bodyRotation = yawRotation(0);
      car.bodyAngularVelocity = [0, 0, 0];
    }
    async function board(
      setup: Pick<Setup, "server" | "transport">,
      car: Entity,
      player: Entity,
      seat?: number,
    ) {
      teleportBody(player, { wx: car.position.wx, wy: car.position.wy + 36, wz: 0 });
      await wait(setup.server, 30);
      const message = {
        type: "enter-vehicle" as const,
        entityId: car.id,
        requestId: nextRequest++,
      };
      setup.transport.clientSend(
        "local",
        seat === undefined ? message : { type: "seat", seat, message },
      );
      await wait(setup.server, 24);
      expect(player.parentId).toBe(car.id);
    }

    const setup = await openWorld(seed);
    try {
      const { server, meta, generation, transport } = setup;
      await server.loadWorld(meta.id, { x: giver.wx / 16 - 1, y: giver.wy / 16 + 2, generation });
      await wait(server, 75);
      const { player } = server.getLocalSession();
      expect(questChoice(player, server.entityManager.entities, [view(setup)])).toMatchObject({
        label: "Help",
        status: "Do a big jump!",
        picture: { item: "jump-gate", mark: "?" },
      });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      teleportBody(player, { ...gate.at, wx: gate.at.wx - 26, wz: 0 });
      await wait(server, 24);
      await walk(server, player, { ...gate.at, wx: gate.at.wx + 26 });
      expect(view(setup).gateCue).toBeUndefined();
      const car = required(featured(server, spawn.identity));
      parkCar(car, { ...gate.at, wx: gate.at.wx - 24 });
      await board(setup, car, player);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      for (let t = 0; t < 120 && !view(setup).gateCue; t++) {
        drive(setup, true);
        await wait(server, 1);
      }
      expect(view(setup)).toMatchObject({ progress: 1, gateCue: { kind: "retry" } });
      expect(view(setup).gateInFlight).toBeUndefined();
      expect(gemsNear(server, reward)()).toBe(0);
      drive(setup, false);
      transport.clientSend("local", { type: "exit-vehicle", requestId: nextRequest++ });
      await wait(server, 20);
      expect(player.parentId).toBeUndefined();
      parkCar(car, spawn);
      await wait(server, 25);
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      await wait(server, 60);
      expect(view(resumed).progress).toBe(1);
      expect(view(resumed).gateCue).toBeUndefined();
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      const car = required(featured(server, spawn.identity));
      await board(resumed, car, guest.player, 1);
      const gems = () => gemsNear(server, reward)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      let apex = false;
      let peak = 0;
      for (let t = 0; t < 360 && view(resumed).progress === 1; t++) {
        drive(resumed, true, 1);
        await wait(server, 1);
        peak = Math.max(peak, car.wz ?? 0);
        const state = view(resumed);
        if (state.gateInFlight && state.gateCue?.kind === "apex") {
          apex = true;
          expect(state.progress).toBe(1);
          expect(state.got).toBeUndefined();
          expect(gems()).toBe(before);
        }
      }
      drive(resumed, false, 1);
      expect(apex, JSON.stringify({ peak, car: car.position, quest: view(resumed) })).toBe(true);
      expect(view(resumed)).toMatchObject({ progress: 2, gateCue: { kind: "apex" } });
      expect(view(resumed).gateInFlight).toBeUndefined();
      const witnesses = (view(resumed).witnessIds ?? []).map((id) =>
        required(server.entityManager.entities.find((e) => e.id === id)),
      );
      expect(witnesses.length).toBeGreaterThan(1);
      expect(witnesses.map(handUses)).toEqual(witnesses.map(() => 1));
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      parkCar(car, spawn);
      await wait(server, 25);
      for (let t = 0; t < 240 && car.position.wx < gate.at.wx + 16; t++) {
        drive(resumed, true, 1);
        await wait(server, 1);
      }
      drive(resumed, false, 1);
      expect(car.position.wx).toBeGreaterThanOrEqual(gate.at.wx + 16);
      expect(witnesses.map(handUses)).toEqual(witnesses.map(() => 1));
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 60);
      expect(view(reopened)).toMatchObject({ progress: 2, steps: [{ result: step.result }] });
      expect(view(reopened).gateCue).toBeUndefined();
      expect(gemsNear(reopened.server, reward)()).toBe(QUEST_REWARD_GEMS);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("One lap", () => {
  it("waits for driven crossings in order, shares the lap, and saves both progress and the finish", async () => {
    const seed = 2026;
    const track = required(new RacetrackSource(regionalWorld(seed)).owner(0, 0));
    const { id, giver, steps } = oneLapQuest(track, seed);
    const { gates } = required(steps[0]?.gateRun);
    const gate = (i: number) => required(gates[i]);
    const finish = gate(3).at;
    const view = (setup: Awaited<ReturnType<typeof openWorld>>) =>
      required(setup.quest(id, "one-lap"));
    let seq = 0;
    const idle = { dx: 0, dy: 0, sprinting: false, jump: false, relativeDriving: false };
    async function board(
      { server, transport }: Pick<Setup, "server" | "transport">,
      car: Entity,
      player: Entity,
      seat?: number,
    ) {
      teleportBody(player, { wx: car.position.wx, wy: car.position.wy + 36, wz: 0 });
      await wait(server, 20);
      const message = {
        type: "enter-vehicle" as const,
        entityId: car.id,
        requestId: nextRequest++,
      };
      transport.clientSend("local", seat === undefined ? message : { type: "seat", seat, message });
      await wait(server, 24);
      expect(player.parentId).toBe(car.id);
    }
    async function cross(
      { server, transport }: Pick<Setup, "server" | "transport">,
      car: Entity,
      player: Entity,
      { at, forward: [fx, fy] }: QuestGate,
      seat?: number,
      direction = 1,
    ) {
      const dx = direction * fx,
        dy = direction * fy;
      const lane = {
        wx: at.wx - 96 * fy,
        wy: at.wy + 96 * fx,
      };
      const start = { wx: lane.wx - 36 * dx, wy: lane.wy - 36 * dy, wz: 0 };
      teleportBody(car, start);
      teleportBody(player, start);
      car.bodyRotation = yawRotation(Math.atan2(dy, dx));
      car.bodyAngularVelocity = [0, 0, 0];
      await wait(server, 35);
      const send = (dx: number, dy: number) => {
        const move = { ...idle, dx, dy };
        transport.clientSend("local", {
          type: "player-input",
          seq: ++seq,
          ...(seat === undefined ? move : idle),
          ...(seat === undefined ? {} : { seats: [{ seat, ...move }] }),
        });
      };
      const crossed = () => (car.position.wx - lane.wx) * dx + (car.position.wy - lane.wy) * dy;
      for (let i = 0; i < 180 && crossed() < 8; i++) {
        send(dx, dy);
        server.tick(1 / 60);
        if (i % 30 === 0) await server.settle();
      }
      expect(crossed(), JSON.stringify(car.position)).toBeGreaterThanOrEqual(8);
      send(0, 0);
      await wait(server, 16);
    }

    const setup = await openWorld(seed);
    const { server, meta, generation, transport } = setup;
    try {
      await server.loadWorld(meta.id, { x: giver.wx / 16 - 1, y: giver.wy / 16 + 2, generation });
      await wait(server, 75);
      const { player } = server.getLocalSession();
      expect(questChoice(player, server.entityManager.entities, [view(setup)])).toMatchObject({
        label: "Help",
        status: "Drive one lap!",
        picture: { item: "race-flag", mark: "?" },
      });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      const next = (x: number, y: number) =>
        collectQuestMarkers(
          { x, y, zoom: 1, viewportWidth: 800, viewportHeight: 600 },
          [view(setup)],
          server.entityManager.entities,
          { wx: x, wy: y },
          1,
        );
      expect(next(giver.wx, giver.wy)).toEqual([
        expect.objectContaining({ tone: "gold", offscreen: true, picture: "race-gate" }),
      ]);
      teleportBody(player, { ...gate(0).at, wy: gate(0).at.wy - 30, wz: 0 });
      await wait(server, 40);
      await walk(server, player, { ...gate(0).at, wy: gate(0).at.wy + 30 });
      expect(view(setup).got).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const car = required(featured(server, lapCar(track).identity));
      await board(setup, car, player);
      await cross(setup, car, player, gate(1));
      await cross(setup, car, player, gate(0), undefined, -1);
      expect(view(setup).got).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      await cross(setup, car, player, gate(0));
      expect(view(setup).got).toBe(1);
      transport.clientSend("local", { type: "exit-vehicle", requestId: nextRequest++ });
      await wait(server, 20);
      expect(player.parentId).toBeUndefined();
    } finally {
      await server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      await wait(server, 60);
      expect(view(resumed)).toMatchObject({ progress: 1, got: 1 });
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      const spawn = required(vehicleDepot(track).vehicles.find(({ model }) => model === "beetle"));
      const car = required(featured(server, spawn.identity));
      await board(resumed, car, guest.player, 1);
      await cross(resumed, car, guest.player, gate(1), 1);
      // Local seats share the device's quest replica.
      expect(view(resumed).got).toBe(3);
      await cross(resumed, car, guest.player, gate(2), 1);
      expect(view(resumed).got).toBe(7);
      const gems = () => gemsNear(server, finish)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      await cross(resumed, car, guest.player, gate(3), 1);
      expect(view(resumed).progress).toBe(2);
      expect(view(resumed).witnessIds?.length).toBeGreaterThan(1);
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      await cross(resumed, car, guest.player, gate(3), 1);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 60);
      expect(view(reopened)).toMatchObject({
        progress: 2,
        steps: [{ result: steps[0]?.result }],
      });
      expect(gemsNear(reopened.server, finish)()).toBe(QUEST_REWARD_GEMS);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Fill the hole", () => {
  it("keeps one shared load through Recall and reload, then opens the real gate and pays once", async () => {
    const seed = 2026;
    const world = regionalWorld(seed);
    const park = required(new MotocrossSource(world).owner(0, 0));
    const plan = required(fillHoleQuest(constructionYard(park), seed));
    const { id, giver } = plan;
    const load = stepOf(plan, 0);
    const tip = stepOf(plan, 2);
    const pile = questSpotAt(plan, load);
    const square = questSpotAt(plan, tip);
    const hole = required(tip.result?.at);
    const vehicle = required(load.delivery).vehicle;
    const beside = { wx: giver.wx - 16, wy: giver.wy + 32, wz: 0 };
    const atPile = { wx: pile.wx - 32, wy: vehicle.wy, wz: 0 };
    const atSquare = { ...square, wx: square.wx - 16, wz: 0 };
    const parking = { wx: vehicle.wx, wy: vehicle.wy, wz: 0 };
    const setup = await openWorld(seed);
    const { server, transport, generation, meta } = setup;
    const viewport = { x: hole.wx, y: hole.wy, zoom: 1, viewportWidth: 800, viewportHeight: 600 };
    const pictures = (quest: QuestView) =>
      collectQuestThings(viewport, [quest]).map(({ item }) => item);
    const view = () => required(setup.quest(id, "fill-hole"));
    const enter = async (client: typeof setup, truck: Entity, seat?: number) => {
      const session =
        seat === undefined
          ? client.server.getLocalSession()
          : required([...client.server.getSessions()].find((s) => s.seat === seat));
      teleportBody(session.player, { wx: truck.position.wx, wy: truck.position.wy + 45, wz: 0 });
      await wait(client.server, 16);
      const message = {
        type: "enter-vehicle" as const,
        entityId: truck.id,
        requestId: nextRequest++,
      };
      client.transport.clientSend(
        "local",
        seat === undefined ? message : { type: "seat", seat, message },
      );
      await wait(client.server, 24);
      expect(session.player.parentId).toBe(truck.id);
      return session;
    };
    try {
      await server.loadWorld(meta.id, { x: beside.wx / 16, y: beside.wy / 16, generation });
      await wait(server, 90);
      const truck = required(featured(server, vehicle.identity));
      const { player } = server.getLocalSession();
      expect(pictures(view())).toEqual(["dirt-pile", "dirt-hole"]);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      teleportBody(player, { ...pile, wz: 0 });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      await enter(setup, truck);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      teleportBody(truck, atSquare);
      await wait(server, 30);
      expect(view().progress).toBe(1);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      teleportBody(truck, atPile);
      await wait(server, 30);
      expect(questChoice(player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Load",
        driver: true,
        picture: { item: "dirt-pile", mark: "heart" },
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(view().progress).toBe(2);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      transport.clientSend("local", { type: "exit-vehicle", requestId: nextRequest++ });
      await wait(server, 30);
      expect(player.parentId).toBeUndefined();
      server.entityManager.remove(truck.id, true);
      teleportBody(player, beside);
      await wait(server, 30);
      expect(questChoice(player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Recall",
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(view().progress).toBe(2);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const replacementId = required(view().steps[1]?.delivery?.vehicle.id);
      expect(server.entityManager.byId.get(replacementId)?.persistentId).toBeDefined();
      expect(replacementId).not.toBe(truck.id);
    } finally {
      await server.destroy();
    }

    const loaded = await openWorld(seed, setup);
    try {
      await wait(loaded.server, 75);
      const view = () => required(loaded.quest(id, "fill-hole"));
      expect(view().progress).toBe(2);
      expect(pictures(view())).toEqual(["dirt-pile", "dirt-hole"]);
      const truckId = required(view().steps[1]?.delivery?.vehicle.id);
      const truck = required(loaded.server.entityManager.byId.get(truckId));
      teleportBody(truck, atSquare);
      await wait(loaded.server, 30);
      expect(view().progress).toBe(2);
      teleportBody(truck, parking);
      loaded.transport.clientSend("local", {
        type: "join-seat",
        seat: 1,
        requestId: nextRequest++,
      });
      await loaded.server.settle();
      const guest = await enter(loaded, truck, 1);
      teleportBody(truck, atSquare);
      await wait(loaded.server, 45);
      expect(view().progress).toBe(3);
      expect(
        questChoice(guest.player, loaded.server.entityManager.entities, [view()]),
      ).toMatchObject({
        label: "Tip",
        driver: true,
        picture: { item: "dirt-hole", mark: "heart" },
      });
      teleportBody(truck, parking);
      await wait(loaded.server, 30);
      expect(await request(loaded, "quest-step", id, 1)).toBeDefined();
      expect(truck.vehicleBedTarget).toBeUndefined();
      teleportBody(truck, atSquare);
      teleportBody(loaded.server.getLocalSession().player, { ...hole, wy: hole.wy + 34, wz: 0 });
      await wait(loaded.server, 30);
      expect(await request(loaded, "quest-step", id)).toBeDefined();
      const gems = () => gemsNear(loaded.server, hole)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(loaded, "quest-step", id, 1)).toBeUndefined();
      expect(truck.vehicleBedTarget).toBeCloseTo(DUMP_BED.maxTilt);
      expect(view().progress).toBe(3);
      expect(await request(loaded, "quest-step", id, 1)).toBeDefined();
      await wait(loaded.server, 75);
      expect(truck.vehicleBedTilt).toBeGreaterThanOrEqual(Math.PI / 12);
      expect(view().progress).toBe(4);
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(pictures(view())).toEqual(["dirt-pile", "filled-hole"]);
      expect(await request(loaded, "quest-step", id, 1)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await loaded.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 75);
      const saved = required(reopened.quest(id, "fill-hole"));
      expect(saved.progress).toBe(4);
      expect(pictures(saved)).toEqual(["dirt-pile", "filled-hole"]);
      expect(await request(reopened, "quest-step", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Smoke!", () => {
  it("requires a driver, lets a guest spray with a recalled engine and saves the cooled bin", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { server, transport, meta, generation } = setup;
    const town = required(
      (createGenerator(generation).terrain as NaturalStrategy).districts.owner(0, 0),
    );
    const plan = required(planQuests(town, seed).find(({ kind }) => kind === "smoke"));
    const { id, giver } = plan;
    const drive = stepOf(plan, 0);
    const delivery = required(drive.delivery);
    const square = questSpotAt(plan, drive);
    const bin = questSpotAt(plan, stepOf(plan, 1));
    const view = () => required(setup.quest(id, "smoke"));
    const roadside = { x: bin.wx, y: bin.wy, zoom: 1, viewportWidth: 800, viewportHeight: 600 };
    const pictures = (quest: QuestView) =>
      collectQuestThings(roadside, [quest]).map(({ item }) => item);
    try {
      await server.loadWorld(meta.id, { x: giver.wx / 16 - 1, y: giver.wy / 16 + 2, generation });
      await wait(server, 90);
      const { player } = server.getLocalSession();
      const engine = required(featured(server, delivery.vehicle.identity));
      expect(view().progress).toBe(0);
      expect(pictures(view())).toEqual(["smoking-bin"]);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(questChoice(player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Help",
        picture: { item: "smoking-bin", mark: "?" },
      });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(view().progress).toBe(1);

      teleportBody(engine, { ...square, wz: 0 });
      setBodyPose(player, bin);
      await wait(server, 45);
      expect(view().progress).toBe(1);
      expect(view().steps[0]?.delivery).toMatchObject({ recall: true, vehicle: { id: engine.id } });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      setBodyPose(player, { wx: giver.wx - 16, wy: giver.wy + 32 });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const replacementId = required(view().steps[0]?.delivery?.vehicle.id);
      const truck = required(server.entityManager.byId.get(replacementId));
      expect(truck.id).not.toBe(engine.id);
      expect(truck.persistentId).toBeDefined();

      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      const board = async (vehicle: Entity) => {
        setBodyPose(guest.player, { wx: vehicle.position.wx, wy: vehicle.position.wy + 88 });
        await wait(server, 16);
        transport.clientSend("local", {
          type: "seat",
          seat: 1,
          message: { type: "enter-vehicle", entityId: vehicle.id, requestId: nextRequest++ },
        });
        await wait(server, 24);
        expect(guest.player.parentId).toBe(vehicle.id);
      };
      await board(truck);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      // The browser capture drives the full route. Here physics settles a real, driven body.
      server.entityManager.remove(engine.id, true);
      teleportBody(truck, { ...square, wz: 0 });
      await wait(server, 45);
      expect(view().progress).toBe(2);
      expect(pictures(view())).toEqual(["smoking-bin"]);
      expect(view().witnessIds).toHaveLength(2);
      expect(questChoice(guest.player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Spray",
        driver: true,
        picture: { item: "smoking-bin", mark: "heart" },
      });
      teleportBody(truck, { wx: square.wx + 200, wy: square.wy, wz: 0 });
      await wait(server, 30);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      teleportBody(truck, { ...square, wz: 0 });
      setBodyPose(player, bin);
      await wait(server, 30);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const gems = () => gemsNear(server, bin)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(setup, "quest-step", id, 1)).toBeUndefined();
      expect(view().progress).toBe(3);
      expect(pictures(view())).toEqual(["cooled-bin"]);
      expect(gap(required(view().effectFrom), square)).toBeLessThan(10);
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 75);
      const saved = required(reopened.quest(id, "smoke"));
      expect(saved.progress).toBe(3);
      expect(saved.effectFrom).toBeUndefined();
      expect(pictures(saved)).toEqual(["cooled-bin"]);
      expect(await request(reopened, "quest-step", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Tow it home", () => {
  it("lets a guest hook and tow a recalled race car, parks it repaired and pays once after reopen", async () => {
    const seed = 2026;
    const world = regionalWorld(seed);
    const track = required(new RacetrackSource(world).owner(0, 0));
    const plan = required(towHomeQuest(vehicleDepot(track), seed));
    const drive = stepOf(plan, 0);
    const delivery = required(drive.delivery);
    if (delivery.subject.kind !== "tow") throw Error("Expected a tow load.");
    const { spawn } = delivery.subject;
    const square = questSpotAt(plan, drive);
    const { id, giver } = plan;
    const stand = { wx: giver.wx - 16, wy: giver.wy + 32 };
    const setup = await openWorld(seed);
    const { server, transport, generation, meta } = setup;
    const view = () => required(setup.quest(id, "tow-home"));
    let savedIdentity: string | undefined;
    let savedAt: PositionComponent | undefined;
    try {
      await server.loadWorld(meta.id, { x: stand.wx / 16, y: stand.wy / 16, generation });
      await wait(server, 90);
      const { player } = server.getLocalSession();
      const originalTruck = required(featured(server, delivery.vehicle.identity));
      const originalLoad = required(featured(server, spawn.identity));
      expect(view().steps[0]?.delivery?.load?.id).toBe(originalLoad.id);
      expect(questChoice(player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Help",
        picture: { item: "race-car", mark: "?" },
      });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();

      server.entityManager.remove(originalTruck.id, true);
      server.entityManager.remove(originalLoad.id, true);
      await wait(server, 16);
      expect(questChoice(player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Recall",
        picture: { item: "tow-truck", mark: "heart" },
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const gear = required(view().steps[0]?.delivery);
      const truck = required(server.entityManager.byId.get(required(gear.vehicle.id)));
      const load = required(server.entityManager.byId.get(required(gear.load?.id)));
      savedIdentity = load.proceduralId;
      expect(savedIdentity).not.toBe(spawn.identity);
      expect(truck.persistentId).toBeDefined();

      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      const board = async (car: Entity, wx: number, wy: number) => {
        setBodyPose(guest.player, { wx, wy });
        await wait(server, 16);
        const requestId = nextRequest++;
        transport.clientSend("local", {
          type: "seat",
          seat: 1,
          message: { type: "enter-vehicle", entityId: car.id, requestId },
        });
        await wait(server, 24);
        return transport
          .messagesOfType("local", "seat")
          .map(({ message }) => message)
          .find((msg) => msg.type === "request-error" && msg.requestId === requestId);
      };
      expect(await board(load, load.position.wx, load.position.wy + 32)).toBeDefined();
      expect(guest.player.parentId).toBeUndefined();
      expect(await board(truck, truck.position.wx + 80, truck.position.wy - 4)).toBeUndefined();
      expect(guest.player.parentId).toBe(truck.id);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();

      teleportBody(load, { ...square, wz: 0 });
      await wait(server, 30);
      expect(view().progress).toBe(1); // A loose car on the square never counts.
      teleportBody(load, { wx: spawn.wx, wy: spawn.wy, wz: 0 });
      teleportBody(truck, { wx: spawn.wx + 147, wy: spawn.wy + 8, wz: 0 });
      await wait(server, 40);
      expect(questChoice(guest.player, server.entityManager.entities, [view()])).toMatchObject({
        label: "Hook",
        driver: true,
        picture: { item: "race-car", mark: "heart" },
      });
      expect(await request(setup, "quest-step", id, 1)).toBeUndefined();
      expect(truck.towTargetId).toBe(load.id);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      expect(view().steps[0]?.delivery?.tow?.coupled).toBe(true);

      let seq = 0;
      const move = (dx: number) => {
        const idle = { dx: 0, dy: 0, sprinting: false, jump: false };
        transport.clientSend("local", {
          type: "player-input",
          seq: ++seq,
          ...idle,
          seats: [{ seat: 1, ...idle, dx, relativeDriving: false }],
        });
      };
      const gems = () => gemsNear(server, square)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      for (let i = 0; i < 720 && load.position.wx < square.wx - 21; i++) {
        move(0.65);
        server.tick(1 / 60);
        if (i % 30 === 0) await server.settle();
      }
      move(0);
      await wait(server, 90);
      expect(view().progress, JSON.stringify({ truck: truck.position, load: load.position })).toBe(
        2,
      );
      expect(load.towedBy).toBeUndefined();
      expect(truck.towTargetId).toBeUndefined();
      expect(view().steps[0]?.square).toBe(delivery.halfSize);
      expect(view().steps[0]?.delivery).toBeUndefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      savedAt = { ...load.position };
    } finally {
      await server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 75);
      expect(reopened.quest(id, "tow-home")?.progress).toBe(2);
      const car = required(featured(reopened.server, required(savedIdentity)));
      expect(gap(car.position, required(savedAt))).toBeLessThan(1);
      expect(car.vehicleLink).toBeUndefined();
      expect(await request(reopened, "quest-accept", id)).toBeDefined();
      const { player } = reopened.server.getLocalSession();
      setBodyPose(player, { wx: car.position.wx, wy: car.position.wy - 35 });
      await wait(reopened.server, 16);
      reopened.transport.clientSend("local", {
        type: "enter-vehicle",
        entityId: car.id,
        requestId: nextRequest++,
      });
      await wait(reopened.server, 24);
      expect(player.parentId).toBe(car.id);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Hens are out", () => {
  it("shares calls at night, keeps the line waiting, and saves the original hens back inside the pen", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { farms, world } = (createGenerator(setup.generation).terrain as NaturalStrategy).nature;
    const farm = required(farms.owner(0, 0, "south"));
    const plan = required(hensOutQuest(farm, world));
    const { id, giver } = plan;
    const pen = questSpotAt(plan, stepOf(plan, 1));
    const followers = required(plan.followers);
    const [first, second, third] = followers.map(({ featureId }) => featureId);
    const quest = (game: typeof setup) => required(game.quest(id, "hens-out"));
    const beside = ({ wx, wy }: PositionComponent) => ({ wx, wy: wy + 20 });
    const hen = (game: typeof setup, featureId: string | undefined) =>
      required(featured(game.server, required(featureId)));
    const nest = (game: typeof setup) => {
      expect(quest(game).followers?.map(({ home }) => home)).toEqual([true, true, true]);
      for (const { featureId, yard, returnTo } of followers) {
        const bird = hen(game, featureId);
        expect({ home: bird.fauna?.home, bounds: bird.fauna?.habitatBounds }).toEqual({
          home: returnTo,
          bounds: yard,
        });
        expect(bird.position.wy).toBeLessThan(yard.maxY);
        expect(bird.position.wy).toBeGreaterThan(yard.minY);
        expect(bird.position.wx).toBeLessThan(yard.maxX);
        expect(bird.position.wx).toBeGreaterThan(yard.minX);
      }
    };
    try {
      const { server } = setup;
      await server.loadWorld(setup.meta.id, {
        x: giver.wx / 16 - 1,
        y: giver.wy / 16 + 2,
        generation: setup.generation,
      });
      required(server.skyOf(server.getLocalSession())).time = (21 * DAY_SECONDS) / 24;
      await wait(server, 90);
      const { player } = server.getLocalSession();
      expect(quest(setup).progress).toBe(0);
      expect(questChoice(player, server.entityManager.entities, [quest(setup)])).toMatchObject({
        label: "Help",
        picture: { item: "hen", mark: "?" },
      });
      setBodyPose(player, beside(hen(setup, first).position));
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      setBodyPose(player, beside(giver));
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();

      const camera = {
        x: 0,
        y: 0,
        cameraX: pen.wx * 3 - 400,
        cameraY: pen.wy * 3 - 300,
        zoom: 1,
        viewportWidth: 800,
        viewportHeight: 600,
      };
      const marks = collectQuestMarkers(
        camera,
        [quest(setup)],
        server.entityManager.entities,
        player.position,
        1,
      );
      expect(marks.filter(({ glyph, tone }) => glyph === "!" && tone === "gold")).toHaveLength(3);
      const target = hen(setup, first);
      expect(target.position.wy).toBeGreaterThan(pen.wy);
      setBodyPose(player, beside(target.position));
      await wait(server, 2);
      expect(questChoice(player, server.entityManager.entities, [quest(setup)])).toMatchObject({
        label: "Call",
        picture: { item: "hen", mark: "heart" },
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      setBodyPose(player, { wx: target.position.wx - 28, wy: target.position.wy + 18 });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(quest(setup).followers?.map(({ called }) => called)).toEqual([true, false, false]);
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const { player } = server.getLocalSession();
      await wait(server, 30);
      expect(quest(resumed).followers?.map(({ called }) => called)).toEqual([true, false, false]);
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, beside(hen(resumed, second).position));
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      transport.clientSend("local", { type: "leave-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      setBodyPose(player, beside(hen(resumed, third).position));
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(quest(resumed).followers?.map(({ called }) => called)).toEqual([true, true, true]);
      expect(quest(resumed).progress).toBe(2);
      expect(await request(resumed, "quest-step", id)).toBeDefined();

      const flock = [first, second, third].map((featureId) => hen(resumed, featureId));
      const outside = { wx: pen.wx, wy: pen.wy + 94 };
      await walk(server, player, outside);
      await wait(server, 120);
      const beforeLeaving = flock.map((bird) => ({ ...bird.position }));
      setBodyPose(player, { wx: pen.wx, wy: pen.wy + 440 });
      await wait(server, 90);
      expect(quest(resumed).progress).toBe(2);
      for (const [i, bird] of flock.entries()) {
        expect(gap(bird.position, required(beforeLeaving[i]))).toBeLessThan(6);
        expect(bird.fauna?.state).toBe("rest");
      }
      setBodyPose(player, outside);
      await walk(server, player, beside(pen));
      await wait(server, 45);
      expect(quest(resumed).followers?.every((follower) => !follower.home)).toBe(true);
      const gate = required(
        server.propManager.props.find((p) => p.proceduralId === `${farm.id}:hen-gate`),
      );
      const requestToOpen = { type: "farm-action", action: "open-gate", propId: gate.id } as const;
      expect(farmGateChoice(player, server.propManager.props)?.request).toEqual(requestToOpen);
      transport.clientSend("local", { ...requestToOpen, requestId: nextRequest++ });
      await wait(server, 16);
      expect(gate.type).toBe(OPEN_FARM_GATE);
      const gems = gemsNear(server, pen);
      const before = gems();
      await walk(server, player, { wx: pen.wx, wy: pen.wy - 62 });
      for (let i = 0; i < 24 && quest(resumed).progress === 2; i++) await wait(server, 15);
      expect(quest(resumed).progress).toBe(3);
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      nest(resumed);
      setBodyPose(player, beside(giver));
      expect(await request(resumed, "quest-accept", id)).toBeDefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 45);
      expect(quest(reopened).progress).toBe(3);
      nest(reopened);
      const gems = gemsNear(reopened.server, pen);
      const before = gems();
      await wait(reopened.server, 45);
      expect(gems()).toBe(before);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);

  it("supplies one durable quest hen when an older world has lost one of the pen's birds", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { farms, world } = (createGenerator(setup.generation).terrain as NaturalStrategy).nature;
    const farm = required(farms.owner(0, 0, "south"));
    const plan = required(hensOutQuest(farm, world));
    const [missing, ...others] = required(plan.followers);
    const lost = required(missing);
    const replacementId = `${lost.featureId}:quest-replacement`;
    const store = setup.createStore(setup.meta.id);
    const scope = actorScope(lost.returnTo);
    await setup.server.destroy();
    await store.open();
    try {
      await store.save([
        {
          collection: "features",
          key: lost.featureId,
          scope,
          value: { id: lost.featureId, scope, deleted: true, actor: true },
        },
      ]);
    } finally {
      await store.close();
    }
    const check = (game: typeof setup) => {
      const { server } = game;
      const replacement = required(featured(server, replacementId));
      expect(featured(server, lost.featureId)).toBeUndefined();
      const originalIds = others.map((hen) => required(featured(server, hen.featureId)).id);
      const quest = required(game.quest(plan.id, "hens-out"));
      expect(quest.followers?.map((follower) => follower.id)).toEqual([
        replacement.id,
        ...originalIds,
      ]);
      expect(replacement.fauna?.habitatBounds).toEqual(lost.searchYard);
      return replacement;
    };
    const loaded = await openWorld(seed, setup);
    try {
      await loaded.server.loadWorld(loaded.meta.id, {
        x: plan.giver.wx / 16 - 1,
        y: plan.giver.wy / 16 + 2,
        generation: loaded.generation,
      });
      await wait(loaded.server, 75);
      expect(check(loaded).persistentId).toBe(replacementId);
    } finally {
      await loaded.server.destroy();
    }
    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 45);
      check(reopened);
      expect(
        reopened.server.entityManager.entities.filter(
          (actor) => actor.persistentId === replacementId,
        ),
      ).toHaveLength(1);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("The right flower", () => {
  it("lets a guest retry and pick, then saves the potted match after the host gives it", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { nature } = createGenerator(setup.generation).terrain as NaturalStrategy;
    const plan = required(rightFlowerQuest(required(nature.outings.owner(-2, -3)), seed));
    const { id, giver } = plan;
    const options = required(stepOf(plan, 0).match?.options);
    const wrong = required(options.find(({ item }) => item !== plan.picture));
    const right = required(options.find(({ item }) => item === plan.picture));
    const pot = required(stepOf(plan, 1).result);
    const quest = (game: typeof setup) => required(game.quest(id, "right-flower"));
    const camera = {
      x: giver.wx - 70,
      y: giver.wy,
      zoom: 1,
      viewportWidth: 800,
      viewportHeight: 600,
    };
    const drawn = (game: typeof setup) => collectQuestThings(camera, [quest(game)]);

    try {
      const { server, transport } = setup;
      await server.loadWorld(setup.meta.id, {
        x: giver.wx / 16 - 1,
        y: giver.wy / 16 + 2,
        generation: setup.generation,
      });
      await wait(server, 90);
      const host = server.getLocalSession();
      expect(drawn(setup).map(({ item }) => item)).toEqual(options.map(({ item }) => item));
      expect(questChoice(host.player, server.entityManager.entities, [quest(setup)])).toMatchObject(
        {
          label: "Help",
          picture: { item: right.item, mark: "?" },
          status: plan.offer,
        },
      );
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, right.at);
      expect(await request(setup, "quest-accept", id, 1)).toBeDefined();
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      expect(quest(setup).progress).toBe(0);

      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined(); // Too early to give.
      expect(quest(setup).progress).toBe(1); // Standing at the match never picks it.
      setBodyPose(guest.player, wrong.at);
      expect(
        questChoice(guest.player, server.entityManager.entities, [quest(setup)]),
      ).toMatchObject({
        label: "Pick",
        picture: { item: wrong.item, mark: "heart" },
      });
      expect(await request(setup, "quest-step", id, 1)).toBeUndefined();
      const first = required(quest(setup).matchMiss);
      expect(first.option).toBe(options.indexOf(wrong));
      expect(await request(setup, "quest-step", id, 1)).toBeUndefined();
      expect(quest(setup).matchMiss?.revision).toBeGreaterThan(first.revision);
      expect(quest(setup)).toMatchObject({ progress: 1 });
      expect(questCarried(quest(setup))).toBeUndefined();
      expect(gemsNear(server, giver)()).toBe(0);
      expect(drawn(setup)).toHaveLength(3);
      const wobbling = collectQuestThings(camera, [quest(setup)], () => 0.25);
      expect(wobbling.filter(({ wobble }) => wobble !== undefined)).toEqual([
        expect.objectContaining({ item: wrong.item, wobble: 0.25 }),
      ]);

      setBodyPose(guest.player, right.at);
      expect(await request(setup, "quest-step", id, 1)).toBeUndefined();
      expect(quest(setup)).toMatchObject({ progress: 2, holderId: guest.player.id });
      expect(quest(setup).matchMiss).toBeUndefined();
      expect(questCarried(quest(setup))).toBe(right.item);
      expect(drawn(setup)).toEqual(
        options
          .filter((option) => option !== right)
          .map(({ item }) => expect.objectContaining({ item, hideRing: true })),
      );
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server } = resumed;
      await wait(server, 30);
      expect(quest(resumed).progress).toBe(2);
      expect(quest(resumed).matchMiss).toBeUndefined();
      expect(questCarried(quest(resumed))).toBe(right.item);
      const host = server.getLocalSession();
      expect(
        questChoice(host.player, server.entityManager.entities, [quest(resumed)]),
      ).toMatchObject({
        label: "Give",
        picture: { item: right.item, mark: "heart" },
      });
      const gems = gemsNear(server, giver);
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      expect(await request(resumed, "quest-accept", id)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(quest(resumed).progress).toBe(3);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      expect(quest(reopened).progress).toBe(3);
      expect(quest(reopened).steps[1]?.result).toEqual(pot);
      expect(drawn(reopened)).toContainEqual(
        expect.objectContaining({ item: pot.item, done: true }),
      );
      expect(questCarried(quest(reopened))).toBeUndefined();
      const gems = gemsNear(reopened.server, giver);
      const before = gems();
      expect(await request(reopened, "quest-step", id)).toBeDefined();
      expect(gems()).toBe(before);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Ball on the water", () => {
  it("shares a dry-shore pickup, saves the carried ball, then leaves it on the sand", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { nature } = createGenerator(setup.generation).terrain as NaturalStrategy;
    const plan = required(lakeBallQuest(required(nature.lake(2, -1)), nature));
    const { id, giver } = plan;
    const shore = required(stepOf(plan, 0).trail.at(-1));
    const rest = required(stepOf(plan, 1).result?.at);
    const quest = (game: typeof setup) => required(game.quest(id, "lake-ball"));
    const camera = { x: giver.wx, y: giver.wy, zoom: 0.5, viewportWidth: 800, viewportHeight: 600 };
    const drawn = (game: typeof setup) => collectQuestThings(camera, [quest(game)]);

    try {
      const { server, transport } = setup;
      await server.loadWorld(setup.meta.id, {
        x: giver.wx / 16 - 1,
        y: giver.wy / 16 + 2,
        generation: setup.generation,
      });
      await wait(server, 90);
      const host = server.getLocalSession();
      expect(drawn(setup)).toEqual([expect.objectContaining({ item: "beach-ball", done: false })]);
      expect(questChoice(host.player, server.entityManager.entities, [quest(setup)])).toMatchObject(
        {
          label: "Help",
          picture: { item: "beach-ball", mark: "?" },
          status: "My ball floated away!",
        },
      );
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, shore);
      expect(await request(setup, "quest-accept", id, 1)).toBeDefined();
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
      expect(quest(setup).progress).toBe(0);
      const away = { wx: shore.wx, wy: shore.wy - 36 };
      setBodyPose(guest.player, away);
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(quest(setup).progress).toBe(1);
      expect(
        collectQuestMarkers(
          { ...camera, y: camera.y - 800 },
          [quest(setup)],
          server.entityManager.entities,
          { wx: camera.x, wy: camera.y - 800 },
          1,
        ),
      ).toContainEqual(expect.objectContaining({ picture: "beach-ball", offscreen: true }));

      await walk(server, guest.player, shore);
      await wait(server, 16);
      expect(isEntityOnWater(server.world, guest.player)).toBe(false);
      expect(quest(setup)).toMatchObject({ progress: 2, holderId: guest.player.id });
      expect(questCarried(quest(setup))).toBe("beach-ball");
      expect(drawn(setup)).toEqual([]);
      expect(await request(setup, "quest-step", id, 1)).toBeDefined();
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server } = resumed;
      await wait(server, 30);
      const host = server.getLocalSession();
      expect(questCarried(quest(resumed))).toBe("beach-ball");
      expect(
        questChoice(host.player, server.entityManager.entities, [quest(resumed)]),
      ).toMatchObject({ label: "Give", picture: { item: "beach-ball", mark: "heart" } });
      const gems = gemsNear(server, giver);
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      expect(await request(resumed, "quest-accept", id)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      expect(quest(resumed)).toMatchObject({ progress: 3 });
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      expect(quest(reopened)).toMatchObject({ progress: 3 });
      expect(quest(reopened).steps[1]?.result?.at).toEqual(rest);
      expect(drawn(reopened)).toEqual([
        expect.objectContaining({ item: "beach-ball", done: true }),
      ]);
      expect(questCarried(quest(reopened))).toBeUndefined();
      expect(await request(reopened, "quest-step", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Buried treasure", () => {
  it("shares ordered digs and saves the finds and ten-gem chest at the last spot", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { nature } = createGenerator(setup.generation).terrain as NaturalStrategy;
    const beach = lakeBeach(required(nature.lake(2, -1)), seed);
    const { id, giver, steps } = required(buriedTreasureQuest(beach, seed));
    const marks = required(steps[0]?.things);
    const last = required(marks[0]);
    const first = required(marks[1]);
    const second = required(marks[2]);
    const quest = (game: typeof setup) => required(game.quest(id, "buried-treasure"));
    const drawings = (game: typeof setup) =>
      collectQuestThings(
        { x: giver.wx, y: giver.wy, zoom: 0.5, viewportWidth: 800, viewportHeight: 600 },
        [quest(game)],
      ).map(({ item }) => item);
    const holdStick = (session: ReturnType<GameServer["getLocalSession"]>) => {
      const inventory = required(session.gameplaySession.inventory);
      const selected = inventory.slots.findIndex((slot) => slot?.item === STICK);
      expect(selected).toBeGreaterThanOrEqual(0);
      session.gameplaySession.inventory = { ...inventory, selected };
    };

    try {
      const { server } = setup;
      await server.loadWorld(setup.meta.id, {
        x: giver.wx / 16 - 1,
        y: giver.wy / 16 + 2,
        generation: setup.generation,
      });
      await wait(server, 90);
      const host = server.getLocalSession();
      const prompt = () =>
        questChoice(
          host.player,
          server.entityManager.entities,
          [quest(setup)],
          host.gameplaySession.inventory,
        );
      expect(drawings(setup)).toEqual(["sand-x", "sand-x", "sand-x"]);
      expect(prompt()).toMatchObject({
        label: "Help",
        picture: { item: "treasure-map", mark: "?" },
        status: "I found a treasure map!",
      });
      const arrival = { ...host.player.position };
      setBodyPose(host.player, first);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      setBodyPose(host.player, arrival);
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      setBodyPose(host.player, first);
      expect(prompt()).toMatchObject({ request: null, label: "Hold the stick!" });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(quest(setup)).toMatchObject({ progress: 1 });
      expect(quest(setup).got).toBeUndefined();

      holdStick(host);
      expect(prompt()).toMatchObject({
        label: "Dig",
        picture: { item: "sand-x", mark: "heart" },
        use: true,
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(quest(setup)).toMatchObject({ progress: 1, got: 2, thingOrder: { 1: [1] } });
      expect(drawings(setup)).toEqual(["sand-x", "dug-shell", "sand-x"]);
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      await wait(server, 30);
      expect(quest(resumed)).toMatchObject({ progress: 1, got: 2, thingOrder: { 1: [1] } });
      expect(drawings(resumed)).toEqual(["sand-x", "dug-shell", "sand-x"]);
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      holdStick(guest);
      setBodyPose(guest.player, second);
      transport.clientSend("local", {
        type: "seat",
        seat: 1,
        message: { type: "use-item", dirX: 1, dirY: 0, force: 0 },
      });
      await wait(server, 16);
      expect(quest(resumed)).toMatchObject({ progress: 1, got: 6, thingOrder: { 1: [1, 2] } });
      expect(drawings(resumed)).toEqual(["sand-x", "dug-shell", "dug-bottle"]);

      setBodyPose(guest.player, last);
      const gems = () => gemsNear(server, last)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      expect(gems() - before).toBe(10);
      expect(quest(resumed)).toMatchObject({ progress: 2, thingOrder: { 1: [1, 2, 0] } });
      expect(drawings(resumed)).toEqual(["dug-chest", "dug-shell", "dug-bottle"]);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      expect(quest(reopened)).toMatchObject({ progress: 2, thingOrder: { 1: [1, 2, 0] } });
      expect(drawings(reopened)).toEqual(["dug-chest", "dug-shell", "dug-bottle"]);
      expect(await request(reopened, "quest-step", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Campfire", () => {
  it("discovers the outing, shares the sticks and restores the fire after reopening", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { nature } = createGenerator(setup.generation).terrain as NaturalStrategy;
    const camp = required(nature.outings.owner(0, 0));
    const plan = required(campfireQuest(camp, seed));
    const { id, giver } = plan;
    const fire = questSpotAt(plan, stepOf(plan, 1));
    const sticks = required(stepOf(plan, 0).things);
    const west = required(sticks[0]),
      north = required(sticks[1]),
      east = required(sticks[2]);
    const atFire = { wx: fire.wx, wy: fire.wy - 25 };
    const quest = (game: Awaited<ReturnType<typeof openWorld>>) =>
      required(game.quest(id, "campfire"));
    const things = (view: QuestView) =>
      collectQuestThings(
        { x: fire.wx, y: fire.wy, zoom: 0.5, viewportWidth: 800, viewportHeight: 600 },
        [view],
      );
    try {
      const { server } = setup;
      await wait(server, 30);
      expect(setup.quest(id, "campfire")).toBeUndefined();
      await server.loadWorld(setup.meta.id, {
        x: giver.wx / 16 - 1,
        y: giver.wy / 16 + 2,
        generation: setup.generation,
      });
      await wait(server, 90);
      const player = server.getLocalSession().player;
      expect(quest(setup)).toMatchObject({
        progress: 0,
        giverId: required(featured(server, giver.featureId)).id,
      });
      expect(things(quest(setup)).map(({ item }) => item)).toEqual([
        "firewood",
        "firewood",
        "firewood",
        "fire-circle",
      ]);
      expect(things(quest(setup)).at(-1)).toMatchObject({ done: false, hideRing: true });

      setBodyPose(player, west);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(quest(setup)).toMatchObject({ progress: 0 });
      expect(quest(setup).got).toBeUndefined();

      setBodyPose(player, { wx: giver.wx, wy: giver.wy + 24 });
      await wait(server, 16);
      expect(questChoice(player, server.entityManager.entities, [quest(setup)])).toMatchObject({
        label: "Help",
        picture: { item: "lit-fire-circle", mark: "?" },
        status: "Help me make a campfire!",
      });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      setBodyPose(player, atFire);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      await walk(server, player, west);
      expect(quest(setup)).toMatchObject({ progress: 1, got: 1 });
      expect(things(quest(setup)).map(({ item }) => item)).toEqual([
        "firewood",
        "firewood",
        "fire-circle",
      ]);
    } finally {
      await setup.server.destroy();
    }

    // A visited camp may still have the previous generator's always-lit fire in storage.
    const legacy = createCampfire(fire.wx, fire.wy);
    const oldId = `${camp.id}:fire`;
    legacy.proceduralId = oldId;
    legacy.persistentId = oldId;
    const store = setup.createStore(setup.meta.id);
    await store.open();
    try {
      await store.save([
        { collection: "entities", key: oldId, scope: actorScope(fire), value: encodeActor(legacy) },
      ]);
    } finally {
      await store.close();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const host = server.getLocalSession().player;
      await wait(server, 30);
      expect(featured(server, oldId)).toBeUndefined();
      expect(quest(resumed)).toMatchObject({ progress: 1, got: 1 });
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, east);
      await wait(server, 16);
      expect(quest(resumed)).toMatchObject({ progress: 1, got: 5, holderId: guest.player.id });
      setBodyPose(guest.player, north);
      await wait(server, 16);
      expect(quest(resumed)).toMatchObject({ progress: 2, holderId: guest.player.id });
      expect(questCarried(quest(resumed))).toBe("firewood");
      expect(things(quest(resumed))).toEqual([
        expect.objectContaining({ item: "fire-circle", hideRing: false }),
      ]);
      expect(questNightLights([quest(resumed)])).toEqual([]);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();

      // The other player can light the fire despite the guest carrying the sticks.
      setBodyPose(host, atFire);
      expect(questChoice(host, server.entityManager.entities, [quest(resumed)])).toMatchObject({
        label: "Light",
        picture: { item: "firewood", mark: "heart" },
      });
      const gems = gemsNear(server, fire);
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      setBodyPose(guest.player, atFire);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      expect(gems() + guest.gameplaySession.gemsCollected - before).toBe(QUEST_REWARD_GEMS);
      expect(quest(resumed).progress).toBe(3);
      expect(things(quest(resumed))).toEqual([
        expect.objectContaining({ item: "lit-fire-circle", done: true }),
      ]);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      expect(quest(reopened).progress).toBe(3);
      expect(questNightLights([quest(reopened)])).toEqual([{ ...fire, radius: 100 }]);
      expect(things(quest(reopened))).toEqual([
        expect.objectContaining({ item: "lit-fire-circle", done: true }),
      ]);
      expect(featured(reopened.server, oldId)).toBeUndefined();
      expect(await request(reopened, "quest-step", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Forgotten suitcase", () => {
  it.each([2026, 42])("seed %i: a new world starts within sight of the offer", async (seed) => {
    const setup = await openWorld(seed);
    try {
      await wait(setup.server, 30);
      const offered = required(setup.quest(undefined, "suitcase"));
      const player = setup.server.getLocalSession().player;
      expect(offered.progress).toBe(0);
      expect(offered.giverId).toBeDefined();
      expect(gap(player.position, offered.giver)).toBeLessThan(110);
    } finally {
      await setup.server.destroy();
    }
  });

  it("stays shared and carried between stations, restores away from the giver and pays once", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    let plan: QuestPlan;
    let mid: PositionComponent;
    const beside = ({ wx, wy }: PositionComponent) => ({ wx, wy: wy + 23 });
    const camera = ({ wx, wy }: PositionComponent) => ({
      x: wx,
      y: wy,
      zoom: 1,
      viewportWidth: 800,
      viewportHeight: 600,
    });
    try {
      const { server } = setup;
      await wait(server, 30);
      const offered = required(setup.quest(undefined, "suitcase"));
      plan = planOf(seed, offered);
      const { id, giver } = plan;
      const traveller = personOf(plan, 0);
      const player = server.getLocalSession().player;
      setBodyPose(player, beside(giver));
      await wait(server, 16);
      expect(questChoice(player, server.entityManager.entities, [offered])).toMatchObject({
        label: "Help",
        picture: { item: "suitcase", mark: "?" },
      });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const carrying = required(setup.quest(id, "suitcase"));
      expect(carrying).toMatchObject({ progress: 1, holderId: player.id });
      expect(questCarried(carrying)).toBe("suitcase");
      expect(questTrails([carrying])).toEqual([{ dot: true, points: stepOf(plan, 0).trail }]);
      expect(collectQuestMarkers(camera(giver), [carrying], [], giver, 1)).toEqual([
        expect.objectContaining({ offscreen: true, glyph: "?", picture: "train", x: 750 }),
      ]);
      expect(carrying.steps[0]?.actorId).toBeUndefined();

      const railways = new RailwayPlanner(regionalWorld(seed));
      const at = { x: giver.wx / 16, y: giver.wy / 16 };
      const line = required(
        railways
          .query({ minX: at.x, maxX: at.x, minY: at.y, maxY: at.y })
          .find((line) => `quest:suitcase:${line.id}` === id),
      );
      const [first, last] = line.path.stops;
      const { x, y } = railAlignment(line.path).sample(
        (required(first).distance + required(last).distance) / 2,
      );
      await server.loadWorld(setup.meta.id, {
        x: x / 16,
        y: y / 16 - 4,
        generation: setup.generation,
      });
      await wait(server, 30);
      mid = { ...server.getLocalSession().player.position };
      expect(gap(mid, giver)).toBeGreaterThan(2400);
      expect(gap(mid, traveller)).toBeGreaterThan(2400);
      const between = required(setup.quest(id, "suitcase"));
      expect(between.giverId).toBeUndefined();
      expect(questCarried(between)).toBe("suitcase");
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    const { id, giver } = plan;
    const traveller = personOf(plan, 0);
    const arrival = beside(traveller);
    try {
      const { server, transport } = resumed;
      const quest = () => required(resumed.quest(id, "suitcase"));
      await wait(server, 30);
      const player = server.getLocalSession().player;
      expect(gap(player.position, mid)).toBeLessThan(32);
      expect(featured(server, giver.featureId)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, holderId: player.id });
      expect(questCarried(quest())).toBe("suitcase");
      expect(quest().giverId).toBeUndefined();
      await server.loadWorld(resumed.meta.id, {
        x: arrival.wx / 16,
        y: arrival.wy / 16,
        generation: resumed.generation,
      });
      await wait(server, 30);
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      const host = server.getLocalSession().player;
      setBodyPose(host, { wx: arrival.wx + 64, wy: arrival.wy });
      setBodyPose(guest.player, arrival);
      await wait(server, 30);
      expect(featured(server, giver.featureId)).toBeUndefined();
      expect(quest()).toMatchObject({
        progress: 1,
        holderId: host.id,
        steps: [
          expect.objectContaining({ actorId: required(featured(server, traveller.featureId)).id }),
        ],
      });
      expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Give",
        picture: { item: "suitcase", mark: "heart" },
      });
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      const near = gemsNear(server, traveller);
      const gems = () => near() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      expect(quest().progress).toBe(2);
      expect(questCarried(quest())).toBeUndefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      const { server } = reopened;
      await wait(server, 30);
      const saved = required(reopened.quest(id, "suitcase"));
      expect(saved.progress).toBe(2);
      expect(saved.giverId).toBeUndefined();
      const body = required(featured(server, traveller.featureId));
      expect(collectWorldQuestHeld([saved], [body], 1)).toEqual([
        expect.objectContaining({ item: "suitcase" }),
      ]);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Mail round", () => {
  it("posts out of order with a guest and delivers an ordinary parcel to a new box", async () => {
    const seed = 23;
    const setup = await openWorld(seed);
    let id: string;
    let stops: readonly PositionComponent[];
    let approaches: PositionComponent[];
    let postedBox: string;
    const beside = ({ wx, wy }: PositionComponent) => ({ wx, wy: wy + 24 });
    const flags = (quest: QuestView) =>
      collectWorldQuestThings([quest]).map(({ wx, wy, item, fixture, done }) => ({
        wx,
        wy,
        item,
        fixture,
        done,
      }));
    const raisedFlags = (...indices: number[]) =>
      indices.map((index) => ({
        ...required(stops[index]),
        item: "mailbox-flag",
        fixture: true,
        done: true,
      }));
    try {
      const { server, transport } = setup;
      await wait(server, 90);
      const offered = required(setup.quest(undefined, "mail-round"));
      id = offered.id;
      const plan = planOf(seed, offered);
      const post = stepOf(plan, 0);
      stops = required(post.things);
      approaches = required(post.thingTrails).map((trails) => required(trails[0]?.at(-1)));
      const [first, , third] = approaches;
      await server.loadWorld(setup.meta.id, {
        x: plan.giver.wx / 16 - 1,
        y: plan.giver.wy / 16 + 2,
        generation: setup.generation,
      });
      await wait(server, 30);
      const host = server.getLocalSession();
      const player = host.player;
      const quest = () => required(setup.quest(id, "mail-round"));
      const parcel = async (action: PostalAction, propId: number) => {
        const requestId = nextRequest++;
        transport.clientSend("local", { type: "farm-action", action, propId, requestId });
        await wait(server, 16);
        expect(
          transport
            .messagesOfType("local", "request-error")
            .find((reply) => reply.requestId === requestId),
        ).toBeUndefined();
      };
      const inventory = () => host.gameplaySession.inventory ?? EMPTY_INVENTORY;
      expect(flags(quest())).toEqual([]);
      setBodyPose(player, required(first));
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(quest().progress).toBe(0);

      setBodyPose(player, beside(plan.giver));
      await wait(server, 30);
      expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Help",
        picture: { item: "letters", mark: "?" },
        status: "Help me post the letters!",
      });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(questCarried(quest())).toBe("letters");
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const dispatch = required(
        server.propManager.props.find(
          (prop) => prop.type === "prop-civic-dispatch" && gap(prop.position, plan.giver) < 256,
        ),
      );
      setBodyPose(player, beside(dispatch.position));
      await parcel("collect-parcel", dispatch.id);
      expect(itemCount(inventory(), PARCEL)).toBe(1);

      const at = required(third);
      server.teleport(host, at.wx, at.wy);
      await server.settle();
      await wait(server, 30);
      expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Post",
        picture: { item: "letters", mark: "heart" },
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(quest()).toMatchObject({ progress: 1, got: 4 });
      expect(flags(quest())).toEqual(raisedFlags(2));
      expect(itemCount(inventory(), PARCEL)).toBe(1);
      expect(questChoice(player, server.entityManager.entities, [quest()])).toBeUndefined();
      const postal = postalChoice(player, server.propManager.props, inventory())?.request;
      expect(postal).toMatchObject({ action: "deliver-parcel" });
      if (!postal || !("propId" in postal)) throw new Error("No parcel delivery at the mailbox");
      postedBox = required(
        server.propManager.props.find((prop) => prop.id === postal.propId)?.proceduralId,
      );
      expect(postedBox).toMatch(`${id}:box:`);
      const gems = host.gameplaySession.gemsCollected;
      await parcel("deliver-parcel", postal.propId);
      expect(itemCount(inventory(), PARCEL)).toBe(0);
      expect(host.gameplaySession.gemsCollected).toBe(gems + 1);
      expect(quest()).toMatchObject({ progress: 1, got: 4 });
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const host = server.getLocalSession();
      const quest = () => required(resumed.quest(id, "mail-round"));
      const [first, second] = approaches;
      await wait(server, 30);
      expect(quest()).toMatchObject({ progress: 1, got: 4, holderId: host.player.id });
      expect(questCarried(quest())).toBe("letters");
      expect(flags(quest())).toEqual(raisedFlags(2));
      expect(
        server.propManager.props.find((prop) => prop.proceduralId === postedBox)?.position,
      ).toEqual(stops[2]);
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, required(first));
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, got: 5 });
      expect(flags(quest())).toEqual(raisedFlags(0, 2));
      setBodyPose(host.player, required(second));
      const gems = gemsNear(server, required(stops[1]));
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      expect(quest().progress).toBe(2);
      expect(questCarried(quest())).toBeUndefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      const saved = required(reopened.quest(id, "mail-round"));
      expect(saved.progress).toBe(2);
      expect(flags(saved)).toEqual(raisedFlags(0, 1, 2));
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("the lost-pet quest of the town a new world starts in", () => {
  // Seeds 1 and 42 start beside a lost cat, seed 7 beside a lost dog.
  it.each([1, 42, 7])(
    "seed %i: is offered, accepted, walked home, rewarded once and saved with the world",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let plan: QuestPlan;
      try {
        await wait(server, 90);
        // Standing where the world begins, the quest is already on offer, close
        // enough to point itself out from the screen edge.
        const offered = setup.quest();
        if (!offered) throw new Error("No quest is offered near the start");
        expect(offered.progress).toBe(0);
        expect(gap(offered.giver, server.getLocalSession().player.position)).toBeLessThan(3200);
        plan = planOf(seed, offered);
        const lost = plan.pet;
        if (!lost) throw new Error("A lost-pet quest has a pet");
        const { trail } = stepOf(plan, 0);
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
        expect(quest()).toMatchObject({ id: plan.id, progress: 0, giverId: giver.id });

        // Out of reach nothing is accepted; beside the neighbour it is, once.
        setBodyPose(player, { wx: giver.position.wx - 120, wy: giver.position.wy + 12 });
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(0);
        setBodyPose(player, { wx: giver.position.wx - 14, wy: giver.position.wy + 12 });
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(0);
        await request(setup, "quest-accept", plan.id);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(1);
        // The pet is not beside the neighbour to be called, and nothing is carried.
        await request(setup, "quest-step", plan.id);
        expect(quest()).toMatchObject({ progress: 1 });
        expect(quest()?.holderId).toBeUndefined();
        // The neighbour stays where they are.
        expect(gap(giver.position, plan.giver)).toBeLessThan(6);

        // The dog only comes once it has been found.
        for (const point of trail.slice(1, -1)) await walk(server, player, point, 128);
        await wait(server, 30);
        const pet = featured(server, lost.featureId);
        if (!pet) throw new Error("The park dog must be resident at the end of the trail");
        expect(quest()?.pet).toMatchObject({ id: pet.id, type: pet.type });
        expect(quest()?.steps[0]).toMatchObject({ do: "call", spot: "pet", actorId: pet.id });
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
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(2);
        // The walk home has no button.
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(2);

        // It follows the walk home along the trail, and the quest finishes on arrival.
        // The reward lands beside the neighbour; a player standing there collects some at once.
        const gems = gemsNear(server, plan.giver);
        const before = gems();
        let furthest = 0;
        for (const point of [...trail].reverse().slice(1)) {
          await walk(server, player, point, 64, () => {
            furthest = Math.max(furthest, gap(player.position, pet.position));
          });
        }
        await wait(server, 240);
        // It keeps up the whole way: never left waiting behind a lamp post, a corner
        // or (seed 42) a neighbour strolling the same way along the sidewalk.
        expect(furthest).toBeLessThan(120);
        expect(quest()?.progress).toBe(3);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        expect(pet.fauna?.habitatBounds).toEqual(lost.yard);
        // Finished for good: nothing can be accepted again.
        await request(setup, "quest-accept", plan.id);
        await request(setup, "quest-step", plan.id);
        await request(setup, "quest-cancel", plan.id);
        expect(quest()?.progress).toBe(3);
      } finally {
        await server.destroy();
      }

      // The same world, opened again: still done, with the dog living at home.
      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        expect(again.quest(plan.id)?.progress).toBe(3);
        const pet = featured(again.server, plan.pet?.featureId ?? "");
        expect(pet?.fauna?.habitatBounds).toEqual(plan.pet?.yard);
        expect(gap(pet?.position ?? { wx: 0, wy: 0 }, plan.giver)).toBeLessThan(200);
      } finally {
        await again.server.destroy();
      }
    },
    120_000,
  );
});

it("lets a co-op player give up a partially completed quest and start it fresh after reload", async () => {
  const seed = 42;
  const setup = await openWorld(seed);
  const { server, transport } = setup;
  const kind = "collect";
  let plan: QuestPlan;
  try {
    await wait(server, 90);
    plan = planOf(seed, required(setup.quest(undefined, kind)));
    const { id, giver } = plan;
    await server.loadWorld(setup.meta.id, {
      x: giver.wx / 16 - 1,
      y: giver.wy / 16 + 2,
      generation: setup.generation,
    });
    await wait(server, 30);
    const player = server.getLocalSession().player;
    setBodyPose(player, { wx: giver.wx - 14, wy: giver.wy + 12 });
    expect(await request(setup, "quest-accept", id)).toBeUndefined();
    const thing = required(stepOf(plan, 0).things?.[0]);
    await walk(server, player, thing, 96);
    await wait(server, 20);
    expect(setup.quest(id, kind)).toMatchObject({ progress: 1, got: 1 });

    transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
    await server.settle();
    const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
    setBodyPose(guest.player, { wx: giver.wx - 128, wy: giver.wy });
    const gems = gemsNear(server, giver);
    const before = gems();
    expect(await request(setup, "quest-cancel", id, 1)).toBeUndefined();
    expect(await request(setup, "quest-cancel", id)).toBeUndefined();
    expect(setup.quest(id, kind)).toMatchObject({ progress: 0 });
    expect(setup.quest(id, kind)?.got).toBeUndefined();
    expect(gems()).toBe(before);
  } finally {
    await server.destroy();
  }

  const reopened = await openWorld(seed, setup);
  try {
    await wait(reopened.server, 30);
    expect(reopened.quest(plan.id, kind)).toMatchObject({ progress: 0 });
    setBodyPose(reopened.server.getLocalSession().player, {
      wx: plan.giver.wx - 14,
      wy: plan.giver.wy + 12,
    });
    expect(await request(reopened, "quest-accept", plan.id)).toBeUndefined();
    expect(reopened.quest(plan.id, kind)?.got).toBeUndefined();
    expect(reopened.quest(plan.id, kind)?.progress).toBe(1);
  } finally {
    await reopened.server.destroy();
  }
}, 120_000);

describe("the delivery of the town a new world starts in", () => {
  it.each([1, 42])(
    "seed %i: is offered, carried to the friend, rewarded once and saved with the world",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let plan: QuestPlan;
      try {
        await wait(server, 90);
        const offered = setup.quest(undefined, "delivery");
        if (!offered) throw new Error("No delivery is offered near the start");
        expect(offered.progress).toBe(0);
        expect(gap(offered.giver, server.getLocalSession().player.position)).toBeLessThan(3200);
        plan = planOf(seed, offered);
        const recipient = personOf(plan, 0);
        const quest = () => setup.quest(plan.id, "delivery");
        const giverVoice = fnv1a32(plan.giver.featureId);
        const thanksVoice = fnv1a32(recipient.featureId);
        expect(offered).toMatchObject({ giverVoice, thanksVoice });
        expect(offered.steps[0]?.voice).toBe(giverVoice);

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
        expect(quest()).toMatchObject({ progress: 0, giverId: giver.id, handed: plan.handed });

        // The friend takes nothing before the present is in hand.
        await walk(server, player, { wx: recipient.wx - 14, wy: recipient.wy + 12 }, 512);
        await wait(server, 30);
        const friend = featured(server, recipient.featureId);
        if (!friend) throw new Error("The friend must be resident");
        expect(quest()?.steps[0]).toMatchObject({ do: "give", actorId: friend.id });
        await request(setup, "quest-step", plan.id);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(0);

        await walk(server, player, { wx: giver.position.wx - 14, wy: giver.position.wy + 12 }, 512);
        await request(setup, "quest-accept", plan.id);
        // In hand from the start, and seen in the hands of whoever accepted.
        expect(quest()).toMatchObject({ progress: 1, holderId: player.id });
        // Giving needs the friend, in reach.
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(1);

        // Along the trail to the friend, who has waited in place; the reward lands beside them.
        const gems = gemsNear(server, recipient);
        for (const point of stepOf(plan, 0).trail.slice(1, -1))
          await walk(server, player, point, 128);
        await wait(server, 30);
        expect(gap(friend.position, recipient)).toBeLessThan(6);
        setBodyPose(player, { wx: friend.position.wx - 14, wy: friend.position.wy + 12 });
        const before = gems();
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(2);
        expect(quest()?.holderId).toBeUndefined();
        await wait(server, 60);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        // Finished for good: nothing more to give or accept.
        await request(setup, "quest-step", plan.id);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(2);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        // The town's other quest is untouched.
        expect(setup.quest(plan.id.replace("delivery", "lost-pet"))?.progress).toBe(0);
      } finally {
        await server.destroy();
      }

      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        expect(again.quest(plan.id, "delivery")).toMatchObject({
          progress: 2,
          giverVoice: fnv1a32(plan.giver.featureId),
          thanksVoice: fnv1a32(personOf(plan, 0).featureId),
        });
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
      let plan: QuestPlan;
      try {
        await wait(server, 90);
        const offered = setup.quest(undefined, "fetch");
        if (!offered) throw new Error("Nothing to fetch is offered near the start");
        expect(offered.progress).toBe(0);
        plan = planOf(seed, offered);
        expect(offered.steps[0]?.item).toBe(plan.picture);
        const { trail } = stepOf(plan, 0);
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
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(0);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(1);
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(1);
        expect(quest()?.holderId).toBeUndefined();

        // Along the trail to the keeper at the shop's door, who hands it over once.
        for (const point of trail.slice(1, -1)) await walk(server, player, point, 128);
        await wait(server, 30);
        const keeper = featured(server, personOf(plan, 0).featureId);
        if (!keeper) throw new Error("The keeper must be resident");
        expect(quest()?.steps[0]).toMatchObject({ do: "take", actorId: keeper.id });
        expect(gap(keeper.position, personOf(plan, 0))).toBeLessThan(6);
        beside(keeper);
        await request(setup, "quest-step", plan.id);
        expect(quest()).toMatchObject({ progress: 2, holderId: player.id });
        // The keeper is not whom it is given to.
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(2);

        // Back the same way; the reward lands beside the neighbour who asked.
        const gems = gemsNear(server, plan.giver);
        for (const point of [...trail].reverse().slice(1, -1))
          await walk(server, player, point, 128);
        await wait(server, 30);
        beside(giver);
        const before = gems();
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(3);
        await wait(server, 60);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        await request(setup, "quest-step", plan.id);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(3);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      } finally {
        await server.destroy();
      }

      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        expect(again.quest(plan.id, "fetch")?.progress).toBe(3);
      } finally {
        await again.server.destroy();
      }
    },
    120_000,
  );
});

describe("the cat in a tree of the town a new world starts in", () => {
  // Seeds 7 and 4 start in towns whose lost pet is the dog, so the park's cat is free.
  it.each([7, 4])(
    "seed %i: the cat waits in the oak, a ladder is fetched and used, and it climbs down",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let plan: QuestPlan;
      try {
        await wait(server, 90);
        const offered = setup.quest(undefined, "tree-rescue");
        if (!offered) throw new Error("No cat in a tree is offered near the start");
        expect(offered).toMatchObject({ progress: 0, offer: "My cat is stuck!" });
        plan = planOf(seed, offered);
        const stuck = plan.pet,
          tree = stuck?.tree;
        if (!stuck || !tree) throw new Error("A tree rescue has a pet and its tree");
        const { trail } = stepOf(plan, 0);
        const quest = () => setup.quest(plan.id, "tree-rescue");

        // The Map's travel: beside the owner, under the tree.
        await server.loadWorld(setup.meta.id, {
          x: plan.giver.wx / 16 - 1,
          y: plan.giver.wy / 16 + 2,
          generation: setup.generation,
        });
        const player = server.getLocalSession().player;
        await wait(server, 120);
        const giver = featured(server, plan.giver.featureId);
        const cat = featured(server, stuck.featureId);
        if (!giver || !cat) throw new Error("The owner and the cat must be resident");
        expect(gap(giver.position, plan.giver)).toBeLessThan(6);

        // Before anyone has helped, the cat is already up in the crown, and stays.
        const crown = () => ({
          over: gap(cat.position, tree),
          up: (cat.wz ?? 0) - (player.wz ?? 0),
        });
        expect(crown().over).toBeLessThan(12);
        expect(crown().up).toBeGreaterThan(20);
        expect(quest()?.pet).toMatchObject({ id: cat.id, treed: true });
        const beside = (at: PositionComponent) =>
          setBodyPose(player, { wx: at.wx - 14, wy: at.wy + 12 });
        const underTree = () => setBodyPose(player, { wx: tree.wx + 20, wy: tree.wy + 14 });

        // The tree does nothing without the ladder, nor the owner before being asked.
        underTree();
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(0);
        beside(giver.position);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(1);
        underTree();
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(1);
        expect(quest()?.holderId).toBeUndefined();

        // To whoever lends the ladder, back along the same sidewalks.
        for (const point of [...trail].reverse().slice(1, -1))
          await walk(server, player, point, 128);
        await wait(server, 30);
        const lender = personOf(plan, 0);
        const keeper = featured(server, lender.featureId);
        if (!keeper) throw new Error("The ladder's keeper must be resident");
        expect(quest()?.steps[0]).toMatchObject({ do: "take", item: "ladder", actorId: keeper.id });
        beside(keeper.position);
        await request(setup, "quest-step", plan.id);
        expect(quest()).toMatchObject({ progress: 2, holderId: player.id });
        // The ladder is used at the tree, not at the keeper's door.
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(2);

        for (const point of trail.slice(1, -1)) await walk(server, player, point, 128);
        await wait(server, 30);
        // Still up there after the whole errand.
        expect(crown().over).toBeLessThan(12);
        expect(crown().up).toBeGreaterThan(20);
        const gems = gemsNear(server, plan.giver);
        const before = gems();
        // Too far from the trunk, then within reach of it.
        setBodyPose(player, { wx: tree.wx + 80, wy: tree.wy + 14 });
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(2);
        underTree();
        await request(setup, "quest-step", plan.id);
        expect(quest()?.progress).toBe(3);
        expect(quest()?.holderId).toBeUndefined();

        // The cat climbs down by itself and goes back to its ordinary life in the park.
        await wait(server, 420);
        expect(crown().up).toBeLessThan(3);
        expect(gap(cat.position, tree)).toBeLessThan(160);
        expect(cat.motionIntent?.altitude).toBeUndefined();
        expect(quest()?.pet?.treed).toBeUndefined();
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        await request(setup, "quest-step", plan.id);
        await request(setup, "quest-accept", plan.id);
        expect(quest()?.progress).toBe(3);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      } finally {
        await server.destroy();
      }

      // Opened again: still done, and the cat is not put back up the tree.
      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 120);
        expect(again.quest(plan.id, "tree-rescue")?.progress).toBe(3);
        const cat = featured(again.server, plan.pet?.featureId ?? "");
        if (cat)
          expect((cat.wz ?? 0) - (again.server.getLocalSession().player.wz ?? 0)).toBeLessThan(3);
      } finally {
        await again.server.destroy();
      }
    },
    120_000,
  );
});

describe("the easy quests in a park of the town a new world starts in", () => {
  it.each([1, 42])(
    "seed %i: a high five, things to pick up, flowers to water and a mess to clear with a tool",
    async (seed) => {
      const setup = await openWorld(seed);
      const { server, transport } = setup;
      const plans: Partial<Record<QuestKind, QuestPlan>> = {};
      try {
        await wait(server, 90);
        for (const kind of ["greet", "collect", "tend", "clear"] as const) {
          const offered = setup.quest(undefined, kind);
          if (!offered) throw new Error(`No ${kind} quest is offered near the start`);
          expect(offered.progress).toBe(0);
          plans[kind] = planOf(seed, offered);
        }
        const plan = (kind: QuestKind) => required(plans[kind]);
        const quest = (kind: QuestKind) => setup.quest(plan(kind).id, kind);
        const things = (kind: QuestKind) => required(stepOf(plan(kind), 0).things);
        const session = server.getLocalSession();
        /** Arrive beside a quest's giver, as the Map does. */
        const visit = async (kind: QuestKind) => {
          const { giver } = plan(kind);
          await server.loadWorld(setup.meta.id, {
            x: giver.wx / 16 - 1,
            y: giver.wy / 16 + 2,
            generation: setup.generation,
          });
          await wait(server, 30);
          const actor = featured(server, giver.featureId);
          if (!actor) throw new Error("The giver must be resident");
          const beside = () =>
            setBodyPose(session.player, { wx: actor.position.wx - 14, wy: actor.position.wy + 12 });
          beside();
          return beside;
        };
        const stand = (at: PositionComponent) =>
          setBodyPose(session.player, { wx: at.wx, wy: at.wy + 10 });
        const ask = (kind: QuestKind, action: QuestAction = "quest-step") =>
          request(setup, action, plan(kind).id);
        const rewarded = async (kind: QuestKind, done: () => Promise<unknown>) => {
          const gems = gemsNear(server, plan(kind).giver);
          const before = gems();
          await done();
          await wait(server, 60);
          expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        };

        // A high five is done by accepting it, once.
        await visit("greet");
        expect(quest("greet")).toMatchObject({ word: "High five", steps: [] });
        await ask("greet");
        expect(quest("greet")?.progress).toBe(0);
        await rewarded("greet", () => ask("greet", "quest-accept"));
        expect(quest("greet")?.progress).toBe(1);
        const pocket = gemsNear(server, plan("greet").giver)();
        await ask("greet", "quest-accept");
        await wait(server, 60);
        expect(gemsNear(server, plan("greet").giver)()).toBe(pocket);

        // Dropped things lie in sight; nothing is picked up before the quest is
        // accepted, and then walking over each one picks it up.
        const back = await visit("collect");
        stand(things("collect")[0] as PositionComponent);
        await wait(server, 30);
        expect(quest("collect")).toMatchObject({ progress: 0 });
        expect(quest("collect")?.got).toBeUndefined();
        back();
        await ask("collect", "quest-accept");
        // No button picks them up, and there is nothing to hand in yet.
        await ask("collect");
        expect(quest("collect")?.progress).toBe(1);
        for (const [i, thing] of things("collect").entries()) {
          await walk(server, session.player, thing, 96);
          await wait(server, 20);
          if (i < 2) expect(quest("collect")).toMatchObject({ progress: 1, got: (2 << i) - 1 });
        }
        expect(quest("collect")).toMatchObject({ progress: 2, holderId: session.player.id });
        expect(quest("collect")?.got).toBeUndefined();
        back();
        await rewarded("collect", () => ask("collect"));
        expect(quest("collect")?.progress).toBe(3);

        // The watering can is handed over; each flower takes one press beside it.
        const giver = await visit("tend");
        await ask("tend", "quest-accept");
        expect(quest("tend")).toMatchObject({ progress: 1, holderId: session.player.id });
        // Too far from any flower.
        setBodyPose(session.player, { wx: plan("tend").giver.wx - 30, wy: plan("tend").giver.wy });
        await ask("tend");
        expect(quest("tend")?.got).toBeUndefined();
        stand(things("tend")[1] as PositionComponent);
        await ask("tend");
        expect(quest("tend")).toMatchObject({ progress: 1, got: 2 });
        // The same flower is not watered twice: the next nearest is.
        await ask("tend");
        expect(quest("tend")?.got === 3 || quest("tend")?.got === 6).toBe(true);
        giver();

        // A mess is cleared with the tool it wants, by the prompt or the use button.
        await visit("clear");
        const { tool } = stepOf(plan("clear"), 0);
        const hold = (label: string) => {
          const inventory = required(session.gameplaySession.inventory);
          const selected = inventory.slots.findIndex(
            (stack) => stack && ITEMS[stack.item].label.toLowerCase() === label,
          );
          session.gameplaySession.inventory = { ...inventory, selected };
        };
        await ask("clear", "quest-accept");
        hold("ball");
        stand(things("clear")[0] as PositionComponent);
        await ask("clear");
        expect(quest("clear")?.got).toBeUndefined();
        hold(required(tool));
        await ask("clear");
        expect(quest("clear")).toMatchObject({ progress: 1, got: 1 });
        stand(things("clear")[1] as PositionComponent);
        transport.clientSend("local", { type: "use-item", dirX: 1, dirY: 0, force: 0 });
        await wait(server, 16);
        expect(quest("clear")).toMatchObject({ progress: 1, got: 3 });
        stand(things("clear")[2] as PositionComponent);
        await rewarded("clear", () => ask("clear"));
        expect(quest("clear")?.progress).toBe(2);
      } finally {
        await server.destroy();
      }

      // Saved: the finished ones stay finished, and the flowers already watered stay watered.
      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        const saved = (kind: QuestKind) => again.quest(plans[kind]?.id, kind);
        expect(saved("greet")?.progress).toBe(1);
        expect(saved("collect")?.progress).toBe(3);
        expect(saved("clear")?.progress).toBe(2);
        expect(saved("tend")?.progress).toBe(1);
        expect([3, 6]).toContain(saved("tend")?.got);
      } finally {
        await again.server.destroy();
      }
    },
    180_000,
  );
});

describe("the picnic of the town a new world starts in", () => {
  it.each([
    [1, "apples, cake, friend"],
    [42, "friend, cake, apples"],
  ] as const)(
    "seed %i: a list gathered as %s, then laid out beside the blanket",
    async (seed, order) => {
      const setup = await openWorld(seed);
      const { server } = setup;
      let id = "";
      try {
        await wait(server, 90);
        const offered = required(setup.quest(undefined, "picnic"));
        const plan = planOf(seed, offered);
        id = plan.id;
        const quest = () => required(setup.quest(plan.id, "picnic"));
        const session = server.getLocalSession();
        const spread = required(plan.spread);
        const parts = required(stepOf(plan, 0).parts);
        const [apples, cake, friend] = parts.map((part) =>
          part.spot.who === "person" ? part.spot.actor : plan.giver,
        );
        const lying = required(required(parts[0]).things);
        /** Arrive beside somebody of the quest, as the Map does. */
        const visit = async ({ wx, wy, featureId }: typeof plan.giver) => {
          await server.loadWorld(setup.meta.id, {
            x: wx / 16 - 1,
            y: wy / 16 + 2,
            generation: setup.generation,
          });
          await wait(server, 30);
          const actor = required(featured(server, featureId));
          setBodyPose(session.player, { wx: actor.position.wx - 14, wy: actor.position.wy + 12 });
          return actor;
        };
        const ask = (action: QuestAction = "quest-step") => request(setup, action, plan.id);
        void apples;

        await visit(plan.giver);
        // Nothing of the list can be ticked off before the picnic is agreed to.
        await ask();
        expect(quest()).toMatchObject({ progress: 0, spread, kind: "picnic" });
        await ask("quest-accept");
        expect(quest().progress).toBe(1);
        expect(quest().steps[0]?.parts?.map((part) => [part.do, part.item])).toEqual([
          ["collect", "apple"],
          ["take", "cake"],
          ["bring", "friend"],
        ]);
        // Beside the giver there is nobody of the list to ask.
        await ask();
        expect(quest().got).toBeUndefined();

        /** Those bits of the list are done; the last of them moves the quest on. */
        const ticked = (mask: number) =>
          quest().progress === 2 || ((quest().got ?? 0) & mask) === mask;
        const pick = async () => {
          const before = quest().got ?? 0;
          for (const [i, thing] of lying.entries()) {
            if (i === 0) setBodyPose(session.player, { wx: thing.wx - 40, wy: thing.wy + 30 });
            await walk(server, session.player, thing, 96);
            await wait(server, 20);
          }
          expect(ticked(7)).toBe(true);
          if (quest().progress === 1) expect((quest().got ?? 0) & ~7).toBe(before & ~7);
          expect(quest().holderId).toBe(session.player.id);
        };
        const take = async () => {
          await visit(required(cake));
          await ask();
          expect(ticked(8)).toBe(true);
          // Asked again, the keeper has nothing more to hand over.
          const got = quest().got;
          await ask();
          expect(quest().got).toBe(got);
        };
        const bring = async () => {
          const body = await visit(required(friend));
          await ask();
          expect(quest()).toMatchObject({ progress: 1, led: 4 });
          expect(body.wanderAI?.following).toBe(true);
          // Left far behind, the friend stops following and can be called again.
          const here = { ...session.player.position };
          setBodyPose(session.player, { wx: here.wx + 600, wy: here.wy });
          await wait(server, 40);
          expect(quest().led).toBeUndefined();
          expect(body.wanderAI?.following).toBe(false);
          const again = await visit(required(friend));
          await ask();
          expect(quest().led).toBe(4);
          // Walked to the blanket at an ordinary pace, the friend keeps up and stays there.
          await walk(server, session.player, { wx: spread.wx, wy: spread.wy + 20 });
          await wait(server, 240);
          expect(gap(again.position, spread)).toBeLessThan(64);
          expect(ticked(16)).toBe(true);
          expect(quest().led).toBeUndefined();
          expect(again.wanderAI?.following).toBe(false);
        };
        const todo = order === "apples, cake, friend" ? [pick, take, bring] : [bring, take, pick];
        for (const [i, part] of todo.entries()) {
          await part();
          if (i < 2) expect(quest().progress).toBe(1);
        }
        // Everything is ticked off: the list is done and what was gathered is in hand.
        expect(quest()).toMatchObject({ progress: 2, holderId: session.player.id });
        expect(quest().got).toBeUndefined();
        await visit(plan.giver);
        const gems = gemsNear(server, plan.giver);
        const before = gems();
        await ask();
        await wait(server, 60);
        expect(quest().progress).toBe(3);
        expect(gems() - before).toBe(QUEST_REWARD_GEMS);
        const seated = required(featured(server, required(friend).featureId));
        expect(gap(seated.position, spread)).toBeLessThan(64);
      } finally {
        await server.destroy();
      }

      // Saved as done, and the friend is still beside the blanket when the town is met again.
      const again = await openWorld(seed, setup);
      try {
        await wait(again.server, 30);
        const saved = required(again.quest(id, "picnic"));
        expect(saved.progress).toBe(3);
        await again.server.loadWorld(again.meta.id, {
          x: saved.giver.wx / 16 - 1,
          y: saved.giver.wy / 16 + 2,
          generation: again.generation,
        });
        await wait(again.server, 60);
        const friend = required(saved.steps[0]?.parts?.[2]?.actorId);
        const body = required(again.server.entityManager.byId.get(friend));
        expect(gap(body.position, required(saved.spread))).toBeLessThan(64);
      } finally {
        await again.server.destroy();
      }
    },
    180_000,
  );
});

describe("the nursery's Plant a tree quest", () => {
  it("hands over a sapling, lets a second player plant it, and saves both stages", async () => {
    const seed = 4;
    const setup = await openWorld(seed);
    const { server } = setup;
    let id: string;
    let site: PositionComponent;
    const parkView = () => ({
      x: site.wx,
      y: site.wy,
      zoom: 1,
      viewportWidth: 800,
      viewportHeight: 600,
    });
    try {
      await wait(server, 90);
      const offered = required(setup.quest(undefined, "plant-tree"));
      id = offered.id;
      const plan = planOf(seed, offered);
      const { spot } = stepOf(plan, 0);
      if (spot.who !== "place") throw new Error("Missing planting site");
      site = spot.at;
      const quest = () => required(setup.quest(id, "plant-tree"));
      await server.loadWorld(setup.meta.id, {
        x: plan.giver.wx / 16 - 1,
        y: plan.giver.wy / 16 + 2,
        generation: setup.generation,
      });
      const player = server.getLocalSession().player;
      await wait(server, 30);
      expect(collectQuestThings(parkView(), [quest()])).toEqual([]);
      setBodyPose(player, { wx: site.wx, wy: site.wy + 24 });
      await request(setup, "quest-step", id);
      await request(setup, "quest-accept", id);
      expect(quest().progress).toBe(0);
      setBodyPose(player, { wx: plan.giver.wx, wy: plan.giver.wy + 24 });
      await wait(server, 30);
      await request(setup, "quest-accept", id);
      expect(quest()).toMatchObject({ progress: 1, holderId: player.id });
      await request(setup, "quest-accept", id);
      await request(setup, "quest-step", id);
      expect(quest().progress).toBe(1);
      expect(questCarried(quest())).toBe("sapling");
    } finally {
      await server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const host = server.getLocalSession();
      await wait(server, 30);
      const quest = () => required(resumed.quest(id, "plant-tree"));
      expect(quest()).toMatchObject({ progress: 1, holderId: host.player.id });
      expect(questCarried(quest())).toBe("sapling");
      expect(collectQuestThings(parkView(), [quest()])).toMatchObject([
        { done: false, wx: site.wx, wy: site.wy, size: 16 },
      ]);

      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      const { trail } = required(quest().steps[0]);
      for (const point of trail.slice(1, -1)) await walk(server, guest.player, point, 128);
      await walk(server, guest.player, { wx: site.wx, wy: site.wy + 24 }, 128);
      expect(gap(host.player.position, site)).toBeGreaterThan(40);
      expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Plant",
        picture: { item: "sapling", mark: "heart" },
        request: { action: "quest-step", questId: id },
      });
      const plant = () => request(resumed, "quest-step", id, 1);
      const localGems = gemsNear(server, site);
      const gems = () => localGems() + guest.gameplaySession.gemsCollected;
      const before = gems();
      await plant();
      expect(quest().progress).toBe(2);
      expect(questCarried(quest())).toBeUndefined();
      expect(quest().holderId).toBeUndefined();
      await plant();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      const saved = required(reopened.quest(id, "plant-tree"));
      expect(saved.progress).toBe(2);
      expect(collectQuestThings(parkView(), [saved])).toMatchObject([
        { item: "young-tree", done: true, wx: site.wx, wy: site.wy, size: 32 },
      ]);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Light the park lamps", () => {
  it("offers help at night and saves co-op lighting through dawn and both reloads", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { districts } = createGenerator(setup.generation).terrain as NaturalStrategy;
    const plans = planQuests(required(districts.owner(0, 0)), seed);
    const plan = required(plans.find(({ kind }) => kind === "light-park-lamps"));
    const memorial = required(plans.find(({ kind }) => kind === "light-lanterns"));
    const { id, kind, giver } = plan;
    const lamps = required(stepOf(plan, 0).things);
    const [first, middle, last] = [required(lamps[0]), required(lamps[1]), required(lamps[2])];
    const arrival = { x: giver.wx / 16 - 1, y: giver.wy / 16 + 2 };
    const beside = ({ wx, wy }: PositionComponent) => ({ wx, wy: wy + 12 });
    const dark = { item: "park-lamp", done: false, fixed: true };
    const lit = { item: "lit-park-lamp", done: true, fixed: true };
    const things = (quest?: QuestView) =>
      collectQuestThings(
        { x: giver.wx, y: giver.wy, zoom: 0.5, viewportWidth: 1200, viewportHeight: 940 },
        quest ? [quest] : [],
      );
    const worldLight = (at: PositionComponent) => ({ ...at, radius: 72, strength: 0.95 });
    const viewLights = (server: GameServer, quest: QuestView) =>
      playAtmosphere(required(server.skyOf(server.getLocalSession())), {
        entities: [],
        eye: { x: giver.wx, y: giver.wy, z: 0, yaw: 0, pitch: 0 },
        scale: 1,
        region: { width: 1200, height: 940 },
        indoors: false,
        headset: false,
        worldLights: () => questNightLights([quest]),
        seconds: 0,
      }).lights ?? [];

    try {
      const { server } = setup;
      await server.loadWorld(setup.meta.id, { ...arrival, generation: setup.generation });
      const session = server.getLocalSession();
      const clock = required(server.skyOf(session));
      const { player } = session;
      const quest = () => required(setup.quest(id, kind));
      await wait(server, 30);
      expect(setup.quest(id, kind)).toBeUndefined();
      expect(things(setup.quest(id, kind))).toEqual([]);
      expect(setup.quest(memorial.id, "light-lanterns")?.progress).toBe(0);
      expect(await request(setup, "quest-accept", id)).toMatchObject({
        message: "Come back at night.",
      });

      clock.time = (20 * DAY_SECONDS) / 24 - 0.01;
      await wait(server, 2);
      expect(quest()).toMatchObject({ progress: 0, timeWindow: "night" });
      expect(things(quest())).toMatchObject([dark, dark, dark]);
      expect(questNightLights([quest()])).toEqual([]);
      setBodyPose(player, beside(last));
      expect(await request(setup, "quest-step", id)).toMatchObject({
        message: "This has already changed.",
      });
      expect(await request(setup, "quest-accept", id)).toMatchObject({
        message: "Move closer to use this.",
      });
      setBodyPose(player, beside(giver));
      expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Help",
        picture: { item: "park-lamp", mark: "?" },
        status: "Help me light the park lamps!",
      });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(quest()).toMatchObject({
        progress: 1,
        holderId: player.id,
        steps: [{ line: "Light each park lamp!" }],
      });
      expect(questCarried(quest())).toBe("taper");
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      setBodyPose(player, beside(last));
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, got: 4 });
      expect(things(quest())).toMatchObject([dark, dark, lit]);
      expect(questNightLights([quest()])).toEqual([worldLight(last)]);
      expect(viewLights(server, quest())).toEqual([
        { x: 600 + last.wx - giver.wx, y: 470 + last.wy - giver.wy, radius: 72, strength: 0.95 },
      ]);
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const session = server.getLocalSession();
      const host = session.player;
      const quest = () => required(resumed.quest(id, kind));
      await wait(server, 30);
      expect(quest()).toMatchObject({ progress: 1, got: 4 });
      expect(things(quest())).toMatchObject([dark, dark, lit]);
      expect(viewLights(server, quest())).toHaveLength(1);
      const clock = required(server.skyOf(session));
      clock.time = DAY_SECONDS + (4.5 * DAY_SECONDS) / 24 - 0.01;
      await wait(server, 2);
      expect(viewLights(server, quest())).toHaveLength(0);
      expect(things(quest())).toMatchObject([dark, dark, lit]);

      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, beside(middle));
      expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Light",
        picture: { item: "taper", mark: "heart" },
        request: { action: "quest-step", questId: id },
      });
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, got: 6 });
      expect(things(quest())).toMatchObject([dark, lit, lit]);
      expect(questNightLights([quest()])).toEqual([worldLight(middle), worldLight(last)]);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();

      setBodyPose(host, beside(first));
      const nearbyGems = gemsNear(server, first);
      const gems = () => nearbyGems() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      expect(quest()).toMatchObject({
        progress: 2,
        feedback: { thanks: "Now the park is bright! Thank you!" },
      });
      expect(questCarried(quest())).toBeUndefined();
      expect(things(quest())).toMatchObject([lit, lit, lit]);
      expect(gems() - before).toBe(5);
      expect(viewLights(server, quest())).toHaveLength(0);
      expect(resumed.quest(memorial.id, "light-lanterns")?.progress).toBe(0);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      const { server } = reopened;
      const clock = required(server.skyOf(server.getLocalSession()));
      clock.time = DAY_SECONDS + (20 * DAY_SECONDS) / 24;
      await wait(server, 30);
      const saved = required(reopened.quest(id, kind));
      expect(saved.progress).toBe(2);
      expect(things(saved)).toMatchObject([lit, lit, lit]);
      expect(questNightLights([saved])).toEqual(lamps.map(worldLight));
      expect(viewLights(server, saved)).toHaveLength(3);
      expect(await request(reopened, "quest-accept", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe.each([
  {
    title: "Catch fireflies",
    questKind: "fireflies",
    pickup: "firefly",
    offerPicture: "firefly-jar",
    carried: "firefly-jar",
    keepsake: "firefly-jar",
    offer: "Help me catch fireflies!",
    collectLine: "Catch the fireflies!",
    returnLine: "Bring the jar back!",
    thanks: "Look how they glow! Thank you!",
    pickupGlow: { radius: 32, strength: 0.75 },
    lastingGlow: { radius: 56, strength: 0.85 },
    effect: undefined,
  },
  {
    title: "Fallen shooting stars",
    questKind: "shooting-stars",
    pickup: "star-shard",
    offerPicture: "star-shard",
    carried: "gathered-stars",
    keepsake: "starlight-stand",
    offer: "I saw falling stars!",
    collectLine: "Find the falling stars!",
    returnLine: "Bring the stars back!",
    thanks: "Make a wish! Thank you!",
    pickupGlow: { radius: 36, strength: 0.8 },
    lastingGlow: { radius: 64, strength: 0.9 },
    effect: "starlight",
  },
] as const)("$title", (scenario) => {
  it("shares automatic pickups, finishes after dawn and restores the keepsake's night light", async () => {
    const seed = 2026;
    const setup = await openWorld(seed);
    const { districts } = createGenerator(setup.generation).terrain as NaturalStrategy;
    const plans = planQuests(required(districts.owner(0, 0)), seed);
    const plan = required(plans.find(({ kind }) => kind === scenario.questKind));
    const { id, kind, giver } = plan;
    const pickups = required(stepOf(plan, 0).things);
    const [first, second, last] = [
      required(pickups[0]),
      required(pickups[1]),
      required(pickups[2]),
    ];
    const keepsakeAt = required(stepOf(plan, 1).result?.at);
    const arrival = { x: giver.wx / 16 - 1, y: giver.wy / 16 + 2 };
    const camera = { x: giver.wx, y: giver.wy, zoom: 1, viewportWidth: 1200, viewportHeight: 940 };
    const things = (quest?: QuestView) => collectQuestThings(camera, quest ? [quest] : []);
    const uncollected = { item: scenario.pickup, done: false };
    const placed = { item: scenario.keepsake, done: true };
    const pickupLight = (at: PositionComponent) => ({ ...at, ...scenario.pickupGlow });
    const viewLights = (server: GameServer, quest: QuestView) =>
      playAtmosphere(required(server.skyOf(server.getLocalSession())), {
        entities: [],
        eye: { x: giver.wx, y: giver.wy, z: 0, yaw: 0, pitch: 0 },
        scale: 1,
        region: { width: camera.viewportWidth, height: camera.viewportHeight },
        indoors: false,
        headset: false,
        worldLights: () => questNightLights([quest]),
        seconds: 0,
      }).lights ?? [];

    try {
      const { server } = setup;
      await server.loadWorld(setup.meta.id, { ...arrival, generation: setup.generation });
      const session = server.getLocalSession();
      const clock = required(server.skyOf(session));
      const quest = () => required(setup.quest(id, kind));
      await wait(server, 30);
      expect(things(setup.quest(id, kind))).toEqual([]);
      expect(setup.quest(id, kind)).toBeUndefined();
      expect(await request(setup, "quest-accept", id)).toMatchObject({
        message: "Come back at night.",
      });

      clock.time = (20 * DAY_SECONDS) / 24 - 0.01;
      await wait(server, 2);
      expect(quest()).toMatchObject({ progress: 0, timeWindow: "night" });
      expect(questChoice(session.player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Help",
        picture: { item: scenario.offerPicture, mark: "?" },
        status: scenario.offer,
      });
      expect(questNightLights([quest()])).toEqual([]);
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, steps: [{ line: scenario.collectLine }, {}] });
      expect(things(quest())).toMatchObject([uncollected, uncollected, uncollected]);
      expect(questCarried(quest())).toBeUndefined();
      expect(questNightLights([quest()])).toEqual(pickups.map(pickupLight));
      expect(viewLights(server, quest())).toHaveLength(3);

      setBodyPose(session.player, second);
      await wait(server, 16);
      expect(quest()).toMatchObject({ progress: 1, got: 2 });
      expect(things(quest())).toMatchObject([uncollected, uncollected]);
      expect(questNightLights([quest()])).toEqual([pickupLight(first), pickupLight(last)]);
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const session = server.getLocalSession();
      const quest = () => required(resumed.quest(id, kind));
      await wait(server, 30);
      expect(quest()).toMatchObject({ progress: 1, got: 2 });
      expect(viewLights(server, quest())).toHaveLength(2);

      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, last);
      await wait(server, 16);
      expect(quest()).toMatchObject({ progress: 1, got: 6 });
      expect(questCarried(quest())).toBeUndefined();
      expect(questNightLights([quest()])).toEqual([pickupLight(first)]);

      const clock = required(server.skyOf(session));
      clock.time = DAY_SECONDS + (8 * DAY_SECONDS) / 24;
      await wait(server, 2);
      expect(viewLights(server, quest())).toHaveLength(0);
      expect(things(quest())).toMatchObject([uncollected]);
      setBodyPose(session.player, first);
      await wait(server, 16);
      expect(quest()).toMatchObject({ progress: 2, holderId: session.player.id });
      expect(quest().steps[1]).toMatchObject({ line: scenario.returnLine });
      expect(quest().steps[1]?.effect).toBe(scenario.effect);
      expect(questCarried(quest())).toBe(scenario.carried);
      expect(collectWorldQuestHeld([quest()], [session.player], 1)).toMatchObject([
        { item: scenario.carried },
      ]);
      expect(things(quest())).toEqual([]);
      expect(questNightLights([quest()])).toEqual([]);
      expect(
        collectQuestMarkers(camera, [quest()], server.entityManager.entities, giver, 1),
      ).toContainEqual(expect.objectContaining({ glyph: "?", tone: "gold" }));

      setBodyPose(guest.player, { wx: giver.wx, wy: giver.wy + 16 });
      expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Give",
        picture: { item: scenario.carried, mark: "heart" },
        request: { action: "quest-step", questId: id },
      });
      const nearbyGems = gemsNear(server, giver);
      const gems = () => nearbyGems() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      expect(quest()).toMatchObject({
        progress: 3,
        feedback: { thanks: scenario.thanks },
      });
      expect(questCarried(quest())).toBeUndefined();
      expect(things(quest())).toMatchObject([placed]);
      expect(viewLights(server, quest())).toHaveLength(0);
      expect(gems() - before).toBe(5);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      const { server } = reopened;
      const clock = required(server.skyOf(server.getLocalSession()));
      clock.time = DAY_SECONDS + (20 * DAY_SECONDS) / 24;
      await wait(server, 30);
      const saved = required(reopened.quest(id, kind));
      expect(saved.progress).toBe(3);
      expect(things(saved)).toMatchObject([placed]);
      expect(questNightLights([saved])).toEqual([{ ...keepsakeAt, ...scenario.lastingGlow }]);
      expect(viewLights(server, saved)).toEqual([
        {
          x: 600 + keepsakeAt.wx - giver.wx,
          y: 470 + keepsakeAt.wy - giver.wy,
          ...scenario.lastingGlow,
        },
      ]);
      expect(await request(reopened, "quest-accept", id)).toBeDefined();
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Midnight campfire", () => {
  it.each(["firewood", "friend"] as const)(
    "shares the gathering through dawn and reopening, with %s last",
    async (last) => {
      const seed = 2026;
      const kind = "midnight-campfire";
      const original = await openWorld(seed);
      const { districts } = createGenerator(original.generation).terrain as NaturalStrategy;
      const plan = required(
        planQuests(required(districts.owner(0, -1)), seed).find((q) => q.kind === kind),
      );
      const { id, giver } = plan;
      const fire = required(plan.spread);
      const seat = questSeat(fire, 0);
      const parts = required(stepOf(plan, 0).parts);
      const pickup = (index: number) => required(parts[0]?.things?.[index]);
      const keeper = questSpotAt(plan, required(parts[1]));
      const friendSpot = required(parts[2]).spot;
      if (friendSpot.who !== "person") throw new Error("Missing the campfire friend");
      const { actor: friend } = friendSpot;
      const beside = ({ wx, wy }: PositionComponent) => ({ wx: wx + 25, wy });
      const camera = { x: fire.wx, y: fire.wy, zoom: 1, viewportWidth: 1200, viewportHeight: 940 };
      const things = (quest?: QuestView) =>
        collectQuestThings(camera, quest ? [quest] : []).map(({ item, done, hideRing }) => ({
          item,
          done,
          hideRing,
        }));
      const unlit = { item: "fire-circle", done: false };
      const wood = { item: "firewood-bundle", done: false };
      const lit = { item: "lit-midnight-fire-circle", done: true };
      const glow = { ...fire, radius: 104, strength: 1 };

      try {
        const { server } = original;
        await server.loadWorld(original.meta.id, {
          x: giver.wx / 16 - 1,
          y: giver.wy / 16 + 2,
          generation: original.generation,
        });
        const { player } = server.getLocalSession();
        const clock = required(server.skyOf(server.getLocalSession()));
        const quest = () => required(original.quest(id, kind));
        await wait(server, 30);
        expect(original.quest(id, kind)).toBeUndefined();
        expect(things(original.quest(id, kind))).toEqual([]);
        expect(await request(original, "quest-accept", id)).toMatchObject({
          message: "Come back at night.",
        });

        clock.time = (20 * DAY_SECONDS) / 24 - 0.01;
        await wait(server, 2);
        expect(quest()).toMatchObject({ progress: 0, timeWindow: "night" });
        expect(things(quest())).toMatchObject([wood, wood, wood, { ...unlit, hideRing: true }]);
        expect(collectQuestSpreads(camera, [quest()])).toEqual([]);
        expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
          label: "Help",
          picture: { item: "lit-midnight-fire-circle", mark: "?" },
          status: "Let's make a midnight campfire!",
        });

        expect(await request(original, "quest-accept", id)).toBeUndefined();
        expect(quest()).toMatchObject({
          progress: 1,
          steps: [{ line: "Get firewood, hot cocoa and a friend!" }, {}],
        });
        if (last === "firewood") {
          setBodyPose(player, beside(keeper));
          await wait(server, 16);
          expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
            label: "Take",
            picture: { item: "hot-cocoa", mark: "heart" },
          });
          expect(await request(original, "quest-step", id)).toBeUndefined();
          expect(questHolding(quest())).toEqual(["hot-cocoa"]);
        }
        setBodyPose(player, pickup(1));
        await wait(server, 16);
        expect(quest().got).toBe(last === "firewood" ? 10 : 2);
        expect(things(quest())).toMatchObject([wood, wood, unlit]);

        if (last === "firewood") {
          setBodyPose(player, beside(friend));
          await wait(server, 16);
          expect(questChoice(player, server.entityManager.entities, [quest()])?.label).toContain(
            "Come",
          );
          expect(await request(original, "quest-step", id)).toBeUndefined();
          expect(quest().led).toBe(4);
          expect(featured(server, friend.featureId)?.wanderAI?.following).toBe(true);
        }
      } finally {
        await original.server.destroy();
      }

      const resumed = await openWorld(seed, original);
      try {
        const { server, transport } = resumed;
        const session = server.getLocalSession();
        const quest = () => required(resumed.quest(id, kind));
        const clock = required(server.skyOf(session));
        clock.time = DAY_SECONDS + (8 * DAY_SECONDS) / 24;
        await wait(server, 30);
        expect(quest()).toMatchObject({ progress: 1, got: last === "firewood" ? 10 : 2 });
        expect(things(quest())).toMatchObject([wood, wood, unlit]);
        transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
        await server.settle();
        const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));

        const collectRemaining = async () => {
          for (const index of [2, 0]) {
            setBodyPose(guest.player, pickup(index));
            await wait(server, 16);
          }
        };
        if (last === "friend") {
          await collectRemaining();
          expect(quest().got).toBe(7);
          setBodyPose(guest.player, beside(keeper));
          await wait(server, 16);
          expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
          expect(quest().got).toBe(15);
          setBodyPose(guest.player, { wx: giver.wx - 100, wy: giver.wy + 65 });
          setBodyPose(session.player, beside(friend));
          await wait(server, 16);
          expect(await request(resumed, "quest-step", id)).toBeUndefined();
        }
        expect(quest()).toMatchObject({ progress: 1, led: 4 });
        const walking = required(featured(server, friend.featureId));
        expect(walking.wanderAI?.following).toBe(true);
        expect(
          collectQuestMarkers(
            { ...camera, y: friend.wy },
            [quest()],
            server.entityManager.entities,
            friend,
            1,
          ),
        ).toContainEqual(expect.objectContaining({ glyph: "heart", tone: "gold" }));
        await walk(server, session.player, beside(keeper));
        await walk(server, session.player, { wx: fire.wx + 30, wy: fire.wy + 16 });
        setBodyPose(session.player, { wx: fire.wx + 65, wy: fire.wy + 45 });
        await wait(server, 240);
        expect(walking.wanderAI?.following).toBe(false);
        expect(walking.routeAI?.points[0]).toMatchObject(seat);
        expect(gap(walking.position, seat)).toBeLessThan(12);

        if (last === "firewood") {
          expect(quest()).toMatchObject({ progress: 1, got: 26 });
          await collectRemaining();
        }
        expect(quest()).toMatchObject({ progress: 2, spread: fire });
        expect(quest().steps[1]?.line).toBe("Light the midnight campfire!");
        expect(questHolding(quest())).toEqual(["firewood-bundle", "hot-cocoa"]);
        expect(things(quest())).toMatchObject([{ ...unlit, hideRing: false }]);
        expect(questNightLights([quest()])).toEqual([]);

        setBodyPose(guest.player, { wx: fire.wx - 18, wy: fire.wy - 12 });
        expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
          label: "Light",
          picture: { item: "fire-circle", mark: "heart" },
          request: { action: "quest-step", questId: id },
        });
        const nearbyGems = gemsNear(server, fire);
        const gems = () => nearbyGems() + guest.gameplaySession.gemsCollected;
        const before = gems();
        expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
        expect(await request(resumed, "quest-step", id)).toBeDefined();
        expect(gems() - before).toBe(5);
        expect(quest()).toMatchObject({
          progress: 3,
          feedback: { thanks: "Cozy and warm! Thank you!" },
        });
        expect(things(quest())).toMatchObject([lit]);
        expect(questNightLights([quest()])).toEqual([glow]);
        expect(
          collectQuestMarkers(camera, [quest()], server.entityManager.entities, giver, 1, id).map(
            ({ glyph }) => glyph,
          ),
        ).toEqual(["heart", "heart"]);
      } finally {
        await resumed.server.destroy();
      }

      const reopened = await openWorld(seed, original);
      try {
        const { server } = reopened;
        const clock = required(server.skyOf(server.getLocalSession()));
        clock.time = DAY_SECONDS + (20 * DAY_SECONDS) / 24;
        await wait(server, 30);
        const saved = required(reopened.quest(id, kind));
        expect(saved.progress).toBe(3);
        expect(things(saved)).toMatchObject([lit]);
        expect(questNightLights([saved])).toEqual([glow]);
        expect(gap(required(featured(server, friend.featureId)).position, seat)).toBeLessThan(12);
        expect(
          playAtmosphere(clock, {
            entities: [],
            eye: { x: fire.wx, y: fire.wy, z: 0, yaw: 0, pitch: 0 },
            scale: 1,
            region: { width: camera.viewportWidth, height: camera.viewportHeight },
            indoors: false,
            headset: false,
            worldLights: () => questNightLights([saved]),
            seconds: 0,
          }).lights,
        ).toEqual([{ x: 600, y: 470, radius: 104, strength: 1 }]);
        expect(await request(reopened, "quest-accept", id)).toBeDefined();
      } finally {
        await reopened.server.destroy();
      }
    },
    120_000,
  );
});

describe("the memorial garden's lanterns", () => {
  it("lights the lanterns in any order, shares them and saves the flames one at a time", async () => {
    const seed = 1;
    const setup = await openWorld(seed);
    let id: string;
    let first: PositionComponent;
    let middle: PositionComponent;
    let last: PositionComponent;
    const beside = ({ wx, wy }: PositionComponent) => ({ wx, wy: wy + 24 });
    const things = (quest: QuestView) =>
      collectQuestThings(
        { x: middle.wx, y: middle.wy, zoom: 1, viewportWidth: 800, viewportHeight: 600 },
        [quest],
      ).map(({ item, done }) => [item, done]);
    const dark = ["lantern", false];
    const lit = ["lit-lantern", true];
    try {
      const { server } = setup;
      await wait(server, 90);
      const offered = required(setup.quest(undefined, "light-lanterns"));
      id = offered.id;
      const plan = planOf(seed, offered);
      const positions = required(stepOf(plan, 0).things);
      first = required(positions[0]);
      middle = required(positions[1]);
      last = required(positions[2]);
      await server.loadWorld(setup.meta.id, {
        x: plan.giver.wx / 16 - 1,
        y: plan.giver.wy / 16 + 2,
        generation: setup.generation,
      });
      await wait(server, 30);
      const player = server.getLocalSession().player;
      const quest = () => required(setup.quest(id, "light-lanterns"));
      expect(things(quest())).toEqual([dark, dark, dark]);
      setBodyPose(player, beside(last));
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(quest().progress).toBe(0);
      setBodyPose(player, beside(plan.giver));
      await wait(server, 30);
      expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Help",
        picture: { item: "taper", mark: "?" },
        status: "Help me light the lanterns!",
      });
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(quest()).toMatchObject({
        progress: 1,
        feedback: { quiet: true, thanks: "Thank you for helping." },
        holderId: player.id,
      });
      expect(questCarried(quest())).toBe("taper");
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      setBodyPose(player, beside(last));
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, got: 4 });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(things(quest())).toEqual([dark, dark, lit]);
      expect(questNightLights([quest()])).toEqual([{ ...last, radius: 54, strength: 0.9 }]);
    } finally {
      await setup.server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    try {
      const { server, transport } = resumed;
      const host = server.getLocalSession().player;
      const quest = () => required(resumed.quest(id, "light-lanterns"));
      await wait(server, 30);
      expect(quest()).toMatchObject({ progress: 1, got: 4, holderId: host.id });
      expect(things(quest())).toEqual([dark, dark, lit]);
      expect(questCarried(quest())).toBe("taper");
      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
      setBodyPose(guest.player, beside(middle));
      await wait(server, 16);
      expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Light",
        picture: { item: "taper", mark: "heart" },
        request: { action: "quest-step", questId: id },
      });
      expect(await request(resumed, "quest-step", id, 1)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, got: 6, holderId: host.id });
      expect(things(quest())).toEqual([dark, lit, lit]);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      setBodyPose(host, beside(first));
      const nearbyGems = gemsNear(server, first);
      const gems = () => nearbyGems() + guest.gameplaySession.gemsCollected;
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      expect(quest().progress).toBe(2);
      expect(questCarried(quest())).toBeUndefined();
      expect(things(quest())).toEqual([lit, lit, lit]);
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      await wait(reopened.server, 30);
      const saved = required(reopened.quest(id, "light-lanterns"));
      expect(saved.progress).toBe(2);
      expect(things(saved)).toEqual([lit, lit, lit]);
      expect(questNightLights([saved])).toEqual(
        [first, middle, last].map((at) => ({ ...at, radius: 54, strength: 0.9 })),
      );
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("Teddy clinic", () => {
  it("shares the handoffs, restores the mended teddy and rewards its return once", async () => {
    const seed = 4;
    const setup = await openWorld(seed);
    const { server, transport } = setup;
    const beside = (at: PositionComponent) => ({ wx: at.wx, wy: at.wy + 24 });
    let plan: QuestPlan;
    try {
      await wait(server, 90);
      plan = planOf(seed, required(setup.quest(undefined, "teddy-clinic")));
      const { id, giver } = plan;
      const doctor = personOf(plan, 0);
      const quest = () => required(setup.quest(id, "teddy-clinic"));
      await server.loadWorld(setup.meta.id, {
        x: giver.wx / 16 - 1,
        y: giver.wy / 16 + 2,
        generation: setup.generation,
      });
      const player = server.getLocalSession().player;
      setBodyPose(player, beside(giver));
      await wait(server, 30);
      const prompt = (player: Entity) =>
        questChoice(player, server.entityManager.entities, [quest()]);
      expect(prompt(player)).toMatchObject({
        label: "Help",
        picture: { item: "torn-teddy", mark: "?" },
        status: "Teddy is hurt!",
      });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 1, holderId: player.id });
      expect(quest().steps[0]?.voice).toBeUndefined();
      expect(questCarried(quest())).toBe("torn-teddy");
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();

      transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
      await server.settle();
      const guest = required([...server.getSessions()].find(({ seat }) => seat === 1)).player;
      for (const point of stepOf(plan, 0).trail.slice(1, -1)) await walk(server, guest, point, 128);
      await walk(server, guest, beside(doctor), 128);
      expect(prompt(guest)).toMatchObject({
        label: "Give",
        picture: { item: "torn-teddy", mark: "heart" },
      });
      const giveOrTake = () => request(setup, "quest-step", id, 1);
      expect(await giveOrTake()).toBeUndefined();
      expect(quest().progress).toBe(2);
      expect(quest().steps[1]?.voice).toBe(fnv1a32(doctor.featureId));
      expect(quest().holderId).toBeUndefined();
      expect(questCarried(quest())).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(prompt(guest)).toMatchObject({
        label: "Take",
        picture: { item: "bandaged-teddy", mark: "heart" },
      });
      expect(await giveOrTake()).toBeUndefined();
      expect(quest()).toMatchObject({ progress: 3, holderId: guest.id });
      expect(questCarried(quest())).toBe("bandaged-teddy");
      expect(await giveOrTake()).toBeDefined();
    } finally {
      await server.destroy();
    }

    const resumed = await openWorld(seed, setup);
    const { id, giver } = plan;
    try {
      const { server } = resumed;
      const player = server.getLocalSession().player;
      const quest = () => required(resumed.quest(id, "teddy-clinic"));
      setBodyPose(player, beside(giver));
      await wait(server, 30);
      expect(quest()).toMatchObject({ progress: 3, holderId: player.id });
      expect(questCarried(quest())).toBe("bandaged-teddy");
      expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
        label: "Give",
        picture: { item: "bandaged-teddy", mark: "heart" },
      });
      const gems = gemsNear(server, giver);
      const before = gems();
      expect(await request(resumed, "quest-step", id)).toBeUndefined();
      expect(await request(resumed, "quest-step", id)).toBeDefined();
      expect(await request(resumed, "quest-accept", id)).toBeDefined();
      expect(quest().progress).toBe(4);
      expect(questCarried(quest())).toBeUndefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
    } finally {
      await resumed.server.destroy();
    }

    const reopened = await openWorld(seed, setup);
    try {
      const { server } = reopened;
      await wait(server, 30);
      const saved = required(reopened.quest(id, "teddy-clinic"));
      const child = required(featured(server, giver.featureId));
      expect(saved).toMatchObject({ progress: 4, giverId: child.id });
      expect(collectWorldQuestHeld([saved], [child], 1)).toEqual([
        expect.objectContaining({ item: "bandaged-teddy" }),
      ]);
    } finally {
      await reopened.server.destroy();
    }
  }, 120_000);
});

describe("School bus run", () => {
  it("shares unordered stops, recalls the bus, and reopens with the children in the schoolyard", async () => {
    const seed = 4;
    const setup = await openWorld(seed);
    let resumed: typeof setup | undefined;
    let reopened: typeof setup | undefined;
    const view = (world: typeof setup, id: string) => required(world.quest(id, "school-bus"));

    function park(car: Entity, at: PositionComponent) {
      teleportBody(car, { ...at, wz: 0 });
      car.bodyRotation = yawRotation(Math.PI / 2);
      car.bodyAngularVelocity = [0, 0, 0];
    }
    async function board(world: typeof setup, bus: Entity, player: Entity, seat?: number) {
      teleportBody(player, { wx: bus.position.wx + 34, wy: bus.position.wy, wz: 0 });
      await wait(world.server, 24);
      const message = {
        type: "enter-vehicle" as const,
        entityId: bus.id,
        requestId: nextRequest++,
      };
      world.transport.clientSend(
        "local",
        seat === undefined ? message : { type: "seat", seat, message },
      );
      await wait(world.server, 24);
      expect(player.parentId).toBe(bus.id);
    }
    try {
      const { server, transport } = setup;
      await wait(server, 90);
      const plan = planOf(seed, required(setup.quest(undefined, "school-bus")));
      const { id, giver } = plan;
      const pickup = stepOf(plan, 0);
      const stops = required(pickup.passengers);
      const vehicle = required(pickup.delivery).vehicle;
      const returnTo = questSpotAt(plan, stepOf(plan, 1));
      const beside = { wx: giver.wx - 10, wy: giver.wy + 20, wz: 0 };
      await server.loadWorld(setup.meta.id, {
        x: beside.wx / 16,
        y: beside.wy / 16,
        generation: setup.generation,
      });
      await wait(server, 75);
      const { player } = server.getLocalSession();
      const offered = view(setup, id);
      expect(questChoice(player, server.entityManager.entities, [offered])).toMatchObject({
        label: "Help",
        picture: { item: "school-bus", mark: "?" },
      });
      expect(await request(setup, "quest-step", id)).toBeDefined();
      expect(await request(setup, "quest-accept", id)).toBeUndefined();
      expect(await request(setup, "quest-accept", id)).toBeDefined();
      const original = required(featured(server, vehicle.identity));
      const first = required(stops[2]);
      // A bus at the square with nobody driving it cannot take a rider.
      park(original, first.stop);
      teleportBody(player, { wx: first.actor.wx, wy: first.actor.wy, wz: 0 });
      await wait(server, 45);
      expect(view(setup, id).got).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();

      // The teacher can provide a loaner while the original is away.
      teleportBody(player, beside);
      await wait(server, 30);
      expect(questChoice(player, server.entityManager.entities, [view(setup, id)])).toMatchObject({
        label: "Recall",
        picture: { item: "school-bus", mark: "heart" },
      });
      expect(await request(setup, "quest-step", id)).toBeUndefined();
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const loaner = required(
        server.entityManager.byId.get(required(view(setup, id).steps[0]?.delivery?.vehicle.id)),
      );
      expect(loaner.id).not.toBe(original.id);
      expect(loaner.persistentId).toBeDefined();

      park(loaner, returnTo);
      await board(setup, loaner, player);
      expect(view(setup, id).progress).toBe(1);
      expect(await request(setup, "quest-step", id)).toBeDefined();
      const stopActorId = required(view(setup, id).steps[0]?.passengers?.[2]?.id);
      park(original, { wx: first.stop.wx, wy: first.stop.wy + 220 });
      park(loaner, first.stop);
      await wait(server, 40);
      expect(view(setup, id)).toMatchObject({ progress: 1, got: 4 });
      expect(server.entityManager.byId.has(stopActorId)).toBe(false);
      transport.clientSend("local", { type: "exit-vehicle", requestId: nextRequest++ });
      await wait(server, 30);
      await server.destroy();

      resumed = await openWorld(seed, setup);
      await wait(resumed.server, 75);
      const saved = view(resumed, id);
      expect(saved).toMatchObject({ progress: 1, got: 4 });
      expect(saved.steps[0]?.passengers?.[2]?.id).toBeUndefined();
      const driver = resumed.server;
      const held = required(
        driver.entityManager.entities.find((e) => e.persistentId === loaner.persistentId),
      );
      resumed.transport.clientSend("local", {
        type: "join-seat",
        seat: 1,
        requestId: nextRequest++,
      });
      await driver.settle();
      const guest = required([...driver.getSessions()].find(({ seat }) => seat === 1));
      park(held, first.stop);
      await board(resumed, held, guest.player, 1);
      expect(view(resumed, id).got).toBe(4);
      for (const index of [0, 1]) {
        park(held, required(stops[index]).stop);
        await wait(driver, 40);
        const current = view(resumed, id);
        expect(current.progress).toBe(index === 0 ? 1 : 2);
        expect(current.got).toBe(index === 0 ? 5 : undefined);
      }
      const gems = () => gemsNear(driver, returnTo)() + guest.gameplaySession.gemsCollected;
      const before = gems();
      park(held, returnTo);
      await wait(driver, 45);
      expect(view(resumed, id).progress).toBe(3);
      expect(view(resumed, id).witnessIds).toHaveLength(3);
      expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
      expect(gems() - before).toBe(QUEST_REWARD_GEMS);
      const children = () =>
        driver.entityManager.entities.filter((e) => e.tags?.has("quest-passenger"));
      for (const { entrance, home } of stops)
        expect(
          children().some(
            ({ position }) =>
              Math.abs(position.wx - entrance.wx) < 8 &&
              position.wy < entrance.wy - 4 &&
              position.wy > home.wy + 4,
          ),
        ).toBe(true);
      await wait(driver, 240);
      for (const { home } of stops)
        expect(children().some((e) => gap(e.position, home) < 4)).toBe(true);
      expect(children()).toHaveLength(3);
      const primary = driver.getLocalSession().player;
      teleportBody(primary, beside);
      await wait(driver, 32);
      await driver.destroy();

      reopened = await openWorld(seed, setup);
      await wait(reopened.server, 75);
      expect(view(reopened, id).progress).toBe(3);
      const residents = reopened.server.entityManager.entities.filter((e) =>
        e.tags?.has("quest-passenger"),
      );
      for (const { home } of stops)
        expect(residents.some((e) => gap(e.position, home) < 4)).toBe(true);
      expect(residents).toHaveLength(3);
      expect(await request(reopened, "quest-accept", id)).toBeDefined();
      expect(gemsNear(reopened.server, returnTo)()).toBe(QUEST_REWARD_GEMS);
    } finally {
      await (reopened?.server ?? resumed?.server ?? setup.server).destroy();
    }
  }, 120_000);
});

it("walks a neighbour home within co-op lantern reach, through dawn and two reopens", async () => {
  const seed = 2026;
  const kind = "walk-home";
  const original = await openWorld(seed);
  const { districts } = createGenerator(original.generation).terrain as NaturalStrategy;
  const plan = required(
    planQuests(required(districts.owner(0, -1)), seed).find((q) => q.kind === kind),
  );
  const { id, giver } = plan;
  const step = stepOf(plan, 0);
  const home = questSpotAt(plan, step);
  const porch = required(step.result?.at);
  const glow = { ...porch, radius: 68, strength: 0.95 };
  const [, lane, turn, ...rest] = step.trail;
  const along = (wx: number) => ({ wx, wy: required(lane).wy });
  const direction = Math.sign(required(turn).wx - required(lane).wx);
  const camera = { x: home.wx, y: home.wy, zoom: 1, viewportWidth: 1200, viewportHeight: 940 };
  let pausedAt: PositionComponent;
  let pausePlayer: PositionComponent;

  try {
    const { server } = original;
    await server.loadWorld(original.meta.id, {
      x: giver.wx / 16 - 1,
      y: giver.wy / 16 + 2,
      generation: original.generation,
    });
    const local = server.getLocalSession();
    const clock = required(server.skyOf(local));
    const quest = () => required(original.quest(id, kind));
    await wait(server, 30);
    expect(original.quest(id, kind)).toBeUndefined();
    expect(await request(original, "quest-accept", id)).toMatchObject({
      message: "Come back at night.",
    });

    clock.time = (20 * DAY_SECONDS) / 24;
    await wait(server, 2);
    expect(quest()).toMatchObject({ progress: 0, timeWindow: "night" });
    expect(questChoice(local.player, server.entityManager.entities, [quest()])).toMatchObject({
      label: "Help",
      picture: { item: "lantern" },
      status: "It's dark! Walk me home!",
    });
    expect(await request(original, "quest-accept", id)).toBeUndefined();
    const person = required(featured(server, giver.featureId));
    await walk(server, local.player, required(lane));
    await walk(server, local.player, along(giver.wx + direction * 70));
    expect(gap(person.position, giver)).toBeGreaterThan(20);
    expect(person.wanderAI?.following).toBe(true);
    expect(quest()).toMatchObject({ progress: 1, escort: { waiting: false } });
    expect(questNightLights([quest()])).toEqual([]);

    pausePlayer = along(giver.wx + direction * 320);
    await walk(server, local.player, pausePlayer, 260);
    await wait(server, 30);
    expect(quest().escort?.waiting).toBe(true);
    pausedAt = { ...person.position };
    await wait(server, 90);
    expect(gap(person.position, pausedAt)).toBeLessThan(2);
    expect(person.wanderAI?.following).toBe(false);
    expect(gap(pausedAt, giver)).toBeGreaterThan(30);
    expect(
      collectQuestMarkers(
        { ...camera, x: pausedAt.wx, y: pausedAt.wy },
        [quest()],
        server.entityManager.entities,
        local.player.position,
        1,
      ),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ glyph: "!", picture: "lantern" }),
        expect.objectContaining({ glyph: "?", picture: "home-door" }),
      ]),
    );
    clock.time = DAY_SECONDS + (8 * DAY_SECONDS) / 24;
  } finally {
    await original.server.destroy();
  }

  const resumed = await openWorld(seed, original);
  let savedGems: number;
  try {
    const { server, transport } = resumed;
    const local = server.getLocalSession();
    const quest = () => required(resumed.quest(id, kind));
    await wait(server, 30);
    const person = required(featured(server, giver.featureId));
    expect(gap(person.position, pausedAt)).toBeLessThan(3);
    expect(quest()).toMatchObject({ progress: 1, escort: { waiting: true } });
    expect(await request(resumed, "quest-step", id)).toBeDefined();

    transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
    await server.settle();
    const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
    setBodyPose(guest.player, along(pausedAt.wx + direction * 52));
    await wait(server, 40);
    expect(person.wanderAI?.following).toBe(true);
    expect(quest().escort?.waiting).toBe(false);
    expect(gap(person.position, pausedAt)).toBeGreaterThan(12);
    expect(gap(local.player.position, pausePlayer)).toBeLessThan(8);

    // Move the host clear of the walking line while seat 1 guides the neighbour.
    setBodyPose(local.player, { wx: pausePlayer.wx, wy: pausePlayer.wy + 160 });
    for (const point of [required(turn), ...rest.slice(0, -1)])
      await walk(server, guest.player, point);
    const before = gemsNear(server, home)() + guest.gameplaySession.gemsCollected;
    await walk(server, guest.player, home);
    for (let i = 0; quest().progress === 1 && i < 120; i++) await wait(server, 1);
    expect(
      quest(),
      JSON.stringify({ person: person.position, guest: guest.player.position, home }),
    ).toMatchObject({ progress: 2, giver: home, feedback: { thanks: "Home safe! Thank you!" } });
    expect(gap(person.position, home)).toBeLessThanOrEqual(12);
    expect(person.routeAI?.points[0]).toMatchObject(home);
    expect(person.wanderAI?.following).toBe(false);
    expect(questNightLights([quest()])).toEqual([glow]);
    expect(collectQuestThings(camera, [quest()])).toMatchObject([
      { item: "lit-porch-light", done: true },
    ]);
    const gems = () => gemsNear(server, home)() + guest.gameplaySession.gemsCollected;
    expect(gems() - before).toBe(5);
    expect(await request(resumed, "quest-accept", id, 1)).toBeDefined();
    expect(await request(resumed, "quest-step", id, 1)).toBeDefined();
    expect(gems() - before).toBe(5);
    savedGems = server.entityManager.entities.filter(
      (entity) => entity.type === "gem" && gap(entity.position, home) <= 160,
    ).length;
  } finally {
    await resumed.server.destroy();
  }

  const reopened = await openWorld(seed, original);
  try {
    const { server } = reopened;
    const clock = required(server.skyOf(server.getLocalSession()));
    clock.time = DAY_SECONDS + (20 * DAY_SECONDS) / 24;
    setBodyPose(server.getLocalSession().player, { wx: home.wx, wy: home.wy + 48 });
    await wait(server, 60);
    const complete = required(reopened.quest(id, kind));
    expect(complete.progress).toBe(2);
    const person = required(featured(server, giver.featureId));
    expect(gap(person.position, home)).toBeLessThan(5);
    expect(person.routeAI?.points[0]).toMatchObject(home);
    expect(questNightLights([complete])).toEqual([glow]);
    expect(
      playAtmosphere(clock, {
        entities: [],
        eye: { x: porch.wx, y: porch.wy, z: 0, yaw: 0, pitch: 0 },
        scale: 1,
        region: { width: camera.viewportWidth, height: camera.viewportHeight },
        indoors: false,
        headset: false,
        worldLights: () => questNightLights([complete]),
        seconds: 0,
      }).lights,
    ).toEqual([{ x: 600, y: 470, radius: 68, strength: 0.95 }]);
    expect(
      server.entityManager.entities.filter(
        (entity) => entity.type === "gem" && gap(entity.position, home) <= 160,
      ),
    ).toHaveLength(savedGems);
  } finally {
    await reopened.server.destroy();
  }
}, 120_000);

it("shares a bedtime fetch through dawn and reopening before and after Take", async () => {
  const seed = 2026;
  const original = await openWorld(seed);
  const { districts } = createGenerator(original.generation).terrain as NaturalStrategy;
  const plan = required(
    planQuests(required(districts.owner(0, -1)), seed).find((q) => q.kind === "bedtime-fetch"),
  );
  const { id, kind, giver, picture } = plan;
  const keeper = personOf(plan, 0);
  const lamp = required(stepOf(plan, 1).result?.at);
  const glow = { ...lamp, radius: 60, strength: 0.9 };
  const arrival = { x: giver.wx / 16 - 1, y: giver.wy / 16 + 2 };
  const byHome = { wx: arrival.x * 16, wy: arrival.y * 16 };
  const camera = { x: lamp.wx, y: lamp.wy, zoom: 1, viewportWidth: 1200, viewportHeight: 940 };
  const dayRefusal = { message: "Come back at night." };
  const distant = { message: "Move closer to use this." };
  const changed = { message: "This has already changed." };
  const clockOf = ({ server }: typeof original) => required(server.skyOf(server.getLocalSession()));
  const viewOf = (world: typeof original) => required(world.quest(id, kind));
  async function join({ server, transport }: typeof original) {
    transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
    await server.settle();
    return required([...server.getSessions()].find(({ seat }) => seat === 1));
  }

  try {
    const { server } = original;
    await server.loadWorld(original.meta.id, { ...arrival, generation: original.generation });
    await wait(server, 30);
    expect(original.quest(id, kind)).toBeUndefined();
    expect(await request(original, "quest-accept", id)).toMatchObject(dayRefusal);

    clockOf(original).time = (20 * DAY_SECONDS) / 24;
    await wait(server, 2);
    const { player } = server.getLocalSession();
    const choice = () => questChoice(player, server.entityManager.entities, [viewOf(original)]);
    expect(viewOf(original)).toMatchObject({ timeWindow: "night", progress: 0 });
    expect(choice()).toMatchObject({
      label: "Help",
      status: plan.offer,
      picture: { item: picture, mark: "?" },
    });
    expect(await request(original, "quest-step", id)).toMatchObject(changed);
    setBodyPose(player, { wx: giver.wx, wy: giver.wy + 130 });
    await wait(server, 2);
    expect(await request(original, "quest-accept", id)).toMatchObject(distant);
    setBodyPose(player, byHome);
    await wait(server, 2);
    expect(await request(original, "quest-accept", id)).toBeUndefined();
    expect(viewOf(original).progress).toBe(1);
    expect(await request(original, "quest-step", id)).toMatchObject(distant);
    expect(questNightLights([viewOf(original)])).toEqual([]);
  } finally {
    await original.server.destroy();
  }

  const beforeTake = await openWorld(seed, original);
  try {
    const { server } = beforeTake;
    const host = server.getLocalSession();
    const guest = await join(beforeTake);
    const byKeeper = { wx: keeper.wx, wy: keeper.wy + 18 };
    // Take after the offer window closes, on a different seat from the one that accepted.
    clockOf(beforeTake).time = DAY_SECONDS + (4.5 * DAY_SECONDS) / 24 - 0.01;
    setBodyPose(guest.player, byKeeper);
    await wait(server, 30);
    const quest = () => viewOf(beforeTake);
    expect(quest().progress).toBe(1);
    expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
      label: "Take",
      request: { action: "quest-step", questId: id },
    });
    expect(await request(beforeTake, "quest-step", id, 1)).toBeUndefined();
    expect(quest()).toMatchObject({ progress: 2, holderId: guest.player.id });
    expect(questCarried(quest())).toBe(picture);
    expect(collectWorldQuestHeld([quest()], [guest.player], 1)).toMatchObject([{ item: picture }]);
    expect(await request(beforeTake, "quest-step", id, 1)).toMatchObject(distant);
    expect(questNightLights([quest()])).toEqual([]);
    setBodyPose(host.player, byHome);
    await wait(server, 2);
  } finally {
    await beforeTake.server.destroy();
  }

  const carrying = await openWorld(seed, original);
  try {
    const { server } = carrying;
    const { player } = server.getLocalSession();
    const quest = () => viewOf(carrying);
    await wait(server, 30);
    expect(quest()).toMatchObject({ progress: 2, holderId: player.id });
    expect(questCarried(quest())).toBe(picture);
    expect(questChoice(player, server.entityManager.entities, [quest()])).toMatchObject({
      label: "Give",
      picture: { item: picture, mark: "heart" },
    });
    const gems = gemsNear(server, giver);
    const before = gems();
    expect(await request(carrying, "quest-step", id)).toBeUndefined();
    expect(quest()).toMatchObject({ progress: 3, feedback: { thanks: "Good night! Thank you!" } });
    expect(questCarried(quest())).toBeUndefined();
    expect(collectQuestThings(camera, [quest()])).toMatchObject([
      { item: "nightlight", done: true },
    ]);
    expect(await request(carrying, "quest-step", id)).toMatchObject(changed);
    expect(await request(carrying, "quest-accept", id)).toMatchObject(changed);
    expect(gems() - before).toBe(QUEST_REWARD_GEMS);
  } finally {
    await carrying.server.destroy();
  }

  const finished = await openWorld(seed, original);
  try {
    const { server } = finished;
    const clock = clockOf(finished);
    await wait(server, 30);
    const quest = viewOf(finished);
    const lights = () =>
      playAtmosphere(clock, {
        entities: [],
        eye: { x: lamp.wx, y: lamp.wy, z: 0, yaw: 0, pitch: 0 },
        scale: 1,
        region: { width: camera.viewportWidth, height: camera.viewportHeight },
        indoors: false,
        headset: false,
        worldLights: () => questNightLights([quest]),
        seconds: 0,
      }).lights;
    expect(quest.progress).toBe(3);
    expect(questNightLights([quest])).toEqual([glow]);
    expect(lights()).toEqual([]);
    clock.time = DAY_SECONDS + (20 * DAY_SECONDS) / 24;
    expect(lights()).toEqual([{ x: 600, y: 470, radius: 60, strength: 0.9 }]);
    const gems = gemsNear(server, giver);
    const before = gems();
    expect(await request(finished, "quest-step", id)).toMatchObject(changed);
    expect(gems()).toBe(before);
  } finally {
    await finished.server.destroy();
  }
}, 120_000);

function plannedOwl(world: { generation: ReturnType<typeof createDescriptor> }) {
  const { districts } = createGenerator(world.generation).terrain as NaturalStrategy;
  return required(
    planQuests(required(districts.owner(0, -1)), 2026).find((quest) => quest.kind === "owl-watch"),
  );
}

it("keeps the tawny owl perched through dawn and reopens, then releases it after a co-op report", async () => {
  const original = await openWorld(2026);
  const plan = plannedOwl(original);
  const { id, kind, giver } = plan;
  const pet = required(plan.pet);
  const report = stepOf(plan, 1);
  const lamp = required(report.result?.at);
  const byTree = required(report.trail[0]);
  const byGiver = { wx: giver.wx - 16, wy: giver.wy + 32 };
  const clockOf = ({ server }: typeof original) => required(server.skyOf(server.getLocalSession()));
  const viewOf = (world: typeof original) => required(world.quest(id, kind));
  const owlOf = ({ server }: typeof original) => {
    const owls = server.entityManager.entities.filter((e) => e.proceduralId === pet.featureId);
    expect(owls).toHaveLength(1);
    return required(owls[0]);
  };
  const perched = (world: typeof original) => {
    const owl = owlOf(world);
    expect(owl.type).toBe("wildlife-owl-predator-v1");
    expect(owl.predator?.state).toBe("perch");
    expect(owl.predator?.flight).toBeUndefined();
    expect(gap(owl.position, pet.home)).toBeLessThan(3);
    expect(owl.wz).toBeCloseTo(32, 0);
  };
  const night = (20 * DAY_SECONDS) / 24;
  const dawn = DAY_SECONDS + (4.5 * DAY_SECONDS) / 24;
  const changed = { message: "This has already changed." };
  const distant = { message: "Move closer to use this." };

  try {
    const { server } = original;
    await server.loadWorld(original.meta.id, {
      x: byGiver.wx / 16,
      y: byGiver.wy / 16,
      generation: original.generation,
    });
    await wait(server, 30);
    expect(original.quest(id, kind)).toBeUndefined();
    expect(await request(original, "quest-accept", id)).toMatchObject({
      message: "Come back at night.",
    });
    clockOf(original).time = night;
    await wait(server, 15);
    perched(original);
    expect(viewOf(original)).toMatchObject({ progress: 0, timeWindow: "night" });
    expect(
      questChoice(server.getLocalSession().player, server.entityManager.entities, [
        viewOf(original),
      ]),
    ).toMatchObject({ label: "Help", picture: { item: "owl", mark: "?" }, status: plan.offer });
    expect(await request(original, "quest-step", id)).toMatchObject(changed);
    expect(await request(original, "quest-accept", id)).toBeUndefined();
    expect(await request(original, "quest-step", id)).toMatchObject(distant);
    await wait(server, 70);
    expect(viewOf(original).owlHoot).toBe(1);
    await wait(server, 120);
    expect(viewOf(original).owlHoot).toBe(1);
    await wait(server, 260);
    expect(viewOf(original).owlHoot).toBe(2);
    perched(original);
    expect(questNightLights([viewOf(original)])).toEqual([]);
  } finally {
    await original.server.destroy();
  }

  const searching = await openWorld(2026, original);
  try {
    const { server, transport } = searching;
    const host = server.getLocalSession();
    transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
    await server.settle();
    const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
    clockOf(searching).time = dawn - 0.01;
    setBodyPose(guest.player, byTree);
    await wait(server, 85);
    const quest = () => viewOf(searching);
    expect(quest()).toMatchObject({ progress: 1, owlHoot: 1 });
    perched(searching);
    expect(questChoice(guest.player, server.entityManager.entities, [quest()])).toMatchObject({
      label: "Spot",
      picture: { item: "owl", mark: "heart" },
    });
    expect(await request(searching, "quest-step", id, 1)).toBeUndefined();
    expect(quest()).toMatchObject({ progress: 2, owlHoot: 2 });
    expect(questCarried(quest())).toBeUndefined();
    expect(await request(searching, "quest-step", id, 1)).toMatchObject(distant);
    expect(questNightLights([quest()])).toEqual([]);
    setBodyPose(host.player, byGiver);
    await wait(server, 2);
  } finally {
    await searching.server.destroy();
  }

  const spotted = await openWorld(2026, original);
  try {
    const { server } = spotted;
    const host = server.getLocalSession();
    await wait(server, 30);
    perched(spotted);
    expect(viewOf(spotted).progress).toBe(2);
    expect(viewOf(spotted).owlHoot).toBeUndefined();
    expect(
      questChoice(host.player, server.entityManager.entities, [viewOf(spotted)]),
    ).toMatchObject({
      label: "Tell",
      picture: { item: "owl", mark: "heart" },
    });
    const gems = gemsNear(server, giver);
    const before = gems();
    expect(await request(spotted, "quest-step", id)).toBeUndefined();
    expect(viewOf(spotted)).toMatchObject({ progress: 3, feedback: plan.feedback });
    expect(owlOf(spotted).predator?.state).toBe("sleep");
    expect(await request(spotted, "quest-step", id)).toMatchObject(changed);
    expect(await request(spotted, "quest-accept", id)).toMatchObject(changed);
    expect(gems() - before).toBe(QUEST_REWARD_GEMS);
  } finally {
    await spotted.server.destroy();
  }

  const finished = await openWorld(2026, original);
  try {
    const { server } = finished;
    const clock = clockOf(finished);
    await wait(server, 30);
    const quest = viewOf(finished);
    expect(quest.progress).toBe(3);
    expect(owlOf(finished).predator?.state).toBe("sleep");
    expect(
      collectQuestThings(
        { x: lamp.wx, y: lamp.wy, zoom: 1, viewportWidth: 1200, viewportHeight: 940 },
        [quest],
      ),
    ).toMatchObject([{ item: "owl-watch-lamp", done: true }]);
    expect(questNightLights([quest])).toEqual([{ ...lamp, radius: 64, strength: 0.9 }]);
    const lights = () =>
      playAtmosphere(clock, {
        entities: [],
        eye: { x: lamp.wx, y: lamp.wy, z: 0, yaw: 0, pitch: 0 },
        scale: 1,
        region: { width: 1200, height: 940 },
        indoors: false,
        headset: false,
        worldLights: () => questNightLights([quest]),
        seconds: 0,
      }).lights;
    expect(lights()).toEqual([]);
    clock.time = DAY_SECONDS + night;
    expect(lights()).toEqual([{ x: 600, y: 470, radius: 64, strength: 0.9 }]);
    const gems = gemsNear(server, giver);
    const before = gems();
    expect(await request(finished, "quest-step", id)).toMatchObject(changed);
    expect(gems()).toBe(before);
  } finally {
    await finished.server.destroy();
  }
}, 120_000);

it("lets players spot the owl on the ground after deleting its tree in Edit mode", async () => {
  const world = await openWorld(2026);
  const { server, transport } = world;
  const plan = plannedOwl(world);
  const pet = required(plan.pet);
  const perch = required(pet.perch);
  const byTree = required(stepOf(plan, 1).trail[0]);
  const { giver, id, kind } = plan;
  try {
    await server.loadWorld(world.meta.id, {
      x: giver.wx / 16 - 1,
      y: giver.wy / 16 + 2,
      generation: world.generation,
    });
    const session = server.getLocalSession();
    required(server.skyOf(session)).time = (20 * DAY_SECONDS) / 24;
    await wait(server, 30);
    expect(await request(world, "quest-accept", id)).toBeUndefined();
    const owl = required(featured(server, pet.featureId));
    const tree = required(
      server.propManager.props.find((prop) => prop.proceduralId === perch.featureId),
    );
    expect(owl.wz).toBeCloseTo(32, 0);
    setBodyPose(session.player, byTree);
    session.editorEnabled = true;
    transport.clientSend("local", { type: "edit-delete-prop", propId: tree.id });
    await wait(server, 10);
    session.editorEnabled = false;
    await wait(server, 90);
    expect(server.propManager.props).not.toContain(tree);
    expect(owl.wz ?? 0).toBeCloseTo(0, 0);
    expect(gap(owl.position, pet.home)).toBeLessThan(3);
    expect(
      questChoice(session.player, server.entityManager.entities, [required(world.quest(id, kind))]),
    ).toMatchObject({ label: "Spot" });
    expect(await request(world, "quest-step", id)).toBeUndefined();
    expect(world.quest(id, kind)?.progress).toBe(2);
  } finally {
    await server.destroy();
  }
}, 120_000);

it("sets out three midnight snacks with co-op visitors and restores their bowls through dawn", async () => {
  const original = await openWorld(2026);
  const { districts } = createGenerator(original.generation).terrain as NaturalStrategy;
  const plan = required(
    planQuests(required(districts.owner(0, -1)), 2026).find(
      ({ kind }) => kind === "midnight-snacks",
    ),
  );
  const { id, kind, giver } = plan;
  const bowls = required(stepOf(plan, 0).things);
  const seats = required(stepOf(plan, 0).visitors);
  const types = [
    "wildlife-hedgehog-provisional-v1",
    "wildlife-fox-provisional-v1",
    "wildlife-raccoon-provisional-v1",
  ];
  const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
  const clock = ({ server }: typeof original) => required(server.skyOf(server.getLocalSession()));
  const view = (world: typeof original) => required(world.quest(id, kind));
  const identities = seats.map((_, i) => `${id}:visitor:0:${i}`);
  const distant = { message: "Move closer to use this." };
  const changed = { message: "This has already changed." };
  const assertVisitors = (world: typeof original, indices: number[]) => {
    const actors = world.server.entityManager.entities.filter((e) =>
      e.proceduralId?.startsWith(`${id}:visitor:`),
    );
    expect(actors.map((e) => e.proceduralId).sort()).toEqual(
      indices.map((i) => identities[i]).sort(),
    );
    return indices.map((i) => {
      const animal = required(actors.find((e) => e.proceduralId === identities[i]));
      expect(animal.type).toBe(types[i]);
      expect(gap(animal.position, required(bowls[i]))).toBeLessThan(30);
      expect(animal.fauna?.alarmFrom).toBeUndefined();
      expect(["rest", "action", "travel"]).toContain(animal.fauna?.state);
      expect(animal.predator).toBeUndefined();
      expect(animal.wanderAI?.hostile).toBeFalsy();
      expect(animal.deathTimer).toBeUndefined();
      expect(animal.wz).toBeCloseTo(0, 0);
      return animal;
    });
  };
  const assertLights = (world: typeof original, indices: number[]) => {
    const quest = view(world);
    expect(questNightLights([quest])).toEqual(
      indices.map((i) => ({ ...required(bowls[i]), radius: 44, strength: 0.75 })),
    );
    const images = collectQuestThings(
      { x: giver.wx, y: giver.wy, zoom: 1, viewportWidth: 1400, viewportHeight: 940 },
      [quest],
    );
    expect(images.map(({ item, done }) => ({ item, done }))).toEqual(
      bowls.map((_, i) =>
        indices.includes(i)
          ? { item: "lit-snack-bowl", done: true }
          : { item: "snack-spot", done: false },
      ),
    );
  };
  const nearBowl = (i: number) => {
    const bowl = required(bowls[i]);
    const seat = required(seats[i]).at;
    return { wx: 2 * bowl.wx - seat.wx, wy: 2 * bowl.wy - seat.wy };
  };

  try {
    const { server, transport } = original;
    await server.loadWorld(original.meta.id, {
      x: arrival.wx / 16,
      y: arrival.wy / 16,
      generation: original.generation,
    });
    const host = server.getLocalSession();
    await wait(server, 30);
    expect(original.quest(id, kind)).toBeUndefined();
    assertVisitors(original, []);
    expect(await request(original, "quest-accept", id)).toMatchObject({
      message: "Come back at night.",
    });
    clock(original).time = (20 * DAY_SECONDS) / 24;
    await wait(server, 15);
    expect(view(original)).toMatchObject({ progress: 0, timeWindow: "night" });
    expect(questChoice(host.player, server.entityManager.entities, [view(original)])).toMatchObject(
      {
        label: "Help",
        picture: { item: "snack-basket", mark: "?" },
        status: "Leave snacks for the night animals!",
      },
    );
    expect(await request(original, "quest-step", id)).toMatchObject(changed);
    expect(await request(original, "quest-accept", id)).toBeUndefined();
    expect(view(original)).toMatchObject({ progress: 1, holderId: host.player.id });
    expect(questCarried(view(original))).toBe("snack-basket");
    expect(await request(original, "quest-step", id)).toMatchObject(distant);
    assertVisitors(original, []);
    assertLights(original, []);
    transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
    await server.settle();
    const guest = required([...server.getSessions()].find(({ seat }) => seat === 1));
    setBodyPose(guest.player, nearBowl(2));
    await wait(server, 10);
    expect(
      questChoice(guest.player, server.entityManager.entities, [view(original)]),
    ).toMatchObject({
      label: "Place",
    });
    expect(await request(original, "quest-step", id, 1)).toBeUndefined();
    expect(view(original)).toMatchObject({ progress: 1, got: 4 });
    assertVisitors(original, [2]);
    assertLights(original, [2]);
    expect(await request(original, "quest-step", id, 1)).toMatchObject(distant);
    clock(original).time = DAY_SECONDS + (4.5 * DAY_SECONDS) / 24;
  } finally {
    await original.server.destroy();
  }

  const reopened = await openWorld(2026, original);
  try {
    const { server } = reopened;
    const host = server.getLocalSession();
    await wait(server, 45);
    expect(view(reopened)).toMatchObject({ progress: 1, got: 4 });
    expect(questCarried(view(reopened))).toBe("snack-basket");
    assertVisitors(reopened, [2]);
    assertLights(reopened, [2]);
    setBodyPose(host.player, nearBowl(1));
    await wait(server, 2);
    expect(await request(reopened, "quest-step", id)).toBeUndefined();
    expect(view(reopened)).toMatchObject({ progress: 1, got: 6 });
    const [visitor] = assertVisitors(reopened, [1, 2]);
    const fox = required(visitor);
    assertLights(reopened, [1, 2]);
    // The visitor feeds even with a player and potential prey nearby.
    setBodyPose(host.player, required(bowls[1]));
    const mouse = server.entityManager.spawn(
      createFauna("mouse", fox.position.wx + 24, fox.position.wy),
    );
    let nibbled = false;
    for (let frame = 0; frame < 270; frame++) {
      server.tick(1 / 60);
      if (frame % 30 === 0) {
        await server.settle();
        assertVisitors(reopened, [1, 2]);
      }
      nibbled ||= fox.fauna?.state === "action";
    }
    expect(nibbled).toBe(true);
    expect(fox.animalWork).toBeUndefined();
    expect(server.entityManager.byId.get(mouse.id)).toBe(mouse);
    expect(gap(host.player.position, fox.position)).toBeLessThan(26);

    setBodyPose(host.player, nearBowl(0));
    await wait(server, 2);
    const gems = gemsNear(server, required(bowls[0]));
    const before = gems();
    expect(await request(reopened, "quest-step", id)).toBeUndefined();
    expect(view(reopened)).toMatchObject({ progress: 2, feedback: plan.feedback });
    assertVisitors(reopened, [0, 1, 2]);
    assertLights(reopened, [0, 1, 2]);
    expect(await request(reopened, "quest-step", id)).toMatchObject(changed);
    expect(await request(reopened, "quest-accept", id)).toMatchObject(changed);
    expect(gems() - before).toBe(QUEST_REWARD_GEMS);
  } finally {
    await reopened.server.destroy();
  }

  const finished = await openWorld(2026, original);
  try {
    const { server } = finished;
    await wait(server, 45);
    expect(view(finished).progress).toBe(2);
    assertVisitors(finished, [0, 1, 2]);
    assertLights(finished, [0, 1, 2]);
    const lights = () =>
      playAtmosphere(clock(finished), {
        entities: [],
        eye: { x: giver.wx, y: giver.wy, z: 0, yaw: 0, pitch: 0 },
        scale: 1,
        region: { width: 1400, height: 940 },
        indoors: false,
        headset: false,
        worldLights: () => questNightLights([view(finished)]),
        seconds: 0,
      }).lights;
    expect(lights()).toEqual([]);
    clock(finished).time = DAY_SECONDS + (20 * DAY_SECONDS) / 24;
    expect(lights()).toHaveLength(3);
    expect(lights()).toEqual(
      bowls
        .map(({ wx, wy }) => ({
          x: 700 + wx - giver.wx,
          y: 470 + wy - giver.wy,
          radius: 44,
          strength: 0.75,
        }))
        .sort((a, b) => Math.hypot(a.x - 700, a.y - 470) - Math.hypot(b.x - 700, b.y - 470)),
    );
    const gems = gemsNear(server, required(bowls[0]));
    const before = gems();
    expect(await request(finished, "quest-step", id)).toMatchObject(changed);
    expect(gems()).toBe(before);
  } finally {
    await finished.server.destroy();
  }
}, 120_000);

it("reopens a firefly-chasing pet before and after Come, then follows co-op home across dawn", async () => {
  const seed = 2026;
  const kind = "firefly-pet";
  const original = await openWorld(seed);
  const { districts } = createGenerator(original.generation).terrain as NaturalStrategy;
  const plan = required(
    planQuests(required(districts.owner(0, -1)), seed).find((quest) => quest.kind === kind),
  );
  const { id, giver, picture } = plan;
  const arrival = required(plan.mapArrival);
  const animal = required(plan.pet);
  const yard = required(animal.yard);
  const { trail } = stepOf(plan, 0);
  const night = (20 * DAY_SECONDS) / 24;
  const dawn = (4.5 * DAY_SECONDS) / 24;
  const changed = { message: "This has already changed." };
  let world = original;
  const view = () => required(world.quest(id, kind));
  const clock = () => required(world.server.skyOf(world.server.getLocalSession()));
  const pet = () => required(featured(world.server, animal.featureId));
  const entities = () => world.server.entityManager.entities;
  const light = () => ({ ...pet().position, radius: 56, strength: 0.85 });
  const visibleLights = () =>
    playAtmosphere(clock(), {
      entities: [],
      eye: { x: pet().position.wx, y: pet().position.wy, z: 0, yaw: 0, pitch: 0 },
      scale: 1,
      region: { width: 1000, height: 800 },
      indoors: false,
      headset: false,
      worldLights: () => questNightLights([view()], entities()),
      seconds: 0,
    }).lights;
  const projected = { x: 500, y: 400, radius: 56, strength: 0.85 };
  const reopen = async () => {
    await world.server.destroy();
    world = await openWorld(seed, original);
    await wait(world.server, 40);
  };
  const joinGuide = async () => {
    const { server, transport } = world;
    transport.clientSend("local", { type: "join-seat", seat: 1, requestId: nextRequest++ });
    await server.settle();
    return required([...server.getSessions()].find(({ seat }) => seat === 1));
  };

  try {
    await world.server.loadWorld(original.meta.id, {
      x: arrival.wx / 16,
      y: arrival.wy / 16,
      generation: original.generation,
    });
    await wait(world.server, 30);
    const host = world.server.getLocalSession().player;
    expect(world.quest(id, kind)).toBeUndefined();
    expect(await request(world, "quest-accept", id)).toMatchObject({
      message: "Come back at night.",
    });

    clock().time = night;
    await wait(world.server, 2);
    expect(view()).toMatchObject({ progress: 0, timeWindow: "night" });
    expect(questChoice(host, entities(), [view()])).toMatchObject({
      label: "Help",
      status: plan.offer,
      picture: { item: picture, mark: "?" },
    });
    expect(questNightLights([view()], entities())).toEqual([]);
    expect(await request(world, "quest-accept", id)).toBeUndefined();
    expect(view().progress).toBe(1);
    await reopen();

    const searching = world.server.getLocalSession().player;
    expect(view().progress).toBe(1);
    expect(questTrails([view()])).toEqual([{ points: trail, dot: false }]);
    expect(await request(world, "quest-step", id)).toBeDefined();
    for (const at of trail.slice(1, -1)) await walk(world.server, searching, at, 128);
    await wait(world.server, 16);
    expect(questNightLights([view()], entities())).toEqual([light()]);
    expect(visibleLights()).toEqual([projected]);
    const partner = await joinGuide();
    for (let i = 0; i < 75; i++) {
      const { wx, wy } = pet().position;
      setBodyPose(partner.player, { wx: wx - 18, wy });
      world.server.tick(1 / 60);
      expect(["startle", "flee"]).not.toContain(pet().fauna?.state);
    }
    expect(questChoice(partner.player, entities(), [view()])).toMatchObject({
      label: "Come",
      picture: { item: picture, mark: "heart" },
    });

    const back = [...trail].reverse().slice(1);
    const turn = required(back[0]);
    const sought = light();
    setBodyPose(searching, { wx: searching.position.wx + 330, wy: searching.position.wy });
    expect(await request(world, "quest-step", id, 1)).toBeUndefined();
    expect(view().progress).toBe(2);
    await walk(world.server, partner.player, turn);
    await wait(world.server, 18);
    const midWalk = { ...pet().position };
    expect(gap(sought, midWalk)).toBeGreaterThan(15);
    expect(questNightLights([view()], entities())).toEqual([light()]);
    expect(visibleLights()).toEqual([projected]);
    clock().time = DAY_SECONDS + dawn - 1;
    await reopen();

    const local = world.server.getLocalSession().player;
    await wait(world.server, 90);
    expect(view().progress).toBe(2);
    expect(gap(pet().position, midWalk)).toBeLessThan(5);
    expect(visibleLights()).toEqual([]);
    const guide = await joinGuide();
    setBodyPose(guide.player, turn);
    await wait(world.server, 16);
    // The next player to come back can take over the walk.
    const gems = () => gemsNear(world.server, giver)() + guide.gameplaySession.gemsCollected;
    const before = gems();
    for (const at of back.slice(1)) await walk(world.server, guide.player, at);
    await wait(world.server, 240);
    expect(view()).toMatchObject({ progress: 3, feedback: plan.feedback });
    expect(gap(local.position, pet().position)).toBeGreaterThan(96);
    expect(gems() - before).toBe(5);
    expect(await request(world, "quest-step", id, 1)).toMatchObject(changed);
    expect(await request(world, "quest-accept", id, 1)).toMatchObject(changed);
    expect(gems() - before).toBe(5);

    setBodyPose(local, arrival);
    await reopen();
    expect(view().progress).toBe(3);
    expect(pet().fauna?.habitatBounds).toEqual(yard);
    expect(pet().fauna?.home).toEqual(animal.returnTo);
    expect(pet().position.wx).toBeGreaterThanOrEqual(yard.minX);
    expect(pet().position.wx).toBeLessThanOrEqual(yard.maxX);
    expect(pet().position.wy).toBeGreaterThanOrEqual(yard.minY);
    expect(pet().position.wy).toBeLessThanOrEqual(yard.maxY);
    expect(visibleLights()).toEqual([]);
    clock().time = DAY_SECONDS + night;
    expect(questNightLights([view()], entities())).toEqual([light()]);
    expect(visibleLights()).toEqual([projected]);
  } finally {
    await world.server.destroy();
  }
}, 120_000);
