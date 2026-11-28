import type { QuestItem } from "../quests/Quest.js";
import { CONSTRUCTION_ART } from "./QuestConstructionArt.js";
import { DELIVERY_ART } from "./QuestDeliveryArt.js";
import { GARDEN_FLOWER_ART } from "./QuestFlowerArt.js";
import { drawHen, drawHenPen } from "./QuestHenArt.js";
import { RACE_PICTURES } from "./QuestRacePictures.js";
import { SPRAY_ART } from "./QuestSprayArt.js";
import { TOW_ART } from "./QuestTowArt.js";

/**
 * The pictures of the things quests are about, drawn as shapes rather than
 * taken from an emoji font, so every device shows the same picture.
 */

type Ctx = CanvasRenderingContext2D;

export const GOLD = "#ffd43b";
export const GREY = "#d9dfdb";
export const INK = "#1c1408";

/** Outlined shapes for the item pictures: each call strokes in ink, then fills. */
function shapes(ctx: Ctx) {
  const paint = (fill: string) => {
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  return {
    rect(x: number, y: number, width: number, height: number, fill: string, radius = 0) {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      paint(fill);
    },
    oval(x: number, y: number, rx: number, ry: number, fill: string) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      paint(fill);
    },
    path(points: readonly (readonly [number, number])[], fill: string) {
      ctx.beginPath();
      for (const [i, [x, y]] of points.entries()) i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      ctx.closePath();
      paint(fill);
    },
  };
}
export type Shapes = ReturnType<typeof shapes>;

/** The same brass lantern with dark glass or a flame lighting the glass. */
function lantern(ctx: Ctx, to: Shapes, lit: boolean) {
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0.08, 0.12, 0, 0.08, 0.66);
    glow.addColorStop(0, "#ffcf5880");
    glow.addColorStop(1, "#ffbb3300");
    ctx.fillStyle = glow;
    ctx.fillRect(-0.66, -0.58, 1.32, 1.32);
  }
  to.oval(0, -0.38, 0.11, 0.1, "#c99852");
  to.rect(-0.28, -0.24, 0.56, 0.61, lit ? "#efab4b" : "#596675", 0.04);
  if (lit) flame(to, 0.04);
  to.path(
    [
      [-0.35, -0.21],
      [-0.19, -0.34],
      [0.19, -0.34],
      [0.35, -0.21],
    ],
    "#c99852",
  );
  to.rect(-0.32, 0.35, 0.64, 0.12, "#c99852", 0.03);
}

