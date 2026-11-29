import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { afterEach, expect, it, vi } from "vitest";
import type { DevUpdate } from "../shared/devUpdates.js";
import {
  DEV_READY_MARKER,
  DevUpdateTracker,
  devUpdatePlugin,
  isPlayableChange,
} from "./devUpdatePlugin.js";

afterEach(() => vi.useRealTimers());

it("settles a batch, accepts an explicit completion, and immediately clears stale readiness", () => {
  vi.useFakeTimers();
  const notify = vi.fn();
  const tracker = new DevUpdateTracker(notify);
  tracker.changed();
  vi.advanceTimersByTime(4000);
  tracker.changed();
  vi.advanceTimersByTime(4000);
  expect(tracker.current.state).toBe("editing");
  vi.advanceTimersByTime(1000);
  expect(tracker.current.state).toBe("changed");
  tracker.ready();
  expect(tracker.current.state).toBe("ready");
  tracker.changed();
  expect(tracker.current.state).toBe("editing");
  tracker.ready();
  vi.advanceTimersByTime(10000);
  expect(tracker.current.state).toBe("ready");
  tracker.dispose();
});

it("ignores tests, documentation and private runtime records", () => {
  for (const path of [
    "src/main.ts",
    "src/ui/Menus.css",
    "public/assets/car.png",
    "public/data/art-catalog.json",
    "index.html",
    "vite.config.ts",
    "package-lock.json",
    "src\\main.ts",
  ])
    expect(isPlayableChange(path), path).toBe(true);
  for (const path of [
    "src/server/GameServer.test.ts",
    "tests/game.spec.ts",
    "docs/README.md",
    "AGENTS.md",
    "data/workshop/request.json",
    "playwright-report/index.html",
    "../elsewhere/src/main.ts",
  ])
    expect(isPlayableChange(path), path).toBe(false);
});

it("streams updates from Vite watcher events and removes the listener on close", async () => {
  const root = await mkdtemp(join(tmpdir(), "tilefun-dev-updates-"));
  const server = await createServer({
    configFile: false,
    root,
    base: "/tilefun/",
    plugins: [devUpdatePlugin()],
    // Inject events through Vite's watcher so this exercises SSE independently of OS delivery.
    server: { host: "127.0.0.1", port: 0, hmr: false, ws: false, watch: null },
    logLevel: "silent",
  });
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === "string") throw new Error("Missing port");
    const response = await fetch(`http://127.0.0.1:${address.port}/tilefun/__dev-updates`, {
      signal: AbortSignal.timeout(8000),
    });
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    reader = response.body?.getReader();
    const stream = reader;
    if (!stream) throw new Error("Missing stream");
    const nextState = async (state: DevUpdate["state"]) => {
      const decoder = new TextDecoder();
      let text = "";
      while (!text.includes(`"state":"${state}"`)) {
        const chunk = await stream.read();
        if (chunk.done) throw new Error(`Stream closed before ${state} update`);
        text += decoder.decode(chunk.value, { stream: true });
      }
    };
    await nextState("changed");
    const source = join(server.config.root, "src/main.ts");
    server.watcher.emit("all", "change", source);
    await nextState("editing");
    server.watcher.emit("all", "add", join(server.config.root, DEV_READY_MARKER));
    await nextState("ready");
    server.watcher.emit("all", "change", source);
    await nextState("editing");
    const listeners = server.watcher.listenerCount("all");
    await server.close();
    expect(server.watcher.listenerCount("all")).toBe(listeners - 1);
  } finally {
    await server.close();
    await reader?.cancel();
    await rm(root, { recursive: true, force: true });
  }
});
