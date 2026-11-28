import type { Shapes } from "./QuestItemArt.js";

export const SCHOOL_ART = {
  "school-bus"(_ctx, to) {
    to.rect(-0.46, -0.24, 0.9, 0.49, "#ffc637", 0.08);
    to.rect(-0.43, 0.07, 0.85, 0.045, "#634630");
    for (const x of [-0.37, -0.18, 0.01, 0.2]) to.rect(x, -0.17, 0.15, 0.15, "#b0ddea", 0.015);
    for (const x of [-0.27, 0.28]) to.oval(x, 0.24, 0.1, 0.1, "#3c3434");
  },
  "school-child"(_ctx, to) {
    to.oval(0, 0.24, 0.27, 0.16, "#5796b3");
    to.oval(0, -0.04, 0.23, 0.25, "#efb586");
    to.oval(0, -0.21, 0.25, 0.13, "#69412e");
    for (const x of [-0.075, 0.075]) to.oval(x, -0.045, 0.012, 0.02, "#302419");
    to.oval(0, 0.075, 0.045, 0.02, "#ab5750");
  },
  school(_ctx, to) {
    to.rect(-0.38, -0.04, 0.76, 0.37, "#de8760");
    to.rect(-0.15, -0.31, 0.3, 0.64, "#efa477");
    to.path(
      [
        [0, -0.48],
        [-0.19, -0.31],
        [0.19, -0.31],
      ],
      "#9d4a36",
    );
    to.oval(0, -0.17, 0.09, 0.09, "#fff2cc");
    to.rect(-0.07, 0.11, 0.14, 0.22, "#775235", 0.04);
    for (const x of [-0.31, 0.2]) to.rect(x, 0.08, 0.11, 0.11, "#b0ddea");
  },
} satisfies Record<string, (ctx: CanvasRenderingContext2D, shapes: Shapes) => void>;
