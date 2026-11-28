import { PIXEL_SCALE } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import {
  type QuestItem,
  type QuestStepView,
  type QuestView,
  questCarried,
  questDone,
  questGot,
  questOffered,
  questStepNow,
  questWants,
} from "../quests/Quest.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { gap } from "../shared/gap.js";

/** Edge marks keep clear of the buttons and tracker chips along the top and the
 * hotbar and touch buttons along the bottom. */
const INSET = { side: 34, top: 100, bottom: 132 } as const;
/** A quest on offer points itself out from this far away. */
const OFFER_RANGE = 3200;
/** Close to a giver, the ! opens into a picture of what is lost. */
const BUBBLE_RANGE = 110;
const PAW_SPACING = 26;
const GIVER_HEAD = 36;
const PET_HEAD = 24;
/** A place's mark sits low: at a tree's trunk, under whoever is up in its crown. */
const PLACE_HEAD = 8;
/** What is carried is held up just over the player's head: their appearance's
 * frame height, since a classic player is half as tall as a person. */
const heldHeight = (holder: Entity) =>
  Math.min(40, Math.max(16, holder.sprite?.spriteHeight ?? 32)) + 4;
/** A used thing stands beside its place: a ladder east of the trunk, where the pet climbs down. */
const STOOD = { dx: 15, dy: 2, z: 17 };

/** `!` a quest or the lost pet, `?` where to bring it; grey while there is nothing to hand in. */
export interface QuestMarker {
  glyph: "!" | "?" | "heart";
  tone: "gold" | "grey";
  x: number;
  y: number;
  /** Radians clockwise from right, toward an off-screen target. */
  angle: number;
  offscreen: boolean;
  /** The quest's picture beside the glyph: an off-screen pet, or a nearby offer's bubble. */
  picture?: string;
  bubble?: true;
}
/** One mark of a trail: a paw print toward a lost pet, or a dot toward a friend. */
export interface QuestPaw {
  x: number;
  y: number;
  angle: number;
  dot?: true;
}

function head(entity: Entity, height: number, alpha: number) {
  const pos = interpolatePosition(entity.position, entity.prevPosition, alpha);
  return { ...pos, z: (interpolateWz(entity, alpha) ?? 0) + height };
}

type Anchor = { wx: number; wy: number; z: number };
type Mark = Pick<QuestMarker, "glyph" | "tone" | "picture" | "bubble">;
/** A mark, where it belongs, whether it shows at the edge while that is off
 * screen, and whether it shows only there (things in sight mark themselves). */
type Placed = readonly [Anchor, Mark, boolean, boolean?];

