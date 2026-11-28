import type { Shapes } from "./QuestItemArt.js";

type Ctx = CanvasRenderingContext2D;

/** The same three silhouettes are used in the beds, on the chip and in the pot. */
function gardenFlower(ctx: Ctx, to: Shapes, form: "tulip" | "daisy" | "bell", potted = false) {
  ctx.save();
  if (potted) {
    ctx.translate(0, -0.13);
    ctx.scale(0.8, 0.8);
  }
  to.rect(-0.038, -0.18, 0.076, 0.64, "#4b9853", 0.03);
  to.path(
    [
      [0, 0.34],
      [-0.25, 0.24],
      [-0.31, 0.1],
      [-0.12, 0.15],
      [0, 0.29],
      [0.12, 0.18],
      [0.27, 0.14],
      [0.2, 0.28],
    ],
    "#81bc55",
  );
  if (form === "tulip")
    to.path(
      [
        [-0.3, -0.43],
        [-0.12, -0.33],
        [0, -0.46],
        [0.12, -0.33],
        [0.3, -0.43],
        [0.25, -0.18],
        [0.15, -0.08],
        [0, -0.04],
        [-0.15, -0.08],
        [-0.25, -0.18],
      ],
      "#f36a62",
    );
  else if (form === "daisy") {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      to.oval(Math.cos(angle) * 0.2, -0.23 + Math.sin(angle) * 0.15, 0.105, 0.093, "#ffe271");
    }
    to.oval(0, -0.23, 0.13, 0.12, "#a86524");
  } else {
    to.oval(0, -0.04, 0.1, 0.067, "#a8d7ff");
    to.path(
      [
        [-0.08, -0.45],
        [0.08, -0.45],
        [0.17, -0.39],
        [0.22, -0.24],
        [0.32, -0.12],
        [0.16, -0.09],
        [0, -0.12],
        [-0.16, -0.09],
        [-0.32, -0.12],
        [-0.22, -0.24],
        [-0.17, -0.39],
      ],
      "#6ba8ff",
    );
  }
  ctx.restore();
  if (potted) {
    to.path(
      [
        [-0.29, 0.19],
        [0.29, 0.19],
        [0.2, 0.44],
        [-0.2, 0.44],
      ],
      "#ba6c49",
    );
    to.rect(-0.32, 0.12, 0.64, 0.13, "#e49762", 0.04);
  }
}

export const GARDEN_FLOWER_ART = {
  "red-tulip"(ctx, to) {
    gardenFlower(ctx, to, "tulip");
  },
  "yellow-daisy"(ctx, to) {
    gardenFlower(ctx, to, "daisy");
  },
  "blue-bell"(ctx, to) {
    gardenFlower(ctx, to, "bell");
  },
  "potted-red-tulip"(ctx, to) {
    gardenFlower(ctx, to, "tulip", true);
  },
  "potted-yellow-daisy"(ctx, to) {
    gardenFlower(ctx, to, "daisy", true);
  },
  "potted-blue-bell"(ctx, to) {
    gardenFlower(ctx, to, "bell", true);
  },
} satisfies Record<string, (ctx: Ctx, to: Shapes) => void>;
