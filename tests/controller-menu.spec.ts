import { expect, type Locator, type Page, test } from "@playwright/test";
import type { GameTestHooks } from "../src/client/GameTestHooks.js";
import { createDescriptor } from "../src/generation/GenerationDescriptor.js";

test.use({ channel: "chromium", hasTouch: true });
// Pad presses and the right-stick cursor advance per rendered frame. These cases
// cover controller/DOM routing, not GPU output.
const DECK_GAME = "/tilefun/?desktop=1";

async function press(page: Page, button: number) {
  // Observe actual render frames so a busy GPU cannot miss a press/release, and
  // release as soon as the game emits the command: held directions auto-repeat
  // after 380 ms of wall time, which slow hosted frames would otherwise reach.
  await page.evaluate(async (index) => {
    const frames = async (count: number) => {
      for (let n = 0; n < count; n++)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    };
    const test = window as unknown as { testPad: Gamepad; onPadCommand?: (() => void) | undefined };
    const release = () => {
      Object.assign(test.testPad.buttons[index] ?? {}, { pressed: false, value: 0 });
    };
    const emitted = new Promise<void>((resolve) => {
      test.onPadCommand = () => {
        release();
        resolve();
      };
    });
    Object.assign(test.testPad.buttons[index] ?? {}, { pressed: true, value: 1 });
    await Promise.race([emitted, frames(3)]);
    test.onPadCommand = undefined;
    release();
    // Two frames guarantee one gamepad sample sees the release before the next press.
    await frames(2);
  }, button);
}
async function focusWithPad(page: Page, name: string) {
  for (let i = 0; i < 25; i++) {
    if (
      await page
        .getByTestId("world-menu")
        .getByRole("button", { name, exact: true })
        .evaluate((e) => e === document.activeElement)
    )
      return;
    await press(page, 13);
  }
  throw Error(`Couldn't reach ${name} with D-pad`);
}
async function pointAt(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw Error("Pointer target is missing");
  await page.evaluate(
    async ({ x, y }) => {
      const pad = (window as unknown as { testPad: Gamepad }).testPad;
      const axes = pad.axes as number[];
      for (let frame = 0; frame < 400; frame++) {
        const pointer = document.querySelector<HTMLElement>('[data-testid="controller-pointer"]');
        const px = pointer ? Number.parseFloat(pointer.style.left) : innerWidth * 0.5;
        const py = pointer ? Number.parseFloat(pointer.style.top) : innerHeight * 0.35;
        const dx = x - px,
          dy = y - py;
        // Ease near the target: a fixed high speed can oscillate across it when
        // real GPU frames are slower than the harness's observation cadence.
        const aim = (delta: number) =>
          Math.abs(delta) < 4 ? 0 : Math.sign(delta) * Math.min(0.6, 0.2 + Math.abs(delta) / 200);
        axes[2] = aim(dx);
        axes[3] = aim(dy);
        if (!axes[2] && !axes[3]) return;
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
      axes[2] = axes[3] = 0;
      throw Error("Controller cursor did not reach the control");
    },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      mapping: "standard",
      index: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
    };
    Object.assign(window, { testPad: pad });
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
    // Menus stop controller events in a capture listener, so observe the dispatch
    // itself; press() releases synchronously before the next gamepad sample.
    const dispatch = window.dispatchEvent.bind(window);
    window.dispatchEvent = (event: Event) => {
      if (event.type === "tilefun-controller")
        (window as unknown as { onPadCommand?: () => void }).onPadCommand?.();
      return dispatch(event);
    };
  });
});
test("the Phone skips weather and time with keyboard, standard controller, mouse and touch", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Shader Error"))
      errors.push(message.text());
  });
  await page.goto(DECK_GAME);
  await page.locator('#game[data-ready="true"]').waitFor();
  await expect(page.getByTestId("world-menu")).toBeVisible();
  await press(page, 0);
  const editor = page.getByTestId("editor-panel");
  if (await editor.isVisible()) await press(page, 4);

  const phone = page.getByTestId("phone");
  const skip = page.getByTestId("phone-skip");
  const skipWeather = page.getByRole("button", { name: "Skip weather", exact: true });
  const weather = page.getByTestId("phone-weather");
  const time = page.getByTestId("phone-time");
  await page.keyboard.press("p");
  await expect(skip).toHaveAccessibleName("Skip to night");
  await expect(skip).toContainText("N");
  await expect(phone).toHaveCSS("pointer-events", "none");
  await expect(skip).toHaveCSS("pointer-events", "auto");

  await page.setViewportSize({ width: 568, height: 320 });
  const initialWeather = (await weather.textContent()) ?? "";
  await skipWeather.tap();
  await expect(weather).not.toHaveText(initialWeather);
  await expect(time).toHaveText(/^8:\d\d AM$/);
  const weatherAfterTap = (await weather.textContent()) ?? "";
  await page.keyboard.press("j");
  await expect(weather).not.toHaveText(weatherAfterTap);
  const weatherAfterKey = (await weather.textContent()) ?? "";
  await press(page, 13);
  await expect(skipWeather).toContainText("D↓");
  await expect(weather).not.toHaveText(weatherAfterKey);
  await expect(time).toHaveText(/^8:\d\d AM$/);

  await page.keyboard.press("n");
  await expect(skip).toHaveAccessibleName("Skip to morning");
  await expect(time).toHaveText(/^8:\d\d PM$/);
  await press(page, 10);
  await expect(skip).toHaveAccessibleName("Skip to night");
  await expect(skip).toContainText("L3");
  await expect(time).toHaveText(/^8:\d\d AM$/);

  await skip.tap();
  await expect(skip).toHaveAccessibleName("Skip to morning");
  await skip.click();
  await expect(skip).toHaveAccessibleName("Skip to night");
  await press(page, 11);
  await expect(phone).toBeHidden();
  expect(errors).toEqual([]);
});

