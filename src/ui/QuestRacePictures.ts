import type { Shapes } from "./QuestItemArt.js";
import { JUMP_PICTURES } from "./QuestJumpArt.js";

const BLACK = "#20232a";
const WHITE = "#fff6df";

export function drawChecks(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  columns: number,
  offset = 0,
) {
  const w = width / columns;
  const h = height / 2;
  for (let col = 0; col < columns; col++)
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = (col + row + offset) % 2 ? BLACK : WHITE;
      ctx.fillRect(col * w, row * h, w, h);
    }
}

export const GATE_PICTURES = {
  ...JUMP_PICTURES,
  "race-gate"(ctx: CanvasRenderingContext2D, to: Shapes) {
    to.rect(-0.46, -0.32, 0.1, 0.77, "#eab44b", 0.02);
    to.rect(0.36, -0.32, 0.1, 0.77, "#eab44b", 0.02);
    to.rect(-0.48, -0.36, 0.96, 0.34, WHITE, 0.02);
    ctx.translate(-0.48, -0.36);
    drawChecks(ctx, 0.96, 0.34, 6);
  },
  "race-flag"(ctx: CanvasRenderingContext2D, to: Shapes, time = 0) {
    to.oval(-0.19, 0.4, 0.24, 0.07, "#d08c31");
    to.rect(-0.25, -0.46, 0.065, 0.84, "#eab44b", 0.02);
    ctx.translate(-0.19, -0.42);
    const width = 0.62;
    const height = 0.43;
    for (let col = 0; col < 5; col++) {
      ctx.save();
      ctx.translate((col * width) / 5, Math.sin(time * 12 - col * 0.7) * col * 0.019);
      drawChecks(ctx, width / 5, height, 1, col);
      ctx.restore();
    }
  },
};
