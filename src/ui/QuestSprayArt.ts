import type { Shapes } from "./QuestItemArt.js";

type Context = CanvasRenderingContext2D;

function bin(to: Shapes) {
  to.path(
    [
      [-0.35, -0.15],
      [0.35, -0.15],
      [0.25, 0.45],
      [-0.25, 0.45],
    ],
    "#47737b",
  );
  for (const x of [-0.13, 0.11]) to.rect(x, -0.04, 0.04, 0.34, "#7bb4b1", 0.02);
  to.rect(-0.39, -0.22, 0.78, 0.12, "#659b9c", 0.04);
}

export const SPRAY_ART = {
  "fire-engine"(_ctx: Context, to: Shapes) {
    to.rect(-0.49, -0.12, 0.98, 0.45, "#d93f37", 0.05);
    to.rect(0.16, -0.24, 0.25, 0.17, "#acdaed", 0.03);
    to.rect(0.18, -0.36, 0.13, 0.09, "#ff6b61", 0.02);
    to.rect(-0.45, -0.26, 0.56, 0.12, "#f4e8c5", 0.02);
    for (const x of [-0.34, -0.16, 0.02]) to.rect(x, -0.25, 0.025, 0.1, "#b8a887");
    for (const x of [-0.31, 0.29]) to.oval(x, 0.32, 0.11, 0.11, "#302d35");
  },
  "smoking-bin"(ctx: Context, to: Shapes, time = 0) {
    for (let i = 2; i >= 0; i--) {
      const age = (time * 0.65 + i / 3) % 1;
      ctx.save();
      ctx.globalAlpha = 0.8 * (1 - age);
      to.oval(
        Math.sin(time * 2 + i) * age * 0.24,
        -0.25 - age * 0.86,
        0.13 + age * 0.17,
        0.09 + age * 0.13,
        "#a3a2af",
      );
      ctx.restore();
    }
    bin(to);
  },
  "cooled-bin"(_ctx: Context, to: Shapes) {
    bin(to);
    to.oval(0, 0.02, 0.09, 0.11, "#83d9ed");
  },
};
