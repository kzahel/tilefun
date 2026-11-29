import type { Spritesheet } from "../assets/Spritesheet.js";
import { loadDynamicShadows } from "../config/dynamicShadows.js";
import type { FirstPersonControls } from "../config/firstPersonControls.js";
import {
  DEFAULT_VIEW_DISTANCE,
  type FirstPersonViewDistance,
  VIEW_DISTANCES,
} from "../config/firstPersonViewDistance.js";
import type { PlayerView } from "../config/playerView.js";
import { loadWildlifeModels } from "../config/wildlifeModels.js";
import {
  THIRD_PERSON_PITCH_MAX,
  THIRD_PERSON_PITCH_MIN,
} from "../rendering/firstperson/CameraBoom.js";
import {
  angleDelta,
  cameraRelativeMovement,
  clampPitch,
  type FirstPersonEye,
  type FirstPersonLook,
  lookDirection,
  NORTH_YAW,
} from "../rendering/firstperson/FirstPersonCamera.js";
import type { FirstPersonView } from "../rendering/firstperson/FirstPersonView.js";
import type { RenderResources } from "../rendering/RenderFrame.js";
import { SceneFrame } from "../rendering/SceneFrame.js";
import type { View } from "../session/View.js";

/** First-person readiness: the view meshes the loaded chunk directly. */
export const FIRST_PERSON_TERRAIN: Pick<RenderResources, "isTerrainReady"> = {
  isTerrainReady: (chunk) => chunk !== undefined,
};

const MOUSE_RADIANS_PER_PIXEL = 0.0025;
/** Match mclone's default: radians per drag across the view's shorter side. */
const TOUCH_LOOK_SENSITIVITY = 2.4;
const STICK_YAW_RATE = 2.6;
const STICK_PITCH_RATE = 1.6;
/** A seat without a look device turns with its left and right keys. */
const KEY_YAW_RATE = 2.4;
/** Driving cameras swing back behind the vehicle after this long without manual look. */
const VEHICLE_FOLLOW_DELAY_MS = 1500;
/** Third person on foot: running across the view swings the camera round behind
 * the player at up to this rate (radians a second at full speed, straight
 * sideways). Running at or away from the camera does not turn it. */
const RUN_FOLLOW_RATE = 0.9;

/** A seat's look device this tick: a stick (right is +dx, down is +dy). */
export interface LookStick {
  readonly dx: number;
  readonly dy: number;
}

/**
 * First and third person for a device's seats (229, per seat since 249). Each
 * seat chooses its view kind; a first- or third-person seat's view then carries
 * its look (`View.look`, with `View.thirdPerson` for the camera behind the
 * player) and draws through its own 3D scene. This owner keeps the choices, the
 * lazily loaded scenes, the settings every 3D view shares, and seat 0's mouse look.
 *
 * `View.drawn3d` is the per-frame answer to "is this seat shown through its own
 * look?". Camera-relative movement, look input, streaming interest and pointer
 * lock all follow it. Loading, failed modules and lost graphics clear it while
 * an explicit UI frame keeps ordinary controls.
 */
export class FirstPersonControl {
  private keyboardChoice: FirstPersonControls = "simple";

  get controls(): FirstPersonControls {
    return this.keyboardChoice;
  }

  set controls(value: FirstPersonControls) {
    this.keyboardChoice = value;
    if (value === "simple") {
      if (this.host?.look) this.host.look.pitch = 0;
      if (document.pointerLockElement === this.canvas()) document.exitPointerLock();
    }
  }