/** The mark at its anchor, or on the view's inset edge toward an off-screen one. */
function place(view: RenderView, [target, mark, edge, away]: Placed): QuestMarker | undefined {
  const { viewportWidth: width, viewportHeight: height } = view;
  const screen = projectWorld(view, target.wx, target.wy, target.z);
  const margin = INSET.side / 2;
  const offscreen =
    screen.sx < margin ||
    screen.sx > width - margin ||
    screen.sy < margin ||
    screen.sy > height - margin;
  if (!offscreen)
    return away
      ? undefined
      : { ...mark, x: screen.sx, y: screen.sy, angle: Math.PI / 2, offscreen };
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

/** One quest's marks for the step it has reached. An absent entity is out of this replica's view. */
function questMarks(
  quest: QuestView,
  find: (id: number | undefined) => Entity | undefined,
  viewer: PositionComponent,
  alpha: number,
): Placed[] {
  const over = (entity: Entity | undefined, at: PositionComponent, height: number): Anchor =>
    entity ? head(entity, height, alpha) : { ...at, z: height };
  const giverEntity = find(quest.giverId);
  const giver = over(giverEntity, quest.giver, GIVER_HEAD);
  const petEntity = find(quest.pet?.id);
  const hearted = (entity: Entity | undefined, height: number): Placed[] =>
    entity ? [[head(entity, height, alpha), GOLD_HEART, false]] : [];
  if (questOffered(quest)) {
    const distance = gap(viewer, quest.giver);
    const near = distance <= BUBBLE_RANGE && !!giverEntity;
    const mark: Mark = near
      ? { glyph: "?", tone: "gold", picture: quest.picture, bubble: true }
      : { glyph: "!", tone: "gold" };
    return [[giver, mark, distance <= OFFER_RANGE]];
  }
  const step = questStepNow(quest);
  if (!step) {
    // Done: hearts over everyone the quest ended with.
    const last = quest.steps.at(-1);
    const friend = last?.spot === "person" ? find(last.actorId) : undefined;
    return [
      ...hearted(giverEntity, GIVER_HEAD),
      ...hearted(friend, GIVER_HEAD),
      ...hearted(petEntity, PET_HEAD),
    ];
  }
  const height = step.spot === "pet" ? PET_HEAD : step.spot === "place" ? PLACE_HEAD : GIVER_HEAD;
  const spot = step.spot === "giver" ? giver : over(find(step.actorId), step.at, height);
  const waiting: Placed[] = giverEntity ? [[giver, { glyph: "?", tone: "grey" }, false]] : [];
  return stepMarks(quest, step, spot, giver, waiting, hearted(petEntity, PET_HEAD));
}

/** The marks of a step under way: `waiting` is the grey ? over a giver in view,
 * `heart` the one that rides with a found pet. */
function stepMarks(
  quest: QuestView,
  step: QuestStepView,
  spot: Anchor,
  giver: Anchor,
  waiting: Placed[],
  heart: Placed[],
): Placed[] {
  // Several things in sight show themselves; a mark only points the way back to them.
  if (step.things)
    return [
      ...(step.do === "collect" ? waiting : []),
      [spot, { glyph: "!", tone: "gold", picture: questWants(quest) }, true, true],
    ];
  switch (step.do) {
    case "collect":
      return waiting;
    case "take":
    case "call":
      // On screen the pet or keeper is marked itself; off screen the picture shows the way.
      return [...waiting, [spot, { glyph: "!", tone: "gold", picture: questWants(quest) }, true]];
    case "give":
    case "use":
      // What is carried goes to the friend, back to the giver, or to its place.
      return [[spot, { glyph: "?", tone: "gold" }, true]];
    case "home":
      // A found pet goes home with a heart overhead.
      return [[giver, { glyph: "?", tone: "gold" }, true], ...heart];
  }
}

/** Markers for one view. `viewer` is the view's own player; top-down projection only.
 * `thanked` is a quest finished moments ago: hearts over its giver and its pet or friend. */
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
  const find = finder(entities);
  const markers: QuestMarker[] = [];
  // Of the offers that are off screen, only the nearest points itself out: a
  // town's offers lie the same way from afar and would stack on the edge.
  let offer: { marker: QuestMarker; distance: number } | undefined;
  for (const quest of quests) {
    if (questDone(quest) && quest.id !== thanked) continue;
    for (const placed of questMarks(quest, find, viewer, alpha)) {
      const marker = place(view, placed);
      if (!marker) continue;
      if (!questOffered(quest) || !marker.offscreen) markers.push(marker);
      else {
        const distance = gap(viewer, quest.giver);
        if (!offer || distance < offer.distance) offer = { marker, distance };
      }
    }
  }
  if (offer) markers.push(offer.marker);
  return markers;
}

/** One trail's marks at even spacing along its corners, where the view shows them. */
function trailMarks(view: RenderView, trail: readonly PositionComponent[], dot: boolean) {
  const marks: QuestPaw[] = [];
  const margin = 16;
  let carried = PAW_SPACING / 2,
    step = 0;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1],
      b = trail[i];
    const length = a && b ? gap(a, b) : 0;
    if (!a || !b || length < 0.001) continue;
    const ux = (b.wx - a.wx) / length,
      uy = (b.wy - a.wy) / length;
    for (; carried <= length; carried += PAW_SPACING, step++) {
      // Left and right feet fall either side of the line; dots sit on it.
      const side = dot ? 0 : step % 2 ? 3.5 : -3.5;
      const { sx: x, sy: y } = projectWorld(
        view,
        a.wx + ux * carried - uy * side,
        a.wy + uy * carried + ux * side,
      );
      if (
        x >= -margin &&
        x <= view.viewportWidth + margin &&
        y >= -margin &&
        y <= view.viewportHeight + margin
      )
        marks.push({ x, y, angle: Math.atan2(uy, ux), ...(dot ? { dot } : {}) });
    }
    carried -= length;
  }
  return marks;
}

/** Trail marks for each quest's current step: paw prints toward a pet being
 * called, dots along the way something is fetched, carried or used. */
