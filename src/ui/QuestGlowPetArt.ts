import { PIXEL_SCALE } from "../config/constants.js";
import { Direction, type Entity } from "../entities/Entity.js";
import { type QuestView, questStepNow } from "../quests/Quest.js";
import { glowingQuestPet } from "../quests/QuestLights.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import type { Shapes } from "./QuestItemArt.js";

type Ctx = CanvasRenderingContext2D;

function face(to: Shapes, cat: boolean) {
  const fur = cat ? "#e99e5d" : "#cf986f";
  to.oval(0, 0.25, 0.27, 0.25, fur);
  if (cat) {
    for (const side of [-1, 1])
      to.path(
        [
          [side * 0.32, -0.1],
          [side * 0.34, -0.47],
          [side * 0.06, -0.26],
        ],
        "#efb8a1",
      );
  }
  to.oval(0, -0.047, 0.32, 0.28, fur);
  if (!cat) for (const side of [-1, 1]) to.oval(side * 0.31, -0.1, 0.128, 0.24, "#804a3c");
  to.oval(0, 0.08, 0.17, 0.115, "#ffe3b1");
  for (const side of [-1, 1]) to.oval(side * 0.13, -0.075, 0.026, 0.039, "#382521");
  to.oval(0, 0.036, 0.044, 0.023, "#5c3633");
}

function petIcon(ctx: Ctx, to: Shapes, cat: boolean) {
  face(to, cat);
  to.rect(-0.233, 0.217, 0.466, 0.095, "#cb7534", 0.042);
  halo(ctx, 0, 0.3, 0.31);
  to.oval(0, 0.326, 0.088, 0.081, "#fff39f");
}

export const GLOW_PET_ART = {
  "glow-dog": (ctx: Ctx, to: Shapes) => petIcon(ctx, to, false),
  "glow-cat": (ctx: Ctx, to: Shapes) => petIcon(ctx, to, true),
};

function halo(ctx: Ctx, x: number, y: number, radius: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, "#ffdf7cc4");
  light.addColorStop(0.42, "#ffb83c67");
  light.addColorStop(1, "#ffb83c00");
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const SCATTER_SECONDS = 0.85;

/** Fireflies drift away after Come. The collar uses the same displayed pose as the pet. */
export class QuestGlowPetEffects {
  private readonly calledAt = new Map<string, number>();

  called(id: string, seconds: number): void {
    this.calledAt.set(id, seconds);
  }

  draw(
    ctx: Ctx,
    view: RenderView,
    quests: readonly QuestView[],
    entities: readonly Entity[],
    seconds: number,
    alpha: number,
  ): void {
    for (const [id, time] of this.calledAt)
      if (seconds - time >= SCATTER_SECONDS) this.calledAt.delete(id);
    for (const quest of quests) {
      const id = glowingQuestPet(quest);
      if (id === undefined) continue;
      const pet = entities.find((actor) => actor.id === id);
      if (!pet) continue;
      const age = seconds - (this.calledAt.get(quest.id) ?? -Infinity);
      drawPetGlow(ctx, view, pet, seconds, alpha, questStepNow(quest)?.do === "call" ? 0 : age);
    }
  }
}

function drawPetGlow(
  ctx: Ctx,
  view: RenderView,
  pet: Entity,
  seconds: number,
  alpha: number,
  scatter: number,
) {
  const { wx, wy } = interpolatePosition(pet.position, pet.prevPosition, alpha);
  const wz = interpolateWz(pet, alpha) ?? 0;
  const direction = pet.sprite?.direction;
  const dx = direction === Direction.Left ? -4 : direction === Direction.Right ? 4 : 0;
  const dy = direction === Direction.Up ? -3 : direction === Direction.Down ? 3 : 0;
  const { sx, sy } = projectWorld(view, wx + dx, wy + dy, wz + 8);
  const scale = PIXEL_SCALE * view.zoom;
  const margin = 48 * scale;
  if (
    sx < -margin ||
    sx > view.viewportWidth + margin ||
    sy < -margin ||
    sy > view.viewportHeight + margin
  )
    return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scale, scale);
  halo(ctx, 0, 0, 7.5 + Math.sin(seconds * 3) * 0.7);
  ctx.fillStyle = "#e9a449";
  ctx.fillRect(-2.5, -1, 5, 2);
  ctx.fillStyle = "#fff1ad";
  ctx.fillRect(-1, -0.75, 2, 2.5);
  if (scatter < SCATTER_SECONDS) drawFireflies(ctx, seconds, scatter / SCATTER_SECONDS);
  ctx.restore();
}

function drawFireflies(ctx: Ctx, time: number, scatter: number) {
  for (let i = 0; i < 3; i++) {
    const phase = time * (0.95 + i * 0.23) + i * ((Math.PI * 2) / 3);
    const radius = 14 + i * 4 + scatter * 20;
    const x = Math.round(Math.cos(phase) * radius);
    const y = Math.round(Math.sin(phase * 1.15) * radius * 0.44 - 7 - i * 1.5);
    ctx.globalAlpha = (1 - scatter) * (0.72 + 0.27 * Math.sin(time * 6 + i * 1.7));
    halo(ctx, x, y, 4);
    ctx.fillStyle = "#fff4b3";
    ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  }
}