  /** Saved per player (Options); sets the fog end and each 3D view's streamed area. */
  viewDistance: FirstPersonViewDistance = DEFAULT_VIEW_DISTANCE;
  /** Sun and contact shadows (247); `r_fpshadows` and `?fpshadows=0` set it. */
  shadows = new URLSearchParams(location.search).get("fpshadows") !== "0";
  /** With shadows on, the sun's too (else contact shadows only); `r_sun3d` and
   * `?sun3d=0` set it. */
  sun = new URLSearchParams(location.search).get("sun3d") !== "0";
  /** With the sun's shadows, moving bodies cast them too (266). Saved on this
   * device (Options); `r_dynshadows 0` and `?dynshadows=0` turn it off. */
  dynamicShadows = loadDynamicShadows();
  /** Top-down views draw vehicles as shared outlined native-pixel
   * images; `r_pixelcars3d` and `?pixelcars=0` set it. */
  pixelBodies = new URLSearchParams(location.search).get("pixelcars") !== "0";
  wildlifeModels = loadWildlifeModels();
  /** Prototype: the 3D ground sampled once per pixel, as trees and actors are;
   * `r_groundnearest` and `?groundnearest=1` set it. */
  groundNearest = new URLSearchParams(location.search).get("groundnearest") === "1";
  /** Top-down 3D views place the camera, bodies and grass on one grid of screen
   * pixels, with ground sampled as cards are (`PixelGrid`; owner-accepted
   * 2026-11-16). `r_pixelgrid` and `?pixelgrid=0` turn it off for comparison. */
  pixelGrid = new URLSearchParams(location.search).get("pixelgrid") !== "0";
  /** A headset's tabletop (252) sets how far its 3D view reaches, in place of
   * the view distance. World pixels. */
  reach: number | undefined;
  /** Captures only: raises every eye by this many world pixels for an overview. */
  lift = 0;
  /** Presentation storage owned by the unified views. */
  readonly frame = new SceneFrame({
    allCars3d: new URLSearchParams(location.search).has("allcars3d"),
  });
  /** Seats that chose first or third person, with the heading their view starts at. */
  private readonly chosen = new Map<number, number>();
  /** Those of them that chose third person. */
  private readonly behind = new Set<number>();
  /** The heading a headset session holds seat 0's 3D view at; see `hold`. */
  private held: number | undefined;
  private readonly scenes = new Map<View, FirstPersonView>();
  private readonly lastManualLook = new WeakMap<View, number>();
  /** The device's views as last laid out. */
  private views: View[] = [];
  /** The display used by the primary controls, personal or shared. */
  private host: View | undefined;
  /** Returned as seat 0's look while its view is not in first person. */
  private readonly idle: FirstPersonLook = { yaw: NORTH_YAW, pitch: 0 };
  private create: ((sheets: ReadonlyMap<string, Spritesheet>) => FirstPersonView) | null = null;
  private loading = false;
  /** The view module failed to load; Save and reload retries its import. */
  private failed = false;
  private listening = false;
  private disposed = false;

  private readonly onClick = (): void => {
    const canvas = this.canvas();
    if (this.controls === "mouse" && this.drawing && document.pointerLockElement !== canvas)
      void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
  };
  private readonly onMouseMove = (event: MouseEvent): void => {
    if (
      this.controls !== "mouse" ||
      !this.host ||
      !this.drawing ||
      document.pointerLockElement !== this.canvas()
    )
      return;
    this.turn(
      this.host,
      event.movementX * MOUSE_RADIANS_PER_PIXEL,
      -event.movementY * MOUSE_RADIANS_PER_PIXEL,
    );
  };

  /** Lazy sources: the client creates this before its canvas and sheets exist.
   * `canvas` is the input canvas (pointer lock); drawing goes through the render host. */
  constructor(
    private readonly canvas: () => HTMLCanvasElement,
    private readonly sheets: () => ReadonlyMap<string, Spritesheet>,
  ) {}

  /** Seat 0's choice. Entering faces `heading`; leaving releases its 3D scene. */
  setActive(value: boolean, heading = NORTH_YAW): void {
    this.setSeat(0, value, heading);
  }

  /** One seat's choice between top-down and first-person cameras. */
  setSeat(seat: number, value: boolean, heading = NORTH_YAW): void {
    this.setSeatView(seat, value ? "first" : "top", heading);
  }

