import type { Shapes } from "./QuestItemArt.js";

function crescent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  ctx.beginPath();
  ctx.moveTo(0.23, -0.97);
  ctx.bezierCurveTo(-0.72, -1.22, -1.27, -0.26, -0.91, 0.45);
  ctx.bezierCurveTo(-0.55, 1.18, 0.61, 1.24, 0.97, 0.26);
  ctx.bezierCurveTo(0.22, 0.65, -0.46, -0.02, 0.23, -0.97);
  ctx.closePath();
  ctx.restore();
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

export const BEDTIME_ART = {
  "bedtime-book"(ctx: CanvasRenderingContext2D, to: Shapes) {
    to.rect(-0.41, -0.45, 0.82, 0.94, "#fff0c8", 0.08);
    to.rect(-0.42, -0.49, 0.84, 0.84, "#253771", 0.08);
    to.rect(-0.42, -0.49, 0.13, 0.91, "#4e69b1", 0.03);
    crescent(ctx, 0.035, -0.075, 0.23, "#ffd563");
    ctx.fillStyle = "#fff0ad";
    ctx.fillRect(0.19, -0.32, 0.065, 0.065);
    ctx.fillRect(0.26, -0.16, 0.05, 0.05);
  },
  "warm-milk"(ctx: CanvasRenderingContext2D, to: Shapes) {
    ctx.save();
    ctx.strokeStyle = "#fff0d6";
    ctx.beginPath();
    for (const x of [-0.22, 0.02]) {
      ctx.moveTo(x, -0.24);
      ctx.bezierCurveTo(x + 0.15, -0.32, x - 0.12, -0.39, x + 0.025, -0.49);
    }
    ctx.stroke();
    ctx.restore();
    to.oval(0.29, 0.15, 0.18, 0.19, "#edc294");
    to.oval(0.29, 0.15, 0.085, 0.095, "#81584a");
    to.rect(-0.43, -0.11, 0.75, 0.57, "#edc294", 0.12);
    to.oval(-0.055, -0.1, 0.375, 0.13, "#fff8e2");
    ctx.fillStyle = "#ffe4bc";
    ctx.fillRect(-0.32, 0.075, 0.1, 0.21);
  },
  nightlight(ctx: CanvasRenderingContext2D, to: Shapes) {
    const glow = ctx.createRadialGradient(0, -0.12, 0.12, 0, -0.12, 0.68);
    glow.addColorStop(0, "#ffc75a90");
    glow.addColorStop(1, "#ffb43b00");
    ctx.fillStyle = glow;
    ctx.fillRect(-0.68, -0.8, 1.36, 1.36);
    to.rect(-0.34, 0.32, 0.68, 0.16, "#ba7453", 0.06);
    to.rect(-0.09, 0.15, 0.18, 0.18, "#e4a45c", 0.03);
    crescent(ctx, 0, -0.12, 0.35, "#ffe38a");
    ctx.fillStyle = "#fff4c5";
    ctx.fillRect(0.18, -0.37, 0.075, 0.075);
  },
};
