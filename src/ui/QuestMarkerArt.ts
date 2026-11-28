import { PIXEL_SCALE } from "../config/constants.js";
import {
  isQuestItem,
  type QuestItem,
  type QuestView,
  questStepNow,
  questWants,
} from "../quests/Quest.js";
import type { QuestHeld, QuestMarker, QuestPaw } from "./QuestMarkers.js";

/**
 * Quest marks on the UI canvas: the ! and ? over actors, edge arrows toward
 * off-screen targets, paw prints, trail dots, carried and used items and the tracker chip. Shapes are drawn rather
 * than taken from an emoji font, so every device shows the same picture.
 */

type Ctx = CanvasRenderingContext2D;
/** A pet picture's height over its width: a standing animal seen from the side. */
export const PET_ASPECT = 0.6;
/** Draws the pet's picture on the UI canvas (nothing until its sheet has loaded). */
export type DrawPet = (
  petType: string,
  to: { x: number; y: number; width: number; height: number },
) => void;

const GOLD = "#ffd43b";
const GREY = "#d9dfdb";
const INK = "#1c1408";

function glyph(ctx: Ctx, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function heart(ctx: Ctx, x: number, y: number, size: number) {
  const r = size / 4;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.36);
  ctx.bezierCurveTo(x - size * 0.7, y - size * 0.1, x - r * 1.2, y - size * 0.62, x, y - r * 0.8);
  ctx.bezierCurveTo(
    x + r * 1.2,
    y - size * 0.62,
    x + size * 0.7,
    y - size * 0.1,
    x,
    y + size * 0.36,
  );
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#ff6b8b";
  ctx.fill();
}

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
type Shapes = ReturnType<typeof shapes>;

/** Each item in a unit box (-0.5 to 0.5 each way), drawn large and plain. */
const ITEM_ART: Record<QuestItem, (ctx: Ctx, to: Shapes) => void> = {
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
};

/** A carried item's picture centred on (x, y), `size` across. */
function item(ctx: Ctx, type: QuestItem, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y + size * 0.04);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  ctx.lineWidth = 3 / size;
  ctx.strokeStyle = INK;
  ITEM_ART[type](ctx, shapes(ctx));
  ctx.restore();
}

/**
 * Carried and used things in the world, scaled with it: one held up over a
 * player's head (a ladder on its side), or standing where it was used (a ladder
 * leaning on its tree).
 */
export function drawQuestHeld(ctx: Ctx, held: readonly QuestHeld[], time: number): void {
  for (const { item: type, x, y, size, standing } of held) {
    ctx.save();
    ctx.translate(x, standing ? y : y + Math.sin(time * 6) * size * 0.03);
    if (type === "ladder") ctx.rotate(standing ? 0.14 : Math.PI / 2 - 0.12);
    item(ctx, type, 0, 0, size);
    ctx.restore();
  }
}

/** A trail dot where something is carried: gold, small enough to read as a path. */
function dot(ctx: Ctx, { x, y }: QuestPaw, scale: number) {
  ctx.beginPath();
  ctx.arc(x, y, 2.2 * scale, 0, Math.PI * 2);
  ctx.lineWidth = 1.2 * scale;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fill();
}

function paw(ctx: Ctx, { x, y, angle }: QuestPaw, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  // Drawn pointing up; travel direction is clockwise from right.
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.ellipse(0, 1.6, 2.6, 2.1, 0, 0, Math.PI * 2);
  for (const [tx, ty] of [
    [-2.9, -1.2],
    [-1, -2.9],
    [1, -2.9],
    [2.9, -1.2],
  ] as const) {
    ctx.moveTo(tx + 1.05, ty);
    ctx.arc(tx, ty, 1.05, 0, Math.PI * 2);
  }
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#fff6dc";
  ctx.stroke();
  ctx.fillStyle = "#4a2f1b";
  ctx.fill();
  ctx.restore();
}

/** A quest's picture centred on (x, y) in a space `width` wide: a carried item, or the
 * pet's own sprite. Pixel art wants whole multiples of its 40 source pixels. */
function icon(ctx: Ctx, drawPet: DrawPet, type: string, x: number, y: number, width: number) {
  const height = width * PET_ASPECT;
  if (isQuestItem(type)) item(ctx, type, x, y, height * 0.72);
  else drawPet(type, { x: x - width / 2, y: y - height / 2, width, height });
}

