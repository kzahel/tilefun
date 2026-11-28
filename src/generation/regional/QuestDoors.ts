import { civicBuilding } from "./CivicBuildings.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import type { DistrictBlock, DistrictLot } from "./DistrictPlan.js";
import type { Point } from "./RegionalPlanner.js";

export interface FrontPath {
  block: DistrictBlock;
  lot: DistrictLot;
  /** Where the neighbour waits: the east edge of the front path, a step in from
   * the sidewalk and clear of the door. */
  stand: Point;
  /** The path's west edge, where a fetch quest's people wait: the same door can
   * have someone from each kind of quest. */
  west: Point;
}
/** One end of a walk between front paths. */
export type Door = Pick<FrontPath, "block" | "stand">;

/** Buildings with a front path to the sidewalk. `homes` keeps houses only; civic
 * sites in home blocks are not homes. */
export function frontPaths(plan: DenseDistrictPlan, homes: boolean): FrontPath[] {
  const paths: FrontPath[] = [];
  for (const block of plan.blocks) {
    if (
      homes &&
      (block.kind !== "homes" || plan.civicSites?.some((s) => s.id.startsWith(`${block.id}:`)))
    )
      continue;
    for (const lot of block.lots) {
      const path = plan.entrancePaths?.find((p) => p.lotId === lot.id);
      if (path && (!homes || civicBuilding(lot.buildingType)?.kind === "apartment"))
        paths.push({
          block,
          lot,
          stand: { x: path.bounds.maxX - 0.4, y: path.sidewalk.y - 0.75 },
          west: { x: path.bounds.minX + 0.4, y: path.sidewalk.y - 0.75 },
        });
    }
  }
  return paths;
}