  /**
   * One seat's choice of camera. Entering first or third person from top-down
   * faces `heading`; changing between them keeps the seat's look.
   */
  setSeatView(seat: number, kind: PlayerView, heading = NORTH_YAW): void {
    const value = kind !== "top";
    if (value && this.disposed) return;
    const third = kind === "third";
    if (value === this.chosen.has(seat) && third === this.behind.has(seat)) return;
    if (value && !this.chosen.has(seat)) this.chosen.set(seat, heading);
    else if (!value) this.chosen.delete(seat);
    if (third) this.behind.add(seat);
    else this.behind.delete(seat);
    if (seat === 0) this.listen(value);
    // The seat's views change kind now, not at the next tick: a display frame may
    // come first (a menu over play draws without ticking).
    for (const view of this.views) if (view.seat === seat) this.apply(view);
  }

  /** The camera a seat chose. */
  seatView(seat: number): PlayerView {
    if (!this.chosen.has(seat)) return "top";
    return this.behind.has(seat) ? "third" : "first";
  }

  /**
   * A headset session holds seat 0 in the 3D scene (252), with its look and
   * camera-relative movement, whatever the seat chose and whatever it chooses
   * while the session lasts. `unhold` gives the seat's own choice back.
   */
  hold(heading: number): void {
    if (this.disposed || this.held !== undefined) return;
    this.held = heading;
    for (const view of this.views) if (view.seat === 0) this.apply(view);
  }

  unhold(): void {
    if (this.held === undefined) return;
    this.held = undefined;
    for (const view of this.views) if (view.seat === 0) this.apply(view);
  }

  /** The heading a seat's 3D view starts at, if the seat is shown in one. */
  private heading(seat: number): number | undefined {
    return this.chosen.get(seat) ?? (seat === 0 ? this.held : undefined);
  }

  /** The seat chose first or third person. */
  seatActive(seat: number): boolean {
    return this.chosen.has(seat);
  }

  /** Seat 0 chose first or third person. */
  get active(): boolean {
    return this.chosen.has(0);
  }

  /** True when the latest play frame drew seat 0's view in the 3D scene, in
   * first person or top-down. */
  get drawing3d(): boolean {
    return !!this.host && (this.host.drawn3d || this.host.topDown3d);
  }

  /** Seat 0's look. */
  get look(): FirstPersonLook {
    return this.host?.look ?? this.idle;
  }

  /** True when the latest play frame drew seat 0's view through its own look,
   * in first or third person. */
  get drawing(): boolean {
    return !!this.host?.drawn3d;
  }

  /**
   * Once per tick, after the device laid its views out: give each view its seat's
   * choice, forget seats and views that left, and set each 3D view's streaming
   * interest to the chosen view distance.
   */
  sync(views: readonly View[], seats: ReadonlySet<number>): void {
    const previous = this.host;
    this.views = [...views];
    const next = views.find((view) => view.seat === 0 || view.subject.kind === "party");
    if (previous?.look && next?.subject.kind === "party") this.hide(previous);
    this.host = next;
    for (const seat of [...this.chosen.keys()])
      if (seat !== 0 && !seats.has(seat)) this.setSeat(seat, false);
    for (const view of [...this.scenes.keys()]) if (!views.includes(view)) this.release(view);
    for (const view of views) this.apply(view);
  }

  private apply(view: View): void {
    const seat = view.seat;
    const heading = seat === undefined ? undefined : this.heading(seat);
    if (seat === undefined || heading === undefined) {
      view.look = null;
      // A top-down view may keep drawing in the same scene.
      view.drawn3d = false;
    } else if (!view.look) view.look = { yaw: heading, pitch: 0 };
    // A guest's view is made again after leaving play: it resumes this heading.
    else if (this.chosen.has(seat)) this.chosen.set(seat, view.look.yaw);
    // A headset's hold shows the seat's own eyes, whatever the seat chose.
    const third =
      seat !== undefined &&
      !!view.look &&
      this.behind.has(seat) &&
      !(seat === 0 && this.held !== undefined);
    if (third !== view.thirdPerson) {
      view.thirdPerson = third;
      if (view.look) view.look.pitch = this.pitch(view, view.look.pitch);
    }
    view.interestRadius = view.drawn3d ? this.drawRadius : undefined;
  }

