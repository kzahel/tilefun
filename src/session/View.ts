import { CHUNK_SIZE_PX } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import { Camera } from "../rendering/Camera.js";
import type {
  FirstPersonEye,
  FirstPersonLook,
} from "../rendering/firstperson/FirstPersonCamera.js";
import { PedestrianGait } from "../rendering/PedestrianGait.js";
import { beginPlayerPresentation, followPlayer } from "../rendering/PlayerPresentation.js";
import type { SurfaceFades } from "../rendering/SceneFrame.js";
import type { RenderRegion } from "../rendering/ViewLayout.js";
import type { DeviceSession } from "./DeviceSession.js";
import { presentedSeatBody, seatBody, seatEntity } from "./SeatFocus.js";
import { seatEye, seatFocus, type ViewEye } from "./ViewEye.js";

/** How a view frames its device's world: follow a seat or party, or hold a fixed lab frame. */
export interface CameraPolicy {
  /** Placed before the step's input (a fixed frame) rather than after the seat's
   * predicted step (following). */
  readonly beforeInput: boolean;
  /** Fixed-step update: move the camera's target. */
  tick(camera: Camera, session: DeviceSession): void;
  /** Display frame: place the interpolated camera until `restoreActual()`. */
  present(camera: Camera, session: DeviceSession, alpha: number): void;
  /** Forget framing history when a view is activated or changes realms. */
  reset?(): void;
  /** The same framing for another seat's view (split screen). */
  forSeat?(seat: number): CameraPolicy;
  /** A 3D eye for this framing (249), inside the replica's presentation: the seat's
   * own eyes, or a chase camera when it drives. A policy without one frames only
   * the fixed view. `behind` asks for third person: a camera behind the seat's
   * player on foot. Undefined until the seat's body is streamed. */
  eye?(
    session: DeviceSession,
    look: FirstPersonLook,
    alpha: number,
    behind?: boolean,
  ): ViewEye | undefined;
  /** The body this framing follows, as displayed: the seat's player, or the
   * vehicle it rides (252: a tabletop centres on it). Game axes, world pixels. */
  focus?(session: DeviceSession, alpha: number): { x: number; y: number; z: number } | undefined;
}

/** The eye of a seat's presented body. */
function eyeOfSeat(seat: number) {
  return (
    session: DeviceSession,
    look: FirstPersonLook,
    alpha: number,
    behind?: boolean,
  ): ViewEye | undefined => {
    const { replica } = session;
    const body =
      seat === 0
        ? (replica.presentedPlayerEntity ?? replica.playerEntity)
        : seatEntity(session, seat);
    return body && body.id !== -1
      ? seatEye(body, replica.entities, look, alpha, behind)
      : undefined;
  };
}

/** The displayed body of a seat's player, or of the vehicle it rides. */
function focusOfSeat(seat: number) {
  return (session: DeviceSession, alpha: number) => {
    const { replica } = session;
    const body =
      seat === 0
        ? (replica.presentedPlayerEntity ?? replica.playerEntity)
        : seatEntity(session, seat);
    return body && body.id !== -1 ? seatFocus(body, replica.entities, alpha) : undefined;
  };
}

/** Follow a seat's predicted body: seat 0's player, the game's camera, or a guest's
 * controlled body (its vehicle or mount, else itself). */
export function followSeat(
  options: { verticalFollow?: () => boolean; offsetY?: number; seat?: number } = {},
): CameraPolicy {
  const vertical = () => options.verticalFollow?.() ?? false;
  const offsetY = options.offsetY ?? 0;
  const seat = options.seat ?? 0;
  if (seat !== 0)
    return {
      beforeInput: false,
      forSeat: (other) => followSeat({ ...options, seat: other }),
      eye: eyeOfSeat(seat),
      focus: focusOfSeat(seat),
      tick(camera, session) {
        const body = seatBody(session, seat);
        if (body) followPlayer(camera, body, vertical(), offsetY);
      },
      present(camera, session, alpha) {
        const body = presentedSeatBody(session, seat);
        if (!body) camera.applyInterpolation(alpha);
        else
          beginPlayerPresentation(
            camera,
            body,
            alpha,
            undefined,
            vertical(),
            offsetY,
            session.replica.cameraPresentation,
          );
      },
    };
  return {
    beforeInput: false,
    forSeat: (other) => followSeat({ ...options, seat: other }),
    eye: eyeOfSeat(0),
    focus: focusOfSeat(0),
    tick(camera, session) {
      const { replica, prediction } = session;
      followPlayer(camera, replica.playerEntity, vertical(), offsetY, prediction);
    },
    present(camera, { replica }, alpha) {
      beginPlayerPresentation(
        camera,
        replica.presentedPlayerEntity,
        alpha,
        undefined,
        vertical(),
        offsetY,
        replica.cameraPresentation,
      );
    },
  };
}

