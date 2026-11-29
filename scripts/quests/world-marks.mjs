// Quest marks in each camera: an isolated Vite server, bundled Chromium and a
// fresh regional world. Travels by the Map to a quest's giver, then photographs
// the giver's mark top-down, in first person facing the giver and facing away
// (the edge mark behind), and in third person. Evidence, not image assertions.
//
//   node scripts/quests/world-marks.mjs [--map="Lost"] [--seed=1] [--night]
//     [--accept] [--out=DIR] [--headed] [--settle=MS]
//
// `--map` is text of the quest's Map entry; `--night` skips to the evening first.
// `--accept` takes the quest on first and faces its first step (the next gate,
// the delivery square) instead of the giver.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const mapName = option("map", "Lost");
const night = process.argv.includes("--night");
const temp = await mkdtemp(path.join(os.tmpdir(), "tilefun-world-marks-"));
const output = path.resolve(option("out", path.join(os.tmpdir(), "tilefun-world-marks")));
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
const report = { output, shots: [], errors: [] };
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
    if (message.type() === "error" && !message.location()?.url.endsWith("/favicon.ico"))
      report.errors.push(`console: ${message.text()}`);
  });
  await page.goto(`${origin}/tools.html`);
  const generation = await page.evaluate(
    async (seed) => {
      const { createDescriptor } = await import("/tilefun/src/generation/GenerationDescriptor.ts");
      return createDescriptor("regional", seed);
    },
    Number(option("seed", "1")),
  );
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
  await page.waitForTimeout(Number(option("settle", "4000")));
  if (night) {
    const skip = page.getByTestId("phone-skip");
    await page.keyboard.press("KeyP");
    await skip.getByText("Night", { exact: false }).waitFor();
    await skip.click();
    await page.keyboard.press("KeyP");
  }
  await page.getByTestId("open-world-map").click();
  const settled = page.locator('[data-testid="world-map"][data-settled="true"]');
  await settled.waitFor();
  const places = page.locator('[data-testid="world-map-outing"]', { hasText: mapName });
  for (let i = 0; i < 2 && !(await places.count()); i++) {
    await page.getByRole("button", { name: "Zoom out" }).click();
    await settled.waitFor();
  }
  const pick = places.first();
  await pick.waitFor({ timeout: 30_000 });
  const questId = await pick.getAttribute("data-outing-id");
  await pick.click();
  await page.getByRole("button", { name: "Travel to selected point" }).click();
  await page.waitForFunction(
    (id) => {
      const game = document.querySelector("#game").__game;
      const { wx, wy } = game.stateView.playerEntity.position;
      return (
        document.querySelector('[data-testid="world-map"]')?.hidden &&
        game.stateView.quests.some(
          (q) => q.id === id && Math.hypot(q.giver.wx - wx, q.giver.wy - wy) < 200,
        )
      );
    },
    questId,
    { timeout: 60_000 },
  );
  await playing();
  if (process.argv.includes("--accept")) await accept(page, questId);
  /** Seat 0's camera, facing the giver or, once accepted, the step under way
   * (`away` turns it round). */
  const look = (kind, away = false) =>
    page.evaluate(
      ([id, kind, away]) => {
        const game = document.querySelector("#game").__game;
        const quest = game.stateView.quests.find((q) => q.id === id);
        const { wx, wy } = game.stateView.playerEntity.position;
        const step = quest.progress > 0 ? quest.steps[quest.progress - 1] : undefined;
        const gate = step?.gateRun?.gates.find((_, i) => !((quest.got ?? 0) & (1 << i)));
        const at = gate?.at ?? step?.at ?? quest.giver;
        const yaw = Math.atan2(at.wy - wy, at.wx - wx) + (away ? Math.PI : 0);
        game.firstPerson.setSeatView(0, kind, yaw);
        const view = game.device.views.find((v) => v.seat === 0);
        if (view?.look) {
          view.look.yaw = yaw;
          view.look.pitch = kind === "third" ? -0.2 : 0;
        }
      },
      [questId, kind, away],
    );
  const shoot = async (name, settle = 1500) => {
    await page.waitForTimeout(settle);
    const file = path.join(output, `${name}.png`);
    await page.screenshot({ path: file });
    report.shots.push({
      name,
      file,
      ...(await page.evaluate(() => {
        const game = document.querySelector("#game").__game;
        const view = game.device.views.find((v) => v.seat === 0);
        return { drawn3d: view?.drawn3d, topDown3d: view?.topDown3d };
      })),
    });
  };
  await shoot("1-top-down", 2500);
  await look("first");
  await shoot("2-first-person-facing-giver", 3000);
  await look("first", true);
  await shoot("3-first-person-facing-away");
  await look("third");
  await shoot("4-third-person");
  await look("top");
  await shoot("5-top-down-again");
} finally {
  await writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}

/** Walk up to the giver with the keyboard and say yes, as a player does. */
async function accept(page, questId) {
  const where = () =>
    page.evaluate((id) => {
      const game = document.querySelector("#game").__game;
      const quest = game.stateView.quests.find((q) => q.id === id);
      return { player: game.stateView.playerEntity.position, giver: quest.giver };
    }, questId);
  const keys = { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS" };
  for (let guard = 0; guard < 600; guard++) {
    const { player, giver } = await where();
    const dx = giver.wx - 4 - player.wx;
    const dy = giver.wy + 20 - player.wy;
    if (Math.hypot(dx, dy) <= 5) break;
    const down = [];
    if (Math.abs(dx) > 2.5) down.push(dx < 0 ? keys.left : keys.right);
    if (Math.abs(dy) > 2.5) down.push(dy < 0 ? keys.up : keys.down);
    for (const key of down) await page.keyboard.down(key);
    await page.waitForTimeout(40);
    for (const key of down) await page.keyboard.up(key);
  }
  const help = page.locator(".farm-control button").filter({ hasText: "Help" });
  if (await help.count()) await help.first().click();
  else await page.keyboard.press("KeyE");
  await page.waitForFunction(
    (id) =>
      document.querySelector("#game").__game.stateView.quests.find((q) => q.id === id)?.progress >
      0,
    questId,
    { timeout: 15_000 },
  );
}
