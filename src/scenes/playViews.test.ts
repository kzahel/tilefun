import { describe, expect, it, vi } from "vitest";
import type { RemoteStateView } from "../client/ClientStateView.js";
import { WorldSessionActions, type WorldSessionHost } from "../client/WorldSessionActions.js";
import type { GameContext } from "../core/GameScene.js";
import { createPlayer } from "../entities/Player.js";
import { Camera } from "../rendering/Camera.js";
import { DeviceSession } from "../session/DeviceSession.js";
import { sharedHudTop, sharedScreenSpan } from "../session/SharedScreenCamera.js";
import { followSeat, View } from "../session/View.js";
import type { ClientMessage } from "../shared/protocol.js";
import {
  beginViewTick,
  drawTapDestination,
  drawViewOverlays,
  endViewTick,
  followPlayViews,
  GuestFeedback,
  inHostView,
  JOIN_HINT,
  presentViews,
  restoreViews,
} from "./playViews.js";

const requester = async () => ({}) as never;
const noInput = {
  steering: false,
  held: () => false,
  sample: () => ({}) as never,
  clear: () => {},
  dispose: () => {},
  on: () => () => {},
  hint: () => "",
};

/** A recording 2D context: text drawn, in canvas pixels after translation. */
function recordingContext() {
  const texts: { text: string; x: number; y: number }[] = [];
  const clips: number[][] = [];
  let tx = 0;
  let ty = 0;
  const saved: [number, number][] = [];
  const ctx = new Proxy(
    {
      save: () => saved.push([tx, ty]),
      restore: () => {
        [tx, ty] = saved.pop() ?? [0, 0];
      },
      translate: (x: number, y: number) => {
        tx += x;
        ty += y;
      },
      rect: (...rect: number[]) => clips.push(rect),
      fillText: (text: string, x: number, y: number) => texts.push({ text, x: x + tx, y: y + ty }),
      measureText: (text: string) => ({ width: text.length * 8 }),
    } as Record<string, unknown>,
    { get: (target, key) => (key in target ? target[key as string] : () => {}) },
  );
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, clips };
}

async function playing() {
  const host = { ...createPlayer(100, 100), id: 1 };
  const guest = { ...createPlayer(400, 100), id: 2 };
  const syncs = new Map<number, { gemsCollected: number; invincibilityTimer: number }>();
  const replica = {
    playerEntity: host,
    presentedPlayerEntity: host,
    cameraPresentation: { time: 0, domain: "remote" as const },
    serverEntities: [host, guest],
    entities: [host, guest],
    playerNames: { 1: "Host", 2: "Guest" },
    quests: [],
    gemsCollected: 4,
    serverTick: 10,
    seats: {
      entities: new Map([
        [0, 1],
        [1, 2],
      ]),
      session: (seat: number) => syncs.get(seat),
    },
    setPredictor: vi.fn(),
  };
  const camera = new Camera();
  const view = new View(followSeat(), camera);
  const session = new DeviceSession(replica as unknown as RemoteStateView, { view });
  await session.seats.join(requester, 1, 1, noInput);
  const sent: ClientMessage[] = [];
  const transport = { send: (message: ClientMessage) => sent.push(message) };
  const rangeReporter = new WorldSessionActions({
    view,
    seat: session.seats.host,
    transport,
  } as unknown as WorldSessionHost);
  const recording = recordingContext();
  const gc = {
    canvas: { width: 1280, height: 800 },
    ctx: recording.ctx,
    get camera() {
      return (session.viewForSeat(0) ?? view).camera;
    },
    get view() {
      return session.viewForSeat(0) ?? view;
    },
    session,
    stateView: replica,
    debugPanel: { zoom: 1 },
    transport,
    sendVisibleRange: rangeReporter.sendVisibleRange.bind(rangeReporter),
    gemSpriteCanvas: null,
    touchJoystick: { region: null },
    touchButtons: { region: null },
    touchPinch: { region: null },
  } as unknown as GameContext;
  return { gc, session, sent, syncs, recording, replica, rangeReporter };
}

