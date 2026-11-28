import { PIXEL_SCALE } from "../config/constants.js";
import { type QuestView, questDone, questStepNow } from "../quests/Quest.js";
import { nextQuestGate, type QuestGate, type QuestGateRun } from "../quests/QuestGates.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { drawQuestItem, GOLD, INK } from "./QuestItemArt.js";
import { drawJumpArch } from "./QuestJumpArt.js";
import { drawChecks } from "./QuestRacePictures.js";

type Ctx = CanvasRenderingContext2D;

function drawGate(ctx: Ctx, view: RenderView, gate: QuestGate, next: boolean, time: number) {
  const scale = PIXEL_SCALE * view.zoom;
  const half = gate.halfWidth * scale;
  const { sx, sy } = projectWorld(view, gate.at.wx, gate.at.wy);
  const margin = half + ((gate.minHeight ?? 0) + 42) * scale;
  if (
    sx < -margin ||
    sx > view.viewportWidth + margin ||
    sy < -margin ||
    sy > view.viewportHeight + margin
  )
    return;
  const [fx, fy] = gate.forward;
  const tx = -fy;
  const ty = fx;
  const depth = 10 * scale;
  const pulse = 0.78 + 0.22 * Math.sin(time * 5);
  ctx.save();
  ctx.globalAlpha = next ? 1 : 0.3;
  ctx.translate(sx, sy);
  if (gate.airborne) {
    drawJumpArch(ctx, gate, scale);
    if (next) drawDirection(ctx, fx, fy, scale);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.rotate(Math.atan2(ty, tx));
  ctx.fillStyle = next ? GOLD : INK;
  ctx.globalAlpha *= next ? pulse : 1;
  ctx.fillRect(-half - 2 * scale, -depth / 2 - 2 * scale, 2 * half + 4 * scale, depth + 4 * scale);
  ctx.globalAlpha = next ? 1 : 0.3;
  ctx.translate(-half, -depth / 2);
  drawChecks(ctx, 2 * half, depth, Math.ceil(gate.halfWidth / 4));
  ctx.restore();
  if (next) drawDirection(ctx, fx, fy, scale);
  for (const side of [-1, 1]) {
    const x = side * tx * half;
    const y = side * ty * half;
    drawQuestItem(ctx, "race-flag", x, y - 12 * scale, 24 * scale);
  }
  ctx.restore();
}

function drawDirection(ctx: Ctx, fx: number, fy: number, scale: number) {
  ctx.save();
  ctx.rotate(Math.atan2(fy, fx));
  ctx.beginPath();
  ctx.moveTo(-28 * scale, -10 * scale);
  ctx.lineTo(-18 * scale, 0);
  ctx.lineTo(-28 * scale, 10 * scale);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3 * scale;
  ctx.stroke();
  ctx.restore();
}

function drawRun(ctx: Ctx, view: RenderView, run: QuestGateRun, quest: QuestView, time: number) {
  const next = nextQuestGate(run, quest.got);
  for (const [i, gate] of run.gates.entries())
    if (i !== next || !quest.gateInFlight) drawGate(ctx, view, gate, i === next, time);
}

/** Draw the full crossing lines and the saved finish flag with the top-down overlays. */
export function drawQuestGates(
  ctx: Ctx,
  view: RenderView,
  quests: readonly QuestView[],
  time: number,
  celebrated?: string,
): void {
  const scale = PIXEL_SCALE * view.zoom;
  for (const quest of quests) {
    const now = questStepNow(quest);
    if (now?.gateRun) drawRun(ctx, view, now.gateRun, quest, time);
    for (const [i, step] of quest.steps.entries()) {
      if (!step.gateRun || !step.result || quest.progress <= i + 1) continue;
      const { wx, wy } = step.result.at ?? step.at;
      const { sx, sy } = projectWorld(view, wx, wy);
      const size = step.result.size * scale;
      if (
        sx < -size ||
        sx > view.viewportWidth + size ||
        sy < -size ||
        sy > view.viewportHeight + size
      )
        continue;
      const waving = questDone(quest) && quest.id === celebrated;
      drawQuestItem(ctx, step.result.item, sx, sy - size * 0.48, size, false, waving ? time : 0);
    }
  }
}
