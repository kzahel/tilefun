import { PIXEL_SCALE } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import { type QuestView, questStepNow } from "../quests/Quest.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import type { Shapes } from "./QuestItemArt.js";

type Ctx = CanvasRenderingContext2D;

export const OWL_ART = {
  owl(_ctx: Ctx, to: Shapes) {
    to.oval(0, 0.025, 0.46, 0.41, "#8f512e");
    to.oval(0, 0.105, 0.33, 0.27, "#d7a873");
    for (const side of [-1, 1]) {
      to.oval(side * 0.2, -0.025, 0.205, 0.24, "#ffe2ac");
      to.oval(side * 0.175, -0.03, 0.105, 0.127, "#39201a");
      to.oval(side * 0.175 - 0.028, -0.07, 0.028, 0.036, "#fff4cf");
    }
    to.path(
      [
        [-0.08, 0.13],
        [0.08, 0.13],
        [0, 0.245],
      ],
      "#f7b34f",
    );
  },
  birdwatcher(_ctx: Ctx, to: Shapes) {
    to.rect(-0.36, 0.19, 0.72, 0.27, "#708473", 0.12);
    to.oval(0, -0.07, 0.27, 0.29, "#e3a36e");
    to.oval(0.08, 0.065, 0.045, 0.025, "#8f4836");
    for (const side of [-1, 1]) {
      to.oval(side * 0.11, -0.044, 0.071, 0.071, "#27393a");
      to.oval(side * 0.11 - 0.02, -0.068, 0.021, 0.021, "#bce2cf");
    }
    to.rect(-0.242, -0.4, 0.484, 0.23, "#819a77", 0.085);
    to.oval(0, -0.185, 0.39, 0.072, "#586f59");
  },
  "owl-watch-lamp"(ctx: Ctx, to: Shapes) {
    const glow = ctx.createRadialGradient(0.09, -0.13, 0.065, 0.09, -0.13, 0.62);
    glow.addColorStop(0, "#ffe095aa");
    glow.addColorStop(1, "#ffb44900");
    ctx.fillStyle = glow;
    ctx.fillRect(-0.53, -0.75, 1.24, 1.24);
    to.oval(-0.1, 0.41, 0.29, 0.075, "#78502f");
    to.rect(-0.26, -0.5, 0.115, 0.91, "#a16d42", 0.03);
    to.rect(-0.26, -0.46, 0.52, 0.105, "#bc8854", 0.03);
    to.rect(0.054, -0.37, 0.093, 0.12, "#b87c38", 0.02);
    to.rect(-0.06, -0.255, 0.32, 0.36, "#ffc76b", 0.045);
    to.oval(0.1, -0.076, 0.081, 0.119, "#fff0a2");
    to.path(
      [
        [-0.105, -0.24],
        [0.1, -0.345],
        [0.3, -0.24],
      ],
      "#cd9150",
    );
    to.rect(-0.09, 0.081, 0.37, 0.085, "#a36632", 0.035);
  },
};

/** Expanding rings point out the crown even with the volume down. */
export function drawOwlRipples(
  ctx: Ctx,
  view: RenderView,
  quests: readonly QuestView[],
  entities: readonly Entity[],
  seconds: number,
  alpha: number,
): void {
  const scale = PIXEL_SCALE * view.zoom;
  ctx.save();
  for (const quest of quests) {
    if (questStepNow(quest)?.do !== "spot" || !quest.pet) continue;
    const owl = entities.find(({ id }) => id === quest.pet?.id);
    const { wx, wy } = owl
      ? interpolatePosition(owl.position, owl.prevPosition, alpha)
      : quest.pet.at;
    const { sx, sy } = projectWorld(view, wx, wy, owl ? (interpolateWz(owl, alpha) ?? 0) + 8 : 0);
    const margin = 38 * scale;
    if (
      sx < -margin ||
      sx > view.viewportWidth + margin ||
      sy < -margin ||
      sy > view.viewportHeight + margin
    )
      continue;
    for (const offset of [0, 0.45]) {
      const age = ((seconds + offset) % 2.6) / 1.65;
      if (age > 1) continue;
      const radius = (9 + 27 * age) * scale;
      ctx.beginPath();
      ctx.ellipse(sx, sy, radius, radius * 0.65, 0, 0, Math.PI * 2);
      ctx.globalAlpha = Math.sin(age * Math.PI) * 0.65;
      ctx.lineWidth = Math.max(1.5, scale * 1.15);
      ctx.strokeStyle = "#fff0b4";
      ctx.stroke();
    }
  }
  ctx.restore();
}
