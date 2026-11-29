import { isBoat } from "../boats/Boat.js";
import { ELEVATION_PX, TILE_SIZE } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { onPixelGrid } from "../rendering/PixelGrid.js";
import { DUMP_BED, hasDumpBed, pitchAbout } from "../traffic/DumpBed.js";
import { vehicleNoseHeading } from "../traffic/Vehicle.js";
import { isDrivable } from "../traffic/VehicleSeats.js";
import {
  type QuestItem,
  type QuestView,
  questActorItems,
  questDone,
  questHolding,
  questOffered,
  questStepNow,
} from "./Quest.js";
import { QUEST_HELD_SIZES } from "./QuestItems.js";

/** A used thing stands beside its place: a ladder east of the trunk, where the pet climbs down. */
const STOOD = { dx: 15, dy: 2, z: 17 } as const;
const DEFAULT_HELD_SIZE = 12;
const SIDE_BY_SIDE_SPACING = 13;

/** A carried, handed or standing quest item anchored in world space (game axes: X east, Y south, Z up). */
export interface WorldQuestHeld {
  readonly item: QuestItem;
  readonly wx: number;
  readonly wy: number;
  readonly z: number;
  /** Horizontal offset along the camera's right axis in world pixels, for items held side by side. */
  readonly spread: number;
  /** Nominal height in world pixels. */
  readonly size: number;
  /** Standing where it was used, rather than held overhead. */
  readonly standing?: true;
}