  private listen(value: boolean): void {
    if (value === this.listening) return;
    this.listening = value;
    const canvas = this.canvas();
    if (value) {
      canvas.addEventListener("click", this.onClick);
      document.addEventListener("mousemove", this.onMouseMove);
      return;
    }
    canvas.removeEventListener("click", this.onClick);
    document.removeEventListener("mousemove", this.onMouseMove);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  /** Called by the play view after drawing a view's top-down frame in the 3D scene. */
  markTopDown(view: View): void {
    this.hide(view);
    view.topDown3d = true;
  }

  /** Called by the play view after drawing a view's frame in first or third
   * person from `eye`. */
  markDrawn(view: View, eye?: FirstPersonEye): void {
    view.topDown3d = false;
    view.drawn3d = true;
    view.presentedEye = eye;
    // Now, not at the next tick: a menu over play draws frames without ticking,
    // and the frame's terrain preparation reads the view's interest range.
    view.interestRadius = this.drawRadius;
  }

  /** How far a 3D view draws and streams around its centre, in world pixels. */
  get drawRadius(): number {
    return this.reach ?? VIEW_DISTANCES[this.viewDistance];
  }

  turn(view: View, yaw: number, pitch: number): void {
    if (!view.look) return;
    view.look.yaw += yaw;
    view.look.pitch = this.pitch(view, view.look.pitch + pitch);
    this.lastManualLook.set(view, performance.now());
  }

  /** A look pitch within the view's range: third person stops short of straight
   * up and down, where its camera would be under the ground or over the head. */
  private pitch(view: View, pitch: number): number {
    return view.thirdPerson
      ? Math.max(THIRD_PERSON_PITCH_MIN, Math.min(THIRD_PERSON_PITCH_MAX, pitch))
      : clampPitch(pitch);
  }

  /** Seat 0's right-side touch drag; independent of the keyboard control scheme. */
  touchLook(dx: number, dy: number): void {
    if (!this.host || !this.drawing) return;
    this.turn(this.host, dx * TOUCH_LOOK_SENSITIVITY, -dy * TOUCH_LOOK_SENSITIVITY);
  }

  /** Per tick for a view drawn in 3D: its seat's look stick, then a driving camera
   * eases back behind the vehicle. */
  update(view: View, dt: number, stick: LookStick, vehicleHeading?: number): void {
    const look = view.look;
    if (!look || !view.drawn3d) return;
    if (stick.dx || stick.dy)
      this.turn(view, stick.dx * STICK_YAW_RATE * dt, -stick.dy * STICK_PITCH_RATE * dt);
    const last = this.lastManualLook.get(view) ?? -Infinity;
    if (vehicleHeading !== undefined && performance.now() - last > VEHICLE_FOLLOW_DELAY_MS)
      look.yaw += angleDelta(vehicleHeading, look.yaw) * (1 - Math.exp(-3 * dt));
  }

  /**
   * Third person on foot, per tick: the camera swings round behind a player who
   * runs across the view (`move` is the seat's movement in world axes), unless
   * the seat turned the camera itself a moment ago.
   */
  follow(view: View, move: { dx: number; dy: number }, dt: number): void {
    const look = view.look;
    if (!look || !view.drawn3d || !view.thirdPerson || !(move.dx || move.dy)) return;
    const last = this.lastManualLook.get(view) ?? -Infinity;
    if (performance.now() - last <= VEHICLE_FOLLOW_DELAY_MS) return;
    const speed = Math.min(1, Math.hypot(move.dx, move.dy));
    const across = Math.sin(angleDelta(Math.atan2(move.dy, move.dx), look.yaw));
    look.yaw += across * speed * RUN_FOLLOW_RATE * dt;
  }

  /** A seat with no look device turns with left and right instead of strafing. */
  keyTurn<T extends { dx: number; dy: number }>(view: View, input: T, dt: number): T {
    if (!view.look || !view.drawn3d) return input;
    if (input.dx || input.dy) view.look.pitch = 0;
    if (!input.dx) return input;
    this.turn(view, Math.sign(input.dx) * KEY_YAW_RATE * dt, 0);
    // The keyboard diagonal was normalized for strafing. Turning is a separate
    // action, so forward/back keeps its full speed while following a curve.
    return { ...input, dx: 0, dy: Math.sign(input.dy) };
  }

  /** Screen-style manual input rotated into world axes for the view's heading. */
  movement<T extends { dx: number; dy: number }>(view: View, input: T): T {
    if (!view.look || !view.drawn3d) return input;
    return { ...input, ...cameraRelativeMovement(input.dx, input.dy, view.look.yaw) };
  }

  /** Horizontal look direction, for actions that aim where the seat is looking.
   * None in third person: its player aims where it faces, as top-down. */
  forward(view: View): { x: number; y: number } | undefined {
    if (!view.look || !view.drawn3d || view.thirdPerson) return undefined;
    const dir = lookDirection(view.look.yaw, 0);
    return { x: dir.x, y: dir.y };
  }

  get unavailableMessage(): string {
    return this.failed
      ? "World view could not load. Save and reload to try again."
      : "Loading world…";
  }

  /** Start loading the shared scene module while the game prepares its assets. */
  preloadScene(): void {
    if (this.disposed || this.failed || this.loading || this.create) return;
    this.loading = true;
    import("../rendering/firstperson/FirstPersonView.js")
      .then(({ FirstPersonView }) => {
        this.create = (sheets) => new FirstPersonView(sheets);
      })
      .catch((error) => {
        this.failed = true;
        console.warn("[tilefun] World view unavailable", error);
      })
      .finally(() => {
        this.loading = false;
      });
  }

  /** The view's loaded 3D scene, or undefined while the module is unavailable. */
  scene(view: View): FirstPersonView | undefined {
    if (this.disposed) return undefined;
    const existing = this.scenes.get(view);
    if (existing) return existing;
    if (!this.create) {
      this.preloadScene();
      return undefined;
    }
    const scene = this.create(this.sheets());
    this.scenes.set(view, scene);
    return scene;
  }

  /** Opt-in synchronous observation of a drawn frame; items are borrowed only during the call. */
  onPresented:
    | ((view: View, sprites: readonly import("../rendering/SceneItem.js").SpriteItem[]) => void)
    | undefined;

  /** Diagnostic counters from seat 0's loaded scene, for captures and benches. */
  get viewStats(): FirstPersonView["stats"] | undefined {
    const scene = this.host && this.scenes.get(this.host);
    return scene ? { ...scene.stats } : undefined;
  }

  wildlifeModelDrawn(sheetKey: string): boolean {
    return !!this.host && (this.scenes.get(this.host)?.wildlifeModelDrawn(sheetKey) ?? false);
  }

  /** Clear active camera state during loading, failed modules or lost graphics. */
  hide(view: View): void {
    view.drawn3d = view.topDown3d = false;
    if (view === this.host && document.pointerLockElement === this.canvas())
      document.exitPointerLock();
  }

  /** A scene over play takes ordinary controls and releases the pointer. */
  hideView(): void {
    for (const view of this.scenes.keys()) view.drawn3d = view.topDown3d = false;
    if (this.host) this.hide(this.host);
  }

  private release(view: View): void {
    view.drawn3d = view.topDown3d = false;
    const scene = this.scenes.get(view);
    if (!scene) return;
    scene.dispose();
    this.scenes.delete(view);
    if (!this.scenes.size) this.frame.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.unhold();
    for (const seat of [...this.chosen.keys()]) this.setSeat(seat, false);
    this.disposed = true;
    for (const view of [...this.scenes.keys()]) this.release(view);
    this.listen(false);
  }
}
