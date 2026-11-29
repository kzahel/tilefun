import {
  isQuestItem,
  type QuestPromptPicture,
  type QuestStepView,
  type QuestView,
  questGot,
  questPartBits,
  questStepNow,
  questThingResult,
  questWants,
} from "../quests/Quest.js";
import { nextQuestGate } from "../quests/QuestGates.js";
import { drawQuestItem, GOLD, GREY, INK } from "./QuestItemArt.js";
import type { QuestHeld, QuestMarker, QuestSpread, QuestThing } from "./QuestMarkers.js";
import { drawQuestSpray } from "./QuestSprayArt.js";
import { drawStarlightShower } from "./QuestStarArt.js";

/**
 * Quest marks on the UI canvas: the ! and ? over actors, edge arrows toward
 * off-screen targets, carried and used items and the tracker chip. Shapes are drawn
 * rather than taken from an emoji font, so every device shows the same picture.
 */

type Ctx = CanvasRenderingContext2D;
/** A pet picture's height over its width: a standing animal seen from the side. */
export const PET_ASPECT = 0.6;
/** Draws the pet's picture on the UI canvas (nothing until its sheet has loaded). */
export type DrawPet = (
  petType: string,
  to: { x: number; y: number; width: number; height: number },
) => void;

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

/** The item and action mark beside the word on a place prompt. */
export function drawQuestPromptPicture(
  ctx: Ctx,
  { item, mark }: QuestPromptPicture,
  x: number,
  y: number,
): void {
  ctx.save();
  drawQuestItem(ctx, item, x + 10, y, 18);
  if (mark === "?") glyph(ctx, mark, x + 28, y + 1, 15, GOLD);
  else heart(ctx, x + 28, y + 1, 13);
  ctx.restore();
}

/**
 * Things lying about in the world, scaled with it: each one still to do sits on
 * a pulsing gold ring, so it reads as something to go to.
 */
export function drawQuestThings(ctx: Ctx, things: readonly QuestThing[], time: number): void {
  for (const [i, { item: type, x, y, size, done, fixed, hideRing, wobble }] of things.entries()) {
    if (done && (type === "firefly-jar" || type === "starlight-stand")) {
      ctx.fillStyle = "#35270f60";
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.34, size * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!done && !hideRing) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + i);
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.4 * pulse;
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        size * (0.62 + 0.1 * pulse),
        size * (0.3 + 0.05 * pulse),
        0,
        0,
        Math.PI * 2,
      );
      ctx.lineWidth = Math.max(2, size / 9);
      ctx.strokeStyle = GOLD;
      ctx.stroke();
      ctx.restore();
    }
    // Standing on the ground: its foot at the place, bobbing a little while it waits.
    const bobAmount = type === "firefly" ? 0.2 : 0.08;
    const bob =
      done || fixed || type === "star-shard"
        ? 0
        : Math.abs(Math.sin(time * 3 + i)) * size * bobAmount;
    const sway =
      wobble === undefined ? 0 : Math.sin(wobble * Math.PI * 6) * (1 - wobble) * size * 0.23;
    if (type)
      drawQuestItem(
        ctx,
        type,
        x + sway,
        y - size * (type === "sand-x" ? 0.04 : 0.5) - bob,
        size,
        !done,
        type === "firefly" || type === "star-shard" ? time + i * 0.7 : time,
      );
  }
}

/** A red and white checked blanket, 48 by 30 world pixels. */
const BLANKET = { width: 48, height: 30, cols: 8, rows: 5 } as const;

/**
 * Picnic blankets on the ground, scaled with the world: bare while the picnic
 * is being gathered, then laid with a cake, apples and plates for good.
 */
export function drawQuestSpreads(ctx: Ctx, spreads: readonly QuestSpread[]): void {
  for (const { x, y, scale, laid } of spreads) {
    const width = BLANKET.width * scale,
      height = BLANKET.height * scale;
    const left = x - width / 2,
      top = y - height / 2;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, scale);
    ctx.strokeStyle = INK;
    ctx.strokeRect(left, top, width, height);
    for (let row = 0; row < BLANKET.rows; row++)
      for (let col = 0; col < BLANKET.cols; col++) {
        ctx.fillStyle = (row + col) % 2 ? "#fff6dc" : "#e8404f";
        ctx.fillRect(
          left + (col * width) / BLANKET.cols,
          top + (row * height) / BLANKET.rows,
          width / BLANKET.cols + 0.5,
          height / BLANKET.rows + 0.5,
        );
      }
    ctx.restore();
    if (!laid) continue;
    const size = 11 * scale;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 17 * scale, y + 6 * scale, 5 * scale, 3 * scale, 0, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.5, scale * 0.6);
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
    drawQuestItem(ctx, "cake", x, y - 5 * scale, size * 1.2);
    drawQuestItem(ctx, "apple", x - 15 * scale, y - 6 * scale, size * 0.7);
    drawQuestItem(ctx, "apple", x + 14 * scale, y - 7 * scale, size * 0.7);
    drawQuestItem(ctx, "apple", x + 6 * scale, y + 7 * scale, size * 0.7);
  }
}

