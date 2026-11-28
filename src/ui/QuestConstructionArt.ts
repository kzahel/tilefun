import type { Shapes } from "./QuestItemArt.js";

function dirt(to: Shapes, scale = 1, dx = 0, dy = 0) {
  const points = [
    [-0.47, 0.36],
    [-0.33, 0.16],
    [-0.19, 0.11],
    [-0.07, -0.11],
    [0.11, -0.15],
    [0.25, 0.07],
    [0.34, 0.13],
    [0.46, 0.36],
  ] as const;
  to.path(
    points.map(([x, y]) => [dx + x * scale, dy + y * scale]),
    "#b47a49",
  );
  to.oval(dx - 0.09 * scale, dy + 0.2 * scale, 0.06 * scale, 0.03 * scale, "#dfaf76");
  to.oval(dx + 0.15 * scale, dy + 0.1 * scale, 0.045 * scale, 0.028 * scale, "#dfaf76");
}

function dumpTruck(to: Shapes, loaded: boolean) {
  if (loaded) dirt(to, 0.65, -0.15, -0.31);
  to.rect(-0.45, 0.04, 0.89, 0.2, "#574838", 0.025);
  to.rect(0.19, -0.25, 0.25, 0.38, "#f7b835", 0.05);
  to.rect(0.25, -0.17, 0.15, 0.14, "#587b8c");
  to.path(
    [
      [-0.47, -0.19],
      [0.13, -0.19],
      [0.05, 0.11],
      [-0.37, 0.11],
    ],
    "#e6a12d",
  );
  for (const x of [-0.3, -0.12, 0.31]) to.oval(x, 0.24, 0.095, 0.095, "#343234");
}

export const CONSTRUCTION_ART = {
  "dump-truck"(_ctx, to) {
    dumpTruck(to, false);
  },
  "dirt-load"(_ctx, to) {
    dumpTruck(to, true);
  },
  "dirt-pile"(_ctx, to) {
    dirt(to);
  },
  "dirt-hole"(_ctx, to) {
    to.oval(0, 0.38, 0.48, 0.19, "#c9915c");
    to.oval(0, 0.38, 0.38, 0.13, "#563725");
    to.oval(0, 0.42, 0.25, 0.057, "#7c4d33");
  },
  "filled-hole"(ctx) {
    ctx.fillStyle = "#b68b61";
    ctx.beginPath();
    ctx.ellipse(0, 0.38, 0.48, 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a47b56";
    for (const [x, y] of [
      [-0.31, 0.36],
      [-0.06, 0.31],
      [0.19, 0.4],
      [-0.17, 0.46],
    ] as const)
      ctx.fillRect(x, y, 0.11, 0.017);
  },
} satisfies Record<string, (ctx: CanvasRenderingContext2D, shapes: Shapes) => void>;
