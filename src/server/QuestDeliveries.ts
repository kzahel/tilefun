import { CHUNK_SIZE_PX } from "../config/constants.js";
import {
  aabbOverlapsPropWalls,
  aabbOverlapsSolid,
  aabbsOverlap,
  getEntityAABB,
} from "../entities/collision.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { ENTITY_FACTORIES } from "../entities/EntityFactories.js";
import type { EntityManager } from "../entities/EntityManager.js";
import type { PropManager } from "../entities/PropManager.js";
import type { RealmRecords } from "../persistence/RealmRecords.js";
import type { PhysicsScene } from "../physics/PhysicsScene.js";
import { getSurfaceZ, placementGroundZ } from "../physics/surfaceHeight.js";
import { type QuestStepPlan, questSpotAt, questStepNow } from "../quests/Quest.js";
import {
  type QuestDeliveryPlan,
  type QuestDeliveryTarget,
  type QuestDeliveryView,
  questDriverAt,
  questTowSubject,
  vehicleReachesQuestUse,
} from "../quests/QuestDelivery.js";
import {
  type QuestBedUse,
  questBedAt,
  questBedDischarged,
  questBedDown,
  questBedTail,
} from "../quests/QuestDumpBed.js";
import { gap } from "../shared/gap.js";
import { TOW } from "../traffic/Towing.js";
import { isVehicle } from "../traffic/Vehicle.js";
import type { VehicleRegistry } from "../traffic/VehicleRegistry.js";
import { CollisionFlag } from "../world/TileRegistry.js";
import type { World } from "../world/World.js";
import { runEquipment } from "./EquipmentControl.js";
import type { PlayerSession } from "./PlayerSession.js";
import { QuestTowing, towNearVenue } from "./QuestTowing.js";
import type { TrackedQuest } from "./RealmQuestView.js";
import type { VehicleControl } from "./VehicleControl.js";

export interface DeliveryHost {
  readonly entityManager: EntityManager;
  readonly propManager: PropManager;
  readonly world: World;
  readonly physicsScene: PhysicsScene | undefined;
  readonly records: Pick<RealmRecords, "changed" | "features"> | null;
  readonly vehicleRegistry: VehicleRegistry | null;
  readonly sessions: ReadonlyMap<string, PlayerSession>;
  readonly vehicles: VehicleControl;
}

const YARD_REACH = 150;
const DRIVER_REACH = 100;
const REST_SPEED = 3;
const GROUND_MARGIN = 1.5;

const atRest = ({ velocity }: Entity) =>
  Math.hypot(velocity?.vx ?? 0, velocity?.vy ?? 0) <= REST_SPEED;

const target = (entity: Entity | undefined, at: PositionComponent): QuestDeliveryTarget =>
  entity ? { id: entity.id, at: { ...entity.position } } : { at: { wx: at.wx, wy: at.wy } };

function sameTarget(a?: QuestDeliveryTarget, b?: QuestDeliveryTarget): boolean {
  return a && b ? a.id === b.id && gap(a.at, b.at) < 12 : a === b;
}

function preferred(
  entities: readonly Entity[],
  origin: PositionComponent,
  identity: string,
): Entity | undefined {
  return (
    entities.find((e) => e.proceduralId === identity) ??
    entities.reduce<Entity | undefined>(
      (best, e) => (!best || gap(e.position, origin) < gap(best.position, origin) ? e : best),
      undefined,
    )
  );
}

function inYard(entities: readonly Entity[], origin: PositionComponent): Entity[] {
  return entities.filter((e) => gap(e.position, origin) <= YARD_REACH);
}

/** Normal streamed bodies supply the marks and the result; only progress belongs to quest meta. */
export class QuestDeliveries {
  private readonly towing: QuestTowing;
  constructor(private readonly host: DeliveryHost) {
    this.towing = new QuestTowing(host);
  }

