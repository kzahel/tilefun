import { PIXEL_SCALE } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import {
  type QuestItem,
  type QuestStepView,
  type QuestView,
  questActorItems,
  questDone,
  questGot,
  questHolding,
  questOffered,
  questPartBits,
  questPartDone,
  questStepNow,
  questThingResult,
  questWants,
} from "../quests/Quest.js";
import { nextQuestGate } from "../quests/QuestGates.js";
import { QUEST_HELD_SIZES } from "../quests/QuestItems.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { gap } from "../shared/gap.js";
import { deliveryLoadMark, deliveryMarks } from "./QuestDeliveryArt.js";

/** Edge marks keep clear of the buttons and tracker chips along the top and the
 * hotbar and touch buttons along the bottom. */
const INSET = { side: 34, picturedSide: 50, top: 100, bottom: 132 } as const;
/** Room one edge mark with a picture takes. */
const EDGE_ROOM = { x: 84, y: 54 } as const;
/** A quest on offer points itself out from this far away. */
const OFFER_RANGE = 3200;
/** Close to a giver, the ! opens into a picture of what is lost. */
const BUBBLE_RANGE = 110;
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
  timeWindow?: QuestView["timeWindow"];
}

function head(entity: Entity, height: number, alpha: number) {
  const pos = interpolatePosition(entity.position, entity.prevPosition, alpha);
  return { ...pos, z: (interpolateWz(entity, alpha) ?? 0) + height };
}

export type Anchor = { wx: number; wy: number; z: number };
type Mark = Pick<QuestMarker, "glyph" | "tone" | "picture" | "bubble" | "timeWindow">;
/** A mark, its anchor, whether it can show offscreen, and whether it only shows there. */
export type Placed = readonly [Anchor, Mark, boolean, boolean?];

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
  // The wider picture badge has an arrow that reaches 46 pixels from its center.
  const side = mark.picture ? INSET.picturedSide : INSET.side;
  // Intersect the centre-to-target ray with an inset viewport rectangle.
  const t = Math.min(
    dx === 0 ? Number.POSITIVE_INFINITY : (width / 2 - side) / Math.abs(dx),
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
const QUESTION: Mark = { glyph: "?", tone: "gold" };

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
    const { timeWindow } = quest;
    const near = distance <= BUBBLE_RANGE && !!giverEntity;
    const mark: Mark = near
      ? { glyph: "?", tone: "gold", picture: quest.picture, bubble: true, timeWindow }
      : { glyph: "!", tone: "gold", timeWindow };
    const load = deliveryLoadMark(quest, quest.steps[0], find, over);
    return [[giver, mark, distance <= OFFER_RANGE], ...(load ? [load] : [])];
  }
  const step = questStepNow(quest);
  if (!step) return finishedQuestMarks(quest, find, hearted, giverEntity, petEntity);
  const height = step.spot === "pet" ? PET_HEAD : step.spot === "place" ? PLACE_HEAD : GIVER_HEAD;
  const spot = step.spot === "giver" ? giver : over(find(step.actorId), step.at, height);
  const reminder =
    step.do === "match" && gap(viewer, giver) <= BUBBLE_RANGE
      ? { ...QUESTION, picture: questWants(quest), bubble: true as const }
      : { glyph: "?" as const, tone: "grey" as const };
  const waiting: Placed[] = giverEntity ? [[giver, reminder, false]] : [];
  if (quest.followers && (step.do === "call" || step.do === "home")) {
    const marks = quest.followers.flatMap((follower): Placed[] => {
      const actor = find(follower.id);
      if (follower.home) return [];
      if (follower.called) return hearted(actor, PET_HEAD);
      return [
        [
          over(actor, follower.at, PET_HEAD),
          { glyph: "!", tone: "gold", picture: quest.picture },
          true,
        ],
      ];
    });
    if (step.do === "home")
      marks.push([
        spot,
        { ...QUESTION, ...(step.destination ? { picture: step.destination } : {}) },
        true,
      ]);
    return [...waiting, ...marks];
  }
  if (step.delivery) return [...waiting, ...deliveryMarks(quest, step, spot, find, over)];
  if (step.parts) return [...waiting, ...partMarks(quest, step, find, alpha)];
  const heart =
    step.do === "escort" ? escortMarkers(quest, giver, giverEntity) : hearted(petEntity, PET_HEAD);
  return stepMarks(quest, step, spot, waiting, heart);
}

