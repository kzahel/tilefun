import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { QuestView } from "../quests/Quest.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { gap } from "../shared/gap.js";

/** Edge marks keep clear of the buttons along the top and the hotbar and touch
 * buttons along the bottom. */
const INSET = { side: 34, top: 84, bottom: 132 } as const;
/** A quest on offer points itself out from this far away. */
const OFFER_RANGE = 3200;
/** Close to a giver, the ! opens into a picture of what is lost. */
const BUBBLE_RANGE = 110;
const PAW_SPACING = 26;
const GIVER_HEAD = 36;
const PET_HEAD = 24;

/** `!` a quest or the lost pet, `?` where to bring it; grey while there is nothing to hand in. */
export interface QuestMarker {
  glyph: "!" | "?" | "heart";
  tone: "gold" | "grey";
  x: number;
  y: number;
  /** Radians clockwise from right, toward an off-screen target. */
  angle: number;
  offscreen: boolean;
  /** The pet's sprite beside the glyph: an off-screen pet, or a nearby offer's bubble. */
  petType?: string;
  bubble?: true;
}
export interface QuestPaw {
  x: number;
  y: number;
  angle: number;
}

function head(entity: Entity, height: number, alpha: number) {
  const pos = interpolatePosition(entity.position, entity.prevPosition, alpha);
  return { ...pos, z: (interpolateWz(entity, alpha) ?? 0) + height };
}

type Anchor = { wx: number; wy: number; z: number };
type Mark = Pick<QuestMarker, "glyph" | "tone" | "petType" | "bubble">;
/** A mark, where it belongs, and whether it shows at the edge while that is off screen. */
type Placed = readonly [Anchor, Mark, boolean];

/** The mark at its anchor, or on the view's inset edge toward an off-screen one. */
function place(view: RenderView, [target, mark, edge]: Placed): QuestMarker | undefined {
  const { viewportWidth: width, viewportHeight: height } = view;
  const screen = projectWorld(view, target.wx, target.wy, target.z);
  const margin = INSET.side / 2;
  const offscreen =
    screen.sx < margin ||
    screen.sx > width - margin ||
    screen.sy < margin ||
    screen.sy > height - margin;
  if (!offscreen) return { ...mark, x: screen.sx, y: screen.sy, angle: Math.PI / 2, offscreen };
  if (!edge) return undefined;
  const dx = screen.sx - width / 2,
    dy = screen.sy - height / 2;
  // Intersect the centre-to-target ray with an inset viewport rectangle.
  const t = Math.min(
    dx === 0 ? Number.POSITIVE_INFINITY : (width / 2 - INSET.side) / Math.abs(dx),
    dy === 0
      ? Number.POSITIVE_INFINITY
      : (height / 2 - (dy < 0 ? INSET.top : INSET.bottom)) / Math.abs(dy),
  );
  const { bubble: _, ...rest } = mark;
  return {
    ...rest,
    x: width / 2 + dx * t,
    y: height / 2 + dy * t,
    angle: Math.atan2(dy, dx),
    offscreen,
  };
}

const GOLD_HEART: Mark = { glyph: "heart", tone: "gold" };

/** One quest's marks for its stage. An absent entity is out of this replica's view. */
function questMarks(
  quest: QuestView,
  giverEntity: Entity | undefined,
  petEntity: Entity | undefined,
  viewer: PositionComponent,
  alpha: number,
): Placed[] {
  const giver = giverEntity
    ? head(giverEntity, GIVER_HEAD, alpha)
    : { ...quest.giver, z: GIVER_HEAD };
  const pet = petEntity ? head(petEntity, PET_HEAD, alpha) : { ...quest.pet, z: PET_HEAD };
  switch (quest.stage) {
    case "offer": {
      const distance = gap(viewer, quest.giver);
      const near = distance <= BUBBLE_RANGE && !!giverEntity;
      const mark: Mark = near
        ? { glyph: "?", tone: "gold", petType: quest.petType, bubble: true }
        : { glyph: "!", tone: "gold" };
      return [[giver, mark, distance <= OFFER_RANGE]];
    }
    case "search":
      // On screen the pet is marked itself; off screen its picture shows the way.
      return [
        ...(giverEntity ? [[giver, { glyph: "?", tone: "grey" }, false] as const] : []),
        [pet, { glyph: "!", tone: "gold", petType: quest.petType }, true],
      ];
    case "return":
      return [
        [giver, { glyph: "?", tone: "gold" }, true],
        ...(petEntity ? [[pet, GOLD_HEART, false] as const] : []),
      ];
    case "done":
      return [
        ...(giverEntity ? [[giver, GOLD_HEART, false] as const] : []),
        ...(petEntity ? [[pet, GOLD_HEART, false] as const] : []),
      ];
  }
}

/** Markers for one view. `viewer` is the view's own player; top-down projection only.
 * `thanked` is a quest finished moments ago: hearts over its giver and pet. */
export function collectQuestMarkers(
  view: RenderView,
  quests: readonly QuestView[],
  entities: readonly Entity[],
  viewer: PositionComponent,
  alpha: number,
  thanked?: string,
): QuestMarker[] {
  if (
    view.viewportWidth <= INSET.side * 4 ||
    view.viewportHeight <= (INSET.top + INSET.bottom) * 1.5
  )
    return [];
  const find = (id: number | undefined) =>
    id === undefined ? undefined : entities.find((e) => e.id === id);
  const markers: QuestMarker[] = [];
  for (const quest of quests) {
    if (quest.stage === "done" && quest.id !== thanked) continue;
    for (const placed of questMarks(quest, find(quest.giverId), find(quest.petId), viewer, alpha)) {
      const marker = place(view, placed);
      if (marker) markers.push(marker);
    }
  }
  return markers;
}

/** Paw prints along the trail of every quest still being searched. */
export function collectQuestPaws(view: RenderView, quests: readonly QuestView[]): QuestPaw[] {
  const paws: QuestPaw[] = [];
  const margin = 16;
  const shown = (x: number, y: number) =>
    x >= -margin &&
    x <= view.viewportWidth + margin &&
    y >= -margin &&
    y <= view.viewportHeight + margin;
  for (const quest of quests) {
    if (quest.stage !== "search") continue;
    let carried = PAW_SPACING / 2,
      step = 0;
    for (let i = 1; i < quest.trail.length; i++) {
      const a = quest.trail[i - 1],
        b = quest.trail[i];
      const length = a && b ? gap(a, b) : 0;
      if (!a || !b || length < 0.001) continue;
      const ux = (b.wx - a.wx) / length,
        uy = (b.wy - a.wy) / length;
      for (; carried <= length; carried += PAW_SPACING, step++) {
        // Left and right feet fall either side of the line.
        const side = step % 2 ? 3.5 : -3.5;
        const { sx, sy } = projectWorld(
          view,
          a.wx + ux * carried - uy * side,
          a.wy + uy * carried + ux * side,
        );
        if (shown(sx, sy)) paws.push({ x: sx, y: sy, angle: Math.atan2(uy, ux) });
      }
      carried -= length;
    }
  }
  return paws;
}

/** What the tracker chip shows: the lost pet, then the way home. */
export function questTracker(quests: readonly QuestView[]): QuestView | undefined {
  return (
    quests.find((quest) => quest.stage === "return") ??
    quests.find((quest) => quest.stage === "search")
  );
}