function badge(ctx: Ctx, x: number, y: number, width: number, height: number, border: string) {
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, Math.min(14, height / 2));
  ctx.fillStyle = "#14251eee";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.stroke();
}

/** An off-screen target: a badge on the edge with an arrow toward it. */
function edgeMark(ctx: Ctx, marker: QuestMarker, color: string, drawPet: DrawPet) {
  ctx.save();
  ctx.translate(marker.x, marker.y);
  ctx.rotate(marker.angle);
  const reach = marker.picture ? 34 : 19;
  ctx.beginPath();
  ctx.moveTo(reach + 12, 0);
  ctx.lineTo(reach, -9);
  ctx.lineTo(reach, 9);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
  if (marker.picture) {
    badge(ctx, marker.x, marker.y, 72, 46, color);
    icon(ctx, drawPet, marker.picture, marker.x, marker.y, 60);
  } else {
    badge(ctx, marker.x, marker.y, 36, 36, color);
    glyph(ctx, marker.glyph, marker.x, marker.y + 1, 24, color);
  }
}

/** A nearby offer: a speech bubble with what is lost and a question mark. */
function bubble(ctx: Ctx, marker: QuestMarker, picture: string, color: string, drawPet: DrawPet) {
  const y = marker.y - 30;
  badge(ctx, marker.x, y, 132, 62, color);
  ctx.beginPath();
  ctx.moveTo(marker.x - 8, y + 30);
  ctx.lineTo(marker.x, y + 42);
  ctx.lineTo(marker.x + 8, y + 30);
  ctx.fillStyle = "#14251eee";
  ctx.fill();
  icon(ctx, drawPet, picture, marker.x - 20, y, 80);
  glyph(ctx, marker.glyph, marker.x + 44, y + 1, 38, color);
}

/** `time` (seconds) drives the bounce; `zoom` scales the paw prints with the world. */
export function drawQuestMarkers(
  ctx: Ctx,
  markers: readonly QuestMarker[],
  paws: readonly QuestPaw[],
  drawPet: DrawPet,
  time: number,
  zoom: number,
): void {
  ctx.save();
  for (const print of paws) (print.dot ? dot : paw)(ctx, print, PIXEL_SCALE * zoom * 0.7);
  const bounce = Math.sin(time * 5) * 3;
  for (const marker of markers) {
    const color = marker.tone === "gold" ? GOLD : GREY;
    if (marker.glyph === "heart") heart(ctx, marker.x, marker.y - 8 + bounce, 22);
    else if (marker.offscreen) edgeMark(ctx, marker, color, drawPet);
    else if (marker.bubble && marker.picture) bubble(ctx, marker, marker.picture, color, drawPet);
    else glyph(ctx, marker.glyph, marker.x, marker.y - 12 + bounce, 34, color);
  }
  ctx.restore();
}

/** A tracker chip at the top of a view: the pet or the item, then where it goes. */
export const TRACKER_WIDTH = 148;
export function drawQuestTracker(
  ctx: Ctx,
  quest: QuestView,
  drawPet: DrawPet,
  centre: number,
  top: number,
  thanks: boolean,
): void {
  ctx.save();
  const width = TRACKER_WIDTH,
    height = 60,
    y = top + height / 2;
  badge(ctx, centre, y, width, height, GOLD);
  icon(ctx, drawPet, questWants(quest), centre - 28, y, 80);
  const step = questStepNow(quest)?.do;
  if (thanks) heart(ctx, centre + 46, y + 2, 30);
  else if (step === "take" || step === "call") glyph(ctx, "?", centre + 46, y + 1, 36, GOLD);
  else {
    glyph(ctx, "➜", centre + 24, y + 1, 20, GOLD);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    if (step === "use") {
      // To its place: a little tree.
      ctx.rect(centre + 48, y + 2, 6, 12);
      ctx.stroke();
      ctx.fillStyle = "#b9763a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(centre + 51, y - 4, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#4caf6a";
    } else {
      // Home: a little house.
      ctx.moveTo(centre + 38, y + 1);
      ctx.lineTo(centre + 51, y - 12);
      ctx.lineTo(centre + 64, y + 1);
      ctx.closePath();
      ctx.rect(centre + 41, y + 1, 20, 12);
      ctx.stroke();
      ctx.fillStyle = GOLD;
    }
    ctx.fill();
  }
  ctx.restore();
}
