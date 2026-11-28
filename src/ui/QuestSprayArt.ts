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

/** A short blue jet from the actual truck, followed by white steam above the lid. */
export function drawQuestSpray(
  ctx: Context,
  x: number,
  y: number,
  origin: { x: number; y: number },
  age: number,
  scale: number,
): void {
  const targetY = y - 13 * scale;
  const controlX = (origin.x + x) / 2;
  const controlY = Math.min(origin.y, targetY) - 30 * scale;
  if (age < 0.65) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (0.65 - age) * 6, age * 18);
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.quadraticCurveTo(controlX, controlY, x, targetY);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#46abdc";
    ctx.lineWidth = 5 * scale;
    ctx.stroke();
    ctx.strokeStyle = "#d9faff";
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = Math.max(0, (1 - age) * Math.min(1, age * 7));
  ctx.fillStyle = "#fff9e9";
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(
      x + i * (2 + age * 10) * scale,
      targetY - (8 + age * 16 - Math.abs(i) * 2) * scale,
      (3 + age * 6) * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}