test("one tap or controller selection gives up a quest", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const generation = encodeURIComponent(JSON.stringify(createDescriptor("regional", 42)));
  await page.goto(`${DECK_GAME}&generation=${generation}`);
  await page.getByRole("button", { name: "New World", exact: true }).click();
  const gameCanvas = page.locator('#game[data-ready="true"]');
  await gameCanvas.waitFor();
  const menu = page.getByTestId("world-menu");
  await expect(menu).toBeHidden();
  if (await page.getByTestId("editor-panel").isVisible()) await press(page, 4);
  const location = await page.waitForFunction(() => {
    const game = document.querySelector<HTMLCanvasElement & { __game: GameTestHooks }>(
      "#game",
    )?.__game;
    if (!game) return undefined;
    const { wx, wy } = game.stateView.playerEntity.position;
    const distance = (at: { wx: number; wy: number }) => Math.hypot(at.wx - wx, at.wy - wy);
    return game.stateView.quests
      .filter((quest) => quest.kind === "lost-pet")
      .sort((a, b) => distance(a.giver) - distance(b.giver))[0];
  });
  const quest = await location.jsonValue();
  if (!quest) throw new Error("The lost-pet quest was not offered.");
  await gameCanvas.evaluate(async (canvas, { wx, wy }) => {
    const game = (canvas as HTMLCanvasElement & { __game: GameTestHooks }).__game;
    await game.gcSendRequest({
      type: "rcon",
      requestId: game.nextRequestId++,
      command: `tp ${wx - 14} ${wy + 12}`,
    });
  }, quest.giver);

  const help = page.locator(".farm-control button");
  await expect(help).toContainText("Help");
  await help.tap();
  const tracker = page.getByRole("button", { name: `Give up quest: ${quest.offer}` });
  await tracker.tap();
  await expect(tracker).toBeHidden();
  await expect(help).toContainText("Help");
  await help.tap();
  await expect(tracker).toBeVisible();

  await press(page, 9);
  await expect(menu).toBeVisible();
  await focusWithPad(page, "Quests");
  await press(page, 0);
  const list = page.getByRole("dialog", { name: "Quests", exact: true });
  await expect(list.getByRole("button", { name: "Back" })).toBeFocused();
  await press(page, 13);
  await expect(list.getByRole("button", { name: `Give up · ${quest.offer}` })).toBeFocused();
  await press(page, 0);
  await expect(list).toBeHidden();
  await expect(tracker).toBeHidden();
  await expect(help).toContainText("Help");
});

