import type { Shapes } from "./QuestItemArt.js";

export function drawHen(ctx: CanvasRenderingContext2D, to: Shapes) {
  to.path(
    [
      [-0.2, 0.13],
      [-0.51, -0.25],
      [-0.2, -0.11],
    ],
    "#be7942",
  );
  to.rect(-0.14, 0.18, 0.075, 0.2, "#ffad44", 0.03);
  to.rect(0.08, 0.18, 0.075, 0.2, "#ffad44", 0.03);
  to.oval(-0.09, 0.07, 0.33, 0.24, "#edbb77");
  to.oval(-0.17, 0.06, 0.17, 0.12, "#d39054");
  to.oval(0.23, -0.34, 0.1, 0.09, "#ef5b56");
  to.path(
    [
      [0.32, -0.24],
      [0.52, -0.16],
      [0.32, -0.09],
    ],
    "#ffad44",
  );
  to.oval(0.23, -0.17, 0.17, 0.17, "#ffdc9d");
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillRect(0.28, -0.22, 0.06, 0.06);
}
export function drawHenPen(_ctx: CanvasRenderingContext2D, to: Shapes) {
  to.rect(-0.46, -0.18, 0.92, 0.12, "#e0a26b");
  to.rect(-0.46, 0.09, 0.92, 0.12, "#e0a26b");
  for (const x of [-0.42, -0.07, 0.28]) to.rect(x, -0.34, 0.14, 0.68, "#bc7c48", 0.03);
}