/** A fixed diagnostic camera: a point, or a framing that follows the presented
 * player through the same interpolation as everything else. */
export function fixedCamera(
  at: { wx: number; wy: number } | ((player: Entity, alpha: number) => { wx: number; wy: number }),
): CameraPolicy {
  const place = (camera: Camera, player: Entity, alpha: number) => {
    const point = typeof at === "function" ? at(player, alpha) : at;
    camera.x = point.wx;
    camera.y = point.wy;
  };
  return {
    beforeInput: true,
    tick(camera, { replica }) {
      place(camera, replica.playerEntity, 1);
    },
    present(camera, { replica }, alpha) {
      camera.applyInterpolation(alpha);
      place(camera, replica.presentedPlayerEntity, alpha);
    },
  };
}

export type ViewSubject = { kind: "seat"; seat: number } | { kind: "party" };

/**
 * One screen region of a device session (226): its camera and camera policy,
 * its region of the render host's canvas, its subject, and observer-local
 * presentation (slab fades).
 */
export class View {
  readonly pedestrianGait = new PedestrianGait();
  region: RenderRegion = { x: 0, y: 0, width: 1, height: 1 };
  /** Observer-local slab fades (used by the unified deck presentation). */
  readonly fades: SurfaceFades = new Map();
  /** Zoom relative to the page's chosen zoom (split layouts zoom out). */
  zoomScale = 1;
  /** First person (249): the seat's look while this view shows its player's eye in
   * the 3D scene; null for the fixed top-down view. */
  look: FirstPersonLook | null = null;
  /** Third person: the look is shown from a camera behind the seat's player, not
   * through its eyes. Only read while `look` is set. */
  thirdPerson = false;
  /** The latest display frame drew this view in first person in the 3D scene.
   * Controls, streaming interest and overlays follow what is on screen, not the
   * chosen kind: the fixed view still draws while the 3D scene loads, in the
   * editor or without graphics. */
  drawn3d = false;
  /** The latest display frame drew this view's top-down framing in the 3D scene
   * (251). Everything else about the view stays as for the fixed view: the same
   * camera, controls, markers and streaming interest. */
  topDown3d = false;
  /** The eye the latest display frame drew this view from while `drawn3d`, for
   * marks placed on its screen. */
  presentedEye: FirstPersonEye | undefined;
  /** A 3D view's streaming interest while it is drawn in 3D: world pixels around
   * the camera's centre (the seat it follows). Whenever the fixed view draws (the
   * editor, a fallback), the interest is its visible rectangle. */
  interestRadius: number | undefined;

  constructor(
    readonly policy: CameraPolicy,
    readonly camera = new Camera(),
    readonly subject: ViewSubject = { kind: "seat", seat: 0 },
  ) {}

  get seat(): number | undefined {
    return this.subject.kind === "seat" ? this.subject.seat : undefined;
  }

  resetCamera(): void {
    this.policy.reset?.();
    this.camera.requestSnap();
  }

  /** The chunks this view needs streamed: what it can show. */
  interestRange(): { minCx: number; minCy: number; maxCx: number; maxCy: number } {
    const radius = this.drawn3d ? this.interestRadius : undefined;
    if (radius === undefined) return this.camera.getVisibleChunkRange();
    const { x, y } = this.camera;
    return {
      minCx: Math.floor((x - radius) / CHUNK_SIZE_PX),
      minCy: Math.floor((y - radius) / CHUNK_SIZE_PX),
      maxCx: Math.floor((x + radius) / CHUNK_SIZE_PX),
      maxCy: Math.floor((y + radius) / CHUNK_SIZE_PX),
    };
  }

  /** Place the view; its camera's viewport is the region's size. */
  setRegion(region: RenderRegion): void {
    this.region = region;
    this.camera.setViewport(region.width, region.height);
  }
}
