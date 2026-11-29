// Quest capture: an isolated Vite server, bundled Chromium and a fresh regional
// world. Finds a town's quest on the Map, travels there and plays it with the
// keyboard, the way a player does, photographing each stage. Captures are
// evidence, not image assertions; `RealmQuests.test.ts` owns the rules.
//
//   node scripts/quests/capture.mjs [--quest=pet|deliver|fetch|tree|greet|collect|tend|clear|picnic|plant-tree|light-lanterns|light-park-lamps|fireflies|stars|midnight-campfire|walk-home|bedtime|owl|snacks|firefly-pet|teddy-clinic|mail-round|suitcase|campfire|buried-treasure|lake-ball|right-flower|hens-out|sort-pallet|smoke|tow-home|fill-hole|one-lap|big-jump|school-bus]
//     [--out=DIR] [--seed=N]
//     [--town=N] [--headed]
//
// `--quest` chooses a lost pet (the default), a delivery, a fetch, a cat in a tree,
// one of the easy ones in a park, the picnic, or a quest at a town venue.
// `--town` picks the Nth quest of that kind the Map lists (0 is the first).
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const requested = option("quest", "pet");
const aliases = {
  stars: "shooting-stars",
  bedtime: "bedtime-fetch",
  owl: "owl-watch",
  snacks: "midnight-snacks",
};
const wanted = aliases[requested] ?? requested;
const present = wanted === "deliver";
const fetching = wanted === "fetch";
const rescue = wanted === "tree";
/** The easy ones in a park: everything is in sight of whoever asks. */
const EASY = {
  greet: "High five",
  collect: "Pick up",
  tend: "Water the flowers",
  clear: /Chop the branches|Clean up litter/,
};
const easy = wanted in EASY;
const picnic = wanted === "picnic";
const planting = wanted === "plant-tree";
const lanterns = wanted === "light-lanterns";
const parkLamps = wanted === "light-park-lamps";
const fireflies = wanted === "fireflies";
const stars = wanted === "shooting-stars";
const midnight = wanted === "midnight-campfire";
const walkHome = wanted === "walk-home";
const bedtime = wanted === "bedtime-fetch";
const owlWatch = wanted === "owl-watch";
const snacks = wanted === "midnight-snacks";
const fireflyPet = wanted === "firefly-pet";
const nightQuest =
  parkLamps ||
  fireflies ||
  stars ||
  midnight ||
  walkHome ||
  bedtime ||
  owlWatch ||
  snacks ||
  fireflyPet;
const teddy = wanted === "teddy-clinic";
const mail = wanted === "mail-round";
const suitcase = wanted === "suitcase";
const campfire = wanted === "campfire";
const treasure = wanted === "buried-treasure";
const lakeBall = wanted === "lake-ball";
const flower = wanted === "right-flower";
const salvage = wanted === "sort-pallet";
const smoke = wanted === "smoke";
const towing = wanted === "tow-home";
const filling = wanted === "fill-hole";
const lap = wanted === "one-lap";
const jump = wanted === "big-jump";
const busRun = wanted === "school-bus";
const hens = wanted === "hens-out";
const kind =
  easy ||
  picnic ||
  planting ||
  lanterns ||
  nightQuest ||
  teddy ||
  mail ||
  suitcase ||
  campfire ||
  treasure ||
  lakeBall ||
  flower ||
  hens ||
  salvage ||
  smoke ||
  towing ||
  filling ||
  lap ||
  jump ||
  busRun
    ? wanted
    : present
      ? "delivery"
      : fetching
        ? "fetch"
        : rescue
          ? "tree-rescue"
          : "lost-pet";
const temp = await mkdtemp(path.join(os.tmpdir(), "tilefun-quest-"));
const output = path.resolve(option("out", path.join(os.tmpdir(), "tilefun-quest-captures")));
await mkdir(output, { recursive: true });