test("right-stick cursor selects editor tools and map controls with A and RT", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DECK_GAME);
  await page.locator('#game[data-ready="true"]').waitFor({ timeout: 10_000 });
  await expect(page.getByTestId("world-menu")).toBeVisible();
  await press(page, 0);
  // The game defaults to editing for a new profile.
  const panel = page.getByTestId("editor-panel");
  if (!(await panel.isVisible())) await press(page, 4);
  // LT can erase immediately, before the right stick or paint trigger has been used.
  await press(page, 6);
  await expect(page.getByTestId("controller-pointer")).toBeVisible();
  const entities = panel.locator('[data-editor-tab="entities"]');
  await pointAt(page, entities);
  await press(page, 7);
  await expect(panel.getByTestId("editor-selection")).toContainText(/Chicken|Chick|Entities/i);
  const vehicles = panel.locator('[data-editor-tab="vehicles"]');
  await pointAt(page, vehicles);
  await press(page, 0);
  await expect(panel.getByTestId("editor-selection")).toContainText(/compact|car|vehicle/i);
  await press(page, 4);
  await press(page, 8);
  const map = page.getByTestId("world-map");
  await expect(map).toBeVisible();
  const before = Number(await map.getAttribute("data-zoom"));
  await pointAt(page, map.getByRole("button", { name: "Zoom in", exact: true }));
  await press(page, 7);
  await expect
    .poll(async () => Number(await map.getAttribute("data-zoom")))
    .toBeGreaterThan(before);
  // Switching back to focus navigation must reclaim A from the old pointer.
  await press(page, 15);
  await expect(map.getByRole("button", { name: "Zoom out", exact: true })).toBeFocused();
  await press(page, 0);
  await expect.poll(async () => Number(await map.getAttribute("data-zoom"))).toBe(before);
  await pointAt(page, map.getByTestId("world-map-canvas"));
  await press(page, 0);
  await expect(map.getByRole("status")).toContainText("Travel to selected point");
  await press(page, 1);
  await expect(map).toBeHidden();
});
test("Deck-sized menu, worlds, text keyboard, character and Options are controller complete", async ({
  page,
}) => {
  // Dozens of pad presses each wait for real render frames; menus are DOM.
  test.setTimeout(test.info().timeout * 2); // 120 s on CI and the software-WebGL lane
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DECK_GAME);
  await page.locator('#game[data-ready="true"]').waitFor({ timeout: 10_000 });
  const menu = page.getByTestId("world-menu");
  await expect(menu).toHaveAttribute("data-page", "home");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeFocused();
  await focusWithPad(page, "Worlds");
  await press(page, 0);
  await expect(menu).toHaveAttribute("data-page", "worlds");
  await press(page, 0);
  await expect(menu).toHaveAttribute("data-page", "create");
  await press(page, 0); // focused name opens on-screen keyboard
  const keyboard = page.getByRole("dialog", { name: "World name" });
  await expect(keyboard).toBeVisible();
  await press(page, 0); // first key = 1
  await press(page, 1); // cancel preserves original
  await expect(keyboard).toBeHidden();
  await expect(page.getByLabel("World name", { exact: true })).toHaveValue("");
  await press(page, 0);
  await press(page, 0);
  for (let n = 0; n < 4; n++) await press(page, 13);
  for (let n = 0; n < 9; n++) await press(page, 15);
  await expect(keyboard.getByRole("button", { name: "Done", exact: true })).toBeFocused();
  await press(page, 0);
  await expect(page.getByLabel("World name", { exact: true })).toHaveValue("1");
  await press(page, 13);
  await press(page, 13);
  await press(page, 13);
  await expect(page.getByRole("button", { name: "New World", exact: true })).toBeFocused();
  await press(page, 0);
  await expect(menu).toBeHidden();
  await press(page, 9);
  await expect(menu).toHaveAttribute("data-page", "home");
  await focusWithPad(page, "Worlds");
  await press(page, 0);
  await focusWithPad(page, "Options for 1");
  await press(page, 0);
  await focusWithPad(page, "Delete world…");
  await press(page, 0);
  await expect(page.getByRole("button", { name: "Keep world", exact: true })).toBeFocused();
  await press(page, 1);
  await expect(menu).toHaveAttribute("data-page", "worlds");
  await press(page, 1);
  await focusWithPad(page, "Options");
  await press(page, 0);
  await expect(page.getByTestId("options-dialog")).toBeVisible();
  await press(page, 1);
  await expect(page.getByTestId("options-dialog")).toBeHidden();
  await focusWithPad(page, "Character");
  await press(page, 0);
  await expect(menu).toHaveAttribute("data-page", "character");
  await press(page, 1);
  await expect(menu).toHaveAttribute("data-page", "home");
  await page.screenshot({ path: "/tmp/tilefun-deck-menu.png" });
  await press(page, 9);
  await expect(menu).toBeHidden();
});

