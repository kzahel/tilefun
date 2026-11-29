import type { FarmChoice } from "../farming/FarmInteraction.js";
import { cssRegion, pageInset } from "../input/ViewRect.js";
import type { QuestChoice } from "../quests/Quest.js";
import { questChoice } from "../quests/QuestChoices.js";
import type { RenderRegion } from "../rendering/ViewLayout.js";
import type { ClientSeat, SeatPrompt } from "../session/ClientSeat.js";
import type { DeviceSession } from "../session/DeviceSession.js";
import { sharedGuestRegion } from "../session/SharedScreenCamera.js";
import type { SleepChoice } from "../sky/BedSleep.js";
import { HotbarControl, heldStep } from "../ui/HotbarControl.js";
import {
  type DoorChoice,
  type DoorRequest,
  DoorWalk,
  doorChoice,
  type PlaceView,
  type VehicleChoice,
  type VehicleRequest,
  vehicleChoice,
  worldInteraction,
} from "../ui/PlacePrompts.js";
import type { DoorPresentation } from "./DoorPresentation.js";
import type { PlaceRequest } from "./PlaceControls.js";
import type { SleepPresentation } from "./SleepPresentation.js";

/** Client state guests' place controls read (seat 0's place controls host). */
export interface GuestPlacesHost {
  readonly session: Pick<
    DeviceSession,
    "seats" | "replica" | "prediction" | "views" | "viewForSeat"
  >;
  readonly canvas: HTMLCanvasElement;
  readonly doorPresentation: Pick<DoorPresentation, "busy" | "begin" | "cancel">;
  readonly sleepPresentation?: Pick<SleepPresentation, "busy">;
  readonly playing: boolean;
  readonly overlayOpen: boolean;
  readonly inputBlocked: boolean;
  readonly storagePaused: boolean;
  clearPlayInput(sendNeutral?: boolean): void;
  request(message: PlaceRequest, seat: number): Promise<unknown>;
}

/** A guest's own body as its place choices read it: predicted where the predictor
 * publishes it, its authoritative pose for doorways, and the shared world. */
export function guestPlaceView(
  session: GuestPlacesHost["session"],
  seat: number,
): PlaceView | undefined {
  const { replica } = session;
  const id = replica.seats.entities.get(seat);
  const own = replica.serverEntities.find((e) => e.id === id);
  if (!own) return undefined;
  const { wx, wy } = own.position;
  return {
    playerEntity: session.prediction?.publishedBody(own.id).body ?? own,
    entities: replica.entities,
    props: replica.props,
    quests: replica.quests,
    world: replica.world,
    hasSky: Boolean(replica.sky?.now),
    editorEnabled: replica.editorEnabled,
    interior: replica.interior,
    serverPlayerPosition: own.wz === undefined ? { wx, wy } : { wx, wy, wz: own.wz },
  };
}

/**
 * One guest's place controls (226): seat 0's vehicle and door choices for the
 * guest's own body, pressed with its own enter and equipment keys (or pad
 * buttons), shown in its view (`ClientSeat.prompts`) with its device's labels.
 * Requests go in its envelope. Boarding stops only this seat; a door takes the
 * whole device through, under the device veil, as seat 0's does.
 */
class GuestPlace {
  private readonly walk = new DoorWalk();
  private vehicle: VehicleChoice | null = null;
  private door: DoorChoice | null = null;
  private farm: FarmChoice | QuestChoice | SleepChoice | undefined;
  private readonly hotbar: HotbarControl;
  private hotbarReady = false;
  private busy = false;
  private status = "";
  private targetKey = "";
  private readonly offs: (() => void)[];

  constructor(
    readonly seat: ClientSeat,
    private readonly host: GuestPlacesHost,
  ) {
    const { input } = seat;
    this.hotbar = new HotbarControl(
      (selection) => {
        if (this.hotbarAllowed)
          void host.request({ type: "inventory-select", selection }, seat.seat).catch(() => {});
      },
      { label: `Player ${seat.seat + 1} hotbar`, hint: (action) => input?.hint(action) ?? "" },
    );
    this.offs = input
      ? [
          input.on("enter_place", () => this.enter()),
          input.on("vehicle_recover", () => this.equip()),
          input.on("hotbar_previous", () => this.hotbar.press(-1)),
          input.on("hotbar_next", () => this.hotbar.press(1)),
          input.on("hotbar_swap", () => this.hotbar.choose({ swap: true })),
        ]
      : [];
  }

