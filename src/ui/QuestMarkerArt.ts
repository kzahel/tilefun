import { PIXEL_SCALE } from "../config/constants.js";
import type { QuestView } from "../quests/Quest.js";
import type { QuestMarker, QuestPaw } from "./QuestMarkers.js";

/**
 * Quest marks on the UI canvas: the ! and ? over actors, edge arrows toward
 * off-screen targets, paw prints and the tracker chip. Shapes are drawn rather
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

/** The pet's picture centred on (x, y), `width` wide. Pixel art wants whole multiples
 * of its 40 source pixels. */
function petIcon(drawPet: DrawPet, type: string, x: number, y: number, width: number) {
  const height = width * PET_ASPECT;
  drawPet(type, { x: x - width / 2, y: y - height / 2, width, height });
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
  const reach = marker.petType ? 34 : 19;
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
  if (marker.petType) {
    badge(ctx, marker.x, marker.y, 72, 46, color);
    petIcon(drawPet, marker.petType, marker.x, marker.y, 60);
  } else {
    badge(ctx, marker.x, marker.y, 36, 36, color);
    glyph(ctx, marker.glyph, marker.x, marker.y + 1, 24, color);
  }
}

/** A nearby offer: a speech bubble with what is lost and a question mark. */
function bubble(ctx: Ctx, marker: QuestMarker, petType: string, color: string, drawPet: DrawPet) {
  const y = marker.y - 30;
  badge(ctx, marker.x, y, 132, 62, color);
  ctx.beginPath();
  ctx.moveTo(marker.x - 8, y + 30);
  ctx.lineTo(marker.x, y + 42);
  ctx.lineTo(marker.x + 8, y + 30);
  ctx.fillStyle = "#14251eee";
  ctx.fill();
  petIcon(drawPet, petType, marker.x - 20, y, 80);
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
  for (const print of paws) paw(ctx, print, PIXEL_SCALE * zoom * 0.7);
  const bounce = Math.sin(time * 5) * 3;
  for (const marker of markers) {
    const color = marker.tone === "gold" ? GOLD : GREY;
    if (marker.glyph === "heart") heart(ctx, marker.x, marker.y - 8 + bounce, 22);
    else if (marker.offscreen) edgeMark(ctx, marker, color, drawPet);
    else if (marker.bubble && marker.petType) bubble(ctx, marker, marker.petType, color, drawPet);
    else glyph(ctx, marker.glyph, marker.x, marker.y - 12 + bounce, 34, color);
  }
  ctx.restore();
}

/** The tracker chip at the top of a view: the pet, then where it goes. */
export function drawQuestTracker(
  ctx: Ctx,
  quest: QuestView,
  drawPet: DrawPet,
  centre: number,
  top: number,
  thanks: boolean,
): void {
  ctx.save();
  const width = 148,
    height = 60,
    y = top + height / 2;
  badge(ctx, centre, y, width, height, GOLD);
  petIcon(drawPet, quest.petType, centre - 28, y, 80);
  if (thanks) heart(ctx, centre + 46, y + 2, 30);
  else if (quest.stage === "search") glyph(ctx, "?", centre + 46, y + 1, 36, GOLD);
  else {
    // Home: an arrow to a little house.
    glyph(ctx, "➜", centre + 24, y + 1, 20, GOLD);
    ctx.beginPath();
    ctx.moveTo(centre + 38, y + 1);
    ctx.lineTo(centre + 51, y - 12);
    ctx.lineTo(centre + 64, y + 1);
    ctx.closePath();
    ctx.rect(centre + 41, y + 1, 20, 12);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fill();
  }
  ctx.restore();
}