const server = await createServer({
  configFile: false,
  base: "/tilefun/",
  cacheDir: path.join(temp, "vite-cache"),
  optimizeDeps: { entries: ["index.html"] },
  plugins: [react()],
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  logLevel: "error",
});
let browser;
const report = { output, shots: [], errors: [], missing: [], stages: [] };
try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}/tilefun`;
  browser = await chromium.launch({
    headless: !process.argv.includes("--headed"),
    channel: "chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: filling || lap || jump || busRun,
  });
  if (
    nightQuest ||
    flower ||
    hens ||
    salvage ||
    smoke ||
    towing ||
    filling ||
    lap ||
    jump ||
    busRun
  )
    await page.addInitScript(() => {
      const say = speechSynthesis.speak.bind(speechSynthesis);
      window.questSpeech = [];
      speechSynthesis.speak = (line) => {
        window.questSpeech.push(line.text);
        say(line);
      };
    });
  page.on("pageerror", (error) => report.errors.push(error.message));
  page.on("console", (message) => {
    // The isolated server has no site icon.
    if (message.type() === "error" && !message.location()?.url.endsWith("/favicon.ico"))
      report.errors.push(`console: ${message.text()} ${message.location()?.url ?? ""}`);
  });
  page.context().on("response", (response) => {
    if (response.status() >= 400) report.missing.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(`${origin}/tools.html`);
  const seed = Number(
    option(
      "seed",
      nightQuest ||
        suitcase ||
        treasure ||
        lakeBall ||
        flower ||
        hens ||
        salvage ||
        smoke ||
        towing ||
        filling ||
        lap ||
        jump
        ? "2026"
        : mail
          ? "23"
          : planting || teddy || busRun
            ? "4"
            : "1",
    ),
  );
  const generation = await page.evaluate(async (seed) => {
    const { createDescriptor } = await import("/tilefun/src/generation/GenerationDescriptor.ts");
    return createDescriptor("regional", seed);
  }, seed);
  await page.goto(
    `${origin}/?nogamepad&generation=${encodeURIComponent(JSON.stringify(generation))}`,
  );
  await page.getByRole("button", { name: "New World", exact: true }).click();
  const playing = () =>
    page.waitForFunction(
      () => {
        const canvas = document.querySelector("#game");
        const game = canvas?.__game;
        return canvas?.dataset.ready === "true" && game && !game.mainMenu.visible;
      },
      undefined,
      { timeout: 60_000 },
    );
  await playing();
  let questId;
  const state = () =>
    page.evaluate(
      ([questId, kind]) => {
        const g = document.querySelector("#game").__game;
        const player = { ...g.stateView.playerEntity.position };
        const near = (q) => Math.hypot(q.giver.wx - player.wx, q.giver.wy - player.wy);
        const quests = g.stateView.quests
          .filter((q) => q.kind === kind)
          .sort((a, b) => near(a) - near(b));
        const quest = quests.find((q) => q.id === questId) ?? quests[0];
        const pet = g.stateView.entities.find((e) => e.id === quest?.pet?.id);
        return {
          player,
          gems: g.stateView.gemsCollected,
          known: quests.length,
          quest: quest?.id,
          progress: quest?.progress,
          giver: quest?.giver,
          trail: quest?.steps[0]?.trail,
          pet: pet ? { ...pet.position, wz: pet.wz } : (quest?.pet?.at ?? null),
          ...(kind === "walk-home"
            ? {
                escort: quest?.escort,
                porch: quest?.steps[0]?.result?.at,
                neighbour: g.stateView.entities.find((e) => e.id === quest?.giverId)?.position,
              }
            : {}),
          ...(kind === "hens-out"
            ? {
                followers: (quest?.followers ?? []).map((follower) => ({
                  ...follower,
                  at:
                    g.stateView.entities.find((e) => e.id === follower.id)?.position ?? follower.at,
                })),
              }
            : {}),
          ...(kind === "tow-home"
            ? {
                delivery: quest?.steps[0]?.delivery,
                mount: g.stateView.playerEntity.parentId,
                vehicles: g.stateView.entities
                  .filter(
                    (e) => e.type === "vehicle-v1:tow-truck" || e.type === "vehicle-v1:race-coupe",
                  )
                  .map((e) => ({
                    id: e.id,
                    ...e.position,
                    heading: e.vehicleHeading,
                    towTarget: e.towTargetId,
                  })),
              }
            : {}),
          ...(kind === "smoke"
            ? {
                delivery: quest?.steps[0]?.delivery,
                bin: quest?.steps[1]?.at,
                mount: g.stateView.playerEntity.parentId,
                engine: g.stateView.entities
                  .filter((e) => e.type === "vehicle-v1:fire-truck-ladder-1")
                  .map((e) => ({ id: e.id, ...e.position, heading: e.vehicleHeading })),
              }
            : {}),
          ...(kind === "fill-hole"
            ? {
                delivery: quest?.steps[quest.progress - 1]?.delivery,
                square: quest?.steps[1]?.at,
                mount: g.stateView.playerEntity.parentId,
                truck: g.stateView.entities
                  .filter((e) => e.type === "vehicle-v1:dump-truck")
                  .map((e) => ({
                    id: e.id,
                    ...e.position,
                    heading: e.vehicleHeading ?? 0,
                    tilt: e.vehicleBedTilt ?? 0,
                  })),
              }
            : {}),
          ...(kind === "big-jump"
            ? {
                gate: quest?.steps[0]?.gateRun?.gates[0],
                star: quest?.steps[0]?.result?.at,
                cue: quest?.gateCue,
                flying: quest?.gateInFlight,
                rally: g.stateView.entities
                  .filter((e) => e.type === "vehicle-v1:rally-hatchback")
                  .map((e) => ({ id: e.id, ...e.position, height: e.wz ?? 0 })),
                waves: quest?.witnessIds?.map(
                  (id) => g.stateView.entities.find((e) => e.id === id)?.hand,
                ),
              }
            : {}),
          ...(kind === "school-bus"
            ? {
                delivery: quest?.steps[quest.progress - 1]?.delivery,
                stops: quest?.steps[0]?.passengers,
                school: quest?.steps[1]?.at,
                children: quest?.witnessIds?.map(
                  (id) => g.stateView.entities.find((e) => e.id === id)?.position,
                ),
                buses: g.stateView.entities
                  .filter((e) => e.type === "vehicle-v1:school-bus")
                  .map((e) => ({
                    id: e.id,
                    ...e.position,
                    heading: e.vehicleHeading ?? 0,
                    speed: Math.hypot(e.velocity?.vx ?? 0, e.velocity?.vy ?? 0),
                  })),
              }
            : {}),
          ...(kind === "one-lap"
            ? {
                gates: quest?.steps[0]?.gateRun?.gates,
                mount: g.stateView.playerEntity.parentId,
                coupes: g.stateView.entities
                  .filter((e) => e.type === "vehicle-v1:rosso-coupe")
                  .map((e) => ({ id: e.id, ...e.position, heading: e.vehicleHeading ?? 0 })),
              }
            : {}),
          ...(kind === "sort-pallet"
            ? {
                delivery: quest?.steps[0]?.delivery,
                mount: g.stateView.playerEntity.parentId,
                gear: g.stateView.entities
                  .filter(
                    (e) => e.type === "vehicle-v1:forklift" || e.type === "construction-pallet",
                  )
                  .map((e) => ({ id: e.id, ...e.position, z: e.wz ?? 0 })),
              }
            : {}),
          friend: quest?.steps.find((step) => step.spot === "person")?.at ?? null,
          place:
            quest?.steps.find((step) => step.spot === "place" && step.do !== "collect")?.at ?? null,
          holder: quest?.holderId ?? null,
          got: quest?.got ?? 0,
          ...(kind === "buried-treasure" ? { thingOrder: quest?.thingOrder?.[1] ?? [] } : {}),
          led: quest?.led ?? 0,
          spread: quest?.spread ?? null,
          parts: quest?.steps[0]?.parts ?? [],
          things: quest?.steps[0]?.things ?? [],
          ...(["bedtime-fetch", "owl-watch", "midnight-snacks", "firefly-pet"].includes(kind)
            ? { offer: quest?.offer }
            : {}),
          ...(kind === "owl-watch"
            ? {
                owlType: pet?.type,
                owlHoot: quest?.owlHoot,
                returnTrail: quest?.steps[1]?.trail,
                lamp: quest?.steps[1]?.result?.at,
              }
            : {}),
          ...(kind === "fireflies" ? { jar: quest?.steps[1]?.result?.at } : {}),
          ...(kind === "shooting-stars" ? { keepsake: quest?.steps[1]?.result?.at } : {}),
          ...(kind === "right-flower"
            ? {
                options: quest?.steps[0]?.match?.options ?? [],
                retry: quest?.steps[0]?.match?.retry,
              }
            : {}),
          ...(kind === "mail-round" ? { thingTrails: quest?.steps[0]?.thingTrails ?? [] } : {}),
          tool: quest?.steps[0]?.tool ?? null,
          hand: g.stateView.inventory?.slots[g.stateView.inventory.selected ?? -1]?.item ?? null,
          picture: quest?.picture,
          prompt: document.querySelector(".farm-control:not([hidden])")?.textContent ?? "",
        };
      },
      [questId, kind],
    );
  const shoot = async (name, settle = 700) => {
    await page.waitForTimeout(settle);
    const file = path.join(output, `${name}.png`);
    await page.screenshot({ path: file });
    const { trail: _, ...rest } = await state();
    report.shots.push({ name, file, ...rest });
  };
  await page.waitForTimeout(Number(option("settle", "5000")));
  await shoot("0-where-the-world-starts");

  // Find the quest the way a player can: the Map lists every town's, and travels there.
  await page.getByTestId("open-world-map").click();
  const mapName = {
    ...EASY,
    "lost-pet": "Lost",
    delivery: "Deliver",
    fetch: "Fetch",
    "tree-rescue": "Cat in a tree",
    picnic: "A picnic",
    "plant-tree": "Plant a tree",
    "light-lanterns": "Light the lanterns",
    "light-park-lamps": "Light the park lamps",
    fireflies: "Catch fireflies",
    "shooting-stars": "Fallen shooting stars",
    "midnight-campfire": "Midnight campfire",
    "walk-home": "Walk me home",
    "bedtime-fetch": /Fetch (a bedtime book|warm milk|a nightlight)$/,
    "owl-watch": "Find the hooting owl",
    "midnight-snacks": "Midnight snacks",
    "firefly-pet": /Firefly-chasing (dog|cat)$/,
    "teddy-clinic": "Teddy clinic",
    "mail-round": "Mail round",
    suitcase: "Suitcase for",
    campfire: "Campfire",
    "buried-treasure": "Buried treasure",
    "lake-ball": "Ball on the water",
    "right-flower": "The right flower",
    "hens-out": "Hens are out",
    "sort-pallet": "Sort the pallet",
    smoke: "Smoke!",
    "tow-home": "Tow it home",
    "fill-hole": "Fill the hole",
    "one-lap": "One lap",
    "big-jump": "Big jump",
    "school-bus": "School bus run",
  }[kind];
  const places = page.locator('[data-testid="world-map-outing"]', { hasText: mapName });
  if (nightQuest) {
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    if (await places.count()) throw new Error(`The ${mapName} offer appeared before night`);
    await page.getByRole("button", { name: "Close map" }).click();
    const skip = page.getByTestId("phone-skip");
    await page.keyboard.press("KeyP");
    await skip.getByText("Night", { exact: false }).waitFor();
    await skip.click();
    await page
      .getByTestId("phone-time")
      .filter({ hasText: /^8:\d\d PM$/ })
      .waitFor();
    await page.keyboard.press("KeyP");
    await page.getByTestId("open-world-map").click();
  }
  if (
    treasure ||
    lakeBall ||
    flower ||
    hens ||
    salvage ||
    smoke ||
    towing ||
    filling ||
    lap ||
    jump ||
    busRun
  ) {
    const settledMap = page.locator('[data-testid="world-map"][data-settled="true"]');
    await settledMap.waitFor();
    for (let i = 0; i < 2 && !(await places.count()); i++) {
      await page.getByRole("button", { name: "Zoom out" }).click();
      await settledMap.waitFor();
    }
  }
  await places.first().waitFor({ timeout: 30_000 });
  report.mapQuests = await places.allTextContents();
  const town = option("town", suitcase ? undefined : "0");
  const pick =
    town === undefined
      ? places.and(page.locator(`[data-outing-id="${(await state()).quest}"]`))
      : places.nth(Number(town));
  const questName = await pick.textContent();
  if (nightQuest && !questName.startsWith("❗🌙")) throw new Error("Missing moon on the Map");
  if (
    nightQuest ||
    campfire ||
    treasure ||
    lakeBall ||
    flower ||
    hens ||
    salvage ||
    smoke ||
    towing ||
    filling ||
    lap ||
    jump ||
    busRun
  )
    questId = await pick.getAttribute("data-outing-id");
  await pick.click();
  await shoot("0-map-with-quests");
  await page.getByRole("button", { name: "Travel to selected point" }).click();
  await page.waitForFunction(
    (selected) => {
      const game = document.querySelector("#game").__game;
      const { wx, wy } = game.stateView.playerEntity.position;
      return (
        document.querySelector('[data-testid="world-map"]')?.hidden &&
        game.stateView.quests.some(
          (q) =>
            (!selected || q.id === selected) && Math.hypot(q.giver.wx - wx, q.giver.wy - wy) < 200,
        )
      );
    },
    questId,
    { timeout: 60_000 },
  );
  await playing();
  const quest = await state();
  questId = quest.quest;
  const KEYS = { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS" };
  /** Hold the movement keys toward a world point until the player is there. */
  const walkTo = async (to, reach = 5) => {
    const held = new Set();
    const hold = async (wanted) => {
      for (const key of held) {
        if (wanted.has(key)) continue;
        held.delete(key);
        await page.keyboard.up(key);
      }
      for (const key of wanted) {
        if (held.has(key)) continue;
        held.add(key);
        await page.keyboard.down(key);
      }
    };
    for (let guard = 0; guard < 1200; guard++) {
      const { player } = await state();
      const dx = to.wx - player.wx,
        dy = to.wy - player.wy;
      if (Math.hypot(dx, dy) <= reach) break;
      const wanted = new Set();
      if (Math.abs(dx) > reach / 2) wanted.add(dx < 0 ? KEYS.left : KEYS.right);
      if (Math.abs(dy) > reach / 2) wanted.add(dy < 0 ? KEYS.up : KEYS.down);
      await hold(wanted);
      await page.waitForTimeout(40);
    }
    await hold(new Set());
  };
  /** Wait for the quest's progress: 0 on offer, then one for each step begun. */
  const stage = async (wanted) => {
    await page.waitForFunction(
      ([id, wanted]) =>
        document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id)
          ?.progress === wanted,
      [questId, wanted],
      { timeout: 15_000 },
    );
    report.stages.push(wanted);
  };

  const holdUntil = async (keys, reached, limit = 250) => {
    for (const key of keys) await page.keyboard.down(key);
    try {
      for (let i = 0; i < limit; i++) {
        if (await reached()) return;
        await page.waitForTimeout(20);
      }
      throw new Error(`Did not reach the target with ${keys}: ${JSON.stringify(await state())}`);
    } finally {
      for (const key of keys) await page.keyboard.up(key);
    }
  };

  await page.waitForTimeout(2000);
  await shoot("1-arrived-from-the-map");
  if (bedtime || owlWatch || snacks || fireflyPet) {
    const { prompt } = await state();
    if (!prompt.includes("Help") || !prompt.includes(quest.offer))
      throw new Error(`Expected the Help prompt on arrival, received ${prompt}`);
  } else await walkTo({ wx: quest.giver.wx - 4, wy: quest.giver.wy + 20 });
  if (owlWatch) {
    if (quest.owlType !== "wildlife-owl-predator-v1" || quest.pet.wz < 30)
      throw new Error("The tawny owl is missing from its crown");
    await page.evaluate((id) => {
      const game = document.querySelector("#game").__game;
      const audio = game.audioManager.animals;
      const play = audio.play.bind(audio);
      window.questOwlCalls = [];
      audio.play = (actorId, ...args) => {
        const played = play(actorId, ...args);
        const owl = game.stateView.quests.find((q) => q.id === id);
        if (played && actorId === owl?.pet?.id) window.questOwlCalls.push(owl.progress);
        return played;
      };
    }, questId);
  }
  await shoot("2-offer-bubble-and-prompt");
  if (lap || jump) await page.locator(".farm-control button").filter({ hasText: "Help" }).tap();
  else await page.keyboard.press("KeyE");
  if (fireflyPet) {
    const { trail, giver, picture } = quest;
    const animal = picture === "glow-dog" ? "dog" : "cat";
    if (!questName.endsWith(animal) || quest.offer !== `My ${animal} is chasing fireflies!`)
      throw new Error("The Map, picture and offer do not agree on the pet");
    const collar = () =>
      page.evaluate(async (id) => {
        const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
        const { isNightTime } = await import("/tilefun/src/sky/Sky.ts");
        const { stateView } = document.querySelector("#game").__game;
        const quest = stateView.quests.find((candidate) => candidate.id === id);
        if (!quest || !isNightTime(stateView.sky.now?.time))
          throw new Error("Pet quest or night is missing");
        const pet = stateView.entities.find((actor) => actor.id === quest.pet?.id);
        const [light, ...extra] = questNightLights([quest], stateView.entities);
        if (
          !pet ||
          !light ||
          extra.length ||
          light.radius !== 56 ||
          light.strength !== 0.85 ||
          light.wx !== pet.position.wx ||
          light.wy !== pet.position.wy
        )
          throw new Error("The collar light is missing or separated from its pet");
        return light;
      }, questId);
    const distance = (a, b) => Math.hypot(a.wx - b.wx, a.wy - b.wy);
    await stage(1);
    await shoot("3-paw-prints-and-pet-arrow");
    for (const point of trail.slice(1, -1)) await walkTo(point);
    await walkTo(trail.at(-1), 24);
    await page.locator(".farm-control button").filter({ hasText: "Come" }).waitFor();
    report.parkCollar = await collar();
    await shoot("4-park-collar-and-fireflies", 180);
    await shoot("5-fireflies-in-flight", 570);
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("6-called-with-heart");
    const returning = [...trail].reverse().slice(1);
    await walkTo(returning[0], 8);
    report.followingCollar = await collar();
    if (distance(report.parkCollar, report.followingCollar) < 16)
      throw new Error("The pet did not bring its collar light along");
    await shoot("7-moving-collar-on-the-way-home");
    for (const point of returning.slice(1))
      await walkTo(point, distance(point, giver) < 1 ? 18 : 12);
    await stage(3);
    await shoot("8-thanks-hearts-and-gems", 220);
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [quest.offer, `Find my ${animal}!`, "Back from the fireflies! Thank you!"])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Close map" }).click();
    const yard = await page.evaluate(
      async ([generation, giver, id]) => {
        const { createGenerator } = await import("/tilefun/src/generation/Generator.ts");
        return createGenerator(generation)
          .quests(Math.floor(giver.wx / 256), Math.floor(giver.wy / 256))
          .find((candidate) => candidate.id === id).pet.yard;
      },
      [generation, giver, questId],
    );
    const atHome = ({ wx, wy }) =>
      wx >= yard.minX && wx <= yard.maxX && wy >= yard.minY && wy <= yard.maxY;
    await page.waitForFunction(
      ([id, yard]) => {
        const { stateView } = document.querySelector("#game").__game;
        const petId = stateView.quests.find((quest) => quest.id === id)?.pet?.id;
        const point = stateView.entities.find((actor) => actor.id === petId)?.position;
        return (
          point &&
          point.wx >= yard.minX &&
          point.wx <= yard.maxX &&
          point.wy >= yard.minY &&
          point.wy <= yard.maxY
        );
      },
      [questId, yard],
      { timeout: 15_000 },
    );
    await shoot("9-front-garden");
    await page.evaluate(async () => {
      const host = document.querySelector("#game").__game.netEmulatedTransport.base;
      await host.flush();
      await host.shutdown();
    });
    await page.goto(`${origin}/?nogamepad`);
    await page.locator('#game[data-ready="true"]').waitFor({ timeout: 60_000 });
    const resume = page.getByRole("button", { name: "Resume", exact: true });
    if (await resume.isVisible()) await resume.click();
    await playing();
    await stage(3);
    await page.waitForFunction((id) => {
      const { stateView } = document.querySelector("#game").__game;
      const petId = stateView.quests.find((quest) => quest.id === id)?.pet?.id;
      return stateView.entities.some((actor) => actor.id === petId);
    }, questId);
    report.reopenedCollar = await collar();
    if (!atHome(report.reopenedCollar)) throw new Error("The pet did not reopen in its garden");
    await shoot("10-front-garden-after-reopening");
    throw "finished";
  }
  if (busRun) {
    await stage(1);
    const busId = await page
      .waitForFunction((id) => {
        const q = document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id);
        return q?.steps[0]?.delivery?.vehicle.id;
      }, questId)
      .then((handle) => handle.jsonValue());
    const { buses, stops, school } = await state();
    const start = buses.find(({ id }) => id === busId);
    const bus = async () => (await state()).buses.find(({ id }) => id === busId);
    await shoot("3-three-waiting-children");
    await walkTo({ wx: start.wx, wy: quest.giver.wy + 24 });
    await walkTo({ wx: start.wx, wy: start.wy + 46 });
    await page.getByRole("button", { name: /^Drive car/ }).waitFor({ timeout: 5000 });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      busId,
    );

    const columns = await page.evaluate(
      async ([generation, giver]) => {
        const { createGenerator } = await import("/tilefun/src/generation/Generator.ts");
        const { districts } = createGenerator(generation).terrain;
        const x = giver.wx / 16,
          y = giver.wy / 16;
        const district = districts.query({ minX: x, maxX: x, minY: y, maxY: y })[0];
        return district.streets
          .filter(({ points: [a, b] }) => a.x === b.x)
          .map(({ points: [a] }) => a.x * 16);
      },
      [generation, quest.giver],
    );
    const angleTo = (from, to) => {
      const angle = Math.atan2(to.wy - from.wy, to.wx - from.wx) - from.heading;
      return Math.atan2(Math.sin(angle), Math.cos(angle));
    };
    // A short manoeuvre can be reversed just as a player can reverse the bus.
    const driveTo = async (target, reach = 19) => {
      const initial = await bus();
      const reverse = Math.abs(angleTo(initial, target)) > Math.PI * 0.57;
      const held = new Set();
      try {
        for (let tick = 0; tick < 900; tick++) {
          const current = await bus();
          const distance = Math.hypot(current.wx - target.wx, current.wy - target.wy);
          if (distance < reach) return;
          const facing = { ...current, heading: current.heading + (reverse ? Math.PI : 0) };
          const error = angleTo(facing, target) * (reverse ? -1 : 1);
          const keys = [];
          if (current.speed < (distance < 115 || Math.abs(error) > 0.2 ? 74 : 150))
            keys.push(reverse ? "KeyS" : "KeyW");
          if (Math.abs(error) > 0.045) keys.push(error > 0 ? "KeyD" : "KeyA");
          for (const key of held)
            if (!keys.includes(key)) {
              await page.keyboard.up(key);
              held.delete(key);
            }
          for (const key of keys)
            if (!held.has(key)) {
              await page.keyboard.down(key);
              held.add(key);
            }
          await page.waitForTimeout(20);
        }
        throw new Error(`Bus missed ${JSON.stringify(target)}: ${JSON.stringify(await bus())}`);
      } finally {
        for (const key of held) await page.keyboard.up(key);
      }
    };
    const streetRoute = ({ stop, at }) => {
      // Pull to the child's side of the street, leaving the opposite lane free.
      const curbside = {
        wx: stop.wx + Math.sign(at.wx - stop.wx) * 24,
        wy: stop.wy + Math.sign(at.wy - stop.wy) * 24,
      };
      if (stop.wy === school.wy) return [curbside];
      const column =
        stop.wy === at.wy
          ? stop.wx
          : columns.reduce((best, x) =>
              Math.abs(x - stop.wx) + Math.abs(x - school.wx) <
              Math.abs(best - stop.wx) + Math.abs(best - school.wx)
                ? x
                : best,
            );
      const junction = { wx: column, wy: school.wy };
      return stop.wy === at.wy
        ? [junction, curbside]
        : [junction, { wx: column, wy: stop.wy }, curbside];
    };

    await driveTo(school);
    let outgoing = [];
    for (const [n, i] of [2, 0, 1].entries()) {
      const route = streetRoute(stops[i]);
      // Two stops on the same cross street can use one straight leg.
      const sameStreet =
        outgoing.length === 1 && route.length === 2 && outgoing[0].wx === route[0].wx;
      for (const to of sameStreet ? route.slice(1) : [...outgoing, ...route]) await driveTo(to);
      await page.waitForFunction(
        ([id, i]) => {
          const q = document
            .querySelector("#game")
            .__game.stateView.quests.find((q) => q.id === id);
          return q.progress === 2 || q.got & (1 << i);
        },
        [questId, i],
        { timeout: 8000 },
      );
      await shoot(`4-${n + 1}-riders`);
      outgoing = route.slice(0, -1).reverse();
    }
    for (const to of outgoing) await driveTo(to);
    await stage(2);
    await driveTo(school);
    await stage(3);
    await shoot("5-children-walking-in", 0);
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      () => document.querySelector("#game").__game.stateView.playerEntity.parentId === undefined,
    );
    const { player } = await state();
    const pathX = school.wx - 105;
    if (player.wy > school.wy - 33) await walkTo({ wx: pathX, wy: player.wy });
    await walkTo({ wx: pathX, wy: quest.giver.wy - 72 });
    await shoot("6-children-in-the-schoolyard");
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [
      "The children need the bus!",
      "Stop beside each child!",
      "Bring them to school!",
      "We're at school! Thank you!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (jump) {
    await stage(1);
    await shoot("3-arch-chip-and-edge-arrow");
    const { rally, gate } = await state();
    const car = rally.find(({ wx, wy }) => Math.abs(wy - gate.at.wy) < 4 && wx < gate.at.wx);
    if (!car) throw new Error("The starting rally car is missing");
    const rallyCar = async () => (await state()).rally.find(({ id }) => id === car.id);
    await walkTo({ wx: car.wx, wy: car.wy + 34 });
    await page.getByRole("button", { name: /^Drive car/ }).waitFor({ timeout: 5000 });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      car.id,
    );
    await page.keyboard.down("KeyW");
    try {
      await page.waitForFunction(
        ([id, x]) =>
          document.querySelector("#game").__game.stateView.entities.find((e) => e.id === id)
            ?.position.wx >= x,
        [car.id, gate.at.wx - 145],
        { timeout: 15_000 },
      );
      await shoot("4-gold-arch-on-the-straight", 0);
      for (let tick = 0; tick < 300; tick++) {
        const snapshot = await state();
        if (snapshot.cue?.kind === "apex" && snapshot.flying) break;
        if (snapshot.progress > 1 || tick === 299)
          throw new Error(`The car did not reach the apex in flight: ${JSON.stringify(snapshot)}`);
        await page.waitForTimeout(10);
      }
      await shoot("5-stars-at-apex", 0);
      await stage(2);
    } finally {
      await page.keyboard.up("KeyW");
    }
    await shoot("6-landing-cheer", 0);
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of ["Do a big jump!", "Drive straight through the gold arch!", "You did it!"])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);

    await holdUntil(["KeyS"], async () => (await rallyCar()).wx <= gate.at.wx + 120);
    await shoot("7-star-flag-after-landing", 5200);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (lap) {
    await stage(1);
    await shoot("3-pit-and-first-gate-arrow");
    const { coupes, gates } = await state();
    const distance = (a, b) => Math.hypot(a.wx - b.wx, a.wy - b.wy);
    const pitCar = coupes.sort((a, b) => distance(a, quest.giver) - distance(b, quest.giver))[0];
    await walkTo({ wx: pitCar.wx, wy: pitCar.wy + 32 });
    await page.getByRole("button", { name: /^Drive car/ }).waitFor({ timeout: 5000 });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      pitCar.id,
    );
    const cx = gates[1].at.wx;
    const cy = gates[0].at.wy;
    const radius = 22 * 16; // Stay inside the two ambient racing lanes.
    const bend = (side, firstQuarter) =>
      Array.from({ length: 5 }, (_, i) => {
        const angle = ((firstQuarter * 5 + i + 1) * Math.PI) / 10;
        return {
          wx: cx + side * 24 * 16 + Math.cos(angle) * radius,
          wy: cy + Math.sin(angle) * radius,
        };
      });
    const point = (x, y) => ({ wx: cx + x * 16, wy: cy + y * 16 });
    const drive = async (targets, after) => {
      let steer;
      await page.keyboard.down("KeyW");
      try {
        for (const [i, target] of targets.entries()) {
          const passed = i === targets.length - 1 ? after : undefined;
          let arrived = false;
          for (let tick = 0; tick < 400; tick++) {
            const snapshot = await state();
            const car = snapshot.coupes.find(({ id }) => id === pitCar.id);
            if (passed ? passed(snapshot) : distance(car, target) < 28) {
              arrived = true;
              break;
            }
            const heading = Math.atan2(target.wy - car.wy, target.wx - car.wx);
            const angle = heading - car.heading;
            const error = Math.atan2(Math.sin(angle), Math.cos(angle));
            const turn = error > 0.085 ? "KeyD" : error < -0.085 ? "KeyA" : undefined;
            if (steer !== turn) {
              if (steer) await page.keyboard.up(steer);
              steer = turn;
              if (steer) await page.keyboard.down(steer);
            }
            await page.waitForTimeout(20);
          }
          if (!arrived)
            throw new Error(`Missed ${JSON.stringify(target)}: ${JSON.stringify(await state())}`);
        }
      } finally {
        if (steer) await page.keyboard.up(steer);
        await page.keyboard.up("KeyW");
      }
    };
    await drive(
      [
        point(16, -22),
        point(24, -22),
        ...bend(1, -1),
        { ...gates[0].at, wx: cx + 45 * 16, wy: cy + 46 },
      ],
      (s) => s.got === 1,
    );
    await shoot("4-east-gate-passed");
    await drive([...bend(1, 0), point(-7, 22)], (s) => s.got === 3);
    await shoot("5-south-gate-passed");
    await drive(
      [point(-24, 22), ...bend(-1, 1), { ...gates[2].at, wx: cx - 45 * 16, wy: cy - 46 }],
      (s) => s.got === 7,
    );
    await shoot("6-west-gate-passed");
    await drive([...bend(-1, 2), point(-5, -22)]);
    await shoot("7-gold-finish-gate");
    await drive([point(6, -22)], (s) => s.progress === 2);
    await stage(2);
    await shoot("8-finish-flag-and-spectators", 200);
    await shoot("9-flag-after-the-cheer", 5200);
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of ["Drive one lap!", "Go through the gates!", "Great lap!"])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (filling) {
    await stage(1);
    const truckId = await page
      .waitForFunction((id) => {
        const quest = document
          .querySelector("#game")
          .__game.stateView.quests.find((q) => q.id === id);
        return quest?.steps[0]?.delivery?.vehicle.id;
      }, questId)
      .then((handle) => handle.jsonValue());
    const truck = async () => (await state()).truck.find(({ id }) => id === truckId);
    const start = await truck();
    const square = (await state()).square;
    await walkTo({ wx: start.wx, wy: start.wy + 48 });
    await page.getByRole("button", { name: /^Drive car/ }).waitFor({ timeout: 5000 });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      truckId,
    );
    await holdUntil(["KeyW"], async () => (await truck()).wx >= start.wx + 32);
    const button = (name) => page.locator(".farm-control button").filter({ hasText: name });
    await button("Load").waitFor({ timeout: 5000 });
    await shoot("3-load-at-the-pile");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("4-loaded-truck-and-square");
    await holdUntil(["KeyW", "KeyD"], async () => {
      const { wx, wy } = await truck();
      return wx >= square.wx - 17 && wy >= square.wy - 22;
    });
    await stage(3);
    await button("Tip").waitFor({ timeout: 5000 });
    await shoot("5-tip-at-the-square");
    await button("Tip").tap();
    await stage(4);
    if ((await truck()).tilt <= 0) throw new Error("The truck's real bed did not tip.");
    await shoot("6-tipping-dirt", 150);
    await shoot("7-raised-bed-and-filled-hole", 600);
    await page.getByRole("button", { name: /^Lower bed/ }).click();
    await page.waitForFunction((id) => {
      const truck = document
        .querySelector("#game")
        .__game.stateView.entities.find((e) => e.id === id);
      return truck && !truck.vehicleBedTilt;
    }, truckId);
    await shoot("8-flat-ground");
    report.speech = await page.evaluate(() => window.questSpeech);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    for (const line of [
      "Fill the hole for me!",
      "Load up at the dirt pile!",
      "Drive to the gold square!",
      "Tip it in!",
      "All filled in. Thanks!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    throw "finished";
  }
  if (towing) {
    await stage(1);
    await page.waitForFunction((id) => {
      const delivery = document
        .querySelector("#game")
        .__game.stateView.quests.find((q) => q.id === id)?.steps[0]?.delivery;
      return delivery?.load?.id !== undefined && delivery.vehicle?.id !== undefined;
    }, questId);
    const { delivery, place } = await state();
    const { vehicle, load } = delivery;
    const car = async (id) => (await state()).vehicles.find((entity) => entity.id === id);
    const truck = () => car(vehicle.id);
    const row = load.at.wy;
    await shoot("3-tow-truck-and-recovery-bay");
    // Walk down the centre aisle and board from the front of the truck.
    await walkTo({ wx: vehicle.at.wx + 140, wy: quest.giver.wy + 20 });
    await walkTo({ wx: vehicle.at.wx + 140, wy: vehicle.at.wy - 4 });
    await walkTo({ wx: vehicle.at.wx + 73, wy: vehicle.at.wy - 4 }, 4);
    await page
      .getByRole("button", { name: /^Drive car/ })
      .waitFor({ timeout: 5000 })
      .catch(async () => {
        throw new Error(`No tow truck boarding prompt: ${JSON.stringify(await state())}`);
      });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      vehicle.id,
    );
    // Two opposite turns line the truck up with the infield's middle aisle.
    await holdUntil(["KeyW"], async () => (await truck()).wx >= vehicle.at.wx + 125);
    await holdUntil(["KeyW", "KeyA"], async () => Math.sin((await truck()).heading) <= -0.999);
    const turnDepth = vehicle.at.wy - (await truck()).wy;
    if ((await truck()).wy > row + turnDepth)
      await holdUntil(["KeyW"], async () => (await truck()).wy <= row + turnDepth);
    await holdUntil(["KeyW", "KeyD"], async () => Math.sin((await truck()).heading) >= -0.012);
    await holdUntil(["KeyS"], async () => (await truck()).wx <= load.at.wx + 160, 800);
    const hook = page.locator(".farm-control button").filter({ hasText: "Hook" });
    await hook.waitFor({ timeout: 5000 });
    await shoot("4-steam-and-hook");
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      ([truckId, carId]) =>
        document
          .querySelector("#game")
          .__game.stateView.entities.some((e) => e.id === truckId && e.towTargetId === carId),
      [vehicle.id, load.id],
    );
    await shoot("5-car-on-the-hook");
    await holdUntil(["KeyW"], async () => (await car(load.id)).wx >= place.wx - 26, 700);
    await stage(2);
    await shoot("6-mended-car-and-gems", 400);
    report.speech = await page.evaluate(() => window.questSpeech);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    for (const line of ["A car broke down!", "Tow it back here!", "You fixed it. Thanks!"])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    throw "finished";
  }
  if (smoke) {
    await stage(1);
    await page.waitForFunction(
      (id) =>
        document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id)?.steps[0]
          ?.delivery?.vehicle.id !== undefined,
      questId,
    );
    const { delivery, place } = await state();
    const { vehicle } = delivery;
    await shoot("3-engine-and-stop-marked");
    // Approach the front of the engine from the apron, outside the bay walls.
    await walkTo({ wx: vehicle.at.wx, wy: quest.giver.wy + 18 });
    await walkTo({ wx: vehicle.at.wx, wy: vehicle.at.wy + 88 });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      vehicle.id,
    );
    const car = async () => (await state()).engine.find(({ id }) => id === vehicle.id);
    const east = place.wx > vehicle.at.wx;
    const turn = east ? "KeyA" : "KeyD";
    const heading = east ? 0 : Math.PI;
    await holdUntil(["KeyW"], async () => (await car()).wy >= place.wy - 97);
    await holdUntil(["KeyW", turn], async () => {
      const angle = (await car()).heading - heading;
      return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.045;
    });
    await holdUntil(["KeyW"], async () => ((await car()).wx - place.wx) * (east ? 1 : -1) >= -26);
    await stage(2);
    await page.locator(".farm-control button").filter({ hasText: "Spray" }).waitFor();
    await shoot("4-smoking-bin-and-spray-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("5-water-and-steam", 100);
    await shoot("6-cooled-bin-and-cheers", 1400);
    report.speech = await page.evaluate(() => window.questSpeech);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    for (const line of [
      "Smoke! Take the fire engine!",
      "Drive to the smoke and stop!",
      "Stay in the truck. Spray it!",
      "Yay! The smoke is gone!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    throw "finished";
  }
  if (salvage) {
    await stage(1);
    await page.waitForFunction((id) => {
      const current = document
        .querySelector("#game")
        .__game.stateView.quests.find((q) => q.id === id);
      return current?.steps[0]?.delivery?.load?.id !== undefined;
    }, questId);
    const { delivery, place } = await state();
    const forklift = delivery.vehicle;
    const pallet = delivery.load;
    const gear = async (id) => (await state()).gear.find((entity) => entity.id === id);
    await shoot("3-pallet-and-square-marked");
    await walkTo({ wx: forklift.at.wx, wy: forklift.at.wy + 32 });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) => document.querySelector("#game").__game.stateView.playerEntity.parentId === id,
      forklift.id,
    );
    await holdUntil(["KeyW"], async () => (await gear(forklift.id)).wx >= forklift.at.wx + 25);
    await page.waitForTimeout(400);
    await page.keyboard.press("KeyF");
    await holdUntil(["KeyI"], async () => (await gear(pallet.id)).z >= 12);
    await shoot("4-pallet-on-forks");
    await page.keyboard.press("Escape");
    await holdUntil(["KeyS"], async () => (await gear(pallet.id)).wx <= place.wx + 5);
    await page.waitForTimeout(400);
    await page.keyboard.press("KeyF");
    await holdUntil(["KeyK"], async () => (await gear(pallet.id)).z < 1.5);
    await page.keyboard.press("Escape");
    await holdUntil(["KeyS"], async () => (await state()).progress === 2);
    await stage(2);
    await shoot("5-pallet-sorted");
    report.speech = await page.evaluate(() => window.questSpeech);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    for (const line of ["Move the pallet for me!", "Use the forklift!", "All sorted. Thanks!"])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    throw "finished";
  }
  if (hens) {
    await stage(1);
    await shoot("3-three-hens-to-call");
    for (let count = 1; count <= 3; count++) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const { player, followers } = await state();
        const target = followers
          .filter((f) => !f.called)
          .sort(
            (a, b) =>
              Math.hypot(a.at.wx - player.wx, a.at.wy - player.wy) -
              Math.hypot(b.at.wx - player.wx, b.at.wy - player.wy),
          )[0];
        if (!target) break;
        await walkTo({ wx: target.at.wx, wy: target.at.wy + 20 }, 10);
        if (!(await state()).prompt.includes("Call")) continue;
        if (count === 1 && attempt === 0) await shoot("4-call-prompt");
        await page.keyboard.press("KeyE");
        await page.waitForTimeout(350);
        if ((await state()).followers.filter((f) => f.called).length >= count) break;
      }
    }
    await stage(2);
    await shoot("5-hens-following");
    const gate = quest.place;
    await walkTo({ wx: gate.wx, wy: gate.wy + 24 });
    if (!(await state()).prompt.includes("Open gate")) throw new Error("Missing Open gate prompt");
    await shoot("6-open-the-pen");
    await page.keyboard.press("KeyE");
    await walkTo({ wx: gate.wx, wy: gate.wy - 62 }, 8);
    await stage(3);
    await shoot("7-all-home-and-gems");
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [
      "My hens got out!",
      "Call my three hens!",
      "Open the gate and bring them home!",
      "They're home! Thank you!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (flower) {
    await stage(1);
    await shoot("3-wanted-flower-and-three-gold-rings");
    const right = quest.options.find(({ item }) => item === quest.picture);
    const wrong = quest.options.find(({ item }) => item !== quest.picture);
    const beside = ({ at }) => walkTo({ wx: at.wx, wy: at.wy + 24 });
    await beside(wrong);
    if (!(await state()).prompt.includes("Pick")) throw new Error("Missing flower Pick prompt");
    await shoot("4-other-flower-pick-prompt");
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      ([id, option, retry]) =>
        document
          .querySelector("#game")
          .__game.stateView.quests.some(
            (q) => q.id === id && q.progress === 1 && q.matchMiss?.option === option,
          ) && window.questSpeech.includes(retry),
      [questId, quest.options.indexOf(wrong), quest.retry],
    );
    await shoot("5-try-again-wobble", 65);
    await beside(right);
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("6-matching-flower-carried");
    await walkTo({ wx: quest.giver.wx - 4, wy: quest.giver.wy + 20 });
    if (!(await state()).prompt.includes("Give")) throw new Error("Missing flower Give prompt");
    await shoot("7-gardener-and-give-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("8-flower-planted-thanks-and-gems", 120);
    await shoot("9-potted-flower-stays", 5500);
    report.spoken = await page.evaluate(() => window.questSpeech);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (lakeBall) {
    await stage(1);
    await shoot("3-beach-ball-and-dry-trail");
    // Follow the dry trail and stop before the water tile.
    const [, turn, shore] = quest.trail;
    await walkTo(turn);
    await walkTo(shore, 3);
    await stage(2);
    await shoot("4-ball-picked-up");
    await walkTo(turn);
    await walkTo({ wx: quest.giver.wx + 26, wy: quest.giver.wy });
    if (!(await state()).prompt.includes("Give")) throw new Error("Missing ball Give prompt");
    await shoot("5-beach-ball-and-child");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("6-lake-ball-thanks-and-gems", 120);
    await shoot("7-beach-ball-stays-on-the-sand", 5500);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  const got = (bits) =>
    page.waitForFunction(
      ([id, bits]) => {
        const q = document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id);
        return q?.progress === 1 && (q.got ?? 0) === bits;
      },
      [questId, bits],
      { timeout: 15_000 },
    );
  if (snacks) {
    const animals = ["hedgehog", "fox", "raccoon"];
    const placed = async (indices) => {
      await page.evaluate(async () => {
        const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
        const { isNightTime } = await import("/tilefun/src/sky/Sky.ts");
        window.snackCapture = { questNightLights, isNightTime };
      });
      const handle = await page.waitForFunction(
        ([id, indices, animals]) => {
          const { questNightLights, isNightTime } = window.snackCapture;
          const game = document.querySelector("#game").__game;
          const { quests, entities, sky } = game.stateView;
          const q = quests.find((candidate) => candidate.id === id);
          if (!q || !isNightTime(sky?.now?.time)) return false;
          const lights = questNightLights([q]);
          const bowls = q.steps[0].things;
          const visitors = bowls.map(({ wx, wy }, i) =>
            entities
              .filter(
                (e) =>
                  e.type === `wildlife-${animals[i]}-provisional-v1` &&
                  Math.hypot(e.position.wx - wx, e.position.wy - wy) < 32,
              )
              .map(({ id, type, position }) => ({ id, type, position })),
          );
          if (
            lights.length !== indices.length ||
            !indices.every((i) =>
              lights.some(
                ({ wx, wy, radius, strength }) =>
                  wx === bowls[i].wx && wy === bowls[i].wy && radius === 44 && strength === 0.75,
              ),
            ) ||
            !visitors.every((matches, i) => matches.length === Number(indices.includes(i)))
          )
            return false;
          return { visitors: visitors.flat(), lights };
        },
        [questId, indices, animals],
        { timeout: 15_000 },
      );
      return handle.jsonValue();
    };
    await stage(1);
    await placed([]);
    await shoot("3-snack-basket-and-empty-mats");
    let bits = 0;
    report.snacks = [];
    // Approach from the open park edge to keep the walk clear of the neighbour.
    const edge = quest.giver.wy + 32;
    for (const [n, index] of [2, 1, 0].entries()) {
      const { wx, wy } = quest.things[index];
      const { player } = await state();
      await walkTo({ wx: player.wx, wy: edge });
      await walkTo({ wx, wy: edge });
      await walkTo({ wx, wy: wy + 14 });
      if (!(await state()).prompt.includes("Place")) throw new Error("Missing snack Place prompt");
      await shoot(`4-${n + 1}-place-${animals[index]}`, 50);
      await page.keyboard.press("KeyE");
      bits |= 1 << index;
      if (bits === 7) await stage(2);
      else await got(bits);
      report.snacks.push(await placed([2, 1, 0].slice(0, n + 1)));
      await shoot(`5-${n + 1}-${animals[index]}-visits`, 150);
    }
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [
      quest.offer,
      "Put down three snack bowls!",
      "They love the snacks! Thank you!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Close map" }).click();
    await page.evaluate(async () => {
      const game = document.querySelector("#game").__game;
      const host = game.netEmulatedTransport.base;
      await host.flush();
      await host.shutdown();
    });
    await page.goto(`${origin}/?nogamepad`);
    await page.locator('#game[data-ready="true"]').waitFor({ timeout: 60_000 });
    const resume = page.getByRole("button", { name: "Resume", exact: true });
    if (await resume.isVisible()) await resume.click();
    await playing();
    await stage(2);
    report.reopenedSnacks = await placed([0, 1, 2]);
    const row = quest.things.map(({ wx }) => wx);
    const middle = (Math.min(...row) + Math.max(...row)) / 2;
    await walkTo({ wx: (await state()).player.wx, wy: edge });
    await walkTo({ wx: middle, wy: edge });
    await walkTo({ wx: middle, wy: quest.giver.wy + 12 });
    await shoot("6-all-three-visitors-after-reopening");
    throw "finished";
  }
  if (owlWatch) {
    await stage(1);
    await shoot("3-owl-edge-arrow");
    const trail = quest.returnTrail;
    for (const [i, at] of [...trail].reverse().entries()) await walkTo(at, i === 0 ? 14 : 6);
    if (!(await state()).prompt.includes("Spot")) throw new Error("Missing the Spot prompt");
    const waitForCall = (progress) =>
      page.waitForFunction((stage) => window.questOwlCalls.includes(stage), progress);
    await waitForCall(1);
    await page.waitForFunction(() => {
      const phase = document.querySelector("#game").__game.time.elapsed % 2.6;
      return phase > 0.45 && phase < 0.75;
    });
    await shoot("4-perched-tawny-owl-hoot-ripples-and-spot", 0);
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("5-spotted-owl-stars-and-heart", 80);
    await waitForCall(2);
    report.owlCalls = await page.evaluate(() => window.questOwlCalls);
    for (const [i, at] of trail.slice(1).entries())
      await walkTo(at, i === trail.length - 2 ? 22 : 6);
    if (!(await state()).prompt.includes("Tell")) throw new Error("Missing the Tell prompt");
    await shoot("6-back-to-the-birdwatcher");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("7-birdwatcher-thanks-hearts-and-gems", 120);
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [
      quest.offer,
      "Follow the owl's hoot!",
      "You found the owl! Tell the birdwatcher!",
      "What a lovely owl! Thank you!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Close map" }).click();
    await page.goto(`${origin}/?nogamepad`);
    await page.locator('#game[data-ready="true"]').waitFor({ timeout: 60_000 });
    const resume = page.getByRole("button", { name: "Resume", exact: true });
    if (await resume.isVisible()) await resume.click();
    await playing();
    await stage(3);
    report.reopenedOwlLamp = await page.evaluate(async (id) => {
      const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
      const { isNightTime } = await import("/tilefun/src/sky/Sky.ts");
      const game = document.querySelector("#game").__game;
      const q = game.stateView.quests.find((candidate) => candidate.id === id);
      if (!isNightTime(game.stateView.sky?.now?.time)) throw new Error("Night did not persist");
      const [light] = questNightLights([q]);
      const { item, at } = q.steps[1].result;
      if (
        item !== "owl-watch-lamp" ||
        light?.radius !== 64 ||
        light.strength !== 0.9 ||
        light.wx !== at.wx ||
        light.wy !== at.wy
      )
        throw new Error("Missing the lasting owl-watch light");
      return light;
    }, questId);
    await shoot("8-owl-watch-lantern-after-reopening");
    throw "finished";
  }
  if (bedtime) {
    const readBedtime = () =>
      page.evaluate(async (id) => {
        const { questCarried } = await import("/tilefun/src/quests/Quest.ts");
        const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
        const game = document.querySelector("#game").__game;
        const q = game.stateView.quests.find((candidate) => candidate.id === id);
        return {
          carried: questCarried(q),
          holder: q.holderId,
          player: game.stateView.playerEntity.id,
          lights: questNightLights([q]),
          result: q.steps[1].result,
          lines: [q.offer, ...q.steps.map(({ line }) => line), q.feedback.thanks],
        };
      }, questId);
    const approach = async (trail, word) => {
      const at = trail.at(-1);
      for (const point of trail.slice(1, -1)) {
        const distance = Math.hypot(at.wx - point.wx, at.wy - point.wy);
        if (distance < 22) continue;
        await walkTo(point, 6);
      }
      if (!(await state()).prompt.includes(word)) {
        const { player } = await state();
        const distance = Math.hypot(at.wx - player.wx, at.wy - player.wy);
        if (distance > 23)
          await walkTo(
            {
              wx: at.wx + ((player.wx - at.wx) * 23) / distance,
              wy: at.wy + ((player.wy - at.wy) * 23) / distance,
            },
            5,
          );
      }
      if (!(await state()).prompt.includes(word))
        throw new Error(`Missing ${word} prompt: ${JSON.stringify(await state())}`);
    };
    const press = async (next) => {
      await page.keyboard.press("KeyE");
      await stage(next);
    };
    await stage(1);
    await shoot("3-gold-sidewalk-trail-to-the-keeper");
    await approach(quest.trail, "Take");
    await shoot("4-keeper-and-take-prompt");
    await press(2);
    const holding = await readBedtime();
    if (holding.carried !== quest.picture || holding.holder !== holding.player)
      throw new Error("Missing the bedtime item overhead");
    await shoot("5-bedtime-item-overhead");
    await approach([...quest.trail].reverse(), "Give");
    await shoot("6-neighbour-and-give-prompt");
    await press(3);
    await shoot("7-good-night-hearts-and-gems", 120);
    const checkLamp = async () => {
      const { carried, lights, result } = await readBedtime();
      const [light] = lights;
      if (
        carried ||
        lights.length !== 1 ||
        result.item !== "nightlight" ||
        light.radius !== 60 ||
        light.strength !== 0.9 ||
        light.wx !== result.at.wx ||
        light.wy !== result.at.wy
      )
        throw new Error("Missing the lasting nightlight");
      return light;
    };
    const frameLamp = async (light) => {
      const inFrame = ({ wx, wy }) => {
        const { camera } = document.querySelector("#game").__game;
        const { sx, sy } = camera.worldToScreen(wx, wy);
        return (
          sx > 32 && sx < camera.viewportWidth - 32 && sy > 32 && sy < camera.viewportHeight - 32
        );
      };
      // Some front paths are long enough that the porch is above the normal view.
      if (!(await page.evaluate(inFrame, light))) await page.keyboard.press("Digit2");
      await page.waitForFunction(inFrame, light);
    };
    report.nightlight = await checkLamp();
    await frameLamp(report.nightlight);
    await shoot("8-lasting-nightlight", 5500);
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of holding.lines)
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Close map" }).click();
    await page.goto(`${origin}/?nogamepad`);
    await page.locator('#game[data-ready="true"]').waitFor({ timeout: 60_000 });
    const resume = page.getByRole("button", { name: "Resume", exact: true });
    if (await resume.isVisible()) await resume.click();
    await playing();
    await stage(3);
    report.reopenedNightlight = await checkLamp();
    await frameLamp(report.reopenedNightlight);
    await shoot("9-nightlight-after-reopening");
    throw "finished";
  }
  if (walkHome) {
    const distance = (a, b) => Math.hypot(a.wx - b.wx, a.wy - b.wy);
    const checkEscort = async (waiting) => {
      for (let attempt = 0; attempt < 100; attempt++) {
        const { escort, neighbour } = await state();
        if (escort?.waiting === waiting && neighbour) return neighbour;
        await page.waitForTimeout(50);
      }
      throw new Error(`Expected escort waiting=${waiting}: ${JSON.stringify(await state())}`);
    };
    const trail = quest.trail;
    const longest = trail.reduce(
      (best, point, i) =>
        i > 0 && distance(trail[i - 1], point) > distance(trail[best - 1], trail[best]) ? i : best,
      1,
    );
    const from = trail[longest - 1];
    const to = trail[longest];
    const length = distance(from, to);
    const along = (d) => ({
      wx: from.wx + ((to.wx - from.wx) * d) / length,
      wy: from.wy + ((to.wy - from.wy) * d) / length,
    });
    await stage(1);
    for (const point of trail.slice(1, longest)) await walkTo(point);
    await walkTo(along(65), 5);
    await checkEscort(false);
    await shoot("3-following-heart-and-sidewalk-dots");
    const direction =
      to.wx === from.wx
        ? to.wy < from.wy
          ? KEYS.up
          : KEYS.down
        : to.wx < from.wx
          ? KEYS.left
          : KEYS.right;
    await holdUntil(["ShiftLeft", direction], async () => {
      const { player, escort } = await state();
      return escort?.waiting || distance(player, to) < 24;
    });
    const paused = await checkEscort(true);
    await shoot("4-waiting-outside-lantern-glow");
    if (distance(paused, (await state()).neighbour) > 3)
      throw new Error("The neighbour moved while waiting");
    const player = (await state()).player;
    await walkTo({ wx: (paused.wx * 2 + player.wx) / 3, wy: (paused.wy * 2 + player.wy) / 3 });
    await checkEscort(false);
    await shoot("5-lantern-returned-and-neighbour-following");
    for (const point of trail.slice(longest)) await walkTo(point);
    await stage(2);
    await shoot("6-home-safe-and-gems", 150);
    const readPorch = () =>
      page.evaluate(async (id) => {
        const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
        const game = document.querySelector("#game").__game;
        const q = game.stateView.quests.find((candidate) => candidate.id === id);
        const friend = game.stateView.entities.find((e) => e.id === q?.giverId);
        return { lights: questNightLights(q ? [q] : []), neighbour: friend?.position };
      }, questId);
    const checkPorch = async () => {
      const result = await readPorch();
      if (
        result.lights.length !== 1 ||
        result.lights[0].radius !== 68 ||
        distance(result.lights[0], quest.porch) > 1 ||
        !result.neighbour ||
        distance(result.neighbour, quest.place) > 12
      )
        throw new Error(`Porch or neighbour missing after completion: ${JSON.stringify(result)}`);
      return result;
    };
    for (const point of trail.slice(longest, -1).reverse()) await walkTo(point, 8);
    await walkTo(along(Math.max(0, length - 118)), 8);
    await shoot("7-neighbour-and-lasting-porch-glow", 5500);
    report.porch = await checkPorch();
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [
      "It's dark! Walk me home!",
      "Lead the way!",
      "Wait for me!",
      "Home safe! Thank you!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Close map" }).click();
    await page.goto(`${origin}/?nogamepad`);
    await page.locator('#game[data-ready="true"]').waitFor({ timeout: 60_000 });
    const resume = page.getByRole("button", { name: "Resume", exact: true });
    if (await resume.isVisible()) await resume.click();
    await playing();
    await stage(2);
    await shoot("8-porch-glow-after-reopening");
    report.reopenedPorch = await checkPorch();
    throw "finished";
  }
  if (midnight) {
    const [wood, keeper, friend] = quest.parts;
    const fire = quest.spread;
    const arrival = { wx: quest.giver.wx - 16, wy: quest.giver.wy + 32 };
    const readCamp = () =>
      page.evaluate(async (id) => {
        const { questHolding, questSeat } = await import("/tilefun/src/quests/Quest.ts");
        const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
        const game = document.querySelector("#game").__game;
        const q = game.stateView.quests.find((candidate) => candidate.id === id);
        const friend = game.stateView.entities.find((e) => e.id === q.steps[0].parts[2].actorId);
        const seat = questSeat(q.spread, 0);
        return {
          held: questHolding(q),
          lights: questNightLights([q]),
          friendGap:
            friend && Math.hypot(friend.position.wx - seat.wx, friend.position.wy - seat.wy),
        };
      }, questId);
    const prompt = async (word) => {
      const current = await state();
      if (!current.prompt.includes(word))
        throw new Error(`Missing the ${word} prompt: ${JSON.stringify(current)}`);
    };

    await stage(1);
    await shoot("3-firewood-cocoa-and-friend");
    for (const [i, at] of wood.things.entries()) {
      await walkTo(arrival);
      await walkTo(at, 9);
      await got((1 << (i + 1)) - 1);
      await shoot(`4-firewood-${i + 1}`, 100);
    }

    // Mapleford's two helpers wait on the park's southeast lawn. Pass them
    // on the east so the friend can follow back without crossing the keeper.
    const beside = ({ at }) => ({ wx: at.wx + 25, wy: at.wy });
    await walkTo(arrival);
    await walkTo(beside(keeper));
    await prompt("Take");
    await shoot("5-hot-cocoa-and-take");
    await page.keyboard.press("KeyE");
    await got(15);
    await walkTo(beside(friend));
    await prompt("Come");
    await shoot("6-friend-and-come");
    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      (id) =>
        document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id)?.led === 4,
      questId,
    );
    await shoot("7-friend-follows-with-heart");
    await walkTo(beside(keeper));
    await walkTo({ wx: fire.wx + 32, wy: fire.wy + 16 });
    await stage(2);
    await prompt("Light");
    const gathered = await readCamp();
    if (gathered.lights.length || gathered.held.join() !== "firewood-bundle,hot-cocoa")
      throw new Error(`Expected gathered supplies and an unlit fire: ${JSON.stringify(gathered)}`);
    await shoot("8-friend-at-the-circle-and-light");
    await page.evaluate(() => {
      const audio = document.querySelector("#game").__game.audioManager;
      const crackles = new Set(
        ["crackle_00", "crackle_01", "crackle_02"]
          .map((key) => audio.getBuffer(key))
          .filter(Boolean),
      );
      const play = audio.playOneShot.bind(audio);
      window.midnightCrackles = 0;
      audio.playOneShot = (options) => {
        if (crackles.has(options.buffer)) window.midnightCrackles++;
        return play(options);
      };
    });
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("9-thanks-hearts-and-gems", 180);
    await walkTo({ wx: fire.wx + 76, wy: (await state()).player.wy });
    await shoot("10-midnight-fire-mugs-and-warm-glow", 5600);
    await shoot("11-fire-flicker", 450);
    const lit = await readCamp();
    report.campfire = lit;
    report.campfire.crackles = await page.evaluate(() => window.midnightCrackles);
    if (!report.campfire.crackles) throw new Error("No campfire crackle played");
    if (
      lit.held.length ||
      lit.friendGap === undefined ||
      lit.friendGap > 12 ||
      lit.lights.length !== 1 ||
      lit.lights[0].wx !== fire.wx ||
      lit.lights[0].wy !== fire.wy ||
      lit.lights[0].radius !== 104 ||
      lit.lights[0].strength !== 1
    )
      throw new Error(`Expected the friend and the lasting warm light: ${JSON.stringify(lit)}`);
    report.speech = await page.evaluate(() => window.questSpeech);
    for (const line of [
      "Let's make a midnight campfire!",
      "Get firewood, hot cocoa and a friend!",
      "I'm coming!",
      "Light the midnight campfire!",
      "Cozy and warm! Thank you!",
    ])
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (fireflies || stars) {
    const carriedItem = stars ? "gathered-stars" : "firefly-jar";
    const initialRadius = stars ? 36 : 32;
    const lastingRadius = stars ? 64 : 56;
    const keepsake = stars ? quest.keepsake : quest.jar;
    const beside = { wx: quest.giver.wx - 4, wy: quest.giver.wy + 20 };
    const readQuest = () =>
      page.evaluate(async (id) => {
        const { questCarried } = await import("/tilefun/src/quests/Quest.ts");
        const { questNightLights } = await import("/tilefun/src/quests/QuestLights.ts");
        const q = document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id);
        return { carried: questCarried(q), lights: questNightLights([q]) };
      }, questId);
    await stage(1);
    report.collectLights = (await readQuest()).lights;
    if (
      report.collectLights.length !== 3 ||
      report.collectLights.some(({ radius }) => radius !== initialRadius)
    )
      throw new Error("Missing the three pickup lights");
    await shoot(stars ? "3-three-glowing-star-shards" : "3-three-glowing-fireflies");
    if (stars) await shoot("3b-star-shards-twinkle", 500);
    for (const [i, at] of quest.things.entries()) {
      await walkTo(at, 10);
      if (i < quest.things.length - 1) {
        await got((1 << (i + 1)) - 1);
        await shoot(`4-${stars ? "collected" : "caught"}-${i + 1}`, 120);
      }
    }
    await stage(2);
    const carried = await readQuest();
    if (carried.carried !== carriedItem || carried.lights.length)
      throw new Error(`Expected ${carriedItem} overhead and no remaining pickup lights`);
    await shoot(stars ? "5-gathered-stars-overhead" : "5-glowing-jar-overhead");
    await walkTo(beside);
    if (!(await state()).prompt.includes("Give")) throw new Error("Missing Give prompt");
    await shoot(stars ? "6-stars-give-prompt" : "6-jar-give-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    if (stars) {
      await shoot("7-starlight-shower-hearts-and-gems", 320);
      await walkTo(quest.things[0]);
      await shoot("8-starlight-stand-still-glowing", 5500);
    } else {
      await shoot("7-thanks-hearts-and-gems", 120);
      await walkTo(
        quest.things.reduce((far, at) => {
          const distance = ({ wx, wy }) => Math.hypot(wx - keepsake.wx, wy - keepsake.wy);
          return distance(at) > distance(far) ? at : far;
        }),
      );
      await shoot("8-placed-jar-still-glowing", 6000);
    }
    const finished = await readQuest();
    report[stars ? "keepsakeLights" : "jarLights"] = finished.lights;
    if (
      finished.carried ||
      finished.lights.length !== 1 ||
      finished.lights[0].wx !== keepsake.wx ||
      finished.lights[0].wy !== keepsake.wy ||
      finished.lights[0].radius !== lastingRadius
    )
      throw new Error("Missing the keepsake's lasting light");
    report.speech = await page.evaluate(() => window.questSpeech);
    const expectedSpeech = stars
      ? [
          "I saw falling stars!",
          "Find the falling stars!",
          "Bring the stars back!",
          "Make a wish! Thank you!",
        ]
      : [
          "Help me catch fireflies!",
          "Catch the fireflies!",
          "Bring the jar back!",
          "Look how they glow! Thank you!",
        ];
    for (const line of expectedSpeech)
      if (!report.speech.includes(line)) throw new Error(`Missing spoken line: ${line}`);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await places.and(page.locator(`[data-outing-id="${questId}"]`)).waitFor({ state: "detached" });
    throw "finished";
  }
  if (treasure) {
    await stage(1);
    await shoot("3-map-and-three-marks");
    const [last, second, first] = quest.things;
    await walkTo(first);
    if (!(await state()).prompt.includes("Hold the stick!")) throw new Error("Missing stick hint");
    await shoot("4-stick-hint");
    for (let i = 0; i < 8 && (await state()).hand !== 4; i++) {
      await page.keyboard.press("BracketRight");
      await page.waitForTimeout(250);
    }
    if (!(await state()).prompt.includes("Dig")) throw new Error("Missing Dig prompt");
    await shoot("5-drawn-dig-prompt");
    await page.keyboard.down("KeyB");
    await page.waitForTimeout(150);
    await page.keyboard.up("KeyB");
    await got(4);
    await shoot("6-first-find", 100);
    await walkTo(second);
    await page.keyboard.press("KeyE");
    await got(6);
    await shoot("7-second-find", 100);
    await walkTo(last);
    await page.keyboard.press("KeyE");
    await stage(2);
    if ((await state()).thingOrder.join() !== "2,1,0") throw new Error("Wrong dig order");
    await shoot("8-treasure-and-gems", 100);
    await shoot("9-saved-pictures", 5500);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (campfire) {
    await stage(1);
    await shoot("3-sticks-on-gold-rings");
    const [west, north, east] = quest.things;
    const { place: fire } = quest;
    // Come around the west of the seat, then between the two tents.
    await walkTo({ wx: west.wx, wy: quest.giver.wy + 27 });
    await walkTo(west);
    await got(1);
    await walkTo({ wx: north.wx, wy: west.wy });
    await walkTo(north);
    await got(3);
    await shoot("4-two-sticks-collected");
    await walkTo({ wx: north.wx, wy: east.wy });
    await walkTo(east);
    await stage(2);
    await walkTo({ wx: fire.wx, wy: fire.wy - 25 });
    if (!(await state()).prompt.includes("Light")) throw new Error("Missing campfire Light prompt");
    await shoot("5-fire-circle-and-light-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("6-campfire-thanks-and-gems", 120);
    await shoot("7-campfire-stays-lit", 6000);
    await page.getByTestId("open-world-map").click();
    await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
    await page.locator(`[data-outing-id="${questId}"]`).waitFor({ state: "detached" });
    throw "finished";
  }
  if (suitcase) {
    await stage(1);
    await shoot("3-suitcase-boarding-trail-and-distant-arrow");
    // Use the Map's station stop and select the platform just north of the rails.
    const destination = questName.split(" · Suitcase for ")[1];
    await page.getByTestId("open-world-map").click();
    const stop = page.getByRole("button", { name: `${destination} station`, exact: true });
    await stop.click();
    const canvas = page.getByTestId("world-map-canvas");
    const { width, height } = await canvas.boundingBox();
    await canvas.click({ position: { x: width / 2, y: height / 2 - 3 } });
    await page.getByRole("button", { name: "Travel to selected point" }).click();
    await page.waitForFunction(
      (id) => {
        const { quests } = document.querySelector("#game").__game.stateView;
        const quest = quests.find((q) => q.id === id);
        return (
          document.querySelector('[data-testid="world-map"]')?.hidden &&
          quest?.progress === 1 &&
          quest.giverId === undefined &&
          quest.steps[0]?.actorId !== undefined
        );
      },
      questId,
      { timeout: 60_000 },
    );
    await walkTo({ wx: quest.friend.wx, wy: quest.friend.wy + 23 });
    if (!(await state()).prompt.includes("Give")) throw new Error("Missing suitcase Give prompt");
    await shoot("4-suitcase-and-traveller");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("5-suitcase-thanks-and-gems", 120);
    await shoot("6-suitcase-stays-with-the-traveller", 6000);
    throw "finished";
  }
  if (mail) {
    await stage(1);
    await shoot("3-letters-and-trail");
    let from = quest.giver;
    let bits = 0;
    // Use a different order from the generated list. Each approach ends beside its box.
    for (const index of [1, 0, 2]) {
      const path = quest.thingTrails[index].find(
        ([start]) => start.wx === from.wx && start.wy === from.wy,
      );
      if (!path) throw new Error(`Missing route to mailbox ${index + 1}`);
      for (const point of path.slice(1, -1)) await walkTo(point, 8);
      from = path.at(-1);
      await walkTo(from, 6);
      if (!(await state()).prompt.includes("Post")) throw new Error("Missing Post prompt");
      await shoot(`4-mailbox-${index + 1}-post-prompt`);
      await page.keyboard.press("KeyE");
      bits |= 1 << index;
      if (bits === 7) await stage(2);
      else await got(bits);
      await shoot(`5-mailbox-${index + 1}-flag-up`, bits === 7 ? 120 : 700);
    }
    await shoot("6-flag-afterwards", 6000);
    throw "finished";
  }
  if (teddy) {
    const beside = (at) => walkTo({ wx: at.wx - 4, wy: at.wy + 20 });
    const press = async (word, next) => {
      if (!(await state()).prompt.includes(word)) throw new Error(`Missing ${word} prompt`);
      await page.keyboard.press("KeyE");
      await stage(next);
    };
    await stage(1);
    await shoot("3-torn-teddy-overhead");
    for (const point of quest.trail.slice(1, -1)) await walkTo(point, 8);
    await beside(quest.friend);
    await shoot("4-doctor-and-give-prompt");
    await press("Give", 2);
    await shoot("5-bandaged-teddy-and-take-prompt");
    await press("Take", 3);
    await shoot("6-bandaged-teddy-overhead");
    for (const point of [...quest.trail].reverse().slice(1, -1)) await walkTo(point, 8);
    await beside(quest.giver);
    await shoot("7-child-and-give-prompt");
    await press("Give", 4);
    await shoot("8-thanks-and-gems", 120);
    await shoot("9-teddy-stays-with-the-child", 6000);
    throw "finished";
  }
  if (lanterns || parkLamps) {
    await stage(1);
    await shoot("3-taper-overhead");
    const { things } = quest;
    // Line up with the garden path before walking north through the gate.
    if (lanterns) await walkTo({ wx: things[0].wx, wy: quest.giver.wy + 20 });
    for (const [i, at] of things.entries()) {
      await walkTo({ wx: at.wx, wy: at.wy + 24 });
      if (!(await state()).prompt.includes("Light")) throw new Error("Missing Light prompt");
      if (!i) await shoot("4-light-prompt");
      await page.keyboard.press("KeyE");
      if (i < things.length - 1) {
        await got((1 << (i + 1)) - 1);
        await shoot(`5-lit-${i + 1}`);
      }
    }
    await stage(2);
    await shoot("6-all-lit-and-rewarded", 120);
    await walkTo({ wx: things[1].wx, wy: things[1].wy + 16 });
    await shoot(parkLamps ? "7-park-lamps-afterwards" : "7-lanterns-afterwards", 6000);
    if (parkLamps) {
      report.speech = await page.evaluate(() => window.questSpeech);
      await page.getByTestId("open-world-map").click();
      await page.locator('[data-testid="world-map"][data-settled="true"]').waitFor();
      if (await places.and(page.locator(`[data-outing-id="${questId}"]`)).count())
        throw new Error("The completed park lamp quest stayed on the Map");
    }
    throw "finished";
  }
  if (planting) {
    await stage(1);
    await shoot("3-sapling-overhead");
    for (const point of quest.trail.slice(1, -1)) await walkTo(point);
    await shoot("4-trail-and-planting-ring");
    await walkTo(quest.place, 28);
    await shoot("5-plant-prompt");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("6-planted-with-stars-and-gems", 120);
    await page.waitForTimeout(6000);
    await shoot("7-young-tree-afterwards");
    throw "finished";
  }
  if (easy) {
    const { things } = quest;
    const beside = (thing) => walkTo({ wx: thing.wx - 12, wy: thing.wy + 14 });
    if (wanted === "greet") {
      await stage(1);
      await shoot("3-high-five-pop", 120);
      await shoot("4-thank-you-and-gems");
    } else if (wanted === "collect") {
      await stage(1);
      await shoot("3-asked-things-lying-about");
      await walkTo(things[0], 8);
      await got(1);
      await shoot("4-first-one-picked-up");
      await walkTo(things[1], 8);
      await walkTo(things[2], 8);
      await stage(2);
      await shoot("5-all-in-hand");
      await walkTo({ wx: quest.giver.wx - 4, wy: quest.giver.wy + 20 });
      await shoot("6-back-and-give-prompt");
      await page.keyboard.press("KeyE");
      await stage(3);
      await shoot("7-thank-you-and-gems");
    } else {
      await stage(1);
      await shoot("3-asked");
      await beside(things[0]);
      if (quest.tool) {
        await shoot("4-wrong-tool-hint");
        // Step along the hotbar until the tool it wants is in hand.
        const tools = { axe: 5, stick: 4 };
        for (let i = 0; i < 8 && (await state()).hand !== tools[quest.tool]; i++) {
          await page.keyboard.press("BracketRight");
          await page.waitForTimeout(250);
        }
      }
      await shoot("5-beside-the-first-with-prompt");
      // The use button for a tool; the action button otherwise.
      if (quest.tool) {
        // Held for a moment, as a thumb does: a use is read from the held button.
        await page.keyboard.down("KeyB");
        await page.waitForTimeout(150);
        await page.keyboard.up("KeyB");
      } else await page.keyboard.press("KeyE");
      await got(1);
      await shoot("6-first-done-pop", 120);
      await beside(things[1]);
      await page.keyboard.press("KeyE");
      await got(3);
      await shoot("7-two-done");
      await beside(things[2]);
      await page.keyboard.press("KeyE");
      await stage(2);
      await shoot("8-thank-you-and-gems");
    }
    await page.waitForTimeout(6000);
    await shoot("9-afterwards");
    throw "finished";
  }
  if (picnic) {
    const [apples, baker, friend] = quest.parts;
    const beside = (at) => walkTo({ wx: at.wx - 4, wy: at.wy + 20 });
    /** Along a row first, then up to the place: streets run east and west. */
    const around = async (at) => {
      const { player } = await state();
      await walkTo({ wx: player.wx, wy: at.wy + 26 }, 8);
      await walkTo({ wx: at.wx - 4, wy: at.wy + 26 }, 8);
      await beside(at);
    };
    const until = (test, arg) =>
      page.waitForFunction(
        ([id, test, arg]) => {
          const q = document
            .querySelector("#game")
            .__game.stateView.quests.find((q) => q.id === id);
          return test === "led" ? (q?.led ?? 0) === arg : ((q?.got ?? 0) & arg) === arg;
        },
        [questId, test, arg],
        { timeout: 20_000 },
      );
    await stage(1);
    await shoot("3-asked-list-on-the-chip-and-marks");
    // The friend first: called, they walk along for the rest of it.
    await around(friend.at);
    await shoot("4-friend-and-come-prompt");
    await page.keyboard.press("KeyE");
    await until("led", 4);
    await shoot("5-friend-walking-along");
    for (const [i, thing] of apples.things.entries()) {
      await walkTo(thing, 8);
      if (i === 0) await shoot("6-first-apple-picked-up", 150);
    }
    await until("got", 7);
    await shoot("7-apples-in-hand-friend-behind");
    // In from the east: park furniture may stand south of the blanket.
    const from = (await state()).player;
    await walkTo({ wx: quest.spread.wx + 64, wy: from.wy }, 8);
    await walkTo({ wx: quest.spread.wx + 64, wy: quest.spread.wy + 26 }, 8);
    await walkTo({ wx: quest.spread.wx, wy: quest.spread.wy + 26 }, 8);
    await until("got", 7 | 16).catch(async (error) => {
      await shoot("8-friend-did-not-arrive");
      throw error;
    });
    await shoot("8-friend-stays-by-the-blanket");
    await around(baker.at);
    await shoot("9-keeper-and-take-prompt");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("10-all-ticked-off-everything-in-hand");
    // Back up the west side of the plot: a straight line would push through
    // whoever waits south of the blanket.
    const { player } = await state();
    await walkTo({ wx: quest.giver.wx - 40, wy: player.wy }, 8);
    await walkTo({ wx: quest.giver.wx - 40, wy: quest.giver.wy + 20 }, 8);
    await beside(quest.giver);
    await shoot("11-back-and-give-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("12-picnic-laid-pop", 150);
    await shoot("13-thank-you-and-gems");
    await page.waitForTimeout(6000);
    await shoot("14-afterwards");
    throw "finished";
  }
  const [, ...trail] = quest.trail;
  if (rescue) {
    // The trail runs from the ladder's keeper to the tree.
    const tree = quest.place;
    await stage(1);
    await shoot("3-asked-cat-up-the-tree");
    for (const point of [...quest.trail].reverse().slice(1, -1)) await walkTo(point);
    await shoot("4-dotted-trail-to-the-keeper");
    await walkTo({ wx: quest.friend.wx - 4, wy: quest.friend.wy + 20 });
    await shoot("5-keeper-and-take-prompt");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("6-ladder-overhead");
    for (const point of quest.trail.slice(1, -1)) await walkTo(point);
    await shoot("7-carrying-it-back");
    await walkTo(quest.trail.at(-1));
    await walkTo({ wx: tree.wx + 22, wy: tree.wy + 16 });
    await shoot("8-tree-and-use-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("9-ladder-up-cat-climbing-down");
    await page.waitForTimeout(2500);
    await shoot("10-cat-down-thank-you");
    await page.waitForTimeout(6000);
    await shoot("11-afterwards");
    throw "finished";
  }
  if (fetching) {
    await stage(1);
    await shoot("3-asked-grey-question");
    await walkTo(trail[0]);
    await shoot("4-dotted-trail-and-keeper-arrow");
    for (const point of trail.slice(1, -1)) await walkTo(point);
    await walkTo({ wx: quest.friend.wx - 4, wy: quest.friend.wy + 20 });
    await shoot("5-keeper-and-take-prompt");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("6-in-hand-and-home-arrow");
    for (const point of [...quest.trail].reverse().slice(1, -1)) await walkTo(point);
    await walkTo({ wx: quest.giver.wx - 4, wy: quest.giver.wy + 20 });
    await shoot("7-home-and-give-prompt");
    await page.keyboard.press("KeyE");
    await stage(3);
    await shoot("8-thank-you-and-gems");
    throw "finished";
  }
  if (present) {
    await stage(1);
    await shoot("3-present-in-hand");
    await walkTo(trail[0]);
    await shoot("4-dotted-trail-and-friend-arrow");
    for (const point of trail.slice(1, -1)) await walkTo(point);
    await shoot("5-nearly-there");
    await walkTo({ wx: quest.friend.wx - 4, wy: quest.friend.wy + 20 });
    await shoot("6-friend-and-give-prompt");
    await page.keyboard.press("KeyE");
    await stage(2);
    await shoot("7-thank-you-and-gems");
    await page.waitForTimeout(6000);
    await shoot("8-afterwards");
    throw "finished";
  }
  await stage(1);
  await shoot("3-accepted-grey-question");
  await walkTo(trail[0]);
  await walkTo({ wx: trail[0].wx + 150, wy: trail[0].wy });
  await shoot("4-paw-prints-and-pet-arrow");
  for (const point of trail.slice(1, -1)) await walkTo(point);
  // The dog wanders its park: walk to where it is now.
  for (let i = 0; i < 4; i++) {
    const { pet } = await state();
    await walkTo({ wx: pet.wx - 22, wy: pet.wy + 4 }, 8);
  }
  await shoot("5-lost-dog-found");
  await page.keyboard.press("KeyE");
  await stage(2);
  await shoot("6-following-heart-and-home-arrow");
  for (const point of [...quest.trail].reverse().slice(1, -1)) await walkTo(point);
  await shoot("7-nearly-home");
  await walkTo({ wx: quest.giver.wx - 8, wy: quest.giver.wy + 22 });
  await stage(3);
  await shoot("8-thank-you-and-gems");
  await page.waitForTimeout(6000);
  await shoot("9-afterwards");
} catch (error) {
  if (error !== "finished") {
    // Where it stopped: the last picture and the quest as the page knows it.
    const page = browser?.contexts()[0]?.pages()[0];
    await page?.screenshot({ path: path.join(output, "stopped.png") }).catch(() => {});
    console.error(JSON.stringify(report.shots.at(-1)));
    throw error;
  }
} finally {
  await browser?.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}
console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;