function flame(to: Shapes, y: number) {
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

function digHole(to: Shapes) {
  to.oval(0, 0.37, 0.48, 0.13, "#d9ae70");
  to.oval(0, 0.34, 0.34, 0.07, "#815a3b");
}

/** Fluffy stuffing sticks out of the torn sleeve; the mended arm has a white wrap. */
function teddy(ctx: Ctx, to: Shapes, bandaged: boolean) {
  const fur = "#bc7746";
  to.oval(-0.29, 0.12, 0.16, 0.12, fur);
  if (bandaged) {
    to.oval(0.29, 0.12, 0.17, 0.12, fur);
    to.rect(0.24, 0.013, 0.14, 0.21, "#fff6e3", 0.02);
  } else {
    to.path(
      [
        [0.14, 0.04],
        [0.34, 0.02],
        [0.33, 0.09],
        [0.42, 0.13],
        [0.32, 0.17],
        [0.35, 0.24],
        [0.14, 0.21],
      ],
      "#fff6e3",
    );
  }
  to.oval(0, 0.22, 0.25, 0.23, fur);
  to.oval(-0.2, 0.42, 0.15, 0.105, fur);
  to.oval(0.2, 0.42, 0.15, 0.105, fur);
  to.oval(-0.24, -0.39, 0.13, 0.13, fur);
  to.oval(0.24, -0.39, 0.13, 0.13, fur);
  to.oval(0, -0.19, 0.325, 0.27, fur);
  ctx.fillStyle = "#efbd84";
  ctx.beginPath();
  ctx.ellipse(0, -0.08, 0.15, 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(-0.16, -0.25, 0.055, 0.07);
  ctx.fillRect(0.105, -0.25, 0.055, 0.07);
  ctx.fillRect(-0.055, -0.12, 0.11, 0.055);
}

/** Each item in a unit box (-0.5 to 0.5 each way), drawn large and plain. */
const ITEM_ART: Record<QuestItem, (ctx: Ctx, to: Shapes, time?: number) => void> = {
  hen: drawHen,
  "hen-pen": drawHenPen,
  ...DELIVERY_ART,
  ...SPRAY_ART,
  ...TOW_ART,
  ...RACE_PICTURES,
  ...CONSTRUCTION_ART,
  // A red box, a gold ribbon and a bow.
  present(ctx, to) {
    to.rect(-0.43, -0.2, 0.86, 0.66, "#e8404f");
    to.rect(-0.5, -0.42, 1, 0.24, "#ff6b6b");
    ctx.fillStyle = GOLD;
    ctx.fillRect(-0.09, -0.42, 0.18, 0.88);
    for (const side of [-1, 1]) to.oval(side * 0.17, -0.52, 0.17, 0.11, GOLD);
  },
  // Three blooms over a green paper cone.
  flowers(_ctx, to) {
    to.path(
      [
        [-0.3, -0.05],
        [0.3, -0.05],
        [0, 0.52],
      ],
      "#4caf6a",
    );
    for (const [x, y, fill] of [
      [-0.26, -0.2, "#ff7eb6"],
      [0.26, -0.2, "#ffd43b"],
      [0, -0.36, "#ff6b6b"],
    ] as const) {
      to.oval(x, y, 0.21, 0.21, fill);
      to.oval(x, y, 0.07, 0.07, "#fff6dc");
    }
  },
  // A white envelope with its flap and a red heart seal.
  letter(ctx, to) {
    to.rect(-0.5, -0.32, 1, 0.64, "#fff6dc", 0.04);
    ctx.beginPath();
    ctx.moveTo(-0.5, -0.3);
    ctx.lineTo(0, 0.08);
    ctx.lineTo(0.5, -0.3);
    ctx.stroke();
    to.oval(0, 0.08, 0.09, 0.09, "#e8404f");
  },
  letters(ctx, to) {
    to.rect(-0.48, -0.47, 0.81, 0.51, "#dddfd5", 0.04);
    to.rect(-0.41, -0.35, 0.81, 0.51, "#ecebdc", 0.04);
    ctx.translate(0.08, 0.11);
    ctx.scale(0.82, 0.82);
    ITEM_ART.letter(ctx, to);
  },
  "mailbox-flag"(_ctx, to) {
    to.rect(0.19, -0.43, 0.13, 0.9, "#c33339", 0.02);
    to.rect(0.19, -0.45, 0.53, 0.34, "#ff6557", 0.02);
  },
  // A round loaf with three cuts.
  bread(ctx, to) {
    to.rect(-0.5, -0.3, 1, 0.62, "#d9903d", 0.3);
    ctx.save();
    ctx.strokeStyle = "#fff0c2";
    ctx.lineCap = "round";
    for (const x of [-0.24, 0, 0.24]) {
      ctx.beginPath();
      ctx.moveTo(x - 0.06, -0.14);
      ctx.lineTo(x + 0.06, 0.1);
      ctx.stroke();
    }
    ctx.restore();
  },
  // A pink scoop on a cone.
  "ice-cream"(_ctx, to) {
    to.path(
      [
        [-0.24, -0.02],
        [0.24, -0.02],
        [0, 0.54],
      ],
      "#e0a458",
    );
    to.oval(0, -0.2, 0.3, 0.28, "#ff9ec4");
    to.oval(0.08, -0.46, 0.08, 0.08, "#e8404f");
  },
  // A white bottle with a red cross.
  medicine(ctx, to) {
    to.rect(-0.14, -0.52, 0.28, 0.18, "#4c8df6", 0.03);
    to.rect(-0.3, -0.36, 0.6, 0.86, "#fff6dc", 0.08);
    ctx.fillStyle = "#e8404f";
    ctx.fillRect(-0.06, -0.14, 0.12, 0.4);
    ctx.fillRect(-0.2, 0, 0.4, 0.12);
  },
  // A closed red book with its pages showing and a gold label.
  book(_ctx, to) {
    to.rect(-0.36, -0.4, 0.8, 0.9, "#fff6dc", 0.04);
    to.rect(-0.44, -0.5, 0.8, 0.9, "#e8404f", 0.04);
    to.rect(-0.26, -0.32, 0.44, 0.2, GOLD, 0.03);
  },
  // A firefighter's red helmet: a dome, a brim and a gold badge.
  hat(ctx, to) {
    ctx.beginPath();
    ctx.arc(0, 0.24, 0.5, Math.PI, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "#e8404f";
    ctx.fill();
    to.rect(-0.62, 0.22, 1.24, 0.2, "#c92f3e", 0.1);
    to.oval(0, -0.02, 0.14, 0.16, GOLD);
  },
  // A grey spanner on a slant, with an open jaw.
  wrench(ctx, to) {
    ctx.rotate(-Math.PI / 4);
    to.rect(-0.09, -0.2, 0.18, 0.72, "#aeb8c2", 0.06);
    to.oval(0, -0.3, 0.24, 0.24, "#aeb8c2");
    to.rect(-0.08, -0.6, 0.16, 0.3, "#14251e");
  },
  // A wooden ladder: two rails and five rungs, tall and narrow.
  ladder(_ctx, to) {
    for (const y of [-0.38, -0.19, 0, 0.19, 0.38]) to.rect(-0.2, y - 0.03, 0.4, 0.06, "#f0c070");
    for (const x of [-0.24, 0.16]) to.rect(x, -0.5, 0.08, 1, "#d9903d", 0.03);
  },
  // A red apple with a stalk and a leaf.
  apple(_ctx, to) {
    to.rect(-0.04, -0.5, 0.08, 0.22, "#7a4a21", 0.03);
    to.oval(0.16, -0.4, 0.15, 0.08, "#4caf6a");
    to.oval(0, 0.08, 0.42, 0.4, "#e8404f");
    to.oval(-0.16, -0.06, 0.09, 0.12, "#ff9aa5");
  },
  // An open hand: a palm, four fingers and a thumb.
  hand(_ctx, to) {
    for (const [x, top] of [
      [-0.27, -0.36],
      [-0.09, -0.5],
      [0.09, -0.46],
      [0.27, -0.3],
    ] as const)
      to.rect(x - 0.075, top, 0.15, 0.5, "#ffd9a8", 0.07);
    to.path(
      [
        [-0.3, 0.16],
        [-0.56, -0.06],
        [-0.46, -0.18],
        [-0.26, -0.02],
      ],
      "#ffd9a8",
    );
    to.rect(-0.36, -0.02, 0.72, 0.52, "#ffd9a8", 0.16);
  },
  // A blue can with a spout to the left, a rose on it and a handle behind.
  "watering-can"(ctx, to) {
    ctx.beginPath();
    ctx.arc(0.34, 0.08, 0.2, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    to.path(
      [
        [-0.1, 0.2],
        [-0.46, -0.3],
        [-0.36, -0.36],
        [-0.02, 0],
      ],
      "#4c8df6",
    );
    to.oval(-0.44, -0.36, 0.12, 0.07, "#aeb8c2");
    to.rect(-0.18, -0.2, 0.52, 0.64, "#4c8df6", 0.08);
    to.rect(-0.18, -0.28, 0.52, 0.12, "#7fb0ff", 0.05);
  },
  // A flower in bloom: a stem, two leaves and five petals round a gold middle.
  flower(_ctx, to) {
    to.rect(-0.04, -0.06, 0.08, 0.56, "#3d9257", 0.03);
    for (const side of [-1, 1]) to.oval(side * 0.15, 0.26, 0.14, 0.07, "#4caf6a");
    for (let i = 0; i < 5; i++) {
      const turn = (i / 5) * Math.PI * 2 - Math.PI / 2;
      to.oval(Math.cos(turn) * 0.2, -0.22 + Math.sin(turn) * 0.2, 0.15, 0.15, "#ff7eb6");
    }
    to.oval(0, -0.22, 0.12, 0.12, GOLD);
  },
  // A fallen branch on a slant, with a twig and two leaves.
  branch(ctx, to) {
    ctx.rotate(-0.3);
    to.rect(-0.1, -0.34, 0.1, 0.3, "#8a5a2b", 0.04);
    to.rect(-0.5, -0.08, 1, 0.2, "#a86f38", 0.08);
    to.oval(-0.08, -0.4, 0.14, 0.09, "#4caf6a");
    to.oval(0.36, -0.14, 0.14, 0.09, "#4caf6a");
    to.oval(-0.5, 0.02, 0.05, 0.1, "#e9c592");
  },
  firewood(ctx, to) {
    ctx.rotate(-0.35);
    to.rect(-0.28, -0.18, 0.66, 0.15, "#b87942", 0.06);
    ctx.rotate(0.65);
    to.rect(-0.43, -0.02, 0.85, 0.17, "#92542e", 0.07);
    to.oval(-0.39, 0.065, 0.06, 0.08, "#deb17b");
  },
  "fire-circle"(_ctx, to) {
    fireCircle(to);
  },
  "lit-fire-circle"(_ctx, to, time = 0) {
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
    flame(to, 0.1);
  },
  // Litter: a crushed can and a crumpled paper.
  litter(ctx, to) {
    to.path(
      [
        [-0.5, 0.36],
        [-0.42, -0.06],
        [-0.18, -0.22],
        [0.06, -0.04],
        [0.02, 0.36],
      ],
      "#fff6dc",
    );
    ctx.save();
    ctx.rotate(0.5);
    to.rect(0.06, -0.3, 0.34, 0.56, "#e8404f", 0.06);
    to.rect(0.06, -0.3, 0.34, 0.12, "#aeb8c2", 0.04);
    ctx.restore();
  },
  // A pink iced cake on a plate, with a cherry on top.
  cake(_ctx, to) {
    to.oval(0, 0.4, 0.5, 0.1, "#fff6dc");
    to.rect(-0.38, -0.12, 0.76, 0.5, "#f0c070", 0.06);
    to.rect(-0.4, -0.24, 0.8, 0.24, "#ff9ec4", 0.1);
    for (const x of [-0.24, 0, 0.24]) to.oval(x, 0.02, 0.07, 0.08, "#ff9ec4");
    to.oval(0, -0.36, 0.11, 0.11, "#e8404f");
  },
  // A smiling face with brown hair: somebody to fetch.
  friend(ctx, to) {
    to.oval(0, -0.1, 0.44, 0.42, "#7a4a21");
    to.oval(0, 0.04, 0.38, 0.4, "#ffd2a8");
    ctx.fillStyle = INK;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 0.15, 0, 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0.12, 0.17, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  },
  // A wicker basket with a handle and a checked cloth.
  picnic(ctx, to) {
    ctx.beginPath();
    ctx.arc(0, -0.08, 0.34, Math.PI, 0);
    ctx.stroke();
    to.rect(-0.44, -0.08, 0.88, 0.52, "#d9903d", 0.08);
    to.path(
      [
        [-0.46, -0.12],
        [0.46, -0.12],
        [0.3, 0.14],
        [0, 0.02],
        [-0.3, 0.14],
      ],
      "#e8404f",
    );
    to.oval(0, -0.02, 0.06, 0.06, "#fff6dc");
  },
  // A nursery sapling with a bare root ball and two broad leaves.
  sapling(ctx, to) {
    to.oval(0, 0.34, 0.23, 0.16, "#92603c");
    to.rect(-0.045, -0.27, 0.09, 0.59, "#8e5e36", 0.03);
    ctx.save();
    ctx.rotate(0.43);
    to.oval(-0.22, -0.13, 0.24, 0.115, "#469a58");
    ctx.restore();
    ctx.rotate(-0.56);
    to.oval(0.23, -0.28, 0.26, 0.13, "#83c55d");
  },
  // A young tree with a slim trunk and an upright crown.
  "young-tree"(_ctx, to) {
    to.oval(0, 0.46, 0.23, 0.06, "#726142");
    to.path(
      [
        [-0.072, 0.44],
        [-0.045, -0.1],
        [0.04, -0.1],
        [0.08, 0.44],
      ],
      "#a77543",
    );
    to.oval(0, -0.16, 0.33, 0.33, "#449459");
    to.oval(-0.1, -0.27, 0.19, 0.19, "#78c15e");
  },
  taper(_ctx, to) {
    to.rect(-0.11, -0.13, 0.22, 0.6, "#fff0d2", 0.04);
    flame(to, -0.27);
  },
  lantern(ctx, to) {
    lantern(ctx, to, false);
  },
  "lit-lantern"(ctx, to) {
    lantern(ctx, to, true);
  },
  "torn-teddy"(ctx, to) {
    teddy(ctx, to, false);
  },
  "bandaged-teddy"(ctx, to) {
    teddy(ctx, to, true);
  },
  clinic(ctx, to) {
    to.rect(-0.46, -0.39, 0.92, 0.8, "#fff6e3", 0.06);
    ctx.fillStyle = "#b51636";
    ctx.fillRect(-0.085, -0.27, 0.17, 0.56);
    ctx.fillRect(-0.28, -0.075, 0.56, 0.17);
  },
  suitcase(_ctx, to) {
    to.rect(-0.15, -0.4, 0.3, 0.23, "#d4a875", 0.05);
    to.rect(-0.44, -0.24, 0.88, 0.62, "#ad663b", 0.08);
    for (const x of [-0.29, 0.19]) to.rect(x, -0.24, 0.1, 0.62, "#e7b77d", 0.02);
    to.rect(0.03, 0.04, 0.23, 0.16, "#94dbdf", 0.03);
  },
  train(_ctx, to) {
    to.rect(-0.18, 0.23, 0.36, 0.2, "#666972", 0.04);
    to.rect(-0.36, -0.43, 0.72, 0.79, "#347fc0", 0.14);
    to.rect(-0.24, -0.28, 0.48, 0.29, "#c2edf5", 0.05);
    for (const x of [-0.2, 0.2]) to.oval(x, 0.16, 0.064, 0.064, "#ffe5a1");
  },
  ...GARDEN_FLOWER_ART,
  "beach-ball"(ctx, to) {
    to.oval(0, 0, 0.45, 0.45, "#fff6d9");
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 0.45, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-0.12, -0.16);
    ctx.bezierCurveTo(-0.35, -0.12, -0.46, 0.02, -0.49, 0.23);
    ctx.lineTo(-0.21, 0.49);
    ctx.bezierCurveTo(-0.28, 0.22, -0.22, -0.04, -0.12, -0.16);
    ctx.fillStyle = "#e54d51";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.12, -0.16);
    ctx.bezierCurveTo(0.1, -0.1, 0.26, 0.1, 0.28, 0.43);
    ctx.lineTo(0.52, 0.24);
    ctx.bezierCurveTo(0.42, -0.06, 0.14, -0.19, -0.12, -0.16);
    ctx.fillStyle = "#278dc9";
    ctx.fill();
    ctx.restore();
    to.oval(-0.12, -0.17, 0.095, 0.075, "#ffce44");
  },
  "treasure-map"(_ctx, to) {
    to.path(
      [
        [-0.45, -0.34],
        [-0.14, -0.42],
        [0.14, -0.31],
        [0.45, -0.39],
        [0.43, 0.34],
        [0.14, 0.42],
        [-0.14, 0.3],
        [-0.43, 0.39],
      ],
      "#ffe3a3",
    );
    to.oval(-0.28, -0.12, 0.045, 0.04, "#a37742");
    to.oval(-0.12, 0.05, 0.045, 0.04, "#a37742");
    to.oval(0.03, 0.15, 0.045, 0.04, "#a37742");
    to.oval(0.24, 0.05, 0.14, 0.13, "#cc5039");
  },
  "sand-x"(ctx) {
    ctx.beginPath();
    ctx.moveTo(-0.38, -0.28);
    ctx.lineTo(0.38, 0.28);
    ctx.moveTo(-0.38, 0.28);
    ctx.lineTo(0.38, -0.28);
    ctx.lineCap = "round";
    ctx.lineWidth = 0.23;
    ctx.stroke();
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = "#f06948";
    ctx.stroke();
  },
  "dug-shell"(_ctx, to) {
    digHole(to);
    for (const x of [-0.24, 0.24]) to.oval(x, -0.07, 0.16, 0.18, "#e58c8c");
    to.oval(0, -0.16, 0.21, 0.22, "#ffd3b6");
    to.path(
      [
        [-0.31, 0.02],
        [0.31, 0.02],
        [0.14, 0.29],
        [-0.14, 0.29],
      ],
      "#f7a999",
    );
  },
  "dug-bottle"(ctx, to) {
    digHole(to);
    ctx.rotate(0.3);
    to.rect(-0.11, -0.42, 0.22, 0.26, "#82d4b1", 0.03);
    to.rect(-0.22, -0.22, 0.44, 0.5, "#57b79d", 0.09);
    to.rect(-0.125, -0.48, 0.25, 0.12, "#be8650", 0.03);
    to.rect(-0.15, -0.08, 0.3, 0.16, "#f6e4bc", 0.02);
  },
  "dug-chest"(_ctx, to) {
    digHole(to);
    to.rect(-0.43, -0.46, 0.86, 0.4, "#ad6733", 0.1);
    to.rect(-0.34, -0.37, 0.68, 0.27, "#60381f", 0.05);
    to.rect(-0.45, -0.14, 0.9, 0.53, "#c17636", 0.06);
    for (const x of [-0.34, 0.26]) to.rect(x, -0.14, 0.08, 0.53, "#f4bc59", 0.01);
    for (const [x, y] of [
      [-0.22, -0.16],
      [0, -0.23],
      [0.21, -0.15],
    ] as const)
      to.oval(x, y, 0.12, 0.09, "#ffda61");
    to.rect(-0.09, 0.02, 0.18, 0.18, "#f8cb59", 0.02);
  },
};

/** A thirsty flower: a bent stem and a brown head hanging down. */
function wilted(ctx: Ctx, to: Shapes) {
  to.rect(-0.04, -0.02, 0.08, 0.52, "#8a8f4a", 0.03);
  to.oval(-0.16, 0.34, 0.14, 0.06, "#9aa05a");
  ctx.save();
  ctx.translate(0.02, -0.02);
  ctx.rotate(0.9);
  to.rect(-0.04, -0.3, 0.08, 0.32, "#8a8f4a", 0.03);
  for (const side of [-1, 1]) to.oval(side * 0.1, -0.36, 0.1, 0.13, "#b98a6a");
  to.oval(0, -0.3, 0.09, 0.09, "#8a6a3a");
  ctx.restore();
}

/** A carried item's picture centred on (x, y), `size` across. A flower that has
 * not been watered (`todo`) hangs its head. */
export function drawQuestItem(
  ctx: Ctx,
  type: QuestItem,
  x: number,
  y: number,
  size: number,
  todo = false,
  time = 0,
) {
  ctx.save();
  ctx.translate(x, y + size * 0.04);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  ctx.lineWidth = 3 / size;
  ctx.strokeStyle = INK;
  if (todo && type === "flower") wilted(ctx, shapes(ctx));
  else ITEM_ART[type](ctx, shapes(ctx), time);
  ctx.restore();
}
