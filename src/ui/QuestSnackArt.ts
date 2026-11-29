import type { Shapes } from "./QuestItemArt.js";

type Ctx = CanvasRenderingContext2D;

function treats(to: Shapes, x: number, y: number) {
  to.oval(x - 0.18, y, 0.09, 0.08, "#d33d64");
  to.oval(x + 0.16, y - 0.02, 0.075, 0.075, "#6862bc");
  to.oval(x + 0.015, y - 0.085, 0.085, 0.1, "#dc9852");
  to.oval(x + 0.015, y - 0.145, 0.1, 0.045, "#926042");
  to.oval(x - 0.065, y + 0.04, 0.07, 0.07, "#f16561");
  to.oval(x + 0.075, y + 0.05, 0.065, 0.06, "#853e92");
}

function snackBowl(ctx: Ctx, to: Shapes) {
  const glow = ctx.createRadialGradient(0.34, 0.08, 0.035, 0.34, 0.08, 0.47);
  glow.addColorStop(0, "#ffdc75b0");
  glow.addColorStop(1, "#ffb63b00");
  ctx.fillStyle = glow;
  ctx.fillRect(-0.13, -0.39, 0.94, 0.94);
  to.oval(-0.12, 0.23, 0.36, 0.17, "#9e542c");
  to.oval(-0.12, 0.13, 0.38, 0.14, "#e6a75e");
  to.oval(-0.12, 0.13, 0.31, 0.09, "#6d412e");
  treats(to, -0.12, 0.095);
  to.rect(0.3, 0.25, 0.19, 0.12, "#a66f51", 0.035);
  to.oval(0.395, 0.25, 0.095, 0.045, "#fff1be");
  to.path(
    [
      [0.394, 0.055],
      [0.455, 0.162],
      [0.428, 0.224],
      [0.37, 0.224],
      [0.344, 0.173],
    ],
    "#ffcc54",
  );
  ctx.fillStyle = "#fff5c8";
  ctx.fillRect(0.384, 0.165, 0.032, 0.046);
}

export const SNACK_ART = {
  "snack-basket"(ctx: Ctx, to: Shapes) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -0.04, 0.27, 0.37, 0, Math.PI, 2 * Math.PI);
    ctx.lineWidth += 0.08;
    ctx.stroke();
    ctx.lineWidth = 0.075;
    ctx.strokeStyle = "#cf9353";
    ctx.stroke();
    ctx.restore();
    to.path(
      [
        [-0.46, 0],
        [0.46, 0],
        [0.33, 0.43],
        [-0.33, 0.43],
      ],
      "#b97843",
    );
    ctx.fillStyle = "#e1a768";
    for (const y of [0.15, 0.29])
      for (const x of [-0.29, -0.1, 0.09, 0.28])
        ctx.fillRect(x + (y > 0.2 ? -0.04 : 0), y, 0.12, 0.063);
    to.oval(0, -0.02, 0.45, 0.135, "#dc9e59");
    treats(to, 0, -0.05);
  },
  "snack-spot"(_ctx: Ctx, to: Shapes) {
    to.oval(0, 0.24, 0.45, 0.16, "#875a42");
    to.oval(0, 0.21, 0.35, 0.095, "#c39965");
    to.oval(0, 0.21, 0.23, 0.055, "#a17452");
  },
  "lit-snack-bowl": snackBowl,
};