function escortMarkers(quest: QuestView, giver: Anchor, resident: Entity | undefined): Placed[] {
  if (quest.escort?.waiting) {
    const at = resident ? giver : { ...quest.escort.at, z: GIVER_HEAD };
    return [[at, { glyph: "!", tone: "gold", picture: "lantern", bubble: true }, true]];
  }
  return resident ? [[giver, GOLD_HEART, false]] : [];
}

/** The giver, pets and people who took part celebrate at the end. */
function finishedQuestMarks(
  quest: QuestView,
  find: (id: number | undefined) => Entity | undefined,
  hearted: (entity: Entity | undefined, height: number) => Placed[],
  giver: Entity | undefined,
  pet: Entity | undefined,
): Placed[] {
  const last = quest.steps.at(-1);
  const recipient = last?.spot === "person" ? last.actorId : undefined;
  const friends = quest.steps.flatMap((step) =>
    (step.parts ?? []).filter((part) => part.do === "bring").map((part) => part.actorId),
  );
  return [
    ...hearted(giver, GIVER_HEAD),
    ...[recipient, ...friends, ...(quest.witnessIds ?? [])].flatMap((id) =>
      hearted(find(id), GIVER_HEAD),
    ),
    ...hearted(pet, PET_HEAD),
    ...(quest.followers ?? []).flatMap(({ id }) => hearted(find(id), PET_HEAD)),
  ];
}

/** A list's marks: one for each part still to do, wherever it is, each with
 * its own picture; a friend walking along has a heart, and the spread a ?. */
function partMarks(
  quest: QuestView,
  step: QuestStepView,
  find: (id: number | undefined) => Entity | undefined,
  alpha: number,
): Placed[] {
  const marks: Placed[] = [];
  for (const [i, part] of (step.parts ?? []).entries()) {
    if (questPartDone(step, quest.got, i)) continue;
    const mark: Mark = { glyph: "!", tone: "gold", picture: part.item };
    const actor = find(part.actorId);
    const over: Anchor = actor
      ? head(actor, GIVER_HEAD, alpha)
      : { ...part.at, z: part.things ? PLACE_HEAD : GIVER_HEAD };
    // Things in sight show themselves; a mark only points the way to them.
    if (part.do === "collect") marks.push([over, mark, true, true]);
    else if (((quest.led ?? 0) >> i) & 1) {
      if (actor) marks.push([over, GOLD_HEART, false]);
      marks.push([{ ...(quest.spread ?? quest.giver), z: PLACE_HEAD }, QUESTION, true]);
    } else marks.push([over, mark, true]);
  }
  return marks;
}

/** The marks of a step under way: `waiting` is the grey ? over a giver in view,
 * `heart` the one that rides with a found pet. */
