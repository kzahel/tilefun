import { afterEach, describe, expect, it } from "vitest";
import { createChicken } from "../entities/Chicken.js";
import { createProp } from "../entities/PropFactories.js";
import { FARM_EGG, FARM_FACTORIES, SCATTERED_CORN } from "../farming/FarmActors.js";
import { CORN } from "../inventory/Inventory.js";
import { decodeActor, encodeActor } from "../persistence/ActorRecords.js";
import type { SavedMeta } from "../persistence/SaveManager.js";
import type { ServerMessage, SyncSkyMessage } from "../shared/protocol.js";
import { required } from "../shared/required.js";
import { DAY_SECONDS, START_SECONDS } from "../sky/Sky.js";
import { createFauna } from "../wildlife/Fauna.js";
import { createPredator } from "../wildlife/Predator.js";
import { createRobin } from "../wildlife/Robin.js";
import type { GameServer } from "./GameServer.js";
import { setInventory } from "./PlayerInventory.js";
import { SkyClocks } from "./SkyClocks.js";
import { memoryServer } from "./test/MemoryServer.js";

const servers: GameServer[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.destroy();
});

async function start() {
  const rig = await memoryServer();
  servers.push(rig.server);
  rig.server.broadcasting = true;
  const messages: ServerMessage[] = [];
  rig.transport.clientSide.onMessage((message) => messages.push(message));
  const synced = () => messages.filter((m): m is SyncSkyMessage => m.type === "sync-sky");
  const rcon = (command: string) =>
    rig.transport.clientSide.send({ type: "rcon", requestId: 1, command });
  const output = () =>
    messages.flatMap((message) => (message.type === "rcon-response" ? message.output : []));
  return { ...rig, messages, synced, rcon, output };
}

describe("world clocks", () => {
  it("share one clock between a world's realms, counted once per server tick", () => {
    const clocks = new SkyClocks();
    const outdoors = clocks.adopt("world", 7, undefined);
    const interior = clocks.adopt("world", 7, undefined);
    expect(interior).toBe(outdoors);
    expect(outdoors).toMatchObject({ seed: 7, time: START_SECONDS });
    for (let tick = 0; tick < 60; tick++) {
      clocks.tick++;
      outdoors.advance(1 / 60);
      interior.advance(1 / 60);
    }
    expect(outdoors.time).toBeCloseTo(START_SECONDS + 1, 9);
    expect(clocks.adopt("other", 7, undefined).time).toBe(START_SECONDS);
  });

  it("take the latest time any of the world's realms saved", () => {
    const clocks = new SkyClocks();
    // An interior loaded first with an older save, then its world with a newer one.
    expect(clocks.adopt("world", 7, 900).time).toBe(900);
    expect(clocks.adopt("world", 7, 2500).time).toBe(2500);
    expect(clocks.adopt("world", 7, 1200).time).toBe(2500);
    expect(clocks.adopt("world", 7, Number.NaN).time).toBe(2500);
    clocks.forget("world");
    expect(clocks.adopt("world", 7, undefined).time).toBe(START_SECONDS);
  });

  it("restores the furthest weather offset across a world's saves", () => {
    const clocks = new SkyClocks();
    const clock = clocks.adopt("world", 7, 900, 200);
    expect(clock.weatherOffset).toBe(200);
    clocks.adopt("world", 7, 1200);
    clocks.adopt("world", 7, 900, 150);
    expect(clock.weatherOffset).toBe(200);
    expect(clocks.adopt("world", 7, 900, 250).weatherOffset).toBe(250);
    expect(clocks.adopt("other", 7, undefined).weatherOffset).toBe(0);
  });
});