/** A pop where something has just been done: `age` runs from 0 to 1. */
export interface QuestBurst {
  x: number;
  y: number;
  age: number;
  /** World scale: pixel scale times zoom. */
  scale: number;
  effect?: QuestStepView["effect"];
  origin?: { x: number; y: number } | undefined;
}

/** A pop, spray or shower at the completed spot. */
export function drawQuestBursts(ctx: Ctx, bursts: readonly QuestBurst[]): void {
  for (const burst of bursts) {
    const { x, y, age, scale, effect, origin } = burst;
    if (effect === "starlight") {
      drawStarlightShower(ctx, x, y, age, scale);
      continue;
    }
    if (effect === "spray" && origin) {
      drawQuestSpray(ctx, x, y, origin, age, scale);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age * age);
    if (effect === "sand") drawSandBurst(ctx, burst);
    else
      for (let i = 0; i < 8; i++) {
        const turn = (i / 8) * Math.PI * 2 + 0.3;
        const reach = (4 + 16 * Math.sqrt(age)) * scale;
        star(
          ctx,
          x + Math.cos(turn) * reach,
          y + Math.sin(turn) * reach * 0.8,
          (i % 2 ? 2 : 3) * scale,
        );
      }
    ctx.restore();
  }
}

function drawSandBurst(ctx: Ctx, { x, y, age, scale, origin }: QuestBurst) {
  if (origin) {
    for (let i = 0; i < 12; i++) {
      const fall = age * 2 - i * 0.08;
      if (fall < 0 || fall > 1) continue;
      ctx.fillStyle = i % 2 ? "#ac7044" : "#cf9e66";
      ctx.fillRect(
        origin.x + (x - origin.x) * fall + ((i % 3) - 1) * 3 * scale,
        origin.y + (y - origin.y) * fall * fall,
        3 * scale,
        3 * scale,
      );
    }
  }
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2 + 0.3;
    const reach = (4 + 16 * Math.sqrt(age)) * scale;
    const grain = (i % 2 ? 2 : 3) * scale;
    ctx.fillStyle = i % 2 ? "#fae2ad" : "#cb9a61";
    ctx.fillRect(
      x + Math.cos(turn) * reach,
      y + Math.sin(turn) * reach * 0.5 - Math.sin(age * Math.PI) * 8 * scale,
      grain,
      grain,
    );
  }
}

function star(ctx: Ctx, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const turn = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? radius * 0.45 : radius;
    ctx.lineTo(x + Math.cos(turn) * r, y + Math.sin(turn) * r);
  }
  ctx.closePath();
  ctx.lineWidth = Math.max(1, radius / 3);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fill();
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
    drawQuestItem(ctx, type, 0, 0, size, false, time);
    ctx.restore();
  }
}

/** A quest's picture centred on (x, y) in a space `width` wide: a carried item, or the
 * pet's own sprite. Pixel art wants whole multiples of its 40 source pixels. */
function icon(ctx: Ctx, drawPet: DrawPet, type: string, x: number, y: number, width: number) {
  const height = width * PET_ASPECT;
  if (isQuestItem(type)) drawQuestItem(ctx, type, x, y, height * 0.72);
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

/** `time` (seconds) drives the bounce. */
export function drawQuestMarkers(
  ctx: Ctx,
  markers: readonly QuestMarker[],
  drawPet: DrawPet,
  time: number,
): void {
  ctx.save();
  const bounce = Math.sin(time * 5) * 3;
  for (const marker of markers) {
    const color = marker.tone === "gold" ? GOLD : GREY;
    if (marker.glyph === "heart") heart(ctx, marker.x, marker.y - 8 + bounce, 22);
    else if (marker.offscreen) edgeMark(ctx, marker, color, drawPet);
    else if (marker.bubble && marker.picture) bubble(ctx, marker, marker.picture, color, drawPet);
    else glyph(ctx, marker.glyph, marker.x, marker.y - 12 + bounce, 34, color);
    if (marker.timeWindow === "night") {
      ctx.font = "14px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "🌙",
        marker.x + (marker.picture ? 24 : 14),
        marker.y - (marker.bubble ? 51 : 19),
      );
    }
  }
  ctx.restore();
}

