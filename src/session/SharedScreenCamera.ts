import { PIXEL_SCALE } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import type { Camera } from "../rendering/Camera.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import type { RenderRegion } from "../rendering/ViewLayout.js";
import { normalizeSharedScreenSpan } from "../shared/SharedScreenSpan.js";
import { isVehicle } from "../traffic/Vehicle.js";
import type { DeviceSession } from "./DeviceSession.js";
import { presentedSeatBody, seatBody } from "./SeatFocus.js";
import type { CameraPolicy } from "./View.js";

const GUTTER = 20; // Canvas pixels around the framed party.
const PLAYER_ROOM = 32; // World pixels for a pair of ordinary character sprites.
const MIN_ZOOM = 0.05;
const ELEVATION_ROOM = 96;
const PAN_DEAD_ZONE = 0.28;
const ZOOM_IN_RATE = 0.08; // Per fixed tick.

export function sharedHudTop(height: number): number {
  return Math.max(0, height - 96);
}

export function sharedGuestRegion(view: RenderRegion, index: number, count: number): RenderRegion {
  const width = view.width / count;
  return { x: view.x + index * width, y: view.y + sharedHudTop(view.height), width, height: 52 };
}

function playableHeight(viewportHeight: number): number {
  return Math.max(1, sharedHudTop(viewportHeight) - 32);
}

/** Measure at the chosen zoom, before any temporary zoom-out to fit the party. */
export function sharedScreenSpan({
  viewportWidth,
  viewportHeight,
  zoom,
}: Pick<Camera, "viewportWidth" | "viewportHeight" | "zoom">) {
  const scale = PIXEL_SCALE * Math.max(MIN_ZOOM, zoom);
  return normalizeSharedScreenSpan({
    x: (viewportWidth - 2 * GUTTER) / scale - PLAYER_ROOM,
    y: (playableHeight(viewportHeight) - 2 * GUTTER) / scale - PLAYER_ROOM,
  });
}

interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface SubjectBounds extends Bounds {
  readonly groundCentreY: number;
}

function displayedBounds(body: Entity, alpha: number): SubjectBounds {
  const { wx, wy } = interpolatePosition(body.position, body.prevPosition, alpha);
  const y = wy - (interpolateWz(body, alpha) ?? 0);
  const shape = body.collider;
  // A chassis can turn in any direction, so use its footprint's half diagonal.
  const radius = isVehicle(body) && shape ? Math.hypot(shape.width, shape.height) / 2 : 0;
  const width = Math.max(radius, (body.sprite?.spriteWidth ?? 32) / 2);
  const height = Math.max(radius + (shape?.physicalHeight ?? 0), body.sprite?.spriteHeight ?? 32);
  const jump = body.jumpZ ?? 0;
  const previousJump = body.prevJumpZ ?? jump;
  return {
    left: wx - width,
    right: wx + width,
    top: y - height,
    bottom: y + radius,
    groundCentreY: y + previousJump + (jump - previousJump) * alpha + (radius - height) / 2,
  };
}

interface PartyFraming {
  readonly bounds: Bounds;
  readonly anchor: Bounds;
  readonly groundCentreY: number;
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly bottomInset: number;
  readonly zoom: number;
}

/** Follow the party's ground motion, using the visible body extents to keep it in frame. */
export function frameParty(anchorSeat: number): CameraPolicy {
  let preferredZoom = 1;
  let previousZoom: number | undefined;
  let tickZoom: number | undefined;
  return {
    beforeInput: false,
    reset() {
      previousZoom = tickZoom = undefined;
    },
    tick(camera, session) {
      preferredZoom = camera.zoom;
      const framing = partyFraming(camera, session, 1, seatBody, preferredZoom, anchorSeat);
      if (!framing) return;

      const snap = tickZoom === undefined;
      previousZoom = tickZoom ?? framing.zoom;
      // Make room promptly, then move back toward the chosen zoom as the party regroups.
      tickZoom = Math.min(
        framing.zoom,
        previousZoom + (framing.zoom - previousZoom) * ZOOM_IN_RATE,
      );
      camera.zoom = tickZoom;
      const centreX = (framing.bounds.left + framing.bounds.right) / 2;
      const centreY = framing.groundCentreY + framing.bottomInset / (2 * camera.scale);
      const { left, right, top, bottom } = framing.bounds;
      // Centre more closely as the party fills the view. Nearby players have room to move
      // without panning, and a spread-out party gets comparable margins on both sides.
      const panX = PAN_DEAD_ZONE * Math.max(0, framing.innerWidth / camera.scale - (right - left));
      const panY = PAN_DEAD_ZONE * Math.max(0, framing.innerHeight / camera.scale - (bottom - top));
      camera.x = snap ? centreX : keepInView(camera.x, centreX, centreX, panX);
      camera.y = snap ? centreY : keepInView(camera.y, centreY, centreY, panY);
      keepPartyVisible(camera, framing);
      if (snap) camera.snapTo(camera.x, camera.y);
    },
    present(camera, session, alpha) {
      camera.applyInterpolation(alpha);
      const framing = partyFraming(
        camera,
        session,
        alpha,
        presentedSeatBody,
        preferredZoom,
        anchorSeat,
      );
      if (framing) {
        const start = previousZoom ?? framing.zoom;
        const end = tickZoom ?? framing.zoom;
        camera.zoom = Math.min(framing.zoom, start + (end - start) * alpha);
        keepPartyVisible(camera, framing);
      }
      camera.x += camera.shakeOffsetX;
      camera.y += camera.shakeOffsetY;
    },
  };
}