  update(
    quest: TrackedQuest,
    players: readonly Entity[],
  ): {
    changed?: true;
    arrived?: PositionComponent;
    boarded?: { step: QuestStepPlan; index: number };
  } {
    const first = quest.plan.steps[0];
    const step =
      quest.progress === 0 && first?.delivery?.subject.kind === "tow"
        ? first
        : questStepNow({ steps: quest.plan.steps, progress: quest.progress });
    const plan = step?.delivery;
    if (!plan || !players.length) return {};
    const at = questSpotAt(quest.plan, step);
    const gear = this.gear(plan);
    const arrived = this.finishAt(quest, step, at, plan, gear, players);
    if (arrived) return { arrived };
    const boarded = this.boarded(quest, step, plan, players);
    if (boarded !== undefined) return { boarded: { step, index: boarded } };

    const { vehicle, subject } = plan;
    const ready =
      step.do === "use"
        ? gear.vehicles.filter((e) => vehicleReachesQuestUse(e, at, vehicle.model))
        : [];
    const working = quest.plan.steps.some((part) => part.bedUse)
      ? gear.vehicles.find(
          (truck) =>
            gap(truck.position, vehicle) <= YARD_REACH &&
            players.some((p) => p.parentId === truck.id),
        )
      : undefined;
    const choice =
      working ??
      preferred(ready, at, vehicle.identity) ??
      preferred(gear.localVehicles, vehicle, vehicle.identity) ??
      preferred(gear.vehicles, vehicle, vehicle.identity);
    const view: QuestDeliveryView = {
      vehicle: target(choice, vehicle),
      vehiclePicture: plan.vehiclePicture,
      ...(!gear.localVehicles.length || (subject.kind !== "vehicle" && !gear.localLoads.length)
        ? { recall: true }
        : {}),
    };
    if (subject.kind === "cargo")
      view.load = target(
        preferred(gear.localLoads, subject.spawn, subject.spawn.featureId) ??
          preferred(gear.loads, subject.spawn, subject.spawn.featureId),
        subject.spawn,
      );
    if (subject.kind === "tow") {
      const coupled = gear.loads.find((load) =>
        gear.vehicles.some(({ towTargetId }) => towTargetId === load.id),
      );
      const load =
        coupled ??
        preferred(gear.localLoads, subject.spawn, subject.spawn.identity) ??
        preferred(gear.loads, subject.spawn, subject.spawn.identity);
      view.load = target(load, subject.spawn);
      view.tow = { model: vehicle.model, ...(coupled ? { coupled: true } : {}) };
    }
    const before = quest.delivery;
    if (
      before?.recall === view.recall &&
      before?.tow?.coupled === view.tow?.coupled &&
      sameTarget(before?.vehicle, view.vehicle) &&
      sameTarget(before?.load, view.load)
    )
      return {};
    quest.delivery = view;
    return { changed: true };
  }

  private boarded(
    quest: TrackedQuest,
    step: QuestStepPlan,
    plan: QuestDeliveryPlan,
    players: readonly Entity[],
  ): number | undefined {
    if (step.do !== "board" || !step.passengers) return undefined;
    for (const session of this.host.sessions.values()) {
      if (session.editorEnabled || session.debugPaused || session.transitioning) continue;
      if (!players.includes(session.player)) continue;
      const bus = this.host.vehicles.get(session);
      if (bus?.type !== `vehicle-v1:${plan.vehicle.model}`) continue;
      if (this.host.vehicleRegistry?.states.get(bus.id)?.driverId !== session.player.id) continue;
      const index = step.passengers.findIndex(
        ({ stop }, i) =>
          !(quest.got & (1 << i)) && this.parked(bus, stop, plan.halfSize, GROUND_MARGIN),
      );
      if (index >= 0) return index;
    }
    return undefined;
  }

  private finishAt(
    quest: TrackedQuest,
    step: QuestStepPlan,
    at: PositionComponent,
    plan: QuestDeliveryPlan,
    gear: ReturnType<QuestDeliveries["gear"]>,
    players: readonly Entity[],
  ): PositionComponent | undefined {
    if (step.bedUse?.action === "tip") {
      const truck = this.discharged(step.bedUse, at, players);
      if (!truck) return undefined;
      quest.effectFrom = questBedTail(truck);
      return step.result?.at ?? at;
    }
    if (!quest.progress || step.do !== "deliver") return undefined;
    const reach = plan.subject.kind === "tow" ? DRIVER_REACH + plan.halfSize + 40 : DRIVER_REACH;
    if (!players.some((p) => gap(p.position, at) <= reach)) return undefined;
    const delivered = this.arrived(plan, at, gear, new Set(players.map(({ id }) => id)), reach);
    if (!delivered) return undefined;
    if (plan.subject.kind === "tow") this.towing.finish(delivered);
    this.saveDelivery(delivered);
    return at;
  }

