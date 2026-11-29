/**
 * Characterization of the E/F place controls (tactical 226, slice 2): the
 * vehicle prompt before doors, door walk-through from the play movement, and the
 * request ordering around neutral input. The real VehicleControl, DoorControl
 * and ActionManager run against a minimal DOM stand-in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLAYER_SPEED } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import { createPlayer } from "../entities/Player.js";
import type { Prop } from "../entities/Prop.js";
import { ActionManager } from "../input/ActionManager.js";
import { seatKeyMap } from "../input/KeyboardSchemes.js";
import { ActionSeatInput } from "../input/SeatInput.js";
import { TapMovement, type TouchMovementMode } from "../input/TapMovement.js";
import type { QuestView } from "../quests/Quest.js";
import { DeviceSeats } from "../session/DeviceSeats.js";
import type { View } from "../session/View.js";
import type { CarDrivingStyle } from "../traffic/CarControls.js";
import { createVehicle } from "../traffic/Vehicle.js";
import type { RemoteStateView } from "./ClientStateView.js";
import type { DoorPresentation } from "./DoorPresentation.js";
import { PlaceControls, type PlaceControlsHost, type PlaceRequest } from "./PlaceControls.js";

const DT = 1 / 60;

function element(): Record<string, unknown> {
  return {
    style: {},
    dataset: {},
    hidden: false,
    disabled: false,
    textContent: "",
    append() {},
    setAttribute() {},
    remove() {},
  };
}

beforeEach(() => {
  vi.stubGlobal("document", { createElement: element, body: element() });
});
afterEach(() => vi.unstubAllGlobals());

/** A country house whose street door threshold is at (100, 100). */
function house(): Prop {
  return {
    id: 50,
    type: "prop-country-house",
    proceduralId: "farmstead:0:0:east:house",
    position: { wx: 100, wy: 92 },
  } as unknown as Prop;
}

function harness() {
  const player: Entity = { ...createPlayer(100, 200), id: 1 };
  const view = {
    playerEntity: player,
    entities: [player] as Entity[],
    props: [] as Prop[],
    quests: [] as QuestView[],
    editorEnabled: false,
    interior: undefined,
    get serverPlayerPosition() {
      return player.position;
    },
  };
  const order: string[] = [];
  const requests: PlaceRequest[] = [];
  let reject: Error | undefined;
  const presentation = {
    busy: false,
    begin: vi.fn(() => {
      order.push("begin");
      presentation.busy = true;
    }),
    cancel: vi.fn(() => {
      order.push("cancel");
      presentation.busy = false;
    }),
  };
  const session = {
    seats: new DeviceSeats(),
    views: [] as View[],
    viewForSeat(seat: number) {
      return this.views.find((view) => view.seat === seat);
    },
    replica: view,
    prediction: null,
  };
  const host = {
    stateView: view as unknown as RemoteStateView,
    doorPresentation: presentation as unknown as DoorPresentation,
    session: session as unknown as PlaceControlsHost["session"],
    canvas: {} as HTMLCanvasElement,
    playing: true,
    overlayOpen: false,
    inputBlocked: false,
    storagePaused: false,
    movementMode: "joystick" as TouchMovementMode,
    carDriving: "steering" as CarDrivingStyle,
    movement: { dx: 0, dy: 0 },
    clearPlayInput: vi.fn((sendNeutral?: boolean) => {
      order.push(`clear:${sendNeutral ?? true}`);
    }),
    request: vi.fn(async (message: PlaceRequest) => {
      order.push(`request:${message.type}`);
      requests.push(message);
      if (reject) throw reject;
    }),
  };
  const actions = new ActionManager();
  const controls = new PlaceControls(host, actions);
  return {
    player,
    view,
    host,
    actions,
    controls,
    presentation,
    order,
    requests,
    failNext(error: Error) {
      reject = error;
    },
    step(ticks = 1, ready = true) {
      for (let i = 0; i < ticks; i++) controls.update(DT, ready);
    },
    press(code: string) {
      actions.pressKey(code);
      actions.releaseKey(code);
    },
    /** Let pending request promises settle (busy flags clear in `finally`). */
    settle: () => new Promise((resolve) => setTimeout(resolve, 0)),
  };
}