export function collectQuestPaws(view: RenderView, quests: readonly QuestView[]): QuestPaw[] {
  return quests.flatMap((quest) => {
    const step = questStepNow(quest);
    return step ? trailMarks(view, step.trail, step.do !== "call") : [];
  });
}

/** What the last step done stood up at its place, if it did: a ladder by its
 * tree. A step with several things leaves nothing standing. */
function standing(quest: QuestView): { item: QuestItem; at: PositionComponent } | undefined {
  const used = questOffered(quest) ? -1 : Math.min(quest.progress, quest.steps.length + 1) - 2;
  const step = quest.steps[used];
  if (step?.do !== "use" || step.things) return undefined;
  const item = questCarried({ ...quest, progress: used + 1 });
  return item && { item, at: step.at };
}

/** A carried or used thing drawn in the world: `size` is its height on screen. */
export interface QuestHeld {
  item: QuestItem;
  x: number;
  y: number;
  size: number;
  /** Standing where it was used, rather than held overhead. */
  standing?: true;
}

/**
 * What is seen of the things quests carry: each one over the head of the player
 * who holds it, and a thing just used standing at its place (a ladder against
 * its tree) while its quest goes on or is being thanked.
 */
export function collectQuestHeld(
  view: RenderView,
  quests: readonly QuestView[],
  entities: readonly Entity[],
  alpha: number,
  thanked?: string,
): QuestHeld[] {
  const find = finder(entities);
  const scale = PIXEL_SCALE * view.zoom;
  const held: QuestHeld[] = [];
  for (const quest of quests) {
    const item = questCarried(quest);
    const holder = item && find(quest.holderId);
    if (item && holder) {
      const { sx, sy } = projectWorld(view, ...xyz(head(holder, heldHeight(holder), alpha)));
      held.push({ item, x: sx, y: sy, size: (item === "ladder" ? 22 : 12) * scale });
    }
    const stood = questDone(quest) && quest.id !== thanked ? undefined : standing(quest);
    if (!stood) continue;
    const { sx, sy } = projectWorld(view, stood.at.wx + STOOD.dx, stood.at.wy + STOOD.dy, STOOD.z);
    held.push({ item: stood.item, x: sx, y: sy, size: STOOD.z * 2 * scale, standing: true });
  }
  return held;
}

/** One of a step's things on the ground: still to do, or done and staying (a watered flower). */
export interface QuestThing {
  item: QuestItem;
  x: number;
  y: number;
  size: number;
  done: boolean;
}

/** Done things that stay where they are; the rest are gone once done. */
const STAYS: ReadonlySet<QuestItem> = new Set(["flower"]);

/**
 * The things of steps that have several: each one lying where it is until it is
 * done, from the moment its quest is on offer, so what is asked for is in
 * sight. Watered flowers stay in bloom for good.
 */
export function collectQuestThings(view: RenderView, quests: readonly QuestView[]): QuestThing[] {
  const size = 12 * PIXEL_SCALE * view.zoom;
  const inView = (at: number, extent: number) => at >= -size && at <= extent + size;
  return quests.flatMap((quest) =>
    quest.steps.flatMap((step, i) => {
      const { item } = step;
      if (!step.things || !item) return [];
      // Steps before the current one are done whole; later ones not at all.
      const past = quest.progress > i + 1,
        now = quest.progress === i + 1;
      return step.things.flatMap((at, n): QuestThing[] => {
        const done = past || (now && questGot(quest, n));
        const { sx: x, sy: y } = projectWorld(view, at.wx, at.wy, 0);
        const shown = (!done || STAYS.has(item)) && inView(x, view.viewportWidth);
        return shown && inView(y, view.viewportHeight) ? [{ item, x, y, size, done }] : [];
      });
    }),
  );
}

const xyz = ({ wx, wy, z }: Anchor) => [wx, wy, z] as const;
const finder = (entities: readonly Entity[]) => (id: number | undefined) =>
  id === undefined ? undefined : entities.find((e) => e.id === id);

/** The quests under way, one tracker chip each: those with something in hand
 * or at heel first, then those still looking. */
export function questTrackers(quests: readonly QuestView[]): QuestView[] {
  const bringing = (quest: QuestView) => {
    const step = questStepNow(quest);
    return step && step.do !== "take" && step.do !== "call" && step.do !== "collect";
  };
  return [
    ...quests.filter((quest) => bringing(quest)),
    ...quests.filter((quest) => questStepNow(quest) && !bringing(quest)),
  ];
}