test("3D animals is controller accessible and shared with the lab", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DECK_GAME);
  await expect(page.getByTestId("world-menu")).toBeVisible();
  await focusWithPad(page, "Options");
  await press(page, 0);
  const options = page.getByTestId("options-dialog");
  const models = options.getByRole("button", { name: "3D animals", exact: true });
  await expect(models).toHaveAttribute("aria-pressed", "true");
  for (let n = 0; n < 8 && !(await models.evaluate((e) => e === document.activeElement)); n++) {
    await press(page, 13);
  }
  await expect(models).toBeFocused();
  await press(page, 0);
  await expect(models).toHaveAttribute("aria-pressed", "false");
  await expect(options.getByRole("status")).toContainText("3D animals preference saved");
  await press(page, 1);
  await expect(options).toBeHidden();

  await page.goto("/tilefun/workshop.html?geometry=nature-behavior-rabbit#/tool/world-geometry");
  await expect(page.getByRole("checkbox", { name: "3D animals" })).not.toBeChecked();
  await expect(page.getByLabel("Natural landscape playground")).toHaveAttribute(
    "data-wildlife-meshes",
    "0",
  );
});

test("multiplayer join, validation, public browse and cancellation use controller navigation", async ({
  page,
}) => {
  await page.route("**/rooms", (route) =>
    route.fulfill({
      json: [{ peerId: "test-peer", name: "Family game", hostName: "Parent", playerCount: 1 }],
    }),
  );
  await page.goto(DECK_GAME);
  await page.locator('#game[data-ready="true"]').waitFor({ timeout: 10_000 });
  await expect(page.getByTestId("world-menu")).toBeVisible();
  await focusWithPad(page, "Multiplayer");
  await press(page, 0);
  await focusWithPad(page, "Host P2P");
  await expect(page.getByRole("button", { name: "Host P2P" })).toBeFocused();
  await press(page, 13);
  await press(page, 0);
  await press(page, 13);
  await press(page, 0);
  await expect(page.getByRole("alert")).toContainText("valid join code");
  await press(page, 1);
  await focusWithPad(page, "Browse Public Games");
  await press(page, 0);
  await expect(page.getByRole("button", { name: /Family game/ })).toBeVisible();
  await press(page, 1);
  await expect(page.getByTestId("world-menu")).toHaveAttribute("data-page", "multiplayer");
});

