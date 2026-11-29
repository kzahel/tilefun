import { afterEach, expect, it, vi } from "vitest";
import { CHUNK_SIZE_PX } from "../config/constants.js";
import { createPerson1 } from "../entities/Person.js";
import { createProp } from "../entities/PropFactories.js";
import type { SavedMeta } from "../persistence/SaveManager.js";
import type { QuestAction, QuestPlan } from "../quests/Quest.js";
import { required } from "../shared/required.js";
import { SLEEP_FADE_OUT_MS } from "../sky/BedSleep.js";
import { DAY_SECONDS, START_SECONDS } from "../sky/Sky.js";
import type { Realm } from "./Realm.js";
import { RealmQuests } from "./RealmQuests.js";
import { remote, start, stopDevices } from "./test/DeviceHarness.js";

const HOUR = DAY_SECONDS / 24;

afterEach(async () => {
  vi.useRealTimers();
  await stopDevices();
});

async function nightQuests() {
  const device = await start();
  const { server, transport, host } = device;
  const realm = (server as unknown as { activeRealm: Realm }).activeRealm;
  host.editorEnabled = false;
  server.broadcasting = true;
  const { wx, wy } = host.player.position;
  const giver = {
    featureId: "night-keeper",
    type: "person1",
    wx: wx + 12,
    wy,
    route: [{ wx: wx + 12, wy, waitSeconds: 30 }],
  };
  const person = createPerson1(giver.wx, giver.wy);
  person.proceduralId = giver.featureId;
  server.entityManager.spawn(person);
  const plan: QuestPlan = {
    id: "night-fire",
    kind: "campfire",
    timeWindow: "night",
    name: "Night fire",
    offer: "Light the fire!",
    picture: "lit-fire-circle",
    giver,
    steps: [{ do: "use", spot: { who: "place", at: { wx, wy } }, line: "", trail: [] }],
  };
  const cx = Math.floor(giver.wx / CHUNK_SIZE_PX);
  const cy = Math.floor(giver.wy / CHUNK_SIZE_PX);
  const other = { ...plan, id: "night-other" };
  const { timeWindow: _timeWindow, ...day } = plan;
  const quests = new RealmQuests(realm, (x, y) =>
    x === cx && y === cy ? [plan, other, { ...day, id: "any-hour" }] : [],
  );
  Object.assign(realm, { quests });
  const clock = required(server.skyOf(host));
  const tick = (count = 1) => {
    for (let step = 0; step < count; step++) server.tick(1 / 60);
  };
  const synced = (client = "local") => transport.messages(client, "sync-quests").at(-1)?.quests;
  const offered = (client?: string) => synced(client)?.map(({ id }) => id);
  const request = (action: QuestAction, requestId: number) =>
    transport.send("local", { type: "farm-action", action, questId: plan.id, requestId });
  return { ...device, realm, clock, quests, tick, synced, offered, request, cx, cy };
}

it("gates and replicates offers at dusk and dawn while accepted progress survives dawn and reload", async () => {
  const { clock, tick, synced, offered, transport, request, quests, server, stores, cx, cy } =
    await nightQuests();
  clock.time = 20 * HOUR - 2;
  tick(30);
  expect(offered()).toEqual(["any-hour"]);
  request("quest-accept", 10);
  expect(transport.messages("local", "request-error").at(-1)).toMatchObject({
    requestId: 10,
    message: "Come back at night.",
  });

  clock.time = 20 * HOUR - 0.01;
  tick();
  expect(offered()).toEqual(["night-fire", "night-other", "any-hour"]);
  expect(synced()?.[0]).toMatchObject({ timeWindow: "night", progress: 0 });
  request("quest-accept", 11);
  expect(transport.messages("local", "farm-action-done").at(-1)?.requestId).toBe(11);

  clock.time = DAY_SECONDS + 4.5 * HOUR - 0.01;
  tick();
  expect(offered()).toEqual(["night-fire", "any-hour"]);
  expect(synced()?.[0]?.progress).toBe(1);
  await server.flushAsync();
  const accepted = (await stores.get("test")?.get("meta", "state")) as SavedMeta;
  expect(accepted.quests?.["night-fire"]).toEqual({ cx, cy, progress: 1 });
  quests.load(accepted.quests);
  request("quest-step", 12);
  expect(transport.messages("local", "farm-action-done").at(-1)?.requestId).toBe(12);
  tick();
  expect(synced()?.[0]?.progress).toBe(2);
  await server.flushAsync();
  const completed = (await stores.get("test")?.get("meta", "state")) as SavedMeta;
  quests.load(completed.quests);
  expect(quests.views()).toMatchObject([{ id: "night-fire", timeWindow: "night", progress: 2 }]);
  clock.time = DAY_SECONDS + 20 * HOUR;
  tick();
  expect(synced()?.find(({ id }) => id === "night-fire")?.progress).toBe(2);
});

