import type { Shapes } from "./QuestItemArt.js";

type Ctx = CanvasRenderingContext2D;

export function drawFlame(to: Shapes, y: number) {
  to.path(
    [
      [0.04, y - 0.22],
      [0.13, y - 0.02],
      [0.1, y + 0.08],
      [0, y + 0.12],
      [-0.11, y + 0.05],
      [-0.1, y - 0.06],
    ],
    "#fff0ad",
  );
}

function fireCircle(to: Shapes) {
  to.oval(0, 0.25, 0.45, 0.17, "#544638");
  for (const side of [-1, 1]) {
    to.oval(side * 0.23, 0.12, 0.15, 0.08, "#888982");
    to.oval(side * 0.39, 0.25, 0.1, 0.09, "#9a9a90");
    to.oval(side * 0.23, 0.36, 0.16, 0.08, "#b8b6a8");
  }
  to.oval(0, 0.4, 0.14, 0.075, "#9a9a90");
}

function litFireCircle(to: Shapes, time: number) {
  fireCircle(to);
  to.oval(0, 0.22, 0.23, 0.09, "#b46c32");
  const sway = 0.04 * Math.sin(time * 9);
  to.path(
    [
      [-0.14, 0.25],
      [-0.27, 0.09],
      [-0.23, -0.15],
      [-0.13, -0.06],
      [-0.1 + sway, -0.33],
      [0.05 + sway, -0.49],
      [0.1, -0.17],
      [0.24 + sway, -0.22],
      [0.27, 0.06],
      [0.13, 0.25],
    ],
    "#fa7135",
  );
  drawFlame(to, 0.1);
}

function cocoa(ctx: Ctx, to: Shapes, color: string, time: number) {
  to.oval(0.28, 0.15, 0.19, 0.17, color);
  to.oval(0.28, 0.15, 0.076, 0.078, "#261d22");
  to.rect(-0.38, -0.03, 0.66, 0.47, color, 0.12);
  to.oval(-0.05, -0.035, 0.32, 0.118, "#603523");
  to.rect(-0.16, -0.093, 0.14, 0.09, "#fff2d7", 0.025);
  ctx.save();
  ctx.strokeStyle = "#fff1db";
  ctx.globalAlpha *= 0.75;
  ctx.lineWidth = 0.065;
  ctx.lineCap = "round";
  const sway = Math.sin(time * 4) * 0.045;
  for (const x of [-0.18, 0.08]) {
    ctx.beginPath();
    ctx.moveTo(x, -0.23);
    ctx.bezierCurveTo(x - 0.11, -0.31, x + 0.15 + sway, -0.38, x + sway, -0.48);
    ctx.stroke();
  }
  ctx.restore();
}

export const CAMPFIRE_ART = {
  firewood(ctx: Ctx, to: Shapes) {
    ctx.rotate(-0.35);
    to.rect(-0.28, -0.18, 0.66, 0.15, "#b87942", 0.06);
    ctx.rotate(0.65);
    to.rect(-0.43, -0.02, 0.85, 0.17, "#92542e", 0.07);
    to.oval(-0.39, 0.065, 0.06, 0.08, "#deb17b");
  },
  "fire-circle"(_ctx: Ctx, to: Shapes) {
    fireCircle(to);
  },
  "firewood-bundle"(ctx: Ctx, to: Shapes) {
    ctx.rotate(-0.26);
    for (const [x, y, bark] of [
      [-0.47, 0.01, "#93532d"],
      [-0.24, 0.14, "#ab6839"],
      [-0.4, -0.19, "#bf7841"],
    ] as const) {
      to.rect(x, y, 0.72, 0.2, bark, 0.08);
      to.oval(x + 0.68, y + 0.1, 0.08, 0.1, "#eab981");
    }
    to.rect(-0.14, -0.21, 0.11, 0.55, "#e7cf84", 0.035);
  },
  "hot-cocoa"(ctx: Ctx, to: Shapes, time = 0) {
    cocoa(ctx, to, "#e96254", time);
  },
  "lit-fire-circle"(_ctx: Ctx, to: Shapes, time = 0) {
    litFireCircle(to, time);
  },
  "lit-midnight-fire-circle"(ctx: Ctx, to: Shapes, time = 0) {
    litFireCircle(to, time);
    for (const [x, color] of [
      [-0.53, "#e96254"],
      [0.52, "#70bbcf"],
    ] as const) {
      ctx.save();
      ctx.translate(x, 0.38);
      ctx.scale(0.38, 0.38);
      cocoa(ctx, to, color, time);
      ctx.restore();
    }
  },
};
