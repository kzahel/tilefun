import { performanceMetrics } from "../diagnostics/PerformanceMetrics.js";
import type { Entity } from "../entities/Entity.js";
import { updateResident } from "../interiors/ResidentBehavior.js";
import { tickSharedBallGameplay } from "../physics/BallGameplay.js";
import { rotationsEqual } from "../physics/BodyRotation.js";
import { PHYSICS_DT } from "../physics/PhysicsDefaults.js";
import type { PhysicsScene } from "../physics/PhysicsScene.js";
import { isTrain } from "../railway/Train.js";
import { isExcavator } from "../traffic/Excavator.js";
import type { WorkContext } from "../wildlife/AnimalWorkSystem.js";
import { tickFoodSources } from "../wildlife/FoodGrowth.js";
import { resolvePredatorCatches } from "../wildlife/predatorAI.js";
import { runOverSmallAnimals } from "../wildlife/Roadkill.js";
import { tickWildlifeRespawns } from "../wildlife/WildlifeRespawns.js";
import { finishExcavatorStroke } from "./ExcavatorControl.js";
import type { Realm } from "./Realm.js";
import { tickAllAI } from "./tickAllAI.js";

/** Last bed angle marked durable per vehicle; the step owns the clock, not a command. */
const persistedBedTilts = new WeakMap<Entity, number>();
const persistedExcavator = new WeakMap<Entity, number>();

type GameplayRealm = Pick<
  Realm,
  | "entityManager"
  | "animalWork"
  | "vehicleRegistry"
  | "vehicles"
  | "world"
  | "ownedBalls"
  | "records"
  | "worldAPI"
>;

/** Actor decisions set motion before the shared physics step integrates it. */
export function updateSimulationDecisions(
  realm: Pick<Realm, "aiPlanning" | "quests" | "residentCanOccupy">,
  active: readonly Entity[],
  awake: readonly Entity[],
  decisions: ReadonlyMap<Entity, number>,
  work: WorkContext,
  robinTurn: number,
  random: () => number,
) {
  const playerPositions = work.players.map(({ entity }) => entity.position);
  const timing = performanceMetrics.start();
  tickAllAI(
    active,
    playerPositions,
    decisions,
    random,
    work.environment,
    robinTurn,
    realm.aiPlanning,
    realm.quests.escorts,
  );
  performanceMetrics.end("realm.ai", timing);
  for (const entity of awake)
    if (entity.resident && entity.wanderAI?.state !== "scared")
      updateResident(entity, PHYSICS_DT, (p) => realm.residentCanOccupy(entity, p, true), active);
}

/** Post-physics gameplay: catches, car persistence, food, ball contacts and mod hooks. */
export function resolveSimulationGameplay(
  realm: GameplayRealm,
  active: Entity[],
  awake: Entity[],
  participants: Entity[],
  entityTickDts: ReadonlyMap<Entity, number>,
  work: WorkContext,
  scene: PhysicsScene,
) {
  const stepDt = PHYSICS_DT;
  const wildlifeEnvironment = work.environment;
  const workPlayers = work.players;
  const workReady = work.ready;
  const playerPositions = workPlayers.map((p) => p.entity.position);
  tickWildlifeRespawns(realm.entityManager, stepDt, wildlifeEnvironment, playerPositions);
  resolvePredatorCatches(realm.entityManager, active, wildlifeEnvironment, playerPositions);
  realm.animalWork.resolveCatches(active, {
    environment: wildlifeEnvironment,
    players: workPlayers,
    ready: workReady,
  });

  // Route/parking clocks no longer own poses. Persist shared readback for cars.
  for (const e of participants) {
    const car = realm.vehicleRegistry?.states.get(e.id);
    if (!car) continue;
    if (isExcavator(e)) finishExcavatorStroke(realm, e, persistedExcavator.get(e));
    const excavatorChanged =
      e.vehicleExcavator !== undefined && persistedExcavator.get(e) !== e.vehicleExcavator;
    if (
      e.position.wx !== e.prevPosition?.wx ||
      e.position.wy !== e.prevPosition?.wy ||
      e.wz !== e.prevWz ||
      e.vehicleHeading !== e.prevVehicleHeading ||
      !rotationsEqual(e.bodyRotation, e.prevBodyRotation) ||
      (persistedBedTilts.get(e) ?? 0) !== (e.vehicleBedTilt ?? 0) ||
      excavatorChanged
    ) {
      persistedBedTilts.set(e, e.vehicleBedTilt ?? 0);
      if (e.vehicleExcavator !== undefined) persistedExcavator.set(e, e.vehicleExcavator);
      realm.vehicleRegistry?.onChange?.(car, false);
    }
  }
  realm.vehicles.sync();

  tickFoodSources(realm.entityManager, entityTickDts, wildlifeEnvironment, workReady);

  // Contacts trigger gameplay; they never run another ball integration.
  tickSharedBallGameplay(realm.entityManager, participants, scene, (x, y) =>
    realm.world.getCollisionIfLoaded(x, y),
  );
  runOverSmallAnimals(
    realm.entityManager,
    participants.filter(
      (e) => isTrain(e) || realm.vehicleRegistry?.states.get(e.id)?.driverId !== undefined,
    ),
    scene,
    wildlifeEnvironment.protectsPrey,
  );
  // A napping animal carries nothing and is no toy: only simulated actors need posing.
  realm.animalWork.syncAll(awake);
  realm.ownedBalls.sync(awake);

  // Continuous motion/AI state reaches storage through the RealmRecords sweep (234).
  // ── TickService.postSimulation ──
  realm.worldAPI.tick.firePost(stepDt);

  // ── TagService removal detection ──
  realm.worldAPI.tags.tick();

  // ── OverlapService detection ──
  realm.worldAPI.overlap.tick();
}
