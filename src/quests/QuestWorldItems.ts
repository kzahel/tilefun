import { ELEVATION_PX, TILE_SIZE } from "../config/constants.js";
import type { PositionComponent } from "../entities/Entity.js";
import { onPixelGrid } from "../rendering/PixelGrid.js";
import {
  type QuestItem,
  type QuestStepView,
  type QuestView,
  questDone,
  questGot,
  questPartBits,
  questStepNow,
  questThingResult,
} from "./Quest.js";
import { nextQuestGate } from "./QuestGates.js";

/** Done things that stay where they are; the rest are gone once done. */
const STAYS: ReadonlySet<QuestItem> = new Set(["flower"]);
/** Margin beyond the view cull rectangle so wide blankets and bobbing items never pop at edges. */
const CULL_PAD = 64;

export interface WorldRectBounds {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface CollectQuestWorldOptions {
  /** Age of a friendly retry wobble (0..1) for a match quest's wrong option. */
  readonly wobbleAge?: ((questId: string) => number | undefined) | undefined;
  /** Terrain height lookup for placing items on raised tiles. */
  readonly world?: { getHeightAt(tx: number, ty: number): number } | undefined;
  /** World-space cull rectangle; when omitted, all items are collected. */
  readonly cull?: WorldRectBounds | undefined;
  /** Top-down pixel grid scale for locking static world items to the scene grid. */
  readonly pixelGrid?: number | undefined;
  /** The quest whose thanks are showing: its finish flag waves. */
  readonly celebrated?: string | undefined;
}

/** One of a step's things in world space: still to do, or done and staying (e.g. watered flower). */
export interface WorldQuestThing {
  /** A place may show just its ring until a picture is left there. */
  readonly item?: QuestItem | undefined;
  /** A fixture sits still while waiting. */
  readonly fixed?: true | undefined;
  /** A fixture is visible before its step is active. */
  readonly hideRing?: boolean | undefined;
  /** Age of a friendly retry wobble, as a fraction of its duration. */
  readonly wobble?: number | undefined;
  /** Mounted at height on an existing world prop (e.g. a mailbox flag). */
  readonly fixture?: true | undefined;
  /** Drawn at rest though its picture can move (a finish flag between cheers). */
  readonly still?: true | undefined;
  readonly wx: number;
  readonly wy: number;
  readonly z: number;
  /** Height/diameter in world pixels. */
  readonly size: number;
  readonly done: boolean;
  /** Stable phase index for bobbing and pulsing animations. */
  readonly index: number;
}

/** A quest's picnic blanket in world space: bare until the quest is done, then laid. */
export interface WorldQuestSpread {
  readonly wx: number;
  readonly wy: number;
  readonly z: number;
  readonly laid: boolean;
}

export function terrainZ(world: CollectQuestWorldOptions["world"], wx: number, wy: number): number {
  if (!world) return 0;
  return world.getHeightAt(Math.floor(wx / TILE_SIZE), Math.floor(wy / TILE_SIZE)) * ELEVATION_PX;
}

export function snap(value: number, grid: number | undefined): number {
  return grid ? onPixelGrid(value, grid) : value;
}

export function inBounds(
  wx: number,
  wy: number,
  z: number,
  size: number,
  cull: WorldRectBounds | undefined,
): boolean {
  if (!cull) return true;
  const pad = size + CULL_PAD;
  const screenY = wy - z;
  return (
    wx >= cull.left - pad &&
    wx <= cull.right + pad &&
    screenY >= cull.top - pad &&
    screenY <= cull.bottom + pad
  );
}

type PlaceThing = (
  at: PositionComponent,
  size: number,
  thing: Omit<WorldQuestThing, "wx" | "wy" | "z" | "size" | "index">,
  liftZ?: number,
) => void;

/**
 * Ground-placed quest things in world space: each one lying where it is until
 * done, from the moment its quest is on offer, so what is asked for is in sight.
 * Watered flowers and completed results stay for good.
 */
export function collectWorldQuestThings(
  quests: readonly QuestView[],
  options: CollectQuestWorldOptions = {},
): WorldQuestThing[] {
  const { wobbleAge, world, cull, pixelGrid, celebrated } = options;
  const out: WorldQuestThing[] = [];
  let index = 0;
  const place: PlaceThing = (at, size, thing, liftZ = 0) => {
    const thingIndex = index++;
    const z = terrainZ(world, at.wx, at.wy) + liftZ;
    if (!inBounds(at.wx, at.wy, z, size, cull)) return;
    out.push({
      wx: snap(at.wx, pixelGrid),
      wy: snap(at.wy, pixelGrid),
      z: snap(z, pixelGrid),
      size,
      index: thingIndex,
      ...thing,
    });
  };
  for (const quest of quests) {
    for (const [i, step] of quest.steps.entries())
      if (step.gateRun) collectGateThings(quest, step, i + 1, place, quest.id === celebrated);
      else collectStepThings(quest, step, i + 1, place, wobbleAge);
  }
  return out;
}

function collectStepThings(
  quest: QuestView,
  step: QuestStepView,
  number: number,
  place: PlaceThing,
  wobbleAge?: (questId: string) => number | undefined,
): void {
  const past = quest.progress > number;
  const now = quest.progress === number;
  if (step.match) {
    collectMatchThings(quest, step, past, now, place, wobbleAge);
    return;
  }
  if ((step.do === "give" || step.do === "escort") && step.result?.at) {
    if (past) place(step.result.at, step.result.size, { item: step.result.item, done: true });
    return;
  }
  if (step.do === "use" && (step.result || step.resultsInOrder)) {
    collectUsedThings(quest, step, number, place);
    return;
  }
  collectLyingThings(quest, step, past, now, place);
}

/** Flags beside the crossing lines of the run under way, then the finish flag
 * the run leaves behind (waving while its thanks show). */
function collectGateThings(
  quest: QuestView,
  step: QuestStepView,
  number: number,
  place: PlaceThing,
  celebrated: boolean,
): void {
  const run = step.gateRun;
  if (!run) return;
  if (quest.progress > number) {
    const { result } = step;
    if (!result) return;
    const waving = celebrated && questDone(quest);
    place(result.at ?? step.at, result.size, {
      item: result.item,
      done: true,
      ...(waving ? {} : { still: true }),
    });
    return;
  }
  if (questStepNow(quest) !== step) return;
  const next = nextQuestGate(run, quest.got);
  for (const [i, gate] of run.gates.entries()) {
    if (gate.airborne || (i === next && quest.gateInFlight)) continue;
    const [fx, fy] = gate.forward;
    for (const side of [-1, 1]) {
      const at = {
        wx: gate.at.wx - fy * gate.halfWidth * side,
        wy: gate.at.wy + fx * gate.halfWidth * side,
      };
      place(at, 24, { item: "race-flag", done: true, fixed: true, still: true });
    }
  }
}

function collectMatchThings(
  quest: QuestView,
  step: QuestStepView,
  past: boolean,
  now: boolean,
  place: PlaceThing,
  wobbleAge?: (questId: string) => number | undefined,
): void {
  const miss = now ? quest.matchMiss : undefined;
  for (const [option, { at, item }] of (step.match?.options ?? []).entries()) {
    if (past && item === step.item) continue;
    const wobble = miss?.option === option ? wobbleAge?.(quest.id) : undefined;
    place(at, 18, {
      item,
      done: false,
      fixed: true,
      hideRing: past,
      ...(wobble === undefined ? {} : { wobble }),
    });
  }
}

function collectLyingThings(
  quest: QuestView,
  step: QuestStepView,
  past: boolean,
  now: boolean,
  place: PlaceThing,
): void {
  for (const { item, things, from } of lying(step)) {
    for (const [n, at] of things.entries()) {
      const done = past || (now && questGot(quest, from + n));
      if (!done || STAYS.has(item)) place(at, 12, { item, done });
    }
  }
}

/** A use step's fixtures and the pictures left at their places. */
function collectUsedThings(
  quest: QuestView,
  step: QuestStepView,
  number: number,
  place: PlaceThing,
): void {
  const past = quest.progress > number;
  const now = quest.progress === number;
  if (step.things) {
    collectMultiUseThings(quest, step, number, past, now, place);
    return;
  }
  collectSingleUseThing(step, past, now, place);
}

function collectMultiUseThings(
  quest: QuestView,
  step: QuestStepView,
  number: number,
  past: boolean,
  now: boolean,
  place: PlaceThing,
): void {
  const { result } = step;
  for (const [n, at] of (step.things ?? []).entries()) {
    const done = past || (now && questGot(quest, n));
    const picture = done ? questThingResult(quest, step, number, n) : undefined;
    const size = picture?.size ?? result?.size ?? 16;
    if (step.fixtureHeight !== undefined) {
      if (picture) place(at, size, { item: picture.item, done, fixture: true }, step.fixtureHeight);
      continue;
    }
    const item = done ? picture?.item : step.item;
    place(at, size, { ...(item ? { item } : {}), done, fixed: true });
  }
}

function collectSingleUseThing(
  step: QuestStepView,
  past: boolean,
  now: boolean,
  place: PlaceThing,
): void {
  const { result } = step;
  if (!result) return;
  const at = result.at ?? step.at;
  if (past) {
    place(at, result.size, { item: result.item, done: true });
    return;
  }
  if (step.item) {
    place(at, result.size, {
      item: step.item,
      done: false,
      fixed: true,
      hideRing: !now || step.bedUse?.action === "tip",
    });
    return;
  }
  if (now) place(step.at, 16, { done: false });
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

/** Picnic blankets on the ground in world space. */
export function collectWorldQuestSpreads(
  quests: readonly QuestView[],
  options: Pick<CollectQuestWorldOptions, "world" | "cull" | "pixelGrid"> = {},
): WorldQuestSpread[] {
  const { world, cull, pixelGrid } = options;
  const out: WorldQuestSpread[] = [];
  for (const quest of quests) {
    if (quest.kind !== "picnic" || !quest.spread) continue;
    const { wx, wy } = quest.spread;
    const z = terrainZ(world, wx, wy);
    if (!inBounds(wx, wy, z, 40, cull)) continue;
    out.push({
      wx: snap(wx, pixelGrid),
      wy: snap(wy, pixelGrid),
      z: snap(z, pixelGrid),
      laid: questDone(quest),
    });
  }
  return out;
}
