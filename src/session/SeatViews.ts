import { Camera } from "../rendering/Camera.js";
import { type ViewLayout, ViewLayouts } from "../rendering/ViewLayout.js";
import type { ClientSeat } from "./ClientSeat.js";
import type { DeviceSeats } from "./DeviceSeats.js";
import { frameParty } from "./SharedScreenCamera.js";
import { followSeat, View } from "./View.js";

/** Views zoom out to this share of the chosen zoom when four regions share the canvas
 * (3–4 players; decided under autonomy, 226). */
export const SPLIT_ZOOM = 0.75;

/** Fixed layouts: one view, two side by side, or a 2×2 grid for 3–4 seats. */
export function seatLayout(count: number): ViewLayout {
  return count <= 1 ? "1" : count === 2 ? "2" : "4";
}

/** Retains personal cameras across play layouts and owns the separate party view. */
export class SeatViews {
  private readonly layouts = new ViewLayouts();
  private readonly personal = new Map<ClientSeat, View>();
  private party: View | undefined;
  private showingParty = false;

  constructor(
    private readonly seats: DeviceSeats,
    readonly host: View,
  ) {
    this.personal.set(seats.host, host);
  }

  /** The views to draw, with their regions and zoom set for this canvas size. */
  layout(width: number, height: number, playing: boolean, shared: boolean): View[] {
    for (const seat of this.personal.keys()) {
      if (seat !== this.seats.host && (!playing || this.seats.get(seat.seat) !== seat))
        this.personal.delete(seat);
    }
    const views = shared
      ? [this.partyView()]
      : (playing ? this.seats.list() : [this.seats.host]).map((seat) => this.personalView(seat));
    if (shared !== this.showingParty) {
      for (const view of views) view.resetCamera();
      this.showingParty = shared;
    }
    const regions = this.layouts.get(seatLayout(views.length), width, height);
    const zoomScale = views.length > 2 ? SPLIT_ZOOM : 1;
    views.forEach((view, index) => {
      const region = regions[index]?.region;
      if (region && region !== view.region) view.setRegion(region);
      view.zoomScale = zoomScale;
    });
    return views;
  }

  clearPresentation(): void {
    this.party?.fades.clear();
    this.party?.resetCamera();
    for (const view of this.personal.values()) {
      view.fades.clear();
      if (view !== this.host) view.resetCamera();
    }
  }

  private personalView(seat: ClientSeat): View {
    let view = this.personal.get(seat);
    if (!view) {
      const camera = this.newCamera();
      const policy = this.host.policy.forSeat?.(seat.seat) ?? followSeat({ seat: seat.seat });
      view = new View(policy, camera, { kind: "seat", seat: seat.seat });
      this.personal.set(seat, view);
    }
    return view;
  }

  private partyView(): View {
    this.party ??= new View(frameParty(this.seats.host.seat), this.newCamera(), {
      kind: "party",
    });
    return this.party;
  }

  private newCamera(): Camera {
    const start = this.host.camera;
    const camera = new Camera();
    camera.pixelSnap = start.pixelSnap;
    camera.snapTo(start.x, start.y);
    camera.requestSnap();
    return camera;
  }
}
