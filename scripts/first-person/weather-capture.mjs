// Weather capture: an isolated Vite server, bundled Chromium and a fresh
// regional world, photographed through an eye and through the top-down camera
// under held weather. Captures are evidence, not image assertions.
//
//   node scripts/first-person/weather-capture.mjs [--out=DIR] [--weather=snow,hail,storm]
//     [--arrival=x,y] [--time=noon] [--pitch=-0.08] [--frames] [--headed]
//
// --frames also reports how long frames take under each weather (see `pace`);
// with --unthrottled the browser does not wait for the display, so the times
// show the cost of a frame rather than the display's refresh.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const temp = await mkdtemp(path.join(os.tmpdir(), "tilefun-weather-"));
const output = path.resolve(option("out", path.join(temp, "captures")));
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
const report = { output, shots: [], errors: [], frames: {} };
try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}/tilefun`;
  browser = await chromium.launch({
    headless: !process.argv.includes("--headed"),
    channel: "chromium",
    args: process.argv.includes("--unthrottled")
      ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"]
      : [],
  });
  const [width, height] = option("size", "1280,800").split(",").map(Number);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (error) => report.errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /shader|WebGL/i.test(message.text()))
      report.errors.push(`console: ${message.text().slice(0, 2000)}`);
  });
  await page.goto(`${origin}/tools.html`);
  const arrival = await page.evaluate(async () => {
    const { createDescriptor } = await import("/tilefun/src/generation/GenerationDescriptor.ts");
    return { generation: createDescriptor("regional", 2026) };
  });
  // --arrival=x,y picks the spot (tiles); the default is the render bench's city.
  const [arrivalX, arrivalY] = option("arrival", "300,519").split(",").map(Number);
  arrival.x = arrivalX;
  arrival.y = arrivalY;
  await page.goto(
    `${origin}/?nogamepad&generation=${encodeURIComponent(
      JSON.stringify(arrival.generation),
    )}&arrival=${encodeURIComponent(JSON.stringify(arrival))}`,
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
  const game = (fn, arg) => page.evaluate(fn, arg);
  const rcon = (command) =>
    game(async (command) => {
      const g = document.querySelector("#game").__game;
      return g.gcSendRequest({ type: "rcon", requestId: g.nextRequestId++, command });
    }, command);
  const firstPerson = (on) =>
    game((on) => {
      document.querySelector("#game").__game.consoleEngine.cvars.get("r_firstperson").set(on);
    }, on);
  const look = (yaw) =>
    game(
      ([yaw, pitch]) => {
        const l = document.querySelector("#game").__game.firstPerson.look;
        l.yaw = yaw;
        l.pitch = pitch;
      },
      [yaw, Number(option("pitch", "-0.08"))],
    );
  // Milliseconds a frame takes to come round, over 240 frames: the middle one
  // and the slowest tenth. A display's refresh is the least either can be,
  // unless the browser was started --unthrottled.
  const pace = () =>
    game(
      () =>
        new Promise((resolve) => {
          const times = [];
          let last = performance.now();
          const step = (now) => {
            times.push(now - last);
            last = now;
            if (times.length < 240) requestAnimationFrame(step);
            else {
              times.sort((a, b) => a - b);
              const calls = document.querySelector("#game").__game.firstPerson.viewStats?.calls;
              resolve({
                median: +times[120].toFixed(2),
                slow: +times[216].toFixed(2),
                calls,
              });
            }
          };
          requestAnimationFrame(step);
        }),
    );
  if (option("time", "")) await rcon(`time ${option("time", "")}`);
  // Trees near the player, nearest first, for choosing an --arrival to look at.
  report.trees = await game(() => {
    const g = document.querySelector("#game").__game;
    const p = g.stateView.playerEntity.position;
    return g.stateView.props
      .filter((prop) => /forest|(^|[-:])tree|bush|hedge/.test(prop.type))
      .map((prop) => ({
        type: prop.type,
        tile: [Math.round(prop.position.wx / 16), Math.round(prop.position.wy / 16)],
        distance: Math.round(Math.hypot(prop.position.wx - p.wx, prop.position.wy - p.wy)),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 8);
  });
  const headings = { north: -Math.PI / 2, east: 0, south: Math.PI / 2, west: Math.PI };
  const wanted = option("looks", "north,east,south,west").split(",").filter(Boolean);
  for (const weather of option("weather", "clear,rain,storm,snow,hail").split(",")) {
    await rcon(`weather ${weather}`);
    await firstPerson(true);
    await page.waitForFunction(() => document.querySelector("#game").__game.firstPerson.drawing);
    await page.waitForTimeout(Number(option("settle", "6500")));
    for (const name of wanted) {
      await look(headings[name]);
      await page.waitForTimeout(700);
      const file = path.join(output, `${weather}-eye-${name}.png`);
      await page.screenshot({ path: file });
      report.shots.push(file);
    }
    const frames = process.argv.includes("--frames") ? { eye: await pace() } : undefined;
    await firstPerson(false);
    await page.waitForTimeout(1500);
    const file = path.join(output, `${weather}-top-down.png`);
    await page.screenshot({ path: file });
    report.shots.push(file);
    if (frames) report.frames[weather] = { ...frames, topDown: await pace() };
  }
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  await server.close();
  if (!option("out", "")) console.log(`Captures are in ${output}`);
  else await rm(temp, { recursive: true, force: true });
}