it("keeps clockless offers hidden until given a night clock", async () => {
  const { realm, clock, tick, offered, request, transport } = await nightQuests();
  realm.sky.clock = null;
  tick(30);
  expect(offered()).toEqual(["any-hour"]);
  request("quest-accept", 10);
  expect(transport.messages("local", "request-error").at(-1)?.message).toBe("Come back at night.");
  clock.time = 20 * HOUR;
  realm.sky.clock = clock;
  tick();
  expect(offered()).toContain("night-fire");
});

it("replicates phone skips to co-op players and saves the shared clock", async () => {
  const device = await nightQuests();
  const { server, transport, stores, clock, offered, tick } = device;
  await remote(device, "guest");
  tick(30);
  const before = clock.time;
  transport.send("guest", { type: "skip-time", requestId: 19, to: "weather" });
  expect(clock.time).toBe(before);
  expect(clock.weatherOffset).toBeGreaterThan(0);
  expect(transport.messages("guest", "time-skipped").at(-1)?.requestId).toBe(19);
  tick();
  for (const client of ["local", "guest"]) {
    expect(transport.messages(client, "sync-sky").at(-1)).toMatchObject({
      time: clock.time,
      weatherOffset: clock.weatherOffset,
    });
    expect(offered(client)).toEqual(["any-hour"]);
  }
  await server.flushAsync();
  expect(await stores.get("test")?.get("meta", "state")).toMatchObject({
    skyTime: clock.time,
    weatherOffset: clock.weatherOffset,
  });

  transport.send("guest", { type: "skip-time", requestId: 20, to: "night" });
  expect(clock.time).toBe(20 * HOUR);
  expect(transport.messages("guest", "time-skipped").at(-1)?.requestId).toBe(20);
  transport.send("local", { type: "skip-time", requestId: 21, to: "night" });
  expect(clock.time).toBe(20 * HOUR);
  tick();
  for (const client of ["local", "guest"]) {
    expect(transport.messages(client, "sync-sky").at(-1)?.time).toBeCloseTo(20 * HOUR, 1);
    expect(offered(client)).toContain("night-fire");
  }
  transport.send("local", { type: "skip-time", requestId: 22, to: "morning" });
  expect(clock.time).toBe(DAY_SECONDS + START_SECONDS);
  tick();
  for (const client of ["local", "guest"]) {
    expect(transport.messages(client, "sync-sky").at(-1)?.time).toBeCloseTo(clock.time, 6);
    expect(offered(client)).toEqual(["any-hour"]);
  }
  await server.flushAsync();
  expect(await stores.get("test")?.get("meta", "state")).toMatchObject({ skyTime: clock.time });
});

it("refreshes the existing offers after console time changes and bed sleep", async () => {
  const { server, host, transport, tick, offered } = await nightQuests();
  vi.useFakeTimers();
  tick(30);
  transport.send("local", { type: "rcon", requestId: 30, command: "time night" });
  tick();
  expect(offered()).toContain("night-fire");
  const { wx, wy } = host.player.position;
  const bed = server.propManager.add(createProp("prop-interior-furniture:single-bed", wx + 12, wy));
  transport.send("local", { type: "sleep-bed", requestId: 31, propId: bed.id });
  await vi.advanceTimersByTimeAsync(SLEEP_FADE_OUT_MS);
  tick();
  expect(transport.messages("local", "sleep-done").at(-1)?.requestId).toBe(31);
  expect(offered()).toEqual(["any-hour"]);
});
