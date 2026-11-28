import { aabbOverlapsPropWalls } from "../../entities/collision.js";
import type { Prop } from "../../entities/Prop.js";
import type { DistrictBlock } from "./DistrictPlan.js";
import type { Point } from "./RegionalPlanner.js";

/** A block's sidewalk runs this far outside its bounds. */
export const KERB = 1.5;

/** The sidewalk column nearest a park spot. */
export const parkSide = (park: DistrictBlock, spot: Point) =>
  spot.x - park.bounds.minX <= park.bounds.maxX - spot.x
    ? park.bounds.minX - KERB
    : park.bounds.maxX + KERB;

/** From the door's sidewalk to a park's side street, then in along the spot's row. */
export function parkSideTrail(stand: Point, home: DistrictBlock, park: DistrictBlock, spot: Point) {
  const row = home.bounds.maxY + KERB;
  const side = parkSide(park, spot);
  return corners([
    stand,
    { x: stand.x, y: row },
    { x: side, y: row },
    { x: side, y: spot.y },
    spot,
  ]);
}

/** Tile corners as world pixels, without repeats. */
export function corners(points: Point[]) {
  return points
    .filter((p, i, all) => i === 0 || p.x !== all[i - 1]?.x || p.y !== all[i - 1]?.y)
    .map((p) => ({ wx: p.x * 16, wy: p.y * 16 }));
}

/** Room for a player along a straight leg, including the space at either end. */
export function openQuestWalk(props: readonly Prop[], from: Point, to: Point) {
  const box = {
    left: Math.min(from.x, to.x) * 16 - 10,
    right: Math.max(from.x, to.x) * 16 + 10,
    top: Math.min(from.y, to.y) * 16 - 10,
    bottom: Math.max(from.y, to.y) * 16 + 10,
  };
  return props.every((prop) => !aabbOverlapsPropWalls(box, prop.position, prop, 0, 24));
}