/** How bright each part of a list is on the chip: brighter as it fills (two
 * apples of three), half there while its friend is on the way, whole once done. */
function partShades(quest: QuestView, now: QuestStepView): number[] {
  return questPartBits(now).map(({ from, count }, i) => {
    let done = 0;
    for (let bit = 0; bit < count; bit++) if (questGot(quest, from + bit)) done++;
    if (done === count) return 1;
    return ((quest.led ?? 0) >> i) & 1 ? 0.65 : 0.3 + (0.3 * done) / count;
  });
}

/** A chip for a step with several things or parts: one picture each, faint
 * until it is done. False for any other step. */
function listChip(
  ctx: Ctx,
  quest: QuestView,
  now: QuestStepView,
  centre: number,
  y: number,
  width: number,
  filled = false,
): boolean {
  const { item } = now;
  const stepNumber = filled ? quest.steps.length : quest.progress;
  const next = now.gateRun ? nextQuestGate(now.gateRun, quest.got) : -1;
  const pictures = now.parts
    ? partShades(quest, now).map((shade, i) => ({ item: now.parts?.[i]?.item, shade, todo: false }))
    : (now.gateRun?.gates ?? now.passengers ?? now.things ?? []).map((_, i) => {
        const done = filled || questGot(quest, i) || (quest.gateInFlight && i === next);
        return {
          item:
            done && now.fixtureHeight === undefined && !now.gateRun
              ? (questThingResult(quest, now, stepNumber, i)?.item ?? item)
              : item,
          shade: done ? 1 : i === next ? 0.65 : 0.3,
          todo: item === "flower" && !done,
        };
      });
  if (!pictures.length || pictures.some((picture) => !picture.item)) return false;
  const pitch = Math.min(42, (width - 20) / pictures.length);
  for (const [i, picture] of pictures.entries()) {
    if (!picture.item) continue;
    ctx.globalAlpha = picture.shade;
    const x = centre + (i - (pictures.length - 1) / 2) * pitch;
    drawQuestItem(
      ctx,
      picture.item,
      x,
      y,
      now.gateRun ? Math.min(34, pitch - 6) : 34,
      picture.todo,
    );
  }
  return true;
}

function followerChip(
  ctx: Ctx,
  followers: NonNullable<QuestView["followers"]>,
  picture: string,
  drawPet: DrawPet,
  centre: number,
  y: number,
  width: number,
) {
  const pitch = Math.min(42, (width - 20) / followers.length);
  for (const [i, follower] of followers.entries()) {
    ctx.globalAlpha = follower.home ? 1 : follower.called ? 0.65 : 0.3;
    const x = centre + (i - (followers.length - 1) / 2) * pitch;
    icon(ctx, drawPet, picture, x, y, 54);
  }
}

function towChip(quest: QuestView, step: QuestStepView | undefined) {
  const delivery = step?.delivery;
  if (delivery?.tow && !delivery.tow.coupled && isQuestItem(quest.picture))
    return { item: delivery.vehiclePicture, destination: quest.picture };
  return undefined;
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
  const now = questStepNow(quest);
  const last = thanks ? quest.steps.at(-1) : undefined;
  if (quest.followers) {
    followerChip(ctx, quest.followers, quest.picture, drawPet, centre, y, width);
    ctx.restore();
    return;
  }
  const list =
    last?.fixtureHeight !== undefined || last?.resultsInOrder || last?.gateRun ? last : now;
  const oneFind = list?.do === "collect" && list.things?.length === 1;
  if (list && !oneFind && listChip(ctx, quest, list, centre, y, width, thanks)) {
    ctx.restore();
    return;
  }
  const picture =
    last?.destination === "school"
      ? last.destination
      : last?.do === "give" || last?.do === "escort" || last?.bedUse?.action === "tip"
        ? last.result?.item
        : undefined;
  const tow = towChip(quest, now);
  icon(ctx, drawPet, tow?.item ?? picture ?? questWants(quest), centre - 28, y, 80);
  const step = now?.do;
  if (thanks) heart(ctx, centre + 46, y + 2, 30);
  else if (oneFind || step === "take" || step === "call" || step === "spot" || step === "match")
    glyph(ctx, "?", centre + 46, y + 1, 36, GOLD);
  else {
    glyph(ctx, "➜", centre + 24, y + 1, 20, GOLD);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    const destination =
      tow?.destination ?? now?.destination ?? (step === "use" ? now?.result?.item : undefined);
    if (destination) {
      drawQuestItem(ctx, destination, centre + 51, y, 32);
      ctx.restore();
      return;
    }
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
