import type { ClientStateView } from "../client/ClientStateView.js";
import type { Entity } from "../entities/Entity.js";
import { farmChoice, farmGateChoice } from "../farming/FarmInteraction.js";
import { postalChoice } from "../farming/PostalInteraction.js";
import { buildingRecipe } from "../generation/regional/BuildingRecipes.js";
import { civicBuilding } from "../generation/regional/CivicBuildings.js";
import { buildingDoors, exteriorDoors } from "../interiors/BuildingDoors.js";
import {
  atDoorThreshold,
  DoorApproach,
  type DoorApproachTarget,
  doorwayReached,
  towardDoor,
} from "../interiors/DoorTraversal.js";
import type { Inventory } from "../inventory/Inventory.js";
import { type QuestChoice, type QuestView, questDone } from "../quests/Quest.js";
import { nearestStationBench } from "../railway/StationBench.js";
import { quantizeAxis } from "../shared/binaryCodec.js";
import { bedChoice } from "../sky/BedSleep.js";
import { isExcavator } from "../traffic/Excavator.js";
import { isForklift } from "../traffic/Forklift.js";
import { isMobileCrane } from "../traffic/MobileCrane.js";
import { boardingDistance, isBoardableTrain, occupiedSeat } from "../traffic/VehicleSeats.js";
import { boardingCandidate, type EquipmentRequest, equipmentPrompt } from "./VehicleEquipment.js";

/**
 * The E/F place choices of one seat (226): the vehicle it can get into or out of, a
 * train to call, its equipment action, and the door it can take. Seat 0's page
 * controls and guests' prompts read the same choices over their own seat's view.
 */

/** A seat's view of the replica: its own body (predicted where the predictor
 * publishes it), its authoritative pose, and the shared world around it. */
export type PlaceView = Pick<
  ClientStateView,
  "playerEntity" | "entities" | "props" | "editorEnabled" | "interior" | "serverPlayerPosition"
> & {
  quests?: readonly QuestView[];
  world?: Pick<ClientStateView["world"], "getHeightAt">;
  hasSky?: boolean;
};

export function worldInteraction(
  view: PlaceView,
  quest: QuestChoice | undefined,
  inventory: Inventory | undefined,
  hasSky = view.hasSky,
) {
  if (view.interior) return bedChoice(view, hasSky);
  return (
    quest ??
    postalChoice(view.playerEntity, view.props, inventory) ??
    farmGateChoice(view.playerEntity, view.props) ??
    farmChoice(view.playerEntity, view.entities, inventory) ??
    bedChoice(view, hasSky)
  );
}

export type VehicleRequest =
  | { type: "call-train"; benchId: number }
  | { type: "enter-vehicle"; entityId: number }
  | { type: "exit-vehicle" }
  | EquipmentRequest;

export type DoorRequest =
  | { type: "enter-building"; featureId: string; doorId?: string; walkThrough?: boolean }
  | { type: "exit-building"; doorId?: string; walkThrough?: boolean };

export type WorkArmKind = "crane" | "excavator" | "forklift";

export interface VehicleChoice {
  /** Get in or out, or call a train; null when there is none or it is not allowed. */
  readonly request: VehicleRequest | null;
  /** Label for the current seat or station action. */
  readonly label: string;
  /** The one contextual equipment action (right a car, dump bed, tow, transporter). */
  readonly equipment: { request: EquipmentRequest; label: string } | null;
  /** The target; a message about it is stale once this changes. */
  readonly key: string;
  /** The player is inside a vehicle. */
  readonly inside: boolean;
  readonly ridingTrain?: boolean;
  readonly workArm?: { id: number; kind: WorkArmKind };
}

export function vehicleChoice(view: PlaceView, allowed: boolean): VehicleChoice {
  const p = view.playerEntity,
    entities = view.entities,
    current = occupiedSeat(p, entities);
  const nearby =
    current ??
    boardingCandidate(
      p,
      entities,
      (entity) =>
        !!view.quests?.some((quest) => {
          if (questDone(quest)) return false;
          const delivery = quest.steps[Math.max(0, quest.progress - 1)]?.delivery;
          return !!delivery?.tow && delivery.load?.id === entity.id;
        }),
    );
  const equipment = equipmentPrompt(view, allowed);
  const bench = current ? undefined : stationBench(view, nearby);
  const candidate = bench ? undefined : nearby;
  const key = current
    ? `inside:${current.id}`
    : candidate
      ? `near:${candidate.id}`
      : equipment
        ? `${equipment.request.type}:${equipment.request.entityId}`
        : bench
          ? `station:${bench.id}`
          : "";
  const request = allowed && !view.editorEnabled ? seatRequest(current, candidate, bench) : null;
  const armKind = current && workArmKind(current);
  return {
    request,
    label: seatLabel(!!current, candidate, !!bench),
    equipment,
    key,
    inside: !!current,
    ...(isBoardableTrain(current) && { ridingTrain: true }),
    ...(allowed && !view.editorEnabled && current && armKind && !equipment
      ? { workArm: { id: current.id, kind: armKind } }
      : {}),
  };
}

/** Let the bench call the service while the player is closer to it than the carriage. */
function stationBench(view: PlaceView, vehicle: Entity | undefined) {
  if (vehicle && !isBoardableTrain(vehicle)) return undefined;
  const player = view.playerEntity;
  const bench = nearestStationBench(player, view.props);
  return bench && (!vehicle || boardingDistance(player, bench) < boardingDistance(player, vehicle))
    ? bench
    : undefined;
}