function stepMarks(
  quest: QuestView,
  step: QuestStepView,
  spot: Anchor,
  waiting: Placed[],
  heart: Placed[],
): Placed[] {
  if (step.things && step.fixtureHeight !== undefined) {
    const z = step.fixtureHeight + 10;
    return step.things.flatMap((at, i): Placed[] =>
      questGot(quest, i)
        ? []
        : [[{ ...at, z }, { ...QUESTION, picture: step.item ?? questWants(quest) }, true]],
    );
  }
  // Several things in sight show themselves; a mark only points the way back to them.
  if (step.things && (step.result || step.resultsInOrder))
    return step.things.flatMap((at, i): Placed[] =>
      questGot(quest, i)
        ? []
        : [
            [
              { ...at, z: PLACE_HEAD },
              { ...QUESTION, picture: step.item ?? questWants(quest) },
              true,
              true,
            ],
          ],
    );
  if (step.things)
    return [
      ...(step.do === "collect" ? waiting : []),
      [spot, { glyph: "!", tone: "gold", picture: questWants(quest) }, true, true],
    ];
  if (step.do === "use" && step.result)
    return [[spot, { ...QUESTION, picture: questWants(quest) }, true, true]];
  switch (step.do) {
    case "match":
      // Point toward the beds as a group. The child matches the picture there.
      return [...waiting, [spot, { ...QUESTION, picture: questWants(quest) }, true, true]];
    case "collect":
    case "gather":
    case "deliver":
    case "board":
      return waiting;
    case "gates": {
      if (quest.gateInFlight) return [];
      const run = step.gateRun;
      const next = run?.gates[nextQuestGate(run, quest.got)];
      return next
        ? [
            [
              { ...next.at, z: (next.minHeight ?? 0) + PLACE_HEAD },
              { ...QUESTION, picture: step.item ?? quest.picture },
              true,
              true,
            ],
          ]
        : [];
    }
    case "take":
    case "call":
      // On screen the pet or keeper is marked itself; off screen the picture shows the way.
      return [...waiting, [spot, { glyph: "!", tone: "gold", picture: questWants(quest) }, true]];
    case "spot":
      return [...waiting, [spot, { glyph: "!", tone: "gold", picture: quest.picture }, true, true]];
    case "give":
    case "use":
    case "escort":
      return [
        [spot, { ...QUESTION, ...(step.destination ? { picture: step.destination } : {}) }, true],
        ...(step.do === "escort" || quest.steps[quest.progress - 2]?.do === "spot" ? heart : []),
      ];
    case "home":
      // A found pet goes home with a heart overhead.
      return [[spot, QUESTION, true], ...heart];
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
  return apart(markers);
}

/** Edge marks that would lie on top of one another step aside along their
 * edge, so each picture of a list can be read. */
function apart(markers: QuestMarker[]): QuestMarker[] {
  const placed: QuestMarker[] = [];
  for (const marker of markers) {
    if (marker.offscreen)
      for (let tries = 0; tries < 4; tries++) {
        const hit = placed.find(
          (other) =>
            other.offscreen &&
            Math.abs(other.x - marker.x) < EDGE_ROOM.x &&
            Math.abs(other.y - marker.y) < EDGE_ROOM.y,
        );
        if (!hit) break;
        // Along a top or bottom edge sideways, along a side edge up or down.
        if (Math.abs(Math.sin(marker.angle)) > Math.abs(Math.cos(marker.angle)))
          marker.x = hit.x + (marker.x < hit.x ? -EDGE_ROOM.x : EDGE_ROOM.x);
        else marker.y = hit.y + (marker.y < hit.y ? -EDGE_ROOM.y : EDGE_ROOM.y);
      }
    placed.push(marker);
  }
  return placed;
}

/** What the last step done stood up at its place, if it did: a ladder by its
 * tree. A step with several things leaves nothing standing. */
function standing(quest: QuestView): { item: QuestItem; at: PositionComponent } | undefined {
  const used = questOffered(quest) ? -1 : Math.min(quest.progress, quest.steps.length + 1) - 2;
  const step = quest.steps[used];
  if (step?.do !== "use" || step.things || step.result) return undefined;
  const item = questHolding({ ...quest, progress: used + 1 }).at(-1);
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
 * who holds it, held out by an actor, or standing at its place (a ladder against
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
    for (const { actorId, item, size } of questActorItems(quest)) {
      const actor = find(actorId);
      if (!actor) continue;
      const { wx, wy, z } = head(actor, 14, alpha);
      const { sx, sy } = projectWorld(view, wx + 7, wy + 3, z);
      held.push({ item, x: sx, y: sy, size: size * scale });
    }
    const items = questHolding(quest);
    const holder = items.length ? find(quest.holderId) : undefined;
    if (holder) {
      const { sx, sy } = projectWorld(view, ...xyz(head(holder, heldHeight(holder), alpha)));
      // Several things are held up side by side.
      for (const [i, item] of items.entries())
        held.push({
          item,
          x: sx + (i - (items.length - 1) / 2) * 13 * scale,
          y: sy,
          size: (QUEST_HELD_SIZES[item] ?? 12) * scale,
        });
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
  /** A place may show just its ring until a picture is left there. */
  item?: QuestItem;
  /** A fixture sits still while waiting. */
  fixed?: true;
  /** A fixture is visible before its step is active. */
  hideRing?: boolean;
  /** Age of a friendly retry wobble, as a fraction of its duration. */
  wobble?: number;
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
export function collectQuestThings(
  view: RenderView,
  quests: readonly QuestView[],
  wobbleAge?: (questId: string) => number | undefined,
): QuestThing[] {
  const scale = PIXEL_SCALE * view.zoom;
  const draw: PlaceThing = (at, worldSize, thing, z = 0) => {
    const { sx: x, sy: y } = projectWorld(view, at.wx, at.wy, z);
    const size = worldSize * scale;
    const inView = (at: number, extent: number) => at >= -size && at <= extent + size;
    return inView(x, view.viewportWidth) && inView(y, view.viewportHeight)
      ? [{ x, y, size, ...thing }]
      : [];
  };
  return quests.flatMap((quest) =>
    quest.steps.flatMap((step, i) => stepThings(quest, step, i + 1, draw, wobbleAge)),
  );
}

type PlaceThing = (
  at: PositionComponent,
  size: number,
  thing: Omit<QuestThing, "x" | "y" | "size">,
  z?: number,
) => QuestThing[];

function stepThings(
  quest: QuestView,
  step: QuestStepView,
  number: number,
  draw: PlaceThing,
  wobbleAge?: (questId: string) => number | undefined,
): QuestThing[] {
  const past = quest.progress > number;
  const now = quest.progress === number;
  if (step.match) {
    const miss = now ? quest.matchMiss : undefined;
    return step.match.options.flatMap(({ at, item }, option) => {
      if (past && item === step.item) return [];
      const wobble = miss?.option === option ? wobbleAge?.(quest.id) : undefined;
      return draw(at, 18, {
        item,
        done: false,
        fixed: true,
        hideRing: past,
        ...(wobble === undefined ? {} : { wobble }),
      });
    });
  }
  if ((step.do === "give" || step.do === "escort") && step.result?.at) {
    const { at, size, item } = step.result;
    return past ? draw(at, size, { item, done: true }) : [];
  }
  if (step.do === "use" && (step.result || step.resultsInOrder))
    return usedThingPictures(quest, step, number, draw);
  return lying(step).flatMap(({ item, things, from }) =>
    things.flatMap((at, n) => {
      const done = past || (now && questGot(quest, from + n));
      return !done || STAYS.has(item) ? draw(at, 12, { item, done }) : [];
    }),
  );
}

/** A use step's fixtures and the pictures left at their places. */
function usedThingPictures(
  quest: QuestView,
  step: QuestStepView,
  number: number,
  draw: PlaceThing,
) {
  const past = quest.progress > number;
  const now = quest.progress === number;
  const { result } = step;
  if (step.things)
    return step.things.flatMap((at, n) => {
      const done = past || (now && questGot(quest, n));
      const picture = done ? questThingResult(quest, step, number, n) : undefined;
      const size = picture?.size ?? result?.size ?? 16;
      if (step.fixtureHeight !== undefined)
        return picture ? draw(at, size, { item: picture.item, done }, step.fixtureHeight) : [];
      const item = done ? picture?.item : step.item;
      return draw(at, size, { ...(item ? { item } : {}), done, fixed: true });
    });
  if (!result) return [];
  const at = result.at ?? step.at;
  if (past) return draw(at, result.size, { item: result.item, done: true });
  if (step.item)
    return draw(at, result.size, {
      item: step.item,
      done: false,
      fixed: true,
      hideRing: !now || step.bedUse?.action === "tip",
    });
  return now ? draw(step.at, 16, { done: false }) : [];
}

/** A step's things on the ground and the first bit of `got` they answer to:
 * its own, or those of a list's `collect` parts. */
function lying(step: QuestStepView) {
  if (step.things && step.item) return [{ item: step.item, things: step.things, from: 0 }];
  const bits = questPartBits(step);
  return (step.parts ?? []).flatMap((part, i) =>
    part.things ? [{ item: part.item, things: part.things, from: bits[i]?.from ?? 0 }] : [],
  );
}

/** A quest's blanket on the ground: bare until the quest is done, then laid. */
export interface QuestSpread {
  x: number;
  y: number;
  /** World scale: pixel scale times zoom. */
  scale: number;
  laid: boolean;
}

export function collectQuestSpreads(view: RenderView, quests: readonly QuestView[]): QuestSpread[] {
  const scale = PIXEL_SCALE * view.zoom;
  return quests.flatMap((quest) => {
    if (quest.kind !== "picnic" || !quest.spread) return [];
    const { sx: x, sy: y } = projectWorld(view, quest.spread.wx, quest.spread.wy, 0);
    const far = 40 * scale;
    if (x < -far || x > view.viewportWidth + far || y < -far || y > view.viewportHeight + far)
      return [];
    return [{ x, y, scale, laid: questDone(quest) }];
  });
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