describe("place controls characterization (pre-226 wiring)", () => {
  it("E drives a nearby car ahead of a door, after clearing play input", async () => {
    const h = harness();
    h.view.props = [house()];
    h.step(); // fresh approach far from the door
    h.player.position = { wx: 100, wy: 104 };
    const car = { ...createVehicle("compact-1", 116, 104), id: 7 };
    h.view.entities = [h.player, car];
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([{ type: "enter-vehicle", entityId: 7 }]);
    expect(h.order).toEqual(["clear:true", "request:enter-vehicle"]);

    // Once seated, the same key gets out again.
    h.player.parentId = 7;
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests.at(-1)).toEqual({ type: "exit-vehicle" });
  });

  it("without a vehicle prompt, E opens the nearest door", async () => {
    const h = harness();
    h.view.props = [house()];
    h.step();
    h.player.position = { wx: 100, wy: 110 };
    h.step(1, false); // not ready: no door prompt
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([]);
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([
      { type: "enter-building", featureId: "farmstead:0:0:east:house", doorId: "street" },
    ]);
    expect(h.order).toEqual(["clear:true", "request:enter-building"]);
    expect(h.presentation.begin).not.toHaveBeenCalled();
  });

  it("walking into a door after a fresh approach starts a walk-through without neutral input", async () => {
    const h = harness();
    h.view.props = [house()];
    h.step();
    h.player.position = { wx: 100, wy: 104 };
    h.host.movement = { dx: 0, dy: -1 };
    h.step(5);
    expect(h.requests).toEqual([]); // intent must last 0.1 s
    h.step(2);
    await h.settle();
    expect(h.requests).toEqual([
      {
        type: "enter-building",
        featureId: "farmstead:0:0:east:house",
        doorId: "street",
        walkThrough: true,
      },
    ]);
    // The walk keeps the last directional input for the authority's approach check.
    expect(h.order).toEqual(["clear:false", "begin", "request:enter-building"]);

    // Sideways or backwards movement never walks through.
    const side = harness();
    side.view.props = [house()];
    side.step();
    side.player.position = { wx: 100, wy: 104 };
    side.host.movement = { dx: 1, dy: -0.4 };
    side.step(20);
    side.host.movement = { dx: 0, dy: 1 };
    side.step(20);
    expect(side.requests).toEqual([]);
  });

  it("a player who appears at a door must step away before walking through", async () => {
    const h = harness();
    h.view.props = [house()];
    h.player.position = { wx: 100, wy: 104 };
    h.host.movement = { dx: 0, dy: -1 };
    h.step(20);
    expect(h.requests).toEqual([]);
    h.player.position = { wx: 100, wy: 200 };
    h.step();
    h.player.position = { wx: 100, wy: 104 };
    h.step(7);
    await h.settle();
    expect(h.requests).toHaveLength(1);
  });

  it("a failed door trip cancels the walk-through presentation", async () => {
    const h = harness();
    h.view.props = [house()];
    h.failNext(new Error("blocked"));
    h.step();
    h.player.position = { wx: 100, wy: 104 };
    h.host.movement = { dx: 0, dy: -1 };
    h.step(7);
    await h.settle();
    expect(h.order).toEqual(["clear:false", "begin", "request:enter-building", "cancel"]);
  });

  it("E accepts a neighbour's quest beside an entrance and then calls the lost pet", async () => {
    const h = harness();
    h.view.props = [house()];
    h.player.position = { wx: 100, wy: 112 };
    const giver = { ...createPlayer(116, 112), id: 5, type: "person3" };
    const pet = { ...createPlayer(300, 200), id: 6, type: "wildlife-dog-provisional-v1" };
    const quest: QuestView = {
      id: "quest:lost-pet:town",
      kind: "lost-pet",
      offer: "Find my dog!",
      picture: pet.type,
      progress: 0,
      giver: giver.position,
      giverId: giver.id,
      pet: { type: pet.type, at: pet.position, id: pet.id },
      steps: [
        { do: "call", spot: "pet", at: pet.position, actorId: pet.id, trail: [], line: "" },
        { do: "home", spot: "giver", at: giver.position, actorId: giver.id, trail: [], line: "" },
      ],
    };
    h.view.entities = [h.player, giver, pet];
    h.view.quests = [quest];
    h.step();
    h.press("KeyE");
    await h.settle();
    h.view.quests = [{ ...quest, progress: 1 }];
    h.player.position = { wx: 290, wy: 200 };
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([
      { type: "farm-action", action: "quest-accept", questId: quest.id },
      { type: "farm-action", action: "quest-step", questId: quest.id },
    ]);
  });

  it("a tap to the threshold walks through from within prompt range even beside a parked car", async () => {
    const h = harness();
    h.view.props = [house()];
    h.player.position = { wx: 86, wy: 118 };
    h.view.entities.push({ ...createVehicle("compact-1", 76, 118), id: 7 });
    const tap = new TapMovement();
    tap.setTarget({ wx: 100, wy: 100, wz: 0 });
    for (let tick = 0; tick < 60 && !h.presentation.busy; tick++) {
      const position = h.player.position;
      const movement = tap.sample(position, { dx: 0, dy: 0, sprinting: false, jump: false }, DT);
      h.host.movement = movement;
      h.step();
      position.wx += movement.dx * PLAYER_SPEED * DT;
      position.wy += movement.dy * PLAYER_SPEED * DT;
    }
    await h.settle();
    expect(h.requests).toEqual([
      {
        type: "enter-building",
        featureId: "farmstead:0:0:east:house",
        doorId: "street",
        walkThrough: true,
      },
    ]);
  });

  it("E and F act only in play with input unblocked; a busy door drops door requests", async () => {
    const h = harness();
    h.view.props = [house()];
    h.step();
    h.player.position = { wx: 100, wy: 110 };
    h.step();
    h.host.inputBlocked = true;
    h.press("KeyE");
    h.host.inputBlocked = false;
    h.host.playing = false;
    h.press("KeyE");
    h.host.playing = true;
    h.presentation.busy = true;
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([]);
    expect(h.order).toEqual([]);
  });

  it("locks stop walk-throughs, and overlays or a vehicle-only lock change which prompt applies", async () => {
    for (const lock of ["inputBlocked", "overlayOpen"] as const) {
      const locked = harness();
      locked.view.props = [house()];
      locked.step(); // fresh approach away from the door
      locked.host[lock] = true;
      locked.player.position = { wx: 100, wy: 104 };
      locked.host.movement = { dx: 0, dy: -1 };
      locked.step(20);
      expect(locked.requests, lock).toEqual([]);
    }

    const h = harness();
    h.view.props = [house()];
    h.step();

    // Storage pause locks the vehicle button only: a stored car prompt still
    // claims E (busy) instead of falling through to the door.
    h.host.overlayOpen = false;
    const car = { ...createVehicle("compact-1", 116, 110), id: 7 };
    h.view.entities = [h.player, car];
    h.player.position = { wx: 100, wy: 110 };
    h.host.movement = { dx: 0, dy: 0 };
    h.host.storagePaused = true;
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([]);
  });

  it("a door presentation or blocked input locks the vehicle button", async () => {
    const h = harness();
    const car = { ...createVehicle("compact-1", 116, 200), id: 7 };
    h.view.entities = [h.player, car];
    h.host.inputBlocked = true;
    h.step();
    expect(h.controls.vehicle.button.disabled).toBe(true);
    h.host.inputBlocked = false;
    h.presentation.busy = true; // e.g. mid walk-through
    h.step();
    expect(h.controls.vehicle.button.disabled).toBe(true);
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([]);
    h.presentation.busy = false;
    h.step();
    expect(h.controls.vehicle.button.disabled).toBe(false);
  });

  it("vehicle prompts need a ready world and the play scene", async () => {
    const h = harness();
    const car = { ...createVehicle("compact-1", 116, 200), id: 7 };
    h.view.entities = [h.player, car];
    h.step(1, false);
    h.press("KeyE");
    h.host.playing = false;
    h.step();
    h.host.playing = true;
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([]);
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([{ type: "enter-vehicle", entityId: 7 }]);
  });

  it("F runs the equipment action beside a stopped dump truck while E still drives", async () => {
    const h = harness();
    const truck = { ...createVehicle("dump-truck", 130, 200), id: 9 };
    h.view.entities = [h.player, truck];
    h.step();
    h.host.inputBlocked = true;
    h.press("KeyF");
    h.host.inputBlocked = false;
    h.host.playing = false;
    h.press("KeyF");
    h.host.playing = true;
    await h.settle();
    expect(h.requests).toEqual([]);
    h.press("KeyF");
    await h.settle();
    expect(h.requests).toEqual([{ type: "vehicle-equipment", entityId: 9, action: "tip" }]);
    h.press("KeyE");
    await h.settle();
    expect(h.requests.at(-1)).toEqual({ type: "enter-vehicle", entityId: 9 });
    expect(h.host.clearPlayInput).toHaveBeenCalledTimes(2);
  });

  it("in split screen seat 0's page controls sit inside its view's region (226)", () => {
    const h = harness();
    vi.stubGlobal("document", {
      createElement: element,
      body: element(),
      documentElement: { clientWidth: 1280, clientHeight: 800 },
    });
    const car = { ...createVehicle("compact-1", 116, 200), id: 7 };
    h.view.entities = [h.player, car];
    const style = (el: unknown) => (el as { style: { translate?: string } }).style.translate;
    h.step();
    expect(style(h.controls.vehicle.button) ?? "").toBe(""); // one view: its own place
    // A 2×2 grid on a canvas drawn at half its pixel size: seat 0 has the top left.
    Object.assign(h.host.canvas, {
      width: 2560,
      height: 1600,
      clientWidth: 1280,
      clientHeight: 800,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    });
    const region = (x: number, y: number) => ({
      seat: 0,
      region: { x, y, width: 1280, height: 800 },
    });
    h.host.session.views.push(region(0, 0) as View, region(1280, 0) as View);
    h.step();
    expect(style(h.controls.vehicle.button)).toBe("-640px -400px");
    expect(style(h.controls.vehicle.equipmentButton)).toBe("-640px -400px");
    expect(style(h.controls.vehicle.root)).toBe("0px -400px");
    expect(style(Reflect.get(h.controls.door, "root"))).toBe("0px -400px");
    h.host.session.views.length = 1;
    h.step();
    expect(style(h.controls.vehicle.button)).toBe("");
  });

  it("labels its keys, shows how to drive once inside, and drops a refusal when the target changes", async () => {
    const h = harness();
    const car = { ...createVehicle("compact-1", 116, 200), id: 7 };
    h.view.entities = [h.player, car];
    h.step();
    expect(h.controls.vehicle.button.textContent).toBe("Drive car · E");
    h.failNext(new Error("taken"));
    h.press("KeyE");
    await h.settle();
    const status = () =>
      (Reflect.get(h.controls.vehicle, "status") as { textContent: string }).textContent;
    expect(status()).toBe("Error: taken");
    h.step();
    expect(status()).toBe("Error: taken");
    h.view.entities = [h.player];
    h.step();
    expect(status()).toBe("");
    h.view.entities = [h.player, car];
    h.player.parentId = 7;
    h.step();
    expect(status()).toMatch(/Forward\/Reverse/);
  });

  it("guests' place controls run with seat 0's: each tick, and released on destroy (226)", async () => {
    const h = harness();
    const guest = { ...createPlayer(400, 200), id: 2 };
    const car = { ...createVehicle("compact-1", 416, 200), id: 7 };
    h.view.entities = [h.player, guest, car];
    Object.assign(h.view, {
      seats: { session: () => undefined, entities: new Map([[1, 2]]) },
      serverEntities: [guest],
    });
    const keys = new ActionManager(seatKeyMap("right"));
    keys.disableGamepad();
    const seats = h.host.session.seats;
    const seat = await seats.join(async () => ({}) as never, 1, 1, new ActionSeatInput(keys));
    h.step();
    expect(seat.prompts).toEqual(["Drive car · '"]);
    keys.pressKey("Quote");
    await h.settle();
    expect(h.host.request).toHaveBeenLastCalledWith({ type: "enter-vehicle", entityId: 7 }, 1);
    h.controls.destroy();
    expect(seat.prompts).toEqual([]);
    keys.releaseKey("Quote");
    keys.pressKey("Quote");
    await h.settle();
    expect(h.host.request).toHaveBeenCalledTimes(1);
  });

  it("sleep prompt works indoors, sends sleep-bed on E, and hides while sleeping", async () => {
    const h = harness();
    const sleepPresentation = { busy: false };
    Object.assign(h.host, { sleepPresentation });
    Object.assign(h.view, {
      interior: {
        version: "interior-v1",
        parentWorldId: "w",
        featureId: "farmstead:0:0:east:house",
        buildingType: "prop-country-house",
        floor: 0,
        returnX: 10,
        returnY: 10,
      },
      sky: { now: { seed: 1, time: 0, held: undefined } },
    });
    h.player.position = { wx: 64, wy: 96 };
    h.view.props = [
      {
        id: 42,
        type: "prop-interior-furniture:single-bed",
        position: { wx: 64, wy: 90 },
        collider: { offsetX: 0, offsetY: 0, width: 16, height: 28, zHeight: 8, walkableTop: true },
        walls: null,
        isProp: true,
        sprite: {
          sheetKey: "modern-interiors",
          frameCol: 0,
          frameRow: 0,
          spriteWidth: 16,
          spriteHeight: 48,
        },
      } as unknown as Prop,
    ];
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([{ type: "sleep-bed", propId: 42 }]);

    sleepPresentation.busy = true;
    h.step();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toHaveLength(1);
  });

  it("destroy removes the E/F subscriptions", async () => {
    const h = harness();
    const car = { ...createVehicle("compact-1", 116, 200), id: 7 };
    h.view.entities = [h.player, car];
    h.step();
    h.controls.destroy();
    h.press("KeyE");
    await h.settle();
    expect(h.requests).toEqual([]);
  });
});