  /** A driven use step can be pressed by any driver at the fixture. Other
   * presses belong to the keeper's recall prompt and cannot advance a step. */
  perform(
    quest: TrackedQuest,
    step: QuestStepPlan,
    session: PlayerSession,
    atKeeper: boolean,
  ): boolean {
    const plan = step.delivery;
    if (!plan) return false;
    if (step.do === "use") {
      const truck = questDriverAt(
        session.player,
        this.host.entityManager.entities,
        questSpotAt(quest.plan, step),
        plan.vehicle.model,
      );
      const car = truck && this.host.vehicleRegistry?.states.get(truck.id);
      if (truck && car?.driverId === session.player.id) {
        if (step.bedUse)
          return this.workBed(step.bedUse, questSpotAt(quest.plan, step), truck, session);
        if (step.effect) quest.effectFrom = { ...truck.position };
        return true;
      }
    }
    if (plan.subject.kind === "tow" && session.player.parentId !== undefined) {
      this.towing.hook(session, plan.vehicle.model, plan.subject);
      return false;
    }
    if (!atKeeper) throw new Error("Move closer to use this.");
    this.recall(plan);
    return false;
  }

  private workBed(use: QuestBedUse, at: PositionComponent, truck: Entity, session: PlayerSession) {
    if (!questBedAt(truck, at, use) || !this.grounded(truck))
      throw Error("Stop at the marked spot.");
    if (!questBedDown(truck)) throw Error("Lower the bed first.");
    if (use.action === "load") return true;
    runEquipment(this.host.vehicles, session, { entityId: truck.id, action: "tip" });
    // Progress waits for the physics scene to open the gate.
    return false;
  }

  private grounded(truck: Entity): boolean {
    const body = this.host.physicsScene?.bodyState(truck.id);
    return !!body?.grounded && body.supportId === undefined;
  }

  private discharged(
    use: QuestBedUse,
    at: PositionComponent,
    players: readonly Entity[],
  ): Entity | undefined {
    for (const session of this.host.sessions.values()) {
      if (session.editorEnabled || !players.includes(session.player)) continue;
      const truck = this.host.vehicles.get(session);
      if (truck && questBedDischarged(truck) && this.parked(truck, at, use.reach, GROUND_MARGIN))
        return truck;
    }
    return undefined;
  }

  /** Recheck current yard stock after the keeper's reach check. One loaner per
   * missing kind is enough, even when two players ask during the same tick. */
  private recall(plan: QuestDeliveryPlan): void {
    const { vehicle, subject } = plan;
    const { localVehicles, localLoads } = this.gear(plan);
    const needVehicle = !localVehicles.length;
    const needLoad = subject.kind !== "vehicle" && !localLoads.length;
    if (!needVehicle && !needLoad) throw new Error("The yard already has what you need.");
    const { vehicleRegistry } = this.host;
    if (
      needVehicle &&
      !parkingChoices(vehicle).some(({ wx, wy }) =>
        vehicleRegistry?.place(vehicle.model, wx, wy, vehicle.facing),
      )
    )
      throw new Error("Clear a space for the vehicle.");
    if (
      needLoad &&
      subject.kind === "cargo" &&
      !parkingChoices(subject.spawn).some((at) => this.replaceCargo(subject.spawn.type, at))
    )
      throw new Error("Clear a space for the load.");
    if (needLoad && subject.kind === "tow") this.towing.replace(subject);
  }

  private gear({ vehicle, subject }: QuestDeliveryPlan) {
    const { entities } = this.host.entityManager;
    const vehicles = entities.filter((e) => e.type === `vehicle-v1:${vehicle.model}`);
    const loads =
      subject.kind === "cargo"
        ? entities.filter((e) => e.type === subject.spawn.type)
        : subject.kind === "tow"
          ? entities.filter((e) => questTowSubject(e, subject))
          : [];
    return {
      vehicles,
      loads,
      localVehicles: inYard(vehicles, vehicle),
      localLoads:
        subject.kind === "cargo"
          ? inYard(loads, subject.spawn)
          : subject.kind === "tow"
            ? loads.filter((load) => towNearVenue(load, subject))
            : loads,
    };
  }

