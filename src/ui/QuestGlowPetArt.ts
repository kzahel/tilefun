import type { Shapes } from "./QuestItemArt.js";

type Ctx = CanvasRenderingContext2D;

function face(to: Shapes, cat: boolean) {
  const fur = cat ? "#e99e5d" : "#cf986f";
  to.oval(0, 0.25, 0.27, 0.25, fur);
  if (cat) {
    for (const side of [-1, 1])
      to.path(
        [
          [side * 0.32, -0.1],
          [side * 0.34, -0.47],
          [side * 0.06, -0.26],
        ],
        "#efb8a1",
      );
  }
  to.oval(0, -0.047, 0.32, 0.28, fur);
  if (!cat) for (const side of [-1, 1]) to.oval(side * 0.31, -0.1, 0.128, 0.24, "#804a3c");
  to.oval(0, 0.08, 0.17, 0.115, "#ffe3b1");
  for (const side of [-1, 1]) to.oval(side * 0.13, -0.075, 0.026, 0.039, "#382521");
  to.oval(0, 0.036, 0.044, 0.023, "#5c3633");
}

function petIcon(ctx: Ctx, to: Shapes, cat: boolean) {
  face(to, cat);
  to.rect(-0.233, 0.217, 0.466, 0.095, "#cb7534", 0.042);
  halo(ctx, 0, 0.3, 0.31);
  to.oval(0, 0.326, 0.088, 0.081, "#fff39f");
}

export const GLOW_PET_ART = {
  "glow-dog": (ctx: Ctx, to: Shapes) => petIcon(ctx, to, false),
  "glow-cat": (ctx: Ctx, to: Shapes) => petIcon(ctx, to, true),
};

function halo(ctx: Ctx, x: number, y: number, radius: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, "#ffdf7cc4");
  light.addColorStop(0.42, "#ffb83c67");
  light.addColorStop(1, "#ffb83c00");
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