function partyFraming(
  camera: Camera,
  session: DeviceSession,
  alpha: number,
  seatBodyAt: (session: DeviceSession, seat: number) => Entity | undefined,
  preferredZoom: number,
  anchorSeat: number,
): PartyFraming | undefined {
  const members: SubjectBounds[] = [];
  let anchor: SubjectBounds | undefined;
  for (const { seat } of session.seats.list()) {
    const body = seatBodyAt(session, seat);
    if (!body) continue;
    const member = displayedBounds(body, alpha);
    if (seat === anchorSeat) anchor = member;
    members.push(member);
  }
  anchor ??= members[0];
  if (!anchor) return undefined;

  const bounds = {
    left: Math.min(...members.map((b) => b.left)),
    right: Math.max(...members.map((b) => b.right)),
    top: Math.min(...members.map((b) => b.top)),
    bottom: Math.max(...members.map((b) => b.bottom)),
  };
  const centresY = members.map((b) => b.groundCentreY);
  const groundCentreY = (Math.min(...centresY) + Math.max(...centresY)) / 2;
  const height = playableHeight(camera.viewportHeight);
  const innerWidth = Math.max(1, camera.viewportWidth - 2 * GUTTER);
  const innerHeight = Math.max(1, height - 2 * GUTTER);
  const fitZoom = (spanX: number, spanY: number) =>
    Math.min(innerWidth / spanX, innerHeight / spanY) / PIXEL_SCALE;
  const span = sharedScreenSpan({
    viewportWidth: camera.viewportWidth,
    viewportHeight: camera.viewportHeight,
    zoom: preferredZoom,
  });
  const floor = Math.max(
    MIN_ZOOM,
    fitZoom(
      span.x + Math.max(...members.map((b) => b.right - b.left)),
      span.y + Math.max(...members.map((b) => b.bottom - b.top)) + ELEVATION_ROOM,
    ),
  );
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(
      preferredZoom,
      Math.max(floor, fitZoom(bounds.right - bounds.left, bounds.bottom - bounds.top)),
    ),
  );
  return {
    bounds,
    anchor,
    groundCentreY,
    innerWidth,
    innerHeight,
    bottomInset: camera.viewportHeight - height,
    zoom,
  };
}

function keepPartyVisible(camera: Camera, framing: PartyFraming): void {
  const { bounds, anchor, innerWidth, innerHeight, bottomInset } = framing;
  const width = innerWidth / camera.scale;
  const height = innerHeight / camera.scale;
  const offset = bottomInset / (2 * camera.scale);
  // At the zoom limit, retain the designated regrouping anchor if the party is too spread out.
  const horizontal = bounds.right - bounds.left <= width + 1e-6 ? bounds : anchor;
  const vertical = bounds.bottom - bounds.top <= height + 1e-6 ? bounds : anchor;
  camera.x = keepInView(camera.x, horizontal.left, horizontal.right, width);
  camera.y = keepInView(camera.y - offset, vertical.top, vertical.bottom, height) + offset;
}

function keepInView(target: number, min: number, max: number, span: number): number {
  const centre = (min + max) / 2;
  const room = Math.max(0, (span - (max - min)) / 2);
  return Math.min(centre + room, Math.max(centre - room, target));
}
