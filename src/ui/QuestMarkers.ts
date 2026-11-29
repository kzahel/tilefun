import type { Entity, PositionComponent } from "../entities/Entity.js";
import {
  type QuestStepView,
  type QuestView,
  questDone,
  questGot,
  questOffered,
  questPartDone,
  questStepNow,
  questWants,
} from "../quests/Quest.js";
import { nextQuestGate } from "../quests/QuestGates.js";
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

/**
 * Where a view shows a world point: a 3D eye's projection (first and third
 * person), or the fixed top-down projection when a `RenderView` is given. A
 * point behind the eye has `behind` set and a direction from the centre only.
 */
export interface MarkerScreen {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  project(wx: number, wy: number, z: number): { sx: number; sy: number; behind?: boolean };
}

function onScreen(view: RenderView | MarkerScreen, { wx, wy, z }: Anchor) {
  return "project" in view ? view.project(wx, wy, z) : projectWorld(view, wx, wy, z);
}
type Mark = Pick<QuestMarker, "glyph" | "tone" | "picture" | "bubble" | "timeWindow">;
/** A mark, its anchor, whether it can show offscreen, and whether it only shows there. */
export type Placed = readonly [Anchor, Mark, boolean, boolean?];

/** The mark at its anchor, or on the view's inset edge toward an off-screen one. */
function place(
  view: RenderView | MarkerScreen,
  [target, mark, edge, away]: Placed,
): QuestMarker | undefined {
  const { viewportWidth: width, viewportHeight: height } = view;
  const screen: { sx: number; sy: number; behind?: boolean } = onScreen(view, target);
  const margin = INSET.side / 2;
  const offscreen =
    !!screen.behind ||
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

/** A mark drawn in the world itself (the 3D scene): an `!`, `?`, heart or
 * offer bubble over its anchor. */
export type WorldQuestMark = Anchor & Mark;

/**
 * The marks every 3D camera draws in the world for one view's player
 * (`viewer`): those over people, pets and places, wherever they are. Marks that
 * only point the way to something off screen are left to `collectQuestMarkers`.
 */
export function collectWorldQuestMarks(
  quests: readonly QuestView[],
  entities: readonly Entity[],
  viewer: PositionComponent,
  alpha: number,
  thanked?: string,
): WorldQuestMark[] {
  const find = finder(entities);
  const marks: WorldQuestMark[] = [];
  for (const quest of quests) {
    if (questDone(quest) && quest.id !== thanked) continue;
    for (const [at, mark, , away] of questMarks(quest, find, viewer, alpha))
      if (!away) marks.push({ ...at, ...mark });
  }
  return marks;
}

/** Markers for one view's screen. `viewer` is the view's own player. `thanked` is
 * a quest finished moments ago: hearts over its giver and its pet or friend. */
export function collectQuestMarkers(
  view: RenderView | MarkerScreen,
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
