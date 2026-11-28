import { afterEach, describe, expect, it, vi } from "vitest";
import { createProp } from "../entities/PropFactories.js";
import type { SavedMeta } from "../persistence/SaveManager.js";
import type { ServerMessage, SyncSkyMessage } from "../shared/protocol.js";
import { required } from "../shared/required.js";
import { SLEEP_FADE_IN_MS, SLEEP_FADE_OUT_MS, SLEEP_HOLD_MS } from "../sky/BedSleep.js";
import { DAY_SECONDS, START_SECONDS } from "../sky/Sky.js";
import type { GameServer } from "./GameServer.js";
import { memoryServer } from "./test/MemoryServer.js";

const servers: GameServer[] = [];
afterEach(async () => {
  vi.useRealTimers();
  for (const server of servers.splice(0)) await server.destroy();
});

async function start() {
  const rig = await memoryServer();
  servers.push(rig.server);
  rig.server.broadcasting = true;
  const messages: ServerMessage[] = [];
  rig.transport.clientSide.onMessage((message) => messages.push(message));
  const session = required(rig.server.getLocalSession());
  session.editorEnabled = false;
  return { ...rig, session, messages };
}

describe("sleeping in beds on the server", () => {
  it("broadcasts sleep-night, advances the world clock to 8 AM at dark midpoint, and saves skyTime", async () => {
    vi.useFakeTimers();
    const { server, transport, stores, session, messages } = await start();
    const clock = required(server.skyOf(session));
    // Set clock to 10 PM on day 1.
    clock.time = (22 * DAY_SECONDS) / 24;
    server.tick(1 / 60);

    const bed = createProp(
      "prop-interior-furniture:single-bed",
      session.player.position.wx + 12,
      session.player.position.wy + 4,
    );
    server.propManager.add(bed);

    transport.clientSide.send({ type: "sleep-bed", requestId: 10, propId: bed.id });

    // Immediately broadcasts sleep-night while clock is still at 10 PM (before fade completes).
    const nightMsg = messages.find((m) => m.type === "sleep-night");
    expect(nightMsg).toEqual({
      type: "sleep-night",
      fadeOutMs: SLEEP_FADE_OUT_MS,
      holdMs: SLEEP_HOLD_MS,
      fadeInMs: SLEEP_FADE_IN_MS,
    });
    expect(clock.time).toBeCloseTo((22 * DAY_SECONDS) / 24, 1);

    // Advance past fade-out: clock jumps to 8 AM next day and request completes.
    await vi.advanceTimersByTimeAsync(SLEEP_FADE_OUT_MS);
    expect(clock.time).toBe(DAY_SECONDS + START_SECONDS);
    expect(messages).toContainEqual({ type: "sleep-done", requestId: 10 });

    // Next server tick replicates the new morning sky to clients.
    server.tick(1 / 60);
    const sky = messages.filter((m): m is SyncSkyMessage => m.type === "sync-sky").at(-1);
    expect(sky?.time).toBeCloseTo(DAY_SECONDS + START_SECONDS + 1 / 60, 4);

    // A second sleep during the cooldown does not skip another day.
    transport.clientSide.send({ type: "sleep-bed", requestId: 11, propId: bed.id });
    await vi.advanceTimersByTimeAsync(10);
    expect(messages.filter((m) => m.type === "sleep-night")).toHaveLength(1);
    expect(clock.time).toBeCloseTo(DAY_SECONDS + START_SECONDS + 1 / 60, 4);

    // Flushing persists the morning clock.
    await server.flushAsync();
    const saved = (await stores.get("test")?.get("meta", "state")) as SavedMeta;
    expect(saved.skyTime).toBeCloseTo(DAY_SECONDS + START_SECONDS + 1 / 60, 4);
  });

  it("rejects sleeping when too far, on non-beds, or in edit mode", async () => {
    const { server, transport, session, messages } = await start();
    const farBed = createProp(
      "prop-park-sleepingBag",
      session.player.position.wx + 120,
      session.player.position.wy,
    );
    const dresser = createProp(
      "prop-interior-furniture:dresser",
      session.player.position.wx + 10,
      session.player.position.wy,
    );
    const nearBag = createProp(
      "prop-park-sleepingBag",
      session.player.position.wx + 8,
      session.player.position.wy + 8,
    );
    server.propManager.add(farBed);
    server.propManager.add(dresser);
    server.propManager.add(nearBag);

    transport.clientSide.send({ type: "sleep-bed", requestId: 20, propId: farBed.id });
    transport.clientSide.send({ type: "sleep-bed", requestId: 21, propId: dresser.id });
    session.editorEnabled = true;
    transport.clientSide.send({ type: "sleep-bed", requestId: 22, propId: nearBag.id });
    await server.settle();

    expect(messages).toContainEqual({
      type: "request-error",
      requestId: 20,
      message: "Move closer to the bed.",
    });
    expect(messages).toContainEqual({
      type: "request-error",
      requestId: 21,
      message: "Move closer to the bed.",
    });
    expect(messages).toContainEqual({
      type: "request-error",
      requestId: 22,
      message: "Sleeping is unavailable right now.",
    });
  });
});