describe("the world's clock on a server", () => {
  it("sends the clock once and lets frame ticks carry it", async () => {
    const { server, synced, messages } = await start();
    for (let tick = 0; tick < 120; tick++) server.tick(1 / 60);
    const [sky, ...more] = synced();
    expect(more).toEqual([]);
    expect(sky).toMatchObject({ seed: 42 });
    expect(sky?.weather).toBeUndefined();
    const clock = server.skyOf(server.getLocalSession());
    expect(clock?.time).toBeCloseTo(START_SECONDS + 2, 6);
    // The replica's arithmetic: the given time plus the ticks since.
    const frame = messages.filter((message) => message.type === "frame").at(-1);
    if (!sky || frame?.type !== "frame") throw Error("No sky or frame");
    expect(sky.time + (frame.serverTick - sky.tick) / 60).toBeCloseTo(clock?.time ?? 0, 6);
  });

  it("moves forward on a time command and tells its replicas", async () => {
    const { server, synced, rcon, output } = await start();
    server.tick(1 / 60);
    rcon("time night");
    expect(output().at(-1)).toMatch(/^Day 1, 9:00 PM, /);
    server.tick(1 / 60);
    expect(synced()).toHaveLength(2);
    expect(synced()[1]?.time).toBeCloseTo((21 * DAY_SECONDS) / 24, 1);
    // Morning again is tomorrow's: the clock never runs back.
    rcon("time morning");
    expect(output().at(-1)).toMatch(/^Day 2, 8:00 AM, /);
    rcon("time 25");
    expect(output().at(-1)).toMatch(/^Usage: time /);
    expect(server.skyOf(server.getLocalSession())?.time).toBe(DAY_SECONDS + START_SECONDS);
  });

  it("holds weather on command until it is released", async () => {
    const { server, synced, rcon, output } = await start();
    server.tick(1 / 60);
    rcon("weather storm");
    expect(output()).toContain("Weather: storm (held)");
    server.tick(1 / 60);
    expect(synced().at(-1)?.weather).toBe("storm");
    rcon("weather sideways");
    expect(output().at(-1)).toMatch(/^Usage: weather /);
    rcon("weather auto");
    server.tick(1 / 60);
    expect(synced()).toHaveLength(3);
    expect(synced().at(-1)?.weather).toBeUndefined();
  });

  it("lets the phone skip out of held weather", async () => {
    const { server, synced, rcon, transport, output } = await start();
    rcon("weather storm");
    transport.clientSide.send({ type: "skip-time", to: "weather", requestId: 2 });
    server.tick(1 / 60);
    rcon("weather");
    expect(synced().at(-1)?.weather).toBeUndefined();
    expect(synced().at(-1)?.weatherOffset).toBeGreaterThan(0);
    expect(
      output()
        .filter((line) => line.startsWith("Weather: "))
        .at(-1),
    ).not.toContain("storm");
  });

  it("saves the clock with the world", async () => {
    const { server, stores, rcon } = await start();
    rcon("time noon");
    for (let tick = 0; tick < 30; tick++) server.tick(1 / 60);
    await server.flushAsync();
    const saved = (await stores.get("test")?.get("meta", "state")) as SavedMeta;
    expect(saved.skyTime).toBeCloseTo(DAY_SECONDS / 2 + 0.5, 6);
  });

  it("settles robins on reachable crowns or on the ground and wakes them at dawn", async () => {
    const { server, rcon } = await start();
    const { wx, wy } = server.getLocalSession().player.position;
    const tree = server.propManager.add(createProp("prop-oak-tree", wx + 64, wy));
    const perched = server.entityManager.spawn(createRobin(tree.position.wx + 40, wy));
    const ground = server.entityManager.spawn(createRobin(wx - 64, wy));
    rcon("time night");
    for (let i = 0; i < 180; i++) server.tick(1 / 60);
    expect(perched.robin?.state).toBe("roost");
    expect(perched.wz).toBeGreaterThan(16);
    expect(ground.robin?.state).toBe("roost");
    expect(ground.wz ?? 0).toBeCloseTo(0);
    expect(decodeActor(encodeActor(perched))).toMatchObject({
      robin: { state: "roost", timer: perched.robin?.timer },
      sprite: { clip: 0, moving: false },
    });

    rcon("time 6");
    const heard = new Map<number, number>();
    for (let i = 0; i < 450 && heard.size < 2; i++) {
      server.tick(1 / 60);
      for (const bird of [perched, ground])
        if (bird.robin?.state === "wake" && !heard.has(bird.id)) {
          expect(bird.sprite?.clip).toBe(3);
          heard.set(bird.id, i);
        }
    }
    expect(heard.size).toBe(2);
    expect(heard.get(perched.id)).not.toBe(heard.get(ground.id));
  });

  it("rests the tawny owl by day and flies at night", async () => {
    const { server, rcon } = await start();
    const { wx, wy } = server.getLocalSession().player.position;
    const owl = server.entityManager.spawn(createPredator("owl", wx + 90, wy));
    for (let i = 0; i < 120; i++) server.tick(1 / 60);
    expect(owl.predator?.state).toBe("sleep");
    expect(owl.sprite?.clip).toBe(5);
    expect(owl.position.wx).toBeCloseTo(wx + 90);
    rcon("time night");
    let height = 0;
    for (let i = 0; i < 240 && height < 8; i++) {
      server.tick(1 / 60);
      height = owl.wz ?? 0;
    }
    expect(owl.predator?.state).toBe("flight");
    expect(height).toBeGreaterThanOrEqual(8);
    rcon("time morning");
    for (let i = 0; i < 180; i++) server.tick(1 / 60);
    expect(owl.predator?.state).toBe("sleep");
    expect(Math.abs(owl.wz ?? 0)).toBeLessThan(0.1);
  });

  it("keeps fowl still at night while preserving corn lures and egg interactions", async () => {
    const { server, transport, messages, rcon } = await start();
    const session = server.getLocalSession();
    session.editorEnabled = false;
    const player = session.player;
    const { wx, wy } = player.position;
    const manager = server.entityManager;
    const hen = manager.spawn(createFauna("chicken", wx + 56, wy));
    const rooster = manager.spawn(createFauna("rooster", wx + 56, wy - 40));
    const chick = manager.spawn(createFauna("chick", wx + 56, wy + 40));
    const legacy = manager.spawn(createChicken(wx - 56, wy));
    rcon("time night");
    for (let i = 0; i < 180; i++) server.tick(1 / 60);
    for (const fowl of [hen, rooster, chick, legacy]) {
      expect(fowl.wanderAI?.state).toBe("idle");
      expect(fowl.position.wx).toBeCloseTo(fowl === legacy ? wx - 56 : wx + 56);
    }

    const egg = manager.spawn(required(FARM_FACTORIES[FARM_EGG])(wx + 18, wy));
    transport.clientSide.send({
      type: "farm-action",
      requestId: 2,
      action: "break-egg",
      entityId: egg.id,
    });
    await server.settle();
    expect(messages).toContainEqual({ type: "farm-action-done", requestId: 2 });

    setInventory(session, { slots: [{ item: CORN, count: 1 }], selected: 0 });
    for (let i = 0; i < 30; i++) server.tick(1 / 60);
    expect(hen.fauna?.lured).toBe(true);
    expect(hen.position.wx).toBeLessThan(wx + 56);
    transport.clientSide.send({
      type: "farm-action",
      requestId: 3,
      action: "feed",
      entityId: hen.id,
    });
    await server.settle();
    expect(messages).toContainEqual({ type: "farm-action-done", requestId: 3 });
    const corn = manager.entities.filter((e) => e.type === SCATTERED_CORN);
    for (let i = 0; i < 360 && !hen.animalWork?.eaten; i++) server.tick(1 / 60);
    expect(corn.some((e) => e.workItem?.units === 0)).toBe(true);
    expect(hen.animalWork?.eaten).toBe(1);
  });
});
