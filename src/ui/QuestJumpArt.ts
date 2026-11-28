import type { QuestGate } from "../quests/QuestGates.js";
import type { Shapes } from "./QuestItemArt.js";

const GOLD = "#ffc84d";
const HIGHLIGHT = "#fff1a3";
const SHADE = "#965922";

function arch(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  lift: number,
  bow: number,
  weight: number,
): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-tx, -ty);
  ctx.lineTo(-tx, -ty - lift);
  ctx.quadraticCurveTo(-bow, -lift * 1.3, tx, ty - lift);
  ctx.lineTo(tx, ty);
  ctx.strokeStyle = SHADE;
  ctx.lineWidth = weight * 1.4;
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = weight;
  ctx.stroke();
  ctx.strokeStyle = HIGHLIGHT;
  ctx.lineWidth = weight * 0.27;
  ctx.stroke();
}

/** Draw both verge posts and the raised arch between them in the world overlay. */
export function drawJumpArch(ctx: CanvasRenderingContext2D, gate: QuestGate, scale: number) {
  const half = gate.halfWidth * scale;
  const [fx, fy] = gate.forward;
  // Fit the marker between the verge and the top of the default driving view.
  arch(ctx, -fy * half, fx * half, 62 * scale, 42 * scale, 5 * scale);
}

export const JUMP_PICTURES = {
  "jump-gate"(ctx: CanvasRenderingContext2D) {
    arch(ctx, 0.39, 0, 0.52, 0, 0.11);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(-0.26, 0.29);
    ctx.quadraticCurveTo(-0.08, -0.13, 0.19, -0.25);
    ctx.lineTo(0.15, -0.08);
    ctx.lineTo(0.27, -0.28);
    ctx.lineTo(0.04, -0.34);
    ctx.lineTo(0.12, -0.25);
    ctx.quadraticCurveTo(-0.15, -0.15, -0.26, 0.29);
    ctx.fill();
  },
  "jump-star"(ctx: CanvasRenderingContext2D, to: Shapes, time = 0) {
    to.oval(-0.2, 0.43, 0.24, 0.07, SHADE);
    to.rect(-0.23, -0.41, 0.065, 0.84, GOLD, 0.02);
    to.rect(-0.17, -0.42, 0.58, 0.49, "#ba5134", 0.04);
    ctx.save();
    ctx.translate(0.12, -0.17);
    ctx.rotate(Math.sin(time * 10) * 0.14);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const radius = i % 2 === 0 ? 0.2 : 0.09;
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = HIGHLIGHT;
    ctx.fill();
    ctx.restore();
  },
};
