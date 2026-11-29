import type { Shapes } from "./QuestItemArt.js";

export const PORCH_ART = {
  "home-door"(_ctx: CanvasRenderingContext2D, to: Shapes) {
    to.rect(-0.39, -0.05, 0.78, 0.53, "#f4ce91");
    to.path(
      [
        [-0.52, -0.03],
        [0, -0.49],
        [0.52, -0.03],
      ],
      "#b75540",
    );
    to.rect(-0.14, 0.1, 0.28, 0.38, "#774a36", 0.03);
    to.rect(0.025, 0.26, 0.065, 0.06, "#ffda76");
  },
  "lit-porch-light"(ctx: CanvasRenderingContext2D, to: Shapes) {
    const glow = ctx.createRadialGradient(0.09, -0.19, 0.05, 0.09, -0.19, 0.6);
    glow.addColorStop(0, "#ffd379a0");
    glow.addColorStop(1, "#ffc25600");
    ctx.fillStyle = glow;
    ctx.fillRect(-0.51, -0.79, 1.2, 1.2);
    to.rect(-0.32, 0.36, 0.35, 0.12, "#5e4942", 0.025);
    to.rect(-0.2, -0.39, 0.11, 0.77, "#684f3e");
    to.rect(-0.19, -0.37, 0.29, 0.09, "#94734d");
    to.path(
      [
        [-0.13, -0.29],
        [0.31, -0.29],
        [0.24, 0.06],
        [-0.07, 0.06],
      ],
      "#ffbb57",
    );
    to.rect(0.035, -0.245, 0.115, 0.22, "#fff0aa", 0.02);
    to.path(
      [
        [-0.2, -0.28],
        [-0.025, -0.44],
        [0.22, -0.44],
        [0.37, -0.28],
      ],
      "#6e533a",
    );
    to.rect(-0.1, 0.04, 0.38, 0.085, "#896645", 0.025);
  },
};