export interface CollectQuestHeldOptions {
  /** Quest finished moments ago: keeps a standing item (e.g. ladder) visible while thanking. */
  readonly thanked?: string | undefined;
  /** Terrain height lookup when an entity has no explicit `wz` or for standing items. */
  readonly world?: { getHeightAt(tx: number, ty: number): number } | undefined;
  /** Top-down pixel grid scale: locks held items to the character's snapped screen grid. */
  readonly pixelGrid?: number | undefined;
  /** Viewer's own body hidden in first-person eye view. */
  readonly excludeEntityId?: number | undefined;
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

function terrainZ(world: CollectQuestHeldOptions["world"], wx: number, wy: number): number {
  if (!world) return 0;
  return world.getHeightAt(Math.floor(wx / TILE_SIZE), Math.floor(wy / TILE_SIZE)) * ELEVATION_PX;
}

function entityBaseZ(
  entity: Entity,
  pos: PositionComponent,
  alpha: number,
  world: CollectQuestHeldOptions["world"],
): number {
  const wz = interpolateWz(entity, alpha);
  if (wz !== undefined) return wz;
  const curJumpZ = entity.jumpZ ?? 0;
  const lerpedJumpZ =
    entity.prevJumpZ !== undefined
      ? entity.prevJumpZ + (curJumpZ - entity.prevJumpZ) * alpha
      : curJumpZ;
  return terrainZ(world, pos.wx, pos.wy) + lerpedJumpZ;
}

function snap(value: number, grid: number | undefined): number {
  return grid ? onPixelGrid(value, grid) : value;
}

/** Visual half-height above center: a carried ladder lies sideways, so it needs less vertical room. */
function visualHalfHeight(item: QuestItem, size: number): number {
  return item === "ladder" ? size * 0.25 : size * 0.5;
}

/** Height above the holder's feet so the carried item sits just over their head
 * (or vehicle roof while driving) without clipping into a 3D head or roof. */
function holderClearance(
  holder: Entity,
  vehicle: Entity | undefined,
  maxHalfHeight: number,
): number {
  const frameHeight = Math.min(40, Math.max(16, holder.sprite?.spriteHeight ?? 32));
  const head =
    frameHeight <= 20
      ? frameHeight + maxHalfHeight + 1
      : Math.max(frameHeight + 4, frameHeight - 4 + maxHalfHeight + 1);
  if (vehicle && isDrivable(vehicle) && !isBoat(vehicle))
    return Math.max(head, (vehicle.collider?.physicalHeight ?? 24) + maxHalfHeight + 4);
  return head;
}

function appendActorItems(
  held: WorldQuestHeld[],
  quest: QuestView,
  byId: ReadonlyMap<number, Entity>,
  alpha: number,
  options: CollectQuestHeldOptions,
): void {
  const { world, pixelGrid, excludeEntityId } = options;
  for (const { actorId, item, size } of questActorItems(quest)) {
    if (actorId === undefined || actorId === excludeEntityId) continue;
    const actor = byId.get(actorId);
    if (!actor) continue;
    const pos = interpolatePosition(actor.position, actor.prevPosition, alpha);
    const baseZ = entityBaseZ(actor, pos, alpha, world);
    held.push({
      item,
      wx: snap(pos.wx, pixelGrid) + 7,
      wy: snap(pos.wy, pixelGrid) + 3,
      z: snap(baseZ, pixelGrid) + 14,
      spread: 0,
      size,
    });
  }
}

function appendHolderItems(
  held: WorldQuestHeld[],
  quest: QuestView,
  byId: ReadonlyMap<number, Entity>,
  alpha: number,
  options: CollectQuestHeldOptions,
): void {
  const items = questHolding(quest);
  const { world, pixelGrid, excludeEntityId } = options;
  if (!items.length || quest.holderId === undefined || quest.holderId === excludeEntityId) return;
  const holder = byId.get(quest.holderId);
  if (!holder) return;
  const pos = interpolatePosition(holder.position, holder.prevPosition, alpha);
  const wx = snap(pos.wx, pixelGrid);
  const wy = snap(pos.wy, pixelGrid);
  const snappedZ = snap(entityBaseZ(holder, pos, alpha, world), pixelGrid);
  const vehicle = holder.parentId === undefined ? undefined : byId.get(holder.parentId);
  const maxHalf = items.reduce(
    (max, item) =>
      Math.max(max, visualHalfHeight(item, QUEST_HELD_SIZES[item] ?? DEFAULT_HELD_SIZE)),
    0,
  );
  const z = snappedZ + holderClearance(holder, vehicle, maxHalf);
  for (const [i, item] of items.entries()) {
    held.push({
      item,
      wx,
      wy,
      z,
      spread: (i - (items.length - 1) / 2) * SIDE_BY_SIDE_SPACING,
      size: QUEST_HELD_SIZES[item] ?? DEFAULT_HELD_SIZE,
    });
  }
}

function appendStandingItem(
  held: WorldQuestHeld[],
  quest: QuestView,
  options: CollectQuestHeldOptions,
): void {
  const { thanked, world, pixelGrid } = options;
  const stood = questDone(quest) && quest.id !== thanked ? undefined : standing(quest);
  if (!stood) return;
  held.push({
    item: stood.item,
    wx: snap(stood.at.wx + STOOD.dx, pixelGrid),
    wy: snap(stood.at.wy + STOOD.dy, pixelGrid),
    z: snap(terrainZ(world, stood.at.wx, stood.at.wy) + STOOD.z, pixelGrid),
    spread: 0,
    size: STOOD.z * 2,
    standing: true,
  });
}

/** The shared load rides in the working truck's bed while the job is under way,
 * tipping with it. */
function appendDirtLoad(
  held: WorldQuestHeld[],
  quest: QuestView,
  byId: ReadonlyMap<number, Entity>,
  alpha: number,
  options: CollectQuestHeldOptions,
): void {
  const now = questStepNow(quest);
  if (quest.steps[quest.progress - 2]?.bedUse?.action !== "load" && now?.bedUse?.action !== "tip")
    return;
  const id = now?.delivery?.vehicle.id;
  const truck = id === undefined ? undefined : byId.get(id);
  if (!truck || !hasDumpBed(truck)) return;
  const pos = interpolatePosition(truck.position, truck.prevPosition, alpha);
  const nose = vehicleNoseHeading(truck);
  const { x, z } = pitchAbout(
    DUMP_BED.center.x,
    DUMP_BED.floorZ + 14,
    DUMP_BED.hinge,
    truck.vehicleBedTilt ?? 0,
  );
  held.push({
    item: "dirt-pile",
    wx: pos.wx + x * Math.cos(nose),
    wy: pos.wy + x * Math.sin(nose),
    z: entityBaseZ(truck, pos, alpha, options.world) + z,
    spread: 0,
    size: 28,
    standing: true,
  });
}

/**
 * World-space positions for every carried, handed or standing quest item:
 * relative to the character or place in 3D world coordinates so buildings,
 * trees, walls and vehicles occlude them naturally.
 */
export function collectWorldQuestHeld(
  quests: readonly QuestView[],
  entities: readonly Entity[],
  alpha: number,
  options: CollectQuestHeldOptions = {},
): WorldQuestHeld[] {
  const byId = new Map<number, Entity>();
  for (const entity of entities) if (!byId.has(entity.id)) byId.set(entity.id, entity);
  const held: WorldQuestHeld[] = [];
  for (const quest of quests) {
    appendActorItems(held, quest, byId, alpha, options);
    appendHolderItems(held, quest, byId, alpha, options);
    appendStandingItem(held, quest, options);
    appendDirtLoad(held, quest, byId, alpha, options);
  }
  return held;
}