  private arrived(
    plan: QuestDeliveryPlan,
    at: PositionComponent,
    { vehicles, loads }: { vehicles: readonly Entity[]; loads: readonly Entity[] },
    active: ReadonlySet<number>,
    reach: number,
  ): Entity | undefined {
    // The rear wheels still support the load, with its front axle on the lift.
    const margin = GROUND_MARGIN + (plan.subject.kind === "tow" ? TOW.lift : 0);
    const parked = (e: Entity) => this.parked(e, at, plan.halfSize, margin);
    for (const session of this.host.sessions.values()) {
      if (session.editorEnabled || !active.has(session.player.id)) continue;
      const car = vehicles.find((e) => e.id === session.player.parentId);
      if (!car || gap(car.position, at) > reach) continue;
      if (this.host.vehicleRegistry?.states.get(car.id)?.driverId !== session.player.id) continue;
      if (plan.subject.kind === "vehicle" && parked(car)) return car;
      if (plan.subject.kind === "tow") {
        const tow = atRest(car) && loads.find((e) => e.id === car.towTargetId && parked(e));
        if (tow) return tow;
      }
      if (plan.subject.kind === "cargo") {
        const cargo = loads.find(
          (e) => parked(e) && !this.host.physicsScene?.contactIds(e.id)?.has(car.id),
        );
        if (cargo) return cargo;
      }
    }
    return undefined;
  }

  /** Queue the result's physical record in the same save as the quest progress. */
  private saveDelivery(delivered: Entity): void {
    const { vehicleRegistry, records } = this.host;
    const state = vehicleRegistry?.states.get(delivered.id);
    if (state) vehicleRegistry?.onChange?.(state, false);
    else records?.changed(delivered);
  }

  private parked(entity: Entity, at: PositionComponent, half: number, margin: number): boolean {
    const state = this.host.physicsScene?.bodyState(entity.id);
    if (!state?.grounded || state.supportId !== undefined || entity.parentId !== undefined)
      return false;
    const vehicle = isVehicle(entity);
    // The grounded suspension has a small vertical settling velocity. The
    // vehicle origin is its ground center, independent of the collider envelope.
    if (Math.hypot(state.vx, state.vy, vehicle ? 0 : state.vz) > REST_SPEED) return false;
    const { wx, wy } = entity.position;
    const { offsetX = 0, offsetY = 0 } = vehicle ? {} : (entity.collider ?? {});
    if (Math.abs(wx + offsetX - at.wx) > half || Math.abs(wy + offsetY - at.wy) > half)
      return false;
    const ground = getSurfaceZ(at.wx, at.wy, (x, y) => this.host.world.getHeightAt(x, y));
    return Math.abs(state.z - ground) <= margin;
  }

  private replaceCargo(type: string, { wx, wy }: PositionComponent): boolean {
    const cargo = ENTITY_FACTORIES[type]?.(wx, wy);
    if (!cargo?.collider) return false;
    const { world, propManager, entityManager } = this.host;
    const bounds = getEntityAABB(cargo.position, cargo.collider);
    const loaded = (x: number, y: number) =>
      world.getChunkIfLoaded(Math.floor(x / CHUNK_SIZE_PX), Math.floor(y / CHUNK_SIZE_PX));
    if (!loaded(bounds.left, bounds.top) || !loaded(bounds.right, bounds.bottom)) return false;
    const height = (x: number, y: number) => world.getHeightAt(x, y);
    const z = placementGroundZ(cargo, height, propManager.props);
    if (
      aabbOverlapsSolid(
        bounds,
        (x, y) => world.getCollisionIfLoaded(x, y),
        CollisionFlag.Solid | CollisionFlag.Water,
      ) ||
      propManager.props.some((p) =>
        aabbOverlapsPropWalls(
          bounds,
          p.position,
          p,
          z,
          cargo.collider?.physicalHeight ?? 16,
          height,
        ),
      ) ||
      entityManager.entities.some(
        (e) =>
          e.collider &&
          e.collider.solid !== false &&
          aabbsOverlap(bounds, getEntityAABB(e.position, e.collider)),
      )
    )
      return false;
    cargo.wz = cargo.groundZ = z;
    entityManager.spawn(cargo);
    return true;
  }
}

function parkingChoices({ wx, wy }: PositionComponent): PositionComponent[] {
  return [
    { wx, wy },
    { wx, wy: wy - 32 },
    { wx, wy: wy + 32 },
    { wx: wx + 32, wy },
    { wx: wx - 32, wy },
  ];
}