function seatLabel(inside: boolean, candidate: Entity | undefined, atBench: boolean): string {
  if (inside) return "Get out";
  if (atBench) return "Call train";
  if (isBoardableTrain(candidate)) return "Board train";
  return candidate && isForklift(candidate) ? "Drive forklift" : "Drive car";
}

function workArmKind(entity: { type: string }): WorkArmKind | undefined {
  if (isExcavator(entity)) return "excavator";
  if (isMobileCrane(entity)) return "crane";
  if (isForklift(entity)) return "forklift";
  return undefined;
}

/** Out of the vehicle the seat is in, into the nearest one, or a train to its bench. */
function seatRequest(
  current: { id: number } | undefined,
  candidate: { id: number } | undefined,
  bench: { id: number } | undefined,
): VehicleRequest | null {
  if (current) return { type: "exit-vehicle" };
  if (candidate) return { type: "enter-vehicle", entityId: candidate.id };
  return bench ? { type: "call-train", benchId: bench.id } : null;
}

export interface DoorChoice {
  /** The nearest door within reach; null when there is none or it is not allowed. */
  readonly request: DoorRequest | null;
  /** "Enter shop", "Return to street", …; empty without a request. */
  readonly label: string;
  /** Doorways underfoot, where spawning or finishing a trip requires a fresh approach. */
  readonly occupiedThresholds: readonly string[];
  /** The nearest door can build up walking intent as soon as it is within reach. */
  readonly approach: DoorApproachTarget | null;
}

const NO_DOOR: DoorChoice = { request: null, label: "", occupiedThresholds: [], approach: null };

function doorLabel(type: string): string {
  const civic = civicBuilding(type);
  if (civic) return `Enter ${civic.label.toLowerCase()}`;
  if (type === "prop-country-house") return "Enter home";
  if (type === "prop-shed") return "Enter outbuilding";
  return buildingRecipe(type)?.kind === "shop" ? "Enter shop" : "Enter apartment";
}

/** Inside a building: its nearest door back to the street. */
function exitChoice(view: PlaceView, interior: NonNullable<PlaceView["interior"]>): DoorChoice {
  const p = view.playerEntity.position;
  const doors = buildingDoors(interior);
  const occupiedThresholds = doors
    .filter((d) => atDoorThreshold(p, d.inside, false))
    .map((d) => d.id);
  const door = doors
    .map((door) => ({ door, distance: Math.hypot(p.wx - door.inside.wx, p.wy - door.inside.wy) }))
    .filter(({ distance }) => distance <= 40)
    .sort((a, b) => a.distance - b.distance)[0]?.door;
  if (!door) return NO_DOOR;
  return {
    request: { type: "exit-building", doorId: door.id },
    label: "Return to street",
    occupiedThresholds,
    approach: { key: door.id, reached: doorwayReached(view, door.inside, false) },
  };
}

/** Outside: the nearest building door within reach, on the ground. */
function enterChoice(view: PlaceView): DoorChoice {
  const p = view.playerEntity.position;
  if ((view.playerEntity.wz ?? 0) > 8) return NO_DOOR;
  const occupiedThresholds: string[] = [];
  let choice = NO_DOOR;
  let best = 32;
  for (const prop of view.props) {
    if (!prop.proceduralId) continue;
    for (const door of exteriorDoors(prop)) {
      const distance = Math.hypot(p.wx - door.outside.wx, p.wy - door.outside.wy);
      const key = `${prop.proceduralId}:${door.id}`;
      if (atDoorThreshold(p, door.outside, true)) occupiedThresholds.push(key);
      if (distance > best) continue;
      best = distance;
      choice = {
        request: { type: "enter-building", featureId: prop.proceduralId, doorId: door.id },
        label: doorLabel(prop.type),
        occupiedThresholds,
        approach: { key, reached: doorwayReached(view, door.outside, true) },
      };
    }
  }
  return choice;
}

export function doorChoice(view: PlaceView, allowed: boolean): DoorChoice {
  if (!allowed) return NO_DOOR;
  return view.interior ? exitChoice(view, view.interior) : enterChoice(view);
}

/** Walking into a doorway goes through: a fresh approach after spawn, realm
 * changes or any attempted trip, on the ground, moving toward the door. */
export class DoorWalk {
  private readonly approach = new DoorApproach();
  private realmKey = "";

  reset(): void {
    this.approach.reset();
  }

  /** Whether the seat walks through its doorway now. */
  update(
    view: PlaceView,
    choice: DoorChoice,
    allowed: boolean,
    locked: boolean,
    movement: { dx: number; dy: number },
    dt: number,
  ): boolean {
    const realmKey = JSON.stringify(view.interior);
    const enabled =
      allowed && !view.editorEnabled && !locked && view.playerEntity.parentId === undefined;
    if (realmKey !== this.realmKey || !enabled) this.approach.reset();
    this.realmKey = realmKey;
    return (
      enabled &&
      this.approach.update(
        choice.occupiedThresholds,
        choice.approach,
        (view.playerEntity.wz ?? 0) <= 1 &&
          towardDoor(quantizeAxis(movement.dx), quantizeAxis(movement.dy), !view.interior),
        dt,
      )
    );
  }
}