  /** `ready`: startup is done and the device's room or terrain is presentable. */
  update(dt: number, ready: boolean, region: RenderRegion | undefined): void {
    const { host, seat } = this;
    const view = guestPlaceView(host.session, seat.seat);
    if (!view) {
      this.walk.reset();
      this.vehicle = this.door = null;
      this.farm = undefined;
      this.hotbarReady = false;
      this.hotbar.update(undefined, false, false);
      seat.forkliftControlsId = undefined;
      seat.prompts = [];
      return;
    }
    const busy = this.transitionBusy;
    const replica = host.session.replica;
    const sync = replica.seats.session(seat.seat, replica.serverTick);
    const inventory = sync?.inventory;
    const placeAllowed = this.canInteract(ready, view);
    const quest =
      placeAllowed && !view.interior
        ? questChoice(view.playerEntity, view.entities, replica.quests, inventory)
        : undefined;
    this.vehicle = vehicleChoice(view, ready && host.playing && !quest?.driver);
    if (this.vehicleLocked || host.overlayOpen || this.forks !== seat.forkliftControlsId)
      seat.forkliftControlsId = undefined;
    const vehiclePrompt = !!this.vehicle.request || !!this.vehicle.equipment;
    const interaction =
      placeAllowed && !vehiclePrompt ? worldInteraction(view, quest, inventory) : undefined;
    const doorAllowed = ready && host.playing && !host.overlayOpen;
    const door = doorChoice(view, doorAllowed);
    this.door = !vehiclePrompt && !interaction?.request ? door : null;
    const walking = seat.composer.lastMovement;
    if (
      this.walk.update(view, door, doorAllowed, busy || host.inputBlocked, walking, dt) &&
      door.request
    )
      this.goThrough({ ...door.request, walkThrough: true });
    this.hotbarReady = ready && !view.editorEnabled && view.playerEntity.parentId === undefined;
    const allowed = this.hotbarAllowed;
    this.hotbar.update(inventory, !!region && !!sync && allowed, allowed, dt);
    const { input } = seat;
    this.hotbar.hold(input ? heldStep({ isHeld: (action) => input.held(action) }) : 0, dt);
    if (region && sync && allowed) {
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      this.hotbar.place(
        pageInset(host.canvas, region, { width, height }),
        cssRegion(host.canvas, region).width,
      );
    }
    this.farm = this.door?.request || busy ? undefined : interaction;
    const key =
      this.vehicle.key || JSON.stringify(this.door?.request ?? this.farm?.request ?? null);
    if (key !== this.targetKey) {
      this.status = "";
      this.targetKey = key;
    }
    seat.prompts = this.prompts();
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.hotbar.destroy();
    this.seat.prompts = [];
  }

  /** Vehicle and world actions claim Interact ahead of the door. */
  private enter(): void {
    const { host } = this;
    if (!host.playing || host.inputBlocked || this.seat.forkliftControlsId !== undefined) return;
    const request = this.vehicle?.request;
    if (!request) {
      const farm = this.farm?.request;
      if (farm && !this.vehicleLocked) {
        if (farm.type === "sleep-bed") host.clearPlayInput();
        const key = this.targetKey;
        void this.run(farm).catch((error: Error) => {
          if (this.targetKey === key) this.status = error.message;
        });
      } else if (this.door?.request) this.goThrough(this.door.request);
      return;
    }
    if (!this.vehicleLocked) this.board(request);
  }

  private get hotbarAllowed(): boolean {
    const { host } = this;
    return (
      this.hotbarReady &&
      host.playing &&
      !host.overlayOpen &&
      !this.vehicleLocked &&
      !this.vehicle?.inside
    );
  }

  private get forks(): number | undefined {
    return this.vehicle?.workArm?.kind === "forklift" ? this.vehicle.workArm.id : undefined;
  }

  private equip(): void {
    const { host, seat } = this;
    if (!host.playing || host.overlayOpen || this.vehicleLocked) return;
    if (this.forks !== undefined) {
      const opening = seat.forkliftControlsId === undefined;
      seat.clear();
      seat.cancel();
      if (opening) seat.forkliftControlsId = this.forks;
    } else if (this.vehicle?.equipment) this.board(this.vehicle.equipment.request);
  }

  private get transitionBusy(): boolean {
    return this.host.doorPresentation.busy || !!this.host.sleepPresentation?.busy;
  }