test("controller moves the player, opens the map and edits without leaking held input into menus", async ({
  page,
}) => {
  await page.goto(DECK_GAME);
  await page.locator('#game[data-ready="true"]').waitFor({ timeout: 10_000 });
  const menu = page.getByTestId("world-menu");
  await expect(menu).toBeVisible();
  await press(page, 0); // resume
  const state = () =>
    page.evaluate(() => {
      const g = (
        document.querySelector("#game") as unknown as {
          __game: {
            stateView: import("../src/client/ClientStateView.js").ClientStateView;
            editorPanel: { visible: boolean };
          };
        }
      ).__game;
      return {
        x: g.stateView.playerEntity.position.wx,
        y: g.stateView.playerEntity.position.wy,
        editing: g.editorPanel.visible,
      };
    });
  if ((await state()).editing) await press(page, 4);
  await expect.poll(async () => (await state()).editing).toBe(false);
  const before = await state();
  await page.evaluate(
    () => ((window as unknown as { testPad: { axes: number[] } }).testPad.axes[0] = 1),
  );
  await expect.poll(async () => (await state()).x).toBeGreaterThan(before.x + 8);
  await press(page, 9); // pause while stick held
  await expect(menu).toBeVisible();
  await page.evaluate(
    () => ((window as unknown as { testPad: { axes: number[] } }).testPad.axes[0] = 0),
  );
  await page.waitForTimeout(100);
  await press(page, 1);
  await expect(menu).toBeHidden();
  await press(page, 8);
  await expect(page.getByRole("button", { name: "Close map", exact: true })).toBeVisible();
  await press(page, 1);
  await expect(page.getByRole("button", { name: "Close map", exact: true })).toBeHidden();
  await press(page, 4);
  await expect.poll(async () => (await state()).editing).toBe(true);
  await press(page, 3);
  await expect(page.getByTestId("editor-panel")).toHaveAttribute("data-menu-root", "true");
  await press(page, 1);
  // Closing the palette returns control to the world rather than toggling Play.
  await expect.poll(async () => (await state()).editing).toBe(true);
  await page.evaluate(() => {
    const canvas = document.querySelector("#game") as unknown as {
      __game: { transport: import("../src/transport/Transport.js").IClientTransport };
    };
    const transport = canvas.__game.transport;
    const send = transport.send.bind(transport);
    Object.assign(window, { paintModes: [] as string[] });
    transport.send = (message) => {
      if (message.type === "edit-terrain-tile")
        (window as unknown as { paintModes: string[] }).paintModes.push(message.paintMode);
      send(message);
    };
  });
  await press(page, 7); // paint a stroke
  await press(page, 6); // erase a stroke
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { paintModes: string[] }).paintModes))
    .toEqual(["positive", "unpaint"]);
  await press(page, 9);
  await expect(menu).toBeVisible();
});

test("failed saving keeps the session open and the recovery dialog works with B", async ({
  page,
}) => {
  await page.goto(DECK_GAME);
  await page.locator('#game[data-ready="true"]').waitFor({ timeout: 10_000 });
  await expect(page.getByTestId("world-menu")).toBeVisible();
  await page.evaluate(() => {
    const g = (
      document.querySelector("#game") as unknown as {
        __game: { netEmulatedTransport: { base: { flush(): Promise<void> } } };
      }
    ).__game;
    g.netEmulatedTransport.base.flush = async () => {
      throw Error("Controlled save failure");
    };
  });
  await focusWithPad(page, "Multiplayer");
  await press(page, 0);
  await focusWithPad(page, "Host P2P");
  await press(page, 0);
  const recovery = page.getByRole("alertdialog", { name: "Couldn't save" });
  await expect(recovery).toBeVisible();
  await expect(recovery).toContainText("Controlled save failure");
  await press(page, 1);
  await expect(recovery).toBeHidden();
  await expect(page).not.toHaveURL(/host=/);
  await expect(page.getByTestId("world-menu")).toHaveAttribute("data-page", "multiplayer");
});
