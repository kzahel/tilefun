// Quest capture: an isolated Vite server, bundled Chromium and a fresh regional
// world. Plays the starting town's lost-dog quest with the keyboard, the way a
// player does, and photographs each stage. Captures are evidence, not image
// assertions; `RealmQuests.test.ts` owns the rules.
//
//   node scripts/quests/capture.mjs [--out=DIR] [--seed=N] [--headed]
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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
  const seed = Number(option("seed", "1"));
  // The quest's plan, as the generator gives it to authority.
  const { generation, quest } = await page.evaluate(async (seed) => {
    const { createDescriptor } = await import("/tilefun/src/generation/GenerationDescriptor.ts");
    const { createGenerator } = await import("/tilefun/src/generation/Generator.ts");
    const { regionalStart } = await import("/tilefun/src/generation/regional/RegionalSpawn.ts");
    const { regionalWorld } = await import("/tilefun/src/generation/regional/WorldDescriptor.ts");
    const generation = createDescriptor("regional", seed);
    const generator = createGenerator(generation);
    const start = regionalStart(regionalWorld(seed));
    for (let cy = Math.floor(start.y / 16) - 6; cy <= Math.floor(start.y / 16) + 6; cy++)
      for (let cx = Math.floor(start.x / 16) - 6; cx <= Math.floor(start.x / 16) + 6; cx++) {
        const [quest] = generator.quests(cx, cy);
        if (quest) return { generation, quest };
      }
    throw new Error("The starting town offers no quest");
  }, seed);
  const arrival = { generation, x: quest.giver.wx / 16 - 6, y: quest.giver.wy / 16 + 2 };
  await page.goto(
    `${origin}/?nogamepad&generation=${encodeURIComponent(JSON.stringify(generation))}&arrival=${encodeURIComponent(JSON.stringify(arrival))}`,
  );
  await page.getByRole("button", { name: "New World", exact: true }).click();
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("#game");
      const game = canvas?.__game;
      return canvas?.dataset.ready === "true" && game && !game.mainMenu.visible;
    },
    undefined,
    { timeout: 60_000 },
  );
  const state = () =>
    page.evaluate(() => {
      const g = document.querySelector("#game").__game;
      const [quest] = g.stateView.quests;
      const pet = g.stateView.entities.find((e) => e.id === quest?.petId);
      return {
        player: { ...g.stateView.playerEntity.position },
        editor: g.stateView.editorEnabled,
        gems: g.stateView.gemsCollected,
        stage: quest?.stage,
        pet: pet ? { ...pet.position } : (quest?.pet ?? null),
        prompt: document.querySelector(".farm-control:not([hidden])")?.textContent ?? "",
      };
    });
  const shoot = async (name) => {
    await page.waitForTimeout(700);
    const file = path.join(output, `${name}.png`);
    await page.screenshot({ path: file });
    report.shots.push({ name, file, ...(await state()) });
  };
  const KEYS = { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS" };
  /** Hold the movement keys toward a world point until the player is there. */
  const walkTo = async (to, reach = 5) => {
    const held = new Set();
    const hold = async (wanted) => {
      for (const key of [...held])
        if (!wanted.has(key)) held.delete(key), await page.keyboard.up(key);
      for (const key of wanted) if (!held.has(key)) held.add(key), await page.keyboard.down(key);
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
  const stage = async (wanted) => {
    await page.waitForFunction(
      (wanted) => document.querySelector("#game").__game.stateView.quests[0]?.stage === wanted,
      wanted,
      { timeout: 15_000 },
    );
    report.stages.push(wanted);
  };

  await page.waitForTimeout(Number(option("settle", "5000")));
  await shoot("1-offer-from-afar");
  await walkTo({ wx: quest.giver.wx - 4, wy: quest.giver.wy + 20 });
  await shoot("2-offer-bubble-and-prompt");
  await page.keyboard.press("KeyE");
  await stage("search");
  await shoot("3-accepted-grey-question");
  const [, ...trail] = quest.trail;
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
  await stage("return");
  await shoot("6-following-heart-and-home-arrow");
  for (const point of [...quest.trail].reverse().slice(1, -1)) await walkTo(point);
  await shoot("7-nearly-home");
  await walkTo({ wx: quest.giver.wx - 8, wy: quest.giver.wy + 22 });
  await stage("done");
  await shoot("8-thank-you-and-gems");
  await page.waitForTimeout(6000);
  await shoot("9-afterwards");
} finally {
  await browser?.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}
console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;