describe("play's split-screen views (226)", () => {
  it("lays out a view per seat each tick, zoomed from the chosen zoom", async () => {
    const { gc, session } = await playing();
    (gc.debugPanel as { zoom: number }).zoom = 2;
    const views = beginViewTick(gc);
    expect(views.map((v) => [v.seat, v.camera.zoom])).toEqual([
      [0, 2],
      [1, 2],
    ]);
    await session.seats.join(requester, 2, 2, noInput);
    expect(beginViewTick(gc).map((v) => v.camera.zoom)).toEqual([1.5, 1.5, 1.5]);
  });

  it("keeps a large vehicle above the guest HUD and bounds the zoom for a distant guest", async () => {
    const { gc, session, replica } = await playing();
    session.sharedScreen = true;
    const guest = replica.entities[1];
    if (!guest) throw Error("Missing guest");
    const [view] = beginViewTick(gc);
    if (!view) throw Error("Missing host view");
    const span = sharedScreenSpan(view.camera);
    const car = {
      ...createPlayer(100 + span.x, 100 + span.y),
      id: 3,
      type: "vehicle-v1:compact-1",
      collider: { width: 176, height: 54, physicalHeight: 24, offsetX: 0, offsetY: 0 },
    };
    guest.parentId = car.id;
    replica.entities.push(car);
    replica.serverEntities.push(car);
    view.policy.tick(view.camera, session);
    const carRadius = Math.hypot(176, 54) / 2;
    const carEdge = view.camera.worldToScreen(
      car.position.wx + carRadius,
      car.position.wy + carRadius,
    );
    expect(carEdge.sx).toBeLessThan(view.region.width);
    expect(carEdge.sy).toBeLessThan(sharedHudTop(view.region.height) - 32);
    const nearZoom = view.camera.zoom;

    car.position = { wx: 15_000, wy: 7000 };
    beginViewTick(gc);
    view.policy.tick(view.camera, session);
    expect(view.camera.zoom).toBeGreaterThan(0.3);
    expect(view.camera.zoom).toBeLessThanOrEqual(nearZoom);
    const host = view.camera.worldToScreen(100, 100);
    expect(host.sx).toBeGreaterThan(0);
    expect(host.sx).toBeLessThan(view.region.width);
    expect(host.sy).toBeGreaterThan(0);
    expect(host.sy).toBeLessThan(sharedHudTop(view.region.height) - 32);
    expect(view.camera.worldToScreen(car.position.wx, car.position.wy).sx).toBeGreaterThan(
      view.region.width,
    );
  });

  it("publishes each personal range, and replaces both with the party view's range", async () => {
    const { gc, session, sent, replica, rangeReporter } = await playing();
    const [host, guest] = beginViewTick(gc) as [View, View];
    followPlayViews(gc);
    expect([guest.camera.x, guest.camera.y]).toEqual([400, 100]);
    const hostRange = { type: "visible-range", ...host.interestRange() };
    const guestRange = { type: "visible-range", ...guest.interestRange() };
    expect(sent.splice(0)).toEqual([hostRange, { type: "seat", seat: 1, message: guestRange }]);
    followPlayViews(gc);
    expect(sent).toHaveLength(0);

    session.sharedScreen = true;
    const [party] = beginViewTick(gc) as [View];
    followPlayViews(gc);
    const sharedRange = { type: "visible-range", ...party.interestRange() };
    expect(sent.splice(0)).toEqual([sharedRange, { type: "seat", seat: 1, message: sharedRange }]);
    session.sharedScreen = false;
    expect(beginViewTick(gc)).toEqual([host, guest]);
    followPlayViews(gc);
    expect(sent.splice(0)).toEqual([hostRange, { type: "seat", seat: 1, message: guestRange }]);

    // A realm entry bootstraps the primary range, then sends the guest range again.
    session.clearPresentation();
    rangeReporter.sendVisibleRange(true);
    followPlayViews(gc);
    expect(sent.splice(0)).toEqual([hostRange, { type: "seat", seat: 1, message: guestRange }]);

    // A guest snaps to the new body after travel, but never publishes an unplaced camera.
    const guestEntity = replica.serverEntities[1] as { position: { wx: number; wy: number } };
    session.clearPresentation();
    guestEntity.position = { wx: 9_000, wy: 7_000 };
    followPlayViews(gc);
    expect([guest.camera.x, guest.camera.y]).toEqual([9_000, 7_000]);
    expect(sent.splice(0)).toHaveLength(1);
    replica.seats.entities.delete(1);
    followPlayViews(gc);
    expect(sent).toHaveLength(0);
  });

  it("keeps the party camera steady through either player's jump when both fit", async () => {
    const { gc, session, replica } = await playing();
    session.sharedScreen = true;
    const [first, second] = replica.entities;
    if (!first || !second) throw new Error("Missing party");
    second.position = { wx: 200, wy: 100 };
    const [party] = beginViewTick(gc) as [View];
    followPlayViews(gc);
    const framing = [party.camera.x, party.camera.y, party.camera.zoom];

    for (const jumper of [first, second]) {
      jumper.wz = jumper.jumpZ = 24;
      jumper.prevWz = jumper.prevJumpZ = 0;
      beginViewTick(gc);
      followPlayViews(gc);
      for (const alpha of [0, 0.5, 1]) {
        presentViews(gc, alpha);
        expect([party.camera.x, party.camera.y, party.camera.zoom]).toEqual(framing);
        restoreViews(gc);
      }
      jumper.wz = jumper.jumpZ = 0;
      beginViewTick(gc);
      followPlayViews(gc);
    }
    second.position = { wx: 205, wy: 100 };
    beginViewTick(gc);
    followPlayViews(gc);
    expect([party.camera.x, party.camera.y, party.camera.zoom]).toEqual(framing);
  });

  it("a guest's hit shakes its own view and sounds, as its gems do", async () => {
    const { gc, session, syncs } = await playing();
    beginViewTick(gc);
    const feedback = new GuestFeedback();
    const sounds: string[] = [];
    const sound = (kind: string) => sounds.push(kind);
    syncs.set(1, { gemsCollected: 0, invincibilityTimer: 0 });
    feedback.update(gc, sound);
    syncs.set(1, { gemsCollected: 2, invincibilityTimer: 1.5 });
    feedback.update(gc, sound);
    expect(sounds).toEqual(["hit", "gem"]);
    const [host, guest] = session.views as View[];
    endViewTick(gc); // every view's shake steps once per tick
    expect(guest?.camera.shakeOffsetX || guest?.camera.shakeOffsetY).toBeTruthy();
    expect([host?.camera.shakeOffsetX, host?.camera.shakeOffsetY]).toEqual([0, 0]);
    feedback.update(gc, sound); // still invincible: no new hit
    expect(sounds).toHaveLength(2);
    for (let i = 0; i < 200; i++) endViewTick(gc);
    expect([guest?.camera.shakeOffsetX, guest?.camera.shakeOffsetY]).toEqual([0, 0]);
  });

  it("every view saves its pose each tick and is presented, then restored, each frame", async () => {
    const { gc, session, replica } = await playing();
    beginViewTick(gc);
    followPlayViews(gc);
    const guest = session.views[1] as View;
    guest.camera.snapTo(380, 100);
    guest.camera.x = 384; // moved since the last saved pose
    beginViewTick(gc);
    expect([guest.camera.prevX, guest.camera.prevY]).toEqual([384, 100]);
    followPlayViews(gc); // eases toward the guest at (400, 100)
    const ticked = guest.camera.x;
    expect(ticked).toBeGreaterThan(380);
    // Presentation moves toward the presented pose; every view is restored after.
    replica.entities = [
      replica.playerEntity,
      { ...replica.entities[1], position: { wx: 500, wy: 100 } },
    ] as never;
    presentViews(gc, 1);
    expect(guest.camera.x).toBeGreaterThan(ticked);
    const restored = session.views.map((view) => vi.spyOn(view.camera, "restoreActual"));
    restoreViews(gc);
    for (const spy of restored) expect(spy).toHaveBeenCalledOnce();
  });

  it("each view marks its partners, not itself, inside its own region, with a seat badge", async () => {
    const { gc, recording, syncs } = await playing();
    syncs.set(1, { gemsCollected: 7, invincibilityTimer: 0 });
    beginViewTick(gc);
    gc.camera.snapTo(100, 100);
    followPlayViews(gc);
    drawViewOverlays(gc, 1);
    const names = recording.texts.map((t) => t.text);
    expect(names.filter((n) => n === "Host")).toHaveLength(1); // in the guest's view
    expect(names.filter((n) => n === "Guest")).toHaveLength(1); // in seat 0's view
    expect(recording.texts.find((t) => t.text === "Guest")?.x).toBeLessThan(640);
    const hostMarker = recording.texts.find((t) => t.text === "Host");
    expect(hostMarker?.x).toBeGreaterThanOrEqual(640); // drawn in the guest's (right) region
    expect(recording.clips).toEqual([
      [0, 0, 640, 800],
      [640, 0, 640, 800],
    ]);
    expect(names).toEqual(expect.arrayContaining(["Player 1", "Player 2"]));
    // Each badge counts its own seat's gems.
    expect(recording.texts.filter((t) => t.text === "4").map((t) => t.x < 640)).toEqual([true]);
    expect(recording.texts.filter((t) => t.text === "7").map((t) => t.x >= 640)).toEqual([true]);
    expect(names).not.toContain(JOIN_HINT);
  });

  it("three players leave the grid's fourth corner showing how to join", async () => {
    const { gc, session, recording } = await playing();
    await session.seats.join(requester, 2, 2, noInput);
    beginViewTick(gc);
    drawViewOverlays(gc, 1);
    const hint = recording.texts.find((t) => t.text === JOIN_HINT);
    expect([hint?.x, hint?.y]).toEqual([960, 600]);
  });

  it("seat 0's touch controls and gestures stay in its region while guests play", async () => {
    const { gc, session } = await playing();
    Object.assign(gc.canvas, { clientWidth: 640, clientHeight: 400 }); // half-size CSS box
    beginViewTick(gc);
    const half = { x: 0, y: 0, width: 320, height: 400 };
    expect(gc.touchJoystick.region).toEqual(half);
    expect(gc.touchButtons.region).toEqual(half);
    expect(gc.touchPinch?.region).toEqual(half);
    session.seats.drop(1);
    beginViewTick(gc);
    expect([gc.touchJoystick.region, gc.touchButtons.region, gc.touchPinch?.region]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("a guest's place prompts sit at the bottom of its own view", async () => {
    const { gc, session, recording } = await playing();
    beginViewTick(gc);
    const guest = session.seats.get(1);
    if (guest) guest.prompts = ["Tip bed · ;", "Drive car · '"];
    drawViewOverlays(gc, 1);
    const shown = recording.texts.filter((t) => t.text.includes(" · "));
    expect(shown.map((t) => [t.text, t.x, t.y])).toEqual([
      ["Tip bed · ;", 960, 800 - 16 - 72 + 15],
      ["Drive car · '", 960, 800 - 16 - 36 + 15],
    ]);
  });

  it("seat 0's own overlays (its tap destination, the debug overlay) are clipped to its view", async () => {
    const { gc, recording } = await playing();
    const target = { wx: 100, wy: 100, wz: 0 };
    Object.assign(gc, { tapMovement: { target, blockedFade: 0 } });
    (gc.canvas as unknown as { dataset: DOMStringMap }).dataset = {};
    beginViewTick(gc);
    drawTapDestination(gc);
    expect(recording.clips).toEqual([[0, 0, 640, 800]]);
    const drawn: string[] = [];
    inHostView(gc, () => drawn.push("debug"));
    expect(drawn).toEqual(["debug"]);
    expect(recording.clips).toHaveLength(2);
    // Drawn in the region's own coordinates (seat 0's region is at the origin in
    // every layout; a region elsewhere moves its drawing with it).
    gc.view.setRegion({ x: 100, y: 50, width: 540, height: 750 });
    inHostView(gc, () => gc.ctx.fillText("here", 0, 0));
    expect(recording.texts.find((t) => t.text === "here")).toMatchObject({ x: 100, y: 50 });
    gc.session.seats.drop(1);
    beginViewTick(gc);
    inHostView(gc, () => drawn.push("alone"));
    expect(recording.clips).toHaveLength(3); // one view: the whole canvas, no clip
  });

  it("gives a view drawn in 3D an aiming mark instead of fixed-camera markers (249)", async () => {
    const { gc, session, recording } = await playing();
    beginViewTick(gc);
    gc.camera.snapTo(100, 100);
    followPlayViews(gc);
    const guest = session.views[1];
    if (!guest) throw Error("Missing guest view");
    guest.drawn3d = true;
    const fills: number[][] = [];
    (recording.ctx as unknown as { fillRect: (...a: number[]) => void }).fillRect = (...a) =>
      fills.push(a);
    drawViewOverlays(gc, 1);
    const names = recording.texts.map((t) => t.text);
    // The fixed-view test above finds "Host" marked in the guest's view; in 3D it is not.
    expect(names).not.toContain("Host");
    // Seat 0's fixed view still marks the guest, and the guest keeps its badge.
    expect(names.filter((n) => n === "Guest")).toHaveLength(1);
    expect(names).toEqual(expect.arrayContaining(["Player 1", "Player 2"]));
    // The aiming mark's bars, centred in the guest's region (region-local pixels).
    const { width, height } = guest.region;
    expect(fills).toHaveLength(4);
    expect(fills).toContainEqual([Math.round(width / 2) - 6, Math.round(height / 2) - 1, 12, 2]);
  });
});
