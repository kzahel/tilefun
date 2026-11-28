import type { FarmRequest } from "../farming/FarmInteraction.js";
import type { ActionManager } from "../input/ActionManager.js";
import { actionHint, type KeyHint } from "../input/InputHints.js";
import type { TouchMovementMode } from "../input/TapMovement.js";
import { NO_INSET, pageInset } from "../input/ViewRect.js";
import type { InventoryRequest } from "../inventory/Inventory.js";
import type { QuestRequest } from "../quests/Quest.js";
import { questChoice } from "../quests/QuestChoices.js";
import type { DeviceSession } from "../session/DeviceSession.js";
import type { SleepRequest } from "../sky/BedSleep.js";
import type { CarDrivingStyle } from "../traffic/CarControls.js";
import { DoorControl } from "../ui/DoorControl.js";
import { FarmControl } from "../ui/FarmControl.js";
import { HotbarControl, heldStep } from "../ui/HotbarControl.js";
import { type DoorRequest, type VehicleRequest, worldInteraction } from "../ui/PlacePrompts.js";
import { VehicleControl } from "../ui/VehicleControl.js";
import type { RemoteStateView } from "./ClientStateView.js";
import type { DoorPresentation } from "./DoorPresentation.js";
import { GuestPlaces } from "./GuestPlaces.js";
import type { SleepPresentation } from "./SleepPresentation.js";

/** Client state the place controls read lazily (getters on the client). */
export interface PlaceControlsHost {
  readonly stateView: RemoteStateView;
  readonly doorPresentation: DoorPresentation;
  readonly sleepPresentation?: Pick<SleepPresentation, "busy">;
  /** The device's seats and views (226): guests' controls, seat 0's region. */
  readonly session: Pick<DeviceSession, "seats" | "views" | "replica" | "prediction">;
  readonly canvas: HTMLCanvasElement;
  /** The play scene is on top; E/F and vehicle prompts act only in play. */
  readonly playing: boolean;
  /** An idea, world map, menu or catalog scene hides door prompts. */
  readonly overlayOpen: boolean;
  /** Menus, Options, lost focus or a hidden page. */
  readonly inputBlocked: boolean;
  readonly storagePaused: boolean;
  readonly movementMode: TouchMovementMode;
  readonly carDriving: CarDrivingStyle;
  /** The play scene's last composed movement, else the held movement keys. */
  readonly movement: { dx: number; dy: number };
  clearPlayInput(sendNeutral?: boolean): void;
  /** A request from a seat (a guest's travels in its envelope). */
  request(message: PlaceRequest, seat?: number): Promise<unknown>;
}

export type PlaceRequest =
  | DoorRequest
  | VehicleRequest
  | FarmRequest
  | QuestRequest
  | SleepRequest
  | InventoryRequest;

/**
 * E/F place controls: vehicle and world actions claim Interact ahead of a door.
 * Door walk-through follows movement independently of the Interact prompt.
 * Seat 0's are page controls (inside its view in split screen); guests' are
 * their own keys or pads with prompts in their views (`GuestPlaces`).
 */
export class PlaceControls {
  readonly door: DoorControl;
  readonly vehicle: VehicleControl;
  private readonly farm: FarmControl;
  private readonly hotbar: HotbarControl;
  private readonly guests: GuestPlaces;
  private readonly unsubscribe: (() => void)[];

