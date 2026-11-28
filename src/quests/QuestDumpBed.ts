import type { Entity, PositionComponent } from "../entities/Entity.js";
import { gap } from "../shared/gap.js";
import { DUMP_BED, hasDumpBed } from "../traffic/DumpBed.js";
import { isVehicleOverturned, vehicleNoseHeading } from "../traffic/Vehicle.js";

/** A driver use that loads loose material or tips the actual bed at a bay. */
export interface QuestBedUse {
  readonly action: "load" | "tip";
  readonly reach: number;
}

export function questBedAt(truck: Entity, at: PositionComponent, use: QuestBedUse): boolean {
  if (!hasDumpBed(truck) || isVehicleOverturned(truck)) return false;
  if (Math.hypot(truck.velocity?.vx ?? 0, truck.velocity?.vy ?? 0) > 3) return false;
  if (use.action === "load") return gap(truck.position, at) <= use.reach;
  return (
    Math.abs(truck.position.wx - at.wx) <= use.reach &&
    Math.abs(truck.position.wy - at.wy) <= use.reach
  );
}

export const questBedDown = (truck: Entity) => !truck.vehicleBedTarget && !truck.vehicleBedTilt;

/** The gate is fully open at 15 degrees. Wait for motion to reach it. */
export const questBedDischarged = (truck: Entity) =>
  hasDumpBed(truck) && !!truck.vehicleBedTarget && (truck.vehicleBedTilt ?? 0) >= Math.PI / 12;

export function questBedTail(truck: Entity): PositionComponent {
  const heading = vehicleNoseHeading(truck);
  return {
    wx: truck.position.wx + Math.cos(heading) * DUMP_BED.hinge.x,
    wy: truck.position.wy + Math.sin(heading) * DUMP_BED.hinge.x,
  };
}