  private canInteract(ready: boolean, view: PlaceView): boolean {
    const { host } = this;
    return (
      ready &&
      host.playing &&
      !host.overlayOpen &&
      !this.transitionBusy &&
      !host.inputBlocked &&
      !host.storagePaused &&
      !view.editorEnabled
    );
  }

  private get vehicleLocked(): boolean {
    const { host } = this;
    return this.busy || this.transitionBusy || host.inputBlocked || host.storagePaused;
  }

  /** Only this seat stops: its held keys and its next command. */
  private board(request: VehicleRequest): void {
    this.seat.clear();
    this.seat.cancel();
    const key = this.targetKey;
    this.run(request).then(
      () => {
        if (request.type === "call-train" && this.targetKey === key)
          this.status = "Poof! Your train is here.";
      },
      (error) => {
        if (this.targetKey === key) this.status = String(error);
      },
    );
  }

  /** The device goes through together; a walk keeps the last directional input
   * for the authority's approach check, so no still command goes first. */
  private goThrough(request: DoorRequest): void {
    const { host } = this;
    if (this.busy || host.doorPresentation.busy) return;
    host.clearPlayInput(!request.walkThrough);
    if (request.walkThrough) host.doorPresentation.begin();
    this.run(request).catch((error) => {
      host.doorPresentation.cancel();
      this.status = String(error);
    });
  }

  private async run(request: PlaceRequest): Promise<void> {
    this.busy = true;
    this.status = "";
    try {
      await this.host.request(request, this.seat.seat);
    } finally {
      this.busy = false;
    }
  }

  /** Each line with this seat's own key or button ("Drive car · '", "Enter shop · Y"). */
  private prompts(): SeatPrompt[] {
    const hint = (action: "enter_place" | "vehicle_recover" | "use_item") => {
      const label = this.seat.input?.hint(action) ?? "";
      return label ? ` · ${label}` : "";
    };
    const lines: SeatPrompt[] = [];
    const { vehicle, door } = this;
    if (this.seat.forkliftControlsId !== undefined) {
      const up = this.seat.input?.hint("move_up") || "Stick ↑";
      const down = this.seat.input?.hint("move_down") || "Stick ↓";
      return [
        `Raise forks · ${up}`,
        `Lower forks · ${down}`,
        `Back to driving${hint("vehicle_recover")}`,
      ];
    }
    if (this.forks !== undefined) lines.push(`Work forks${hint("vehicle_recover")}`);
    if (vehicle?.equipment) lines.push(`${vehicle.equipment.label}${hint("vehicle_recover")}`);
    if (vehicle?.request) lines.push(`${vehicle.label}${hint("enter_place")}`);
    else if (door?.request) lines.push(`${door.label}${hint("enter_place")}`);
    else if (this.farm) {
      const key = "use" in this.farm && this.farm.use ? "use_item" : "enter_place";
      const label = `${this.farm.label}${this.farm.request ? hint(key) : ""}`;
      const picture = "picture" in this.farm ? this.farm.picture : undefined;
      lines.push(picture ? { label, picture } : label);
      if ("status" in this.farm && this.farm.status) lines.push(this.farm.status);
    }
    if (this.status) lines.push(this.status);
    return lines;
  }
}

/** Every guest's place controls, made and released as guests join and leave. */
export class GuestPlaces {
  private readonly places = new Map<number, GuestPlace>();
  private readonly off: () => void;

  constructor(private readonly host: GuestPlacesHost) {
    this.off = host.session.seats.onChange(() => this.sync());
    this.sync();
  }

  update(dt: number, ready: boolean): void {
    const { session } = this.host;
    const { seats } = session;
    const guests = seats.list().filter(({ seat }) => seat !== 0);
    for (const [index, { seat }] of guests.entries()) {
      const view = session.viewForSeat(seat);
      const region =
        view?.subject.kind === "party"
          ? sharedGuestRegion(view.region, index, guests.length)
          : view?.region;
      this.places.get(seat)?.update(dt, ready, region);
    }
  }

  destroy(): void {
    this.off();
    for (const place of this.places.values()) place.dispose();
    this.places.clear();
  }

  private sync(): void {
    const { seats } = this.host.session;
    for (const [seat, place] of this.places)
      if (seats.get(seat) !== place.seat) {
        place.dispose();
        this.places.delete(seat);
      }
    for (const seat of seats.list())
      if (seat.seat !== 0 && !this.places.has(seat.seat))
        this.places.set(seat.seat, new GuestPlace(seat, this.host));
  }
}
