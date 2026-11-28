import type { Entity, PositionComponent } from "../entities/Entity.js";
import {
  type QuestStepView,
  type QuestView,
  questDone,
  questGot,
  questOffered,
} from "../quests/Quest.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import type { Shapes } from "./QuestItemArt.js";
import type { Anchor, Placed } from "./QuestMarkers.js";

/** The physical load remains visible through the painted square. */
export function drawQuestDeliverySquares(
  ctx: CanvasRenderingContext2D,
  view: RenderView,
  quests: readonly QuestView[],
): void {
  ctx.save();
  for (const quest of quests) drawQuestSquares(ctx, view, quest);
  ctx.restore();
}

function drawQuestSquares(ctx: CanvasRenderingContext2D, view: RenderView, quest: QuestView) {
  if (questOffered(quest)) return;
  if (
    questDone(quest) &&
    (quest.steps.at(-1)?.bedUse?.action === "tip" ||
      quest.steps.some(({ passengers }) => passengers))
  )
    return;
  for (const [index, step] of quest.steps.entries()) {
    const half = step.square;
    if (!half || quest.progress <= index) continue;
    const current = quest.progress === index + 1;
    if (step.passengers) {
      if (current) drawPickupSquares(ctx, view, quest, step.passengers, half);
      continue;
    }
    const tipping =
      quest.progress === index + 2 && quest.steps[index + 1]?.bedUse?.action === "tip";
    drawSquare(ctx, view, step.at, half, tipping || current ? 0.95 : 0.6);
  }
}

function drawPickupSquares(
  ctx: CanvasRenderingContext2D,
  view: RenderView,
  quest: QuestView,
  stops: NonNullable<QuestStepView["passengers"]>,
  half: number,
) {
  for (const [i, { stop }] of stops.entries())
    if (!questGot(quest, i)) drawSquare(ctx, view, stop, half, 0.95);
}

function drawSquare(
  ctx: CanvasRenderingContext2D,
  view: RenderView,
  { wx, wy }: PositionComponent,
  half: number,
  alpha: number,
) {
  const { sx: x, sy: y } = projectWorld(view, wx - half, wy - half);
  const to = projectWorld(view, wx + half, wy + half);
  if (to.sx < 0 || to.sy < 0 || x > view.viewportWidth || y > view.viewportHeight) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "#4f371d";
  ctx.lineWidth = 5;
  ctx.strokeRect(x, y, to.sx - x, to.sy - y);
  ctx.strokeStyle = "#ffcd53";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, to.sx - x, to.sy - y);
}

export function deliveryMarks(
  quest: QuestView,
  step: QuestStepView,
  spot: Anchor,
  find: (id: number | undefined) => Entity | undefined,
  over: (entity: Entity | undefined, at: PositionComponent, height: number) => Anchor,
): Placed[] {
  const delivery = step.delivery;
  if (!delivery) return [];
  const { vehicle, vehiclePicture, recall, tow } = delivery;
  const markAt = vehicle.id === undefined && recall ? quest.giver : vehicle.at;
  const marks: Placed[] = tow?.coupled
    ? []
    : [
        [
          over(find(vehicle.id), markAt, 36),
          { glyph: "!", tone: "gold", picture: vehiclePicture },
          true,
          true,
        ],
      ];
  if (step.passengers)
    for (const [i, passenger] of step.passengers.entries()) {
      if (!questGot(quest, i))
        marks.push([
          over(find(passenger.id), passenger.at, 36),
          { glyph: "!", tone: "gold", picture: step.item ?? quest.picture },
          true,
        ]);
    }
  else
    marks.push([
      spot,
      {
        glyph: "?",
        tone: "gold",
        ...((step.destination ?? step.item) ? { picture: step.destination ?? step.item } : {}),
      },
      true,
      true,
    ]);
  const loadMark = deliveryLoadMark(quest, step, find, over);
  if (loadMark) marks.push(loadMark);
  return marks;
}

export function deliveryLoadMark(
  quest: QuestView,
  step: QuestStepView | undefined,
  find: (id: number | undefined) => Entity | undefined,
  over: (entity: Entity | undefined, at: PositionComponent, height: number) => Anchor,
): Placed | undefined {
  const { load, tow } = step?.delivery ?? {};
  const entity = find(load?.id);
  if (!load || (!entity && (!tow || questOffered(quest)))) return undefined;
  return [
    over(entity, load.at, tow ? 36 : 21),
    { glyph: "!", tone: "gold", picture: quest.picture },
    !questOffered(quest) && !tow?.coupled,
  ];
}

export const DELIVERY_ART = {
  pallet(_ctx, to) {
    for (const x of [-0.34, -0.07, 0.2]) to.rect(x, 0.14, 0.14, 0.16, "#98623a");
    to.rect(-0.43, -0.17, 0.86, 0.36, "#c99451", 0.045);
    for (const y of [-0.05, 0.07]) to.rect(-0.38, y, 0.76, 0.025, "#9f6639");
  },
  forklift(_ctx, to) {
    to.rect(-0.34, -0.31, 0.4, 0.48, "#ffcc51", 0.04);
    to.rect(-0.27, -0.24, 0.26, 0.21, "#496174");
    to.rect(0.1, -0.35, 0.07, 0.54, "#776b63");
    to.rect(0.13, 0.13, 0.33, 0.07, "#776b63");
    for (const x of [-0.28, 0.04]) to.oval(x, 0.22, 0.1, 0.1, "#403a3b");
  },
  "drop-square"(_ctx, to) {
    to.rect(-0.36, -0.36, 0.72, 0.72, "#f7c44f", 0.04);
    to.rect(-0.22, -0.22, 0.44, 0.44, "#87673c", 0.02);
  },
} satisfies Record<string, (ctx: CanvasRenderingContext2D, shapes: Shapes) => void>;