  constructor(
    private readonly host: PlaceControlsHost,
    private readonly actions: ActionManager,
  ) {
    const keyHint: KeyHint = (action) => actions.hint(action);
    this.door = new DoorControl(async (request) => {
      if (host.doorPresentation.busy) return;
      // Authority validates a walking approach against the last directional input.
      // Queue that request before neutral input; the busy presentation locks the next tick.
      host.clearPlayInput(!request.walkThrough);
      if (request.walkThrough) host.doorPresentation.begin();
      try {
        await host.request(request);
      } catch (error) {
        host.doorPresentation.cancel();
        throw error;
      }
    }, keyHint);
    this.vehicle = new VehicleControl(async (request) => {
      host.clearPlayInput();
      return host.request(request);
    }, keyHint);
    this.farm = new FarmControl((request) => {
      if (request.type === "sleep-bed") host.clearPlayInput();
      return host.request(request);
    }, keyHint);
    this.hotbar = new HotbarControl(
      (selection) => {
        if (this.hotbarAllowed)
          void host.request({ type: "inventory-select", selection }).catch(() => {});
      },
      { hint: (action) => actionHint(action, keyHint) },
    );
    this.guests = new GuestPlaces(host);
    this.unsubscribe = [
      actions.on("hotbar_previous", () => this.hotbar.press(-1)),
      actions.on("hotbar_next", () => this.hotbar.press(1)),
      actions.on("hotbar_swap", () => this.hotbar.choose({ swap: true })),
      actions.on("vehicle_recover", () => {
        if (host.playing && !host.inputBlocked && !host.sleepPresentation?.busy)
          this.vehicle.activateEquipment();
      }),
      actions.on("enter_place", () => {
        if (
          !host.playing ||
          host.inputBlocked ||
          host.doorPresentation.busy ||
          host.sleepPresentation?.busy
        )
          return;
        if (this.vehicle.activate()) return;
        if (!host.storagePaused && !host.overlayOpen && this.farm.activate()) return;
        this.door.activate();
      }),
    ];
  }

  private get hotbarAllowed(): boolean {
    const { host } = this;
    return (
      host.playing &&
      !host.overlayOpen &&
      !host.inputBlocked &&
      !host.storagePaused &&
      !host.doorPresentation.busy &&
      !host.sleepPresentation?.busy &&
      !host.stateView.editorEnabled &&
      host.stateView.playerEntity.parentId === undefined
    );
  }

  /** `ready`: startup is done and the player's room or terrain is presentable. */
  update(dt: number, ready: boolean): void {
    const { host } = this;
    const busy = host.doorPresentation.busy || !!host.sleepPresentation?.busy;
    const view = host.stateView;
    const placeAllowed =
      ready &&
      host.playing &&
      !host.overlayOpen &&
      !busy &&
      !host.inputBlocked &&
      !host.storagePaused &&
      !view.editorEnabled;
    const quest =
      placeAllowed && !view.interior
        ? questChoice(view.playerEntity, view.entities, view.quests, view.inventory)
        : undefined;
    const vehiclePrompt = this.vehicle.update(
      view,
      ready && host.playing && !quest?.driver,
      busy || host.inputBlocked || host.storagePaused,
      host.movementMode,
      host.carDriving,
    );
    const interaction =
      placeAllowed && !vehiclePrompt
        ? worldInteraction(view, quest, view.inventory, Boolean(view.sky?.now))
        : undefined;
    const doorPrompt = this.door.update(
      view,
      ready && host.playing && !host.overlayOpen,
      host.movement,
      dt,
      busy || host.inputBlocked,
      !vehiclePrompt && !interaction?.request,
    );
    const walking = ready && this.hotbarAllowed;
    this.hotbar.update(view.inventory, walking, walking, dt);
    this.hotbar.hold(heldStep(this.actions), dt);
    this.farm.update(doorPrompt || busy ? undefined : interaction);
    this.guests.update(dt, ready);
    this.placeInHostView();
  }

  destroy(): void {
    for (const unsubscribe of this.unsubscribe) unsubscribe();
    this.guests.destroy();
    this.door.destroy();
    this.vehicle.destroy();
    this.farm.destroy();
    this.hotbar.destroy();
  }

  /** In split screen seat 0's page controls move inside its view's region. */
  private placeInHostView(): void {
    const { views } = this.host.session;
    const own = views.length > 1 ? views.find((view) => view.seat === 0) : undefined;
    const page = () => document.documentElement;
    const inset = own
      ? pageInset(this.host.canvas, own.region, {
          width: page().clientWidth,
          height: page().clientHeight,
        })
      : NO_INSET;
    this.door.place(inset);
    this.vehicle.place(inset);
    this.farm.place(inset);
    this.hotbar.place(inset);
  }
}
