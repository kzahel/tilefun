import { PIXEL_SCALE } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import { type QuestView, questStepNow } from "../quests/Quest.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { DUMP_BED, hasDumpBed, pitchAbout } from "../traffic/DumpBed.js";
import { vehicleNoseHeading } from "../traffic/Vehicle.js";
import { drawQuestItem } from "./QuestItemArt.js";

/** The shared load is shown in the working truck while the job is in progress. */
export function drawQuestDirtLoads(
  ctx: CanvasRenderingContext2D,
  view: RenderView,
  quests: readonly QuestView[],
  entities: readonly Entity[],
  alpha: number,
): void {
  for (const quest of quests) {
    if (
      quest.steps[quest.progress - 2]?.bedUse?.action !== "load" &&
      questStepNow(quest)?.bedUse?.action !== "tip"
    )
      continue;
    const id = questStepNow(quest)?.delivery?.vehicle.id;
    const truck = id === undefined ? undefined : entities.find((e) => e.id === id);
    if (!truck || !hasDumpBed(truck)) continue;
    const { wx, wy } = interpolatePosition(truck.position, truck.prevPosition, alpha);
    const nose = vehicleNoseHeading(truck);
    const tilt = truck.vehicleBedTilt ?? 0;
    const { x, z } = pitchAbout(DUMP_BED.center.x, DUMP_BED.floorZ + 14, DUMP_BED.hinge, tilt);
    const at = projectWorld(
      view,
      wx + x * Math.cos(nose),
      wy + x * Math.sin(nose),
      (interpolateWz(truck, alpha) ?? 0) + z,
    );
    drawQuestItem(ctx, "dirt-pile", at.sx, at.sy, 28 * PIXEL_SCALE * view.zoom);
  }
}
