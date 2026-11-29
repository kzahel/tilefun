import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { TerrainId } from "../../autotile/TerrainId.js";
import { CONSTRUCTION_PALLET } from "../../entities/ConstructionCargo.js";
import { aabbOverlapsPropWalls, getEntityAABB } from "../../entities/collision.js";
import type { PositionComponent } from "../../entities/Entity.js";
import { ENTITY_FACTORIES } from "../../entities/EntityFactories.js";
import { createProp } from "../../entities/PropFactories.js";
import { PropManager } from "../../entities/PropManager.js";
import { FARM_GATE } from "../../farming/FarmGate.js";
import {
  QUEST_PICKUP_REACH,
  QUEST_REACH,
  type QuestPlan,
  type QuestStepPlan,
  questBitCount,
  questPeople,
  questSeat,
  questSpotAt,
} from "../../quests/Quest.js";
import { trailMarks } from "../../quests/QuestTrail.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { required } from "../../shared/required.js";
import { PLAYER_LANTERN_REACH } from "../../sky/Atmosphere.js";
import { venueButtons, visibleMapVenues } from "../../ui/WorldMapVenues.js";
import { Chunk } from "../../world/Chunk.js";
import { CollisionFlag, TileId } from "../../world/TileRegistry.js";
import { createDescriptor } from "../GenerationDescriptor.js";
import type { ActorPlacement } from "../Generator.js";
import { createGenerator, type WorldGenerator } from "../Generator.js";
import { overviewSteps } from "../Overview.js";
import { ProceduralProps } from "../ProceduralProps.js";
import { bigJumpQuest } from "./BigJumpQuest.js";
import { buriedTreasureQuest } from "./BuriedTreasureQuest.js";
import { campfireQuest } from "./CampfireQuest.js";
import { civicPaving } from "./CivicSites.js";
import { constructionYard } from "./ConstructionYard.js";
import { type DenseDistrictPlan, denseSurfaceAt } from "./DenseDistrictPlanner.js";
import { districtFurnishings } from "./DistrictFurnishings.js";
import type { Farmstead } from "./FarmsteadPlanner.js";
import { fillHoleQuest } from "./FillHoleQuest.js";
import { hensOutQuest } from "./HensOutQuest.js";
import { lakeBallQuest } from "./LakeBallQuest.js";
import { lakeBeach } from "./LakeShore.js";
import { lanternQuest } from "./LanternQuest.js";
import { MAX_MAIL_ROUND_WALK, mailRoundQuest } from "./MailRoundQuest.js";
import { MotocrossSource, motocrossTerrain } from "./MotocrossPlanner.js";
import type { NaturalStrategy } from "./NaturalStrategy.js";
import { lapCar, oneLapQuest } from "./OneLapQuest.js";
import { PLANT_TREE_CLEARANCE, plantTreeQuest } from "./PlantTreeQuest.js";
import { frontPaths } from "./QuestDoors.js";
import { questLocations, questMapArrival } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import { RacetrackSource, racetrackRadius, racetrackSurface } from "./RacetrackPlanner.js";
import { QUERY_LIMITS, settlementForOwner } from "./RegionalPlanner.js";
import { rightFlowerQuest } from "./RightFlowerQuest.js";
import { schoolBusQuest } from "./SchoolBusQuest.js";
import { greenSurfaceAt } from "./SettlementGreen.js";
import { settlementGreenProps, settlementPets } from "./SettlementPets.js";
import { smokeQuest } from "./SmokeQuest.js";
import { sortPalletQuest } from "./SortPalletQuest.js";
import { teddyClinicQuest } from "./TeddyClinicQuest.js";
import { towHomeQuest } from "./TowHomeQuest.js";
import {
  deliveryQuest,
  fetchQuests,
  lostPetQuest,
  parkQuests,
  picnicQuest,
  planQuests,
  questActors,
  treeRescueQuest,
} from "./TownQuests.js";
import { depotSurface, vehicleDepot } from "./VehicleDepotPlanner.js";
import { regionalWorld } from "./WorldDescriptor.js";

type Town = {
  name: string;
  generator: WorldGenerator;
  plan: DenseDistrictPlan;
  quest: QuestPlan;
  delivery: QuestPlan;
  fetches: QuestPlan[];
  rescue: QuestPlan | undefined;
  easy: QuestPlan[];
  quests: ReturnType<typeof planQuests>;
};

const step = (quest: QuestPlan, index: number) => required(quest.steps[index]);
/** The generated person a step is asked of. */
function person(quest: QuestPlan, index: number): ActorPlacement {
  const { spot } = step(quest, index);
  if (spot.who !== "person") throw new Error(`Step ${index} of ${quest.id} is asked of nobody`);
  return spot.actor;
}
function walk(trail: QuestStepPlan["trail"]) {
  let length = 0;
  for (let i = 1; i < trail.length; i++) {
    const a = required(trail[i - 1]),
      b = required(trail[i]);
    length += Math.abs(b.wx - a.wx) + Math.abs(b.wy - a.wy);
  }
  return length;
}

/** No wall of a generated prop stands where the actor does. */
function expectClearGround(generator: WorldGenerator, actor: ActorPlacement) {
  const body = required(ENTITY_FACTORIES[actor.type])(actor.wx, actor.wy);
  const box = getEntityAABB(body.position, required(body.collider));
  const cx = Math.floor(actor.wx / 256),
    cy = Math.floor(actor.wy / 256);
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - 1; x <= cx + 1; x++)
      for (const placement of generator.placements(x, y, new Set()).placements) {
        const prop = createProp(placement.propType, placement.wx, placement.wy);
        expect(aabbOverlapsPropWalls(box, prop.position, prop, 0, 24), placement.propType).toBe(
          false,
        );
      }
}

/** Every leg runs along a street; between its first and last, none enters a block. */
function expectSidewalkTrail(plan: DenseDistrictPlan, trail: QuestStepPlan["trail"]) {
  for (let i = 1; i < trail.length; i++) {
    const a = required(trail[i - 1]),
      b = required(trail[i]);
    expect(a.wx === b.wx || a.wy === b.wy).toBe(true);
    if (i === 1 || i === trail.length - 1) continue;
    for (let t = 0; t <= 1; t += 0.02) {
      const x = (a.wx + (b.wx - a.wx) * t) / 16,
        y = (a.wy + (b.wy - a.wy) * t) / 16;
      const inside = plan.blocks.find(
        ({ bounds }) => x > bounds.minX && x < bounds.maxX && y > bounds.minY && y < bounds.maxY,
      );
      expect(inside?.id, `leg ${i} at ${x}, ${y}`).toBeUndefined();
    }
  }
}

/** Every town in a 7 × 7 block of regions: villages and cities of each size. */
function towns(seed: number): Town[] {
  const world = regionalWorld(seed);
  const generator = createGenerator(createDescriptor("regional", seed));
  const { districts } = generator.terrain as NaturalStrategy;
  const found: Town[] = [];
  for (let oy = -3; oy <= 3; oy++)
    for (let ox = -3; ox <= 3; ox++) {
      const town = settlementForOwner(world, ox, oy);
      const plan = town && districts.owner(ox, oy);
      if (town && plan) {
        const quest = required(lostPetQuest(plan, seed)),
          delivery = required(deliveryQuest(plan, seed)),
          fetches = fetchQuests(plan, seed);
        const rescue = treeRescueQuest(plan, seed, [quest, delivery, ...fetches]);
        const errands = [quest, delivery, ...fetches, ...(rescue ? [rescue] : [])];
        found.push({
          name: town.name,
          generator,
          plan,
          quest,
          delivery,
          fetches,
          rescue,
          easy: parkQuests(plan, seed, errands),
          quests: planQuests(plan, seed),
        });
      }
    }
  return found;
}
const SEEDS = [2026, 42];
const TOWNS = SEEDS.flatMap((seed) => towns(seed).map((town) => [seed, town.name, town] as const));

// These sweeps check up to 78 towns per case, including streamed terrain and actors.
const REGIONAL_SWEEP_TIMEOUT = 90_000;
interface NightSweep {
  readonly generator: WorldGenerator;
  readonly towns: { town: DenseDistrictPlan; plans: ReturnType<typeof planQuests> }[];
}
const nightSweeps = new Map<number, NightSweep>();

function cacheSweepChunks<T>(read: (cx: number, cy: number) => T) {
  const chunks = new Map<string, T>();
  return (cx: number, cy: number): T => {
    const key = `${cx},${cy}`;
    const cached = chunks.get(key);
    if (cached !== undefined) return cached;
    const result = read(cx, cy);
    chunks.set(key, result);
    return result;
  };
}

/** Each night quest checks the same towns, using their plans and read-only chunk results. */
function nightSweep(seed: number): NightSweep {
  const cached = nightSweeps.get(seed);
  if (cached) return cached;
  const base = createGenerator(createDescriptor("regional", seed));
  const { districts } = base.terrain as NaturalStrategy;
  const towns: NightSweep["towns"] = [];
  for (let oy = -5; oy <= 5; oy++)
    for (let ox = -5; ox <= 5; ox++) {
      const town = districts.owner(ox, oy);
      if (town) towns.push({ town, plans: planQuests(town, seed) });
    }
  const placements = cacheSweepChunks((cx, cy) => base.placements(cx, cy, new Set()));
  const generator: WorldGenerator = {
    ...base,
    actors: cacheSweepChunks(required(base.actors)),
    actorAdditions: cacheSweepChunks(required(base.actorAdditions)),
    quests: cacheSweepChunks(required(base.quests)),
    placements: (cx, cy, processed) =>
      processed.size ? base.placements(cx, cy, processed) : placements(cx, cy),
  };
  const sweep = { generator, towns };
  nightSweeps.set(seed, sweep);
  return sweep;
}

describe("Fill the hole at construction yards", () => {
  it.each([
    [2026, 7],
    [42, 6],
  ])("seed %i offers it at all %i sampled yards", (seed, count) => {
    const generator = createGenerator(createDescriptor("regional", seed));
    const terrain = generator.terrain as NaturalStrategy;
    let offers = 0;
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const park = terrain.motocross.owner(x, y);
        if (!park) continue;
        const yard = constructionYard(park);
        const quest = required(fillHoleQuest(yard, seed));
        const steps = quest.steps;
        expect(steps.map((s) => s.do)).toEqual(["use", "deliver", "use"]);
        const vehicle = required(step(quest, 0).delivery).vehicle;
        expect(yard.vehicles).toContain(vehicle);
        expect(vehicle.model).toBe("dump-truck");
        expect(
          terrain.depotVehicles(Math.floor(vehicle.wx / 256), Math.floor(vehicle.wy / 256)),
        ).toContainEqual(vehicle);
        const { giver } = quest;
        const arrival = { ...giver, wx: giver.wx - 16, wy: giver.wy + 32 };
        const targets = [
          giver,
          arrival,
          ...steps.map((s) => questSpotAt(quest, s)),
          required(step(quest, 2).result?.at),
        ];
        for (const at of targets) {
          expectClearGround(generator, { ...giver, ...at });
          const cx = Math.floor(at.wx / 256),
            cy = Math.floor(at.wy / 256);
          const chunk = new Chunk();
          terrain.generate(chunk, cx, cy);
          const lx = Math.floor(at.wx / 16) - cx * 16,
            ly = Math.floor(at.wy / 16) - cy * 16;
          expect(chunk.getCollision(lx, ly) & (CollisionFlag.Water | CollisionFlag.Solid)).toBe(0);
        }
        const cx = Math.floor(giver.wx / 256),
          cy = Math.floor(giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        expect(generator.actorAdditions?.(cx, cy)).toContainEqual(giver);
        offers++;
      }
    expect(offers).toBe(count);
  });

  it("lists the builder on a yard-only Map and skips a yard without a dump truck", () => {
    const world = regionalWorld(2026);
    const park = required(new MotocrossSource(world).owner(0, 0));
    const yard = constructionYard(park);
    const quest = required(fillHoleQuest(yard, world.seed));
    const overview = overviewSteps(world, {
      bounds: yard.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${park.name.replace(/ Motocross park$/, "")} · Fill the hole`,
      arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
    });
    expect(
      fillHoleQuest(
        { ...yard, vehicles: yard.vehicles.filter((v) => v.model !== "dump-truck") },
        world.seed,
      ),
    ).toBeUndefined();
  });
});

describe("Tow it home at vehicle depots", () => {
  it.each([
    [2026, 9],
    [42, 10],
  ])("seed %i offers it at all %i sampled speedways", (seed, count) => {
    const world = regionalWorld(seed);
    const tracks = new RacetrackSource(world);
    const generator = createGenerator(createDescriptor("regional", seed));
    const terrain = generator.terrain as NaturalStrategy;
    let offers = 0;
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const track = tracks.owner(x, y);
        if (!track) continue;
        const depot = vehicleDepot(track);
        const quest = required(towHomeQuest(depot, seed));
        const delivery = required(step(quest, 0).delivery);
        expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["deliver"]);
        expect(depot.vehicles).toContain(delivery.vehicle);
        expect(delivery.vehicle.model).toBe("tow-truck");
        if (delivery.subject.kind !== "tow") throw Error("Expected a race car.");
        const { spawn } = delivery.subject;
        for (const dx of [-3, 3])
          for (const dy of [-2, 2])
            expect(racetrackRadius(track, spawn.wx / 16 + dx, spawn.wy / 16 + dy)).toBeLessThan(20);
        expect(
          terrain.depotVehicles(Math.floor(spawn.wx / 256), Math.floor(spawn.wy / 256)),
        ).toContainEqual(spawn);
        const square = questSpotAt(quest, step(quest, 0));
        for (const dx of [-delivery.halfSize, delivery.halfSize])
          for (const dy of [-delivery.halfSize, delivery.halfSize])
            expect(
              depotSurface(
                depot,
                Math.floor((square.wx + dx) / 16),
                Math.floor((square.wy + dy) / 16),
              ),
            ).toBe(RoadType.Asphalt);
        expectClearGround(generator, quest.giver);
        expectClearGround(generator, {
          ...quest.giver,
          wx: quest.giver.wx - 16,
          wy: quest.giver.wy + 32,
        });
        const cx = Math.floor(quest.giver.wx / 256),
          cy = Math.floor(quest.giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        expect(generator.actorAdditions?.(cx, cy)).toContainEqual(quest.giver);
        offers++;
      }
    expect(offers).toBe(count);
  });

  it("lists the mechanic on a depot-only Map and skips a depot without a tow truck", () => {
    const world = regionalWorld(2026);
    const track = required(new RacetrackSource(world).owner(0, 0));
    const depot = vehicleDepot(track);
    const quest = required(towHomeQuest(depot, world.seed));
    const overview = overviewSteps(world, {
      bounds: depot.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${track.name.replace(/ Speedway$/, "")} · Tow it home`,
      arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
    });
    expect(
      towHomeQuest(
        { ...depot, vehicles: depot.vehicles.filter((v) => v.model !== "tow-truck") },
        world.seed,
      ),
    ).toBeUndefined();
  });
});

describe("Big jump at motocross parks", () => {
  it.each([
    [2026, 7],
    [42, 6],
  ])("seed %i offers it at all %i sampled parks", (seed, count) => {
    const generator = createGenerator(createDescriptor("regional", seed));
    const terrain = generator.terrain as NaturalStrategy;
    let offers = 0;
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const park = terrain.motocross.owner(x, y);
        if (!park) continue;
        const quest = required(bigJumpQuest(park, seed));
        const run = required(step(quest, 0).gateRun);
        const gate = required(run.gates[0]);
        expect(gate).toMatchObject({ forward: [1, 0], airborne: true, minHeight: 80 });
        expect(run).toMatchObject({ landing: { retryLine: "Faster!" } });
        expect(run.vehicleModel).toBeUndefined();
        const car = required(park.vehicles.find(({ model }) => model === "rally-hatchback"));
        expect(gate.at.wy).toBe(car.wy);
        expect(gate.at.wx - car.wx).toBeGreaterThan(600);
        expect(motocrossTerrain(park, gate.at.wx / 16, gate.at.wy / 16)).toBe(TerrainId.DirtWarm);
        expect(quest.witnesses).toHaveLength(3);
        expect(quest.witnesses?.every((actor) => park.actors.includes(actor))).toBe(true);
        expectClearGround(generator, quest.giver);
        expectClearGround(generator, {
          ...quest.giver,
          wx: quest.giver.wx - 16,
          wy: quest.giver.wy + 32,
        });
        const cx = Math.floor(quest.giver.wx / 256);
        const cy = Math.floor(quest.giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        expect(generator.actorAdditions?.(cx, cy)).toContainEqual(quest.giver);
        offers++;
      }
    expect(offers).toBe(count);
  });

  it("lists the starter in a park-only Map and omits incomplete layouts", () => {
    const world = regionalWorld(2026);
    const park = required(new MotocrossSource(world).owner(0, 0));
    const quest = required(bigJumpQuest(park, world.seed));
    const overview = overviewSteps(world, {
      bounds: park.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${park.name.replace(/ Motocross park$/, "")} · Big jump`,
      arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
    });
    const lip = required(park.props.find(({ propType }) => propType.startsWith("prop-mx-sky-1-")));
    const noLip = park.props.filter((prop) => prop !== lip);
    expect(bigJumpQuest({ ...park, props: noLip }, world.seed)).toBeUndefined();
    expect(bigJumpQuest({ ...park, vehicles: [] }, world.seed)).toBeUndefined();
    expect(bigJumpQuest({ ...park, actors: [] }, world.seed)).toBeUndefined();
  });
});

describe("One lap at racetracks", () => {
  it.each([
    [2026, 9],
    [42, 10],
  ])("seed %i offers it at all %i sampled tracks", (seed, count) => {
    const generator = createGenerator(createDescriptor("regional", seed));
    const terrain = generator.terrain as NaturalStrategy;
    let offers = 0;
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        const track = terrain.racetracks.owner(x, y);
        if (!track) continue;
        const quest = oneLapQuest(track, seed);
        const run = required(step(quest, 0).gateRun);
        expect(run.gates.map(({ forward }) => forward)).toEqual([
          [0, 1],
          [-1, 0],
          [0, -1],
          [1, 0],
        ]);
        expect(run.vehicleModel).toBeUndefined();
        expect(quest.witnesses).toHaveLength(2);
        for (const actor of quest.witnesses ?? []) {
          expectClearGround(generator, actor);
          expect(
            generator.actorAdditions?.(Math.floor(actor.wx / 256), Math.floor(actor.wy / 256)),
          ).toContainEqual(actor);
        }
        for (const {
          at,
          forward: [fx, fy],
          halfWidth,
        } of run.gates)
          for (const offset of [-halfWidth + 4, 0, halfWidth - 4])
            expect(
              racetrackSurface(
                track,
                Math.floor((at.wx - offset * fy) / 16),
                Math.floor((at.wy + offset * fx) / 16),
              ),
            ).not.toBe(RoadType.None);
        const finish = required(run.gates.at(-1)).at;
        expect(racetrackSurface(track, finish.wx / 16, finish.wy / 16)).toBe(RoadType.RaceStart);
        const car = lapCar(track);
        expect(
          terrain.depotVehicles(Math.floor(car.wx / 256), Math.floor(car.wy / 256)),
        ).toContainEqual(car);
        expectClearGround(generator, quest.giver);
        expectClearGround(generator, {
          ...quest.giver,
          wx: quest.giver.wx - 16,
          wy: quest.giver.wy + 32,
        });
        const cx = Math.floor(quest.giver.wx / 256);
        const cy = Math.floor(quest.giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        expect(generator.actorAdditions?.(cx, cy)).toContainEqual(quest.giver);
        offers++;
      }
    expect(offers).toBe(count);
  });

  it("lists the marshal on a Map framed around the track", () => {
    const world = regionalWorld(2026);
    const track = required(new RacetrackSource(world).owner(0, 0));
    const quest = oneLapQuest(track, world.seed);
    const overview = overviewSteps(world, {
      bounds: track.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${track.name.replace(/ Speedway$/, "")} · One lap`,
      arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
    });
  });
});

describe("Sort the pallet at salvage yards", () => {
  it(
    "offers the existing forklift and pallet in every sampled yard",
    () => {
      const totals = new Map<number, number>();
      for (const [seed, , { plan, quests, generator }] of TOWNS) {
        const yard = plan.civicSites?.find(({ kind }) => kind === "salvage");
        const offer = quests.find(({ kind }) => kind === "sort-pallet");
        if (!yard) {
          expect(offer).toBeUndefined();
          continue;
        }
        const quest = required(offer);
        const delivery = required(step(quest, 0).delivery);
        const at = questSpotAt(quest, step(quest, 0));
        expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["deliver"]);
        expect(yard.vehicles).toContain(delivery.vehicle);
        expect(delivery.subject).toEqual({
          kind: "cargo",
          spawn: yard.actors.find(({ featureId }) => featureId === `${yard.id}:salvage-pallet`),
        });
        expect(delivery.vehicle.wy).toBe(at.wy - 8);
        expect(at.wx).toBeLessThan(delivery.vehicle.wx);
        for (const dx of [-delivery.halfSize, delivery.halfSize])
          for (const dy of [-delivery.halfSize, delivery.halfSize])
            expect(
              civicPaving(yard, Math.floor((at.wx + dx) / 16), Math.floor((at.wy + dy) / 16)),
            ).toBe(RoadType.CityPavement);
        expectClearGround(generator, { ...quest.giver, ...at, type: CONSTRUCTION_PALLET });
        expectClearGround(generator, quest.giver);
        const cx = Math.floor(quest.giver.wx / 256),
          cy = Math.floor(quest.giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        expect(generator.actors?.(cx, cy)).toContainEqual(quest.giver);
        totals.set(seed, (totals.get(seed) ?? 0) + 1);
      }
      expect(TOWNS).toHaveLength(54);
      expect([...totals.values()]).toEqual([16, 12]);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );

  it("lists the keeper on the Map and skips a yard without its equipment", () => {
    const [seed, name, { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some(({ kind }) => kind === "sort-pallet")),
    );
    const yard = required(plan.civicSites?.find(({ kind }) => kind === "salvage"));
    const quest = required(quests.find(({ kind }) => kind === "sort-pallet"));
    const overview = overviewSteps(regionalWorld(seed), {
      bounds: plan.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${name} · Sort the pallet`,
      arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
    });
    expect(
      sortPalletQuest({ ...plan, civicSites: [{ ...yard, actors: [] }] }, seed),
    ).toBeUndefined();
    expect(
      sortPalletQuest({ ...plan, civicSites: [{ ...yard, vehicles: [] }] }, seed),
    ).toBeUndefined();
  });
});

describe("Smoke! at fire stations", () => {
  it(
    "uses the bay engine and a clear kerb on the same street, with separate quest people",
    () => {
      const totals = new Map<number, number>();
      for (const [seed, , { plan, quests, generator }] of TOWNS) {
        const station = plan.civicSites?.find(({ kind }) => kind === "fire");
        const offered = quests.find(({ kind }) => kind === "smoke");
        if (!station) {
          expect(offered).toBeUndefined();
          continue;
        }
        const quest = required(offered);
        const drive = step(quest, 0);
        const spray = step(quest, 1);
        const delivery = required(drive.delivery);
        const park = questSpotAt(quest, drive);
        const bin = questSpotAt(quest, spray);
        expect(drive.do).toBe("deliver");
        expect(delivery.subject.kind).toBe("vehicle");
        expect(station.vehicles).toContain(delivery.vehicle);
        expect(delivery.vehicle.model).toBe("fire-truck-ladder-1");
        expect(spray).toMatchObject({
          do: "use",
          delivery,
          word: "Spray",
          item: "smoking-bin",
          result: { item: "cooled-bin" },
        });
        expect(Math.abs(park.wx - delivery.vehicle.wx)).toBeGreaterThanOrEqual(28 * 16);
        expect(Math.abs(park.wx - delivery.vehicle.wx)).toBeLessThanOrEqual(58 * 16);
        expect(park.wx).toBe(bin.wx);
        expect(gap(park, bin)).toBeLessThan(128);
        const surface = (at: PositionComponent) =>
          denseSurfaceAt(plan, Math.floor(at.wx / 16), Math.floor(at.wy / 16));
        expect([RoadType.CityAsphalt, RoadType.CityLineHBottom]).toContain(surface(park));
        expect(surface(bin)).toBe(RoadType.CityPavement);
        expectClearGround(generator, { ...quest.giver, ...bin });
        const arrival = { wx: quest.giver.wx - 16, wy: quest.giver.wy + 32 };
        expectClearGround(generator, { ...quest.giver, ...arrival });
        const others = quests.filter((q) => q !== quest).flatMap(questActors);
        for (const actor of questActors(quest)) {
          expectClearGround(generator, actor);
          expect(others.every((person) => gap(person, actor) >= 44)).toBe(true);
          expect(
            generator.actors?.(Math.floor(actor.wx / 256), Math.floor(actor.wy / 256)),
          ).toContainEqual(actor);
        }
        expect(quest.witnesses).toHaveLength(2);
        totals.set(seed, (totals.get(seed) ?? 0) + 1);
      }
      expect(TOWNS).toHaveLength(54);
      expect([...totals.values()]).toEqual([14, 11]);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );

  it("lists the firefighter on the Map and requires both the engine and its street", () => {
    const [seed, name, { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some(({ kind }) => kind === "smoke")),
    );
    const station = required(plan.civicSites?.find(({ kind }) => kind === "fire"));
    const quest = required(quests.find(({ kind }) => kind === "smoke"));
    const overview = overviewSteps(regionalWorld(seed), {
      bounds: plan.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${name} · Smoke!`,
      arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
    });
    expect(
      smokeQuest({ ...plan, civicSites: [{ ...station, vehicles: [] }] }, seed, []),
    ).toBeUndefined();
    expect(smokeQuest({ ...plan, streets: [] }, seed, [])).toBeUndefined();
  });
});

describe("Hens are out at farmsteads", () => {
  it("offers the pen's own three hens over two 7 × 7 farm owner samples", () => {
    const totals: { seed: number; farms: number; nearTown: number; quests: number }[] = [];
    for (const seed of SEEDS) {
      const generator = createGenerator(createDescriptor("regional", seed));
      const { farms, world } = (generator.terrain as NaturalStrategy).nature;
      const sample: Farmstead[] = [];
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++)
          for (const farm of [
            farms.townOwner(x, y),
            farms.owner(x, y, "east"),
            farms.owner(x, y, "south"),
          ])
            if (farm) sample.push(farm);
      let count = 0;
      for (const farm of sample) {
        const quest = hensOutQuest(farm, world);
        if (!quest) continue;
        count++;
        const { giver } = quest;
        const followers = required(quest.followers);
        const gate = required(farm.props.find((p) => p.propType === FARM_GATE));
        expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["call", "home"]);
        expect(step(quest, 1).spot).toEqual({ who: "place", at: { wx: gate.wx, wy: gate.wy } });
        expect(followers).toHaveLength(3);
        expect(new Set(followers.map((hen) => hen.featureId)).size).toBe(3);
        expectClearGround(generator, giver);
        expectClearGround(generator, { ...giver, wx: giver.wx - 16, wy: giver.wy + 32 });
        const generated = (actor: PositionComponent) => {
          const cx = Math.floor(actor.wx / 256),
            cy = Math.floor(actor.wy / 256);
          return [generator.actors?.(cx, cy), generator.actorAdditions?.(cx, cy)];
        };
        expect(
          generator.quests?.(Math.floor(giver.wx / 256), Math.floor(giver.wy / 256)),
        ).toContainEqual(quest);
        for (const placements of generated(giver))
          expect(placements?.filter((a) => a.featureId === giver.featureId)).toEqual([giver]);
        for (const hen of followers) {
          const original = required(farm.garden.find((a) => a.featureId === hen.featureId));
          expect(hen.returnTo).toEqual({ wx: original.wx, wy: original.wy });
          expect(hen.yard).toEqual(original.fauna?.habitatBounds);
          expect(hen.home.wy).toBeGreaterThan(hen.yard.maxY);
          expect(gap(hen.home, giver)).toBeLessThan(160);
          expectClearGround(generator, { ...original, ...hen.home });
          for (const placements of generated(original))
            expect(placements?.filter((a) => a.featureId === hen.featureId)).toEqual([original]);
        }
      }
      totals.push({
        seed,
        farms: sample.length,
        nearTown: sample.filter((farm) => farm.nearTown).length,
        quests: count,
      });
    }
    expect(totals).toEqual([
      { seed: 2026, farms: 54, nearTown: 27, quests: 54 },
      { seed: 42, farms: 15, nearTown: 7, quests: 15 },
    ]);
  }, 120_000);

  it("lists the offer on a farm-only Map and skips a layout without its pen or flock", () => {
    const world = regionalWorld(2026);
    const { farms } = (
      createGenerator(createDescriptor("regional", world.seed)).terrain as NaturalStrategy
    ).nature;
    const farm = required(farms.owner(0, 0, "south"));
    const quest = required(hensOutQuest(farm, world));
    const arrival = { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 };
    const map = overviewSteps(world, {
      bounds: {
        minX: arrival.x - 5,
        minY: arrival.y - 5,
        maxX: arrival.x + 5,
        maxY: arrival.y + 5,
      },
      detail: "region",
      sampleStep: 4,
      limits: QUERY_LIMITS,
    });
    let result = map.next();
    while (!result.done) result = map.next();
    expect(result.value.settlements).toEqual([]);
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      kind: "quest",
      name: `${farm.townName} · Hens are out`,
      arrival,
    });
    expect(hensOutQuest({ ...farm, props: [] }, world)).toBeUndefined();
    expect(hensOutQuest({ ...farm, garden: [] }, world)).toBeUndefined();
  });
});

describe("The right flower at garden parks", () => {
  it.each([
    [2026, 17, ["blue-bell", "red-tulip", "yellow-daisy"]],
    [42, 3, ["red-tulip", "yellow-daisy"]],
  ])(
    "seed %i: all %i gardens offer three choices and one seeded match",
    (seed, count, pictures) => {
      const generator = createGenerator(createDescriptor("regional", seed));
      const { nature } = generator.terrain as NaturalStrategy;
      let gardens = 0;
      const wanted = new Set<string>();
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const place = nature.outings.owner(x, y);
          if (!place) continue;
          const quest = rightFlowerQuest(place, seed);
          expect(!!quest, place.name).toBe(place.kind === "garden");
          if (!quest) continue;
          gardens++;
          wanted.add(quest.picture);
          const { giver } = quest;
          const pick = step(quest, 0);
          const { options } = required(pick.match);
          const result = required(step(quest, 1).result);
          expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["match", "give"]);
          expect(options.map(({ item }) => item)).toEqual([
            "red-tulip",
            "yellow-daisy",
            "blue-bell",
          ]);
          expect(options.filter(({ item }) => item === quest.picture)).toHaveLength(1);
          expect(pick.item).toBe(quest.picture);
          expect(result.item).toBe(`potted-${quest.picture}`);
          expect(rightFlowerQuest(place, seed)).toEqual(quest);
          for (const [i, { at }] of options.entries()) {
            expect(gap(giver, at)).toBeGreaterThan(QUEST_REACH);
            for (const other of options.slice(i + 1))
              expect(gap(at, other.at)).toBeGreaterThan(QUEST_REACH);
          }
          const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
          for (const p of [giver, arrival, required(result.at), ...options.map(({ at }) => at)])
            expectClearGround(generator, { ...giver, ...p });
          const [cx, cy] = [Math.floor(giver.wx / 256), Math.floor(giver.wy / 256)];
          for (let ny = cy - 1; ny <= cy + 1; ny++)
            for (let nx = cx - 1; nx <= cx + 1; nx++) {
              const owns = nx === cx && ny === cy;
              expect(generator.quests?.(nx, ny).filter((q) => q.id === quest.id)).toEqual(
                owns ? [quest] : [],
              );
              expect(
                generator.actorAdditions?.(nx, ny).filter((p) => p.featureId === giver.featureId),
              ).toEqual(owns ? [giver] : []);
            }
        }
      expect(gardens).toBe(count);
      expect([...wanted].sort()).toEqual(pictures);
    },
    60_000,
  );

  it("lists the offer on a garden-only Map and omits it when a bed or clear picking space is missing", () => {
    const seed = 2026;
    const world = regionalWorld(seed);
    const { nature } = createGenerator(createDescriptor("regional", seed))
      .terrain as NaturalStrategy;
    const garden = required(nature.outings.owner(1, -2));
    const quest = required(rightFlowerQuest(garden, seed));
    const { wx, wy } = quest.giver;
    const arrival = { x: wx / 16 - 1, y: wy / 16 + 2 };
    const map = overviewSteps(world, {
      bounds: {
        minX: arrival.x - 5,
        minY: arrival.y - 5,
        maxX: arrival.x + 5,
        maxY: arrival.y + 5,
      },
      detail: "region",
      sampleStep: 4,
      limits: QUERY_LIMITS,
    });
    let result = map.next();
    while (!result.done) result = map.next();
    expect(result.value.settlements).toEqual([]);
    expect(result.value.outings?.[0]).toEqual({
      id: quest.id,
      kind: "quest",
      name: "Brookwick · The right flower",
      arrival,
    });
    expect(
      rightFlowerQuest(
        { ...garden, props: garden.props.filter((p) => !p.featureId.endsWith(":flower-bed")) },
        seed,
      ),
    ).toBeUndefined();
    const { at } = required(step(quest, 0).match?.options[0]);
    const blockage = { featureId: "blocked-flower", propType: "prop-oak-tree", ...at };
    expect(
      rightFlowerQuest({ ...garden, props: [...garden.props, blockage] }, seed),
    ).toBeUndefined();
  });
});

describe("Ball on the water at lake landings", () => {
  it.each([
    [2026, 6],
    [42, 0],
  ])(
    "seed %i: plans one quest per qualifying large lake",
    (seed, count) => {
      const generator = createGenerator(createDescriptor("regional", seed));
      const { nature } = generator.terrain as NaturalStrategy;
      let offers = 0;
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const lake = nature.lake(x, y);
          if (!lake) {
            expect(generator.quests?.(x * 32 + 16, y * 32 + 16)).not.toContainEqual(
              expect.objectContaining({ kind: "lake-ball" }),
            );
            continue;
          }
          const quest = required(lakeBallQuest(lake, nature));
          const { giver } = quest;
          const first = step(quest, 0);
          const ball = required(first.things?.[0]);
          const land = required(first.trail.at(-1));
          const lastDot = required(trailMarks({ points: first.trail, dot: true }).at(-1));
          const result = required(step(quest, 1).result?.at);
          const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
          expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["collect", "give"]);
          expect(questSpotAt(quest, first)).toEqual(ball);
          expect(gap(ball, land)).toBeLessThan(QUEST_PICKUP_REACH);
          expect(gap(ball, lastDot)).toBeLessThan(QUEST_PICKUP_REACH);
          expect(gap(giver, ball)).toBeGreaterThan(QUEST_PICKUP_REACH + QUEST_REACH);
          const cx = Math.floor(giver.wx / 256);
          const cy = Math.floor(giver.wy / 256);
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const owns = dx === 0 && dy === 0;
              expect(generator.quests?.(cx + dx, cy + dy).filter((p) => p.id === quest.id)).toEqual(
                owns ? [quest] : [],
              );
              expect(
                generator
                  .actorAdditions?.(cx + dx, cy + dy)
                  .filter((p) => p.featureId === giver.featureId),
              ).toEqual(owns ? [giver] : []);
            }
          for (const p of [ball, land, giver, result, arrival, ...first.trail]) {
            const tx = Math.floor(p.wx / 16);
            const ty = Math.floor(p.wy / 16);
            const px = Math.floor(tx / 16);
            const py = Math.floor(ty / 16);
            const chunk = new Chunk();
            generator.terrain.generate(chunk, px, py);
            const lx = tx - px * 16,
              ly = ty - py * 16;
            expect(chunk.getTerrain(lx, ly)).toBe(p === ball ? TileId.Water : TileId.Sand);
            expect(chunk.getCollision(lx, ly) & CollisionFlag.Water).toBe(
              p === ball ? CollisionFlag.Water : 0,
            );
            if (p !== ball) expectClearGround(generator, { ...giver, ...p });
          }
          offers++;
        }
      expect(offers).toBe(count);
    },
    60_000,
  );

  it("lists the northern landing quest on a Map confined to that beach", () => {
    const seed = 2026;
    const { nature } = createGenerator(createDescriptor("regional", seed))
      .terrain as NaturalStrategy;
    const quest = required(lakeBallQuest(required(nature.lake(2, -1)), nature));
    const x = quest.giver.wx / 16 - 1,
      y = quest.giver.wy / 16 + 2;
    const overview = overviewSteps(regionalWorld(seed), {
      bounds: { minX: x - 5, minY: y - 5, maxX: x + 5, maxY: y + 5 },
      detail: "region",
      sampleStep: 4,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: quest.id,
      name: "Lake landing · Ball on the water",
      kind: "quest",
      arrival: { x, y },
    });
  });
});

describe("Buried treasure at beach outings", () => {
  it.each([
    [2026, 1, 6],
    [42, 3, 0],
  ])(
    "seed %i: samples town and lake beaches and checks each offer",
    (seed, townCount, lakeCount) => {
      const generator = createGenerator(createDescriptor("regional", seed));
      const { nature } = generator.terrain as NaturalStrategy;
      const townBeaches = [];
      const lakeBeaches = [];
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const place = nature.outings.owner(x, y);
          if (place?.kind === "beach") townBeaches.push(place);
          else if (place) expect(buriedTreasureQuest(place, seed)).toBeUndefined();
          const lake = nature.lake(x, y);
          if (lake) lakeBeaches.push(lakeBeach(lake, seed));
        }

      let townOffers = 0;
      let lakeOffers = 0;
      for (const place of [...townBeaches, ...lakeBeaches]) {
        const quest = buriedTreasureQuest(place, seed);
        if (!quest) continue;
        if (townBeaches.includes(place)) townOffers++;
        else lakeOffers++;
        const { giver } = quest;
        const dig = step(quest, 0);
        const marks = required(dig.things);
        expect(quest.steps).toHaveLength(1);
        expect(dig).toMatchObject({ do: "use", tool: "stick", word: "Dig" });
        expect(marks).toHaveLength(3);
        const [gx, gy] = [Math.floor(giver.wx / 256), Math.floor(giver.wy / 256)];
        expectClearGround(generator, giver);
        for (let y = gy - 1; y <= gy + 1; y++)
          for (let x = gx - 1; x <= gx + 1; x++) {
            const owns = x === gx && y === gy;
            expect(generator.quests?.(x, y).filter((q) => q.id === quest.id)).toEqual(
              owns ? [quest] : [],
            );
            expect(
              generator.actorAdditions?.(x, y).filter((a) => a.featureId === giver.featureId),
            ).toEqual(owns ? [giver] : []);
          }
        for (const [i, mark] of marks.entries()) {
          const cx = Math.floor(mark.wx / 256);
          const cy = Math.floor(mark.wy / 256);
          const chunk = new Chunk();
          generator.terrain.generate(chunk, cx, cy);
          expect(chunk.getSubgrid((mark.wx - cx * 256) / 8, (mark.wy - cy * 256) / 8)).toBe(
            TerrainId.Sand,
          );
          expectClearGround(generator, { ...giver, ...mark });
          for (const other of marks.slice(i + 1))
            expect(gap(mark, other)).toBeGreaterThan(QUEST_REACH);
        }
      }
      expect(townBeaches).toHaveLength(townCount);
      expect(lakeBeaches).toHaveLength(lakeCount);
      expect(townOffers).toBe(townCount);
      expect(lakeOffers).toBe(lakeCount);
    },
    60_000,
  );

  it.each(["lake", "town"])(
    "lists a %s beach offer on a local Map and skips a beach without sand",
    (kind) => {
      const seed = 2026;
      const { nature } = createGenerator(createDescriptor("regional", seed))
        .terrain as NaturalStrategy;
      const beach =
        kind === "lake"
          ? lakeBeach(required(nature.lake(2, -1)), seed)
          : required(
              Array.from({ length: 49 }, (_, i) =>
                nature.outings.owner((i % 7) - 3, Math.floor(i / 7) - 3),
              ).find((place) => place?.kind === "beach"),
            );
      const quest = required(buriedTreasureQuest(beach, seed));
      const arrival = { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 };
      const overview = overviewSteps(regionalWorld(seed), {
        bounds: {
          minX: arrival.x - 5,
          minY: arrival.y - 5,
          maxX: arrival.x + 5,
          maxY: arrival.y + 5,
        },
        detail: "region",
        sampleStep: 4,
        limits: QUERY_LIMITS,
      });
      let result = overview.next();
      while (!result.done) result = overview.next();
      expect(result.value.settlements).toEqual([]);
      expect(result.value.outings?.[0]).toEqual({
        id: quest.id,
        name: `${kind === "lake" ? beach.name : beach.name.split(" · ")[0]} · Buried treasure`,
        kind: "quest",
        arrival,
      });
      expect(
        buriedTreasureQuest(
          {
            ...beach,
            paths: Array.from({ length: 7 }, (_, i) => [
              { x: beach.center.x - 10, y: beach.center.y - 5 + i * 2 },
              { x: beach.center.x + 10, y: beach.center.y - 5 + i * 2 },
            ]),
          },
          seed,
        ),
      ).toBeUndefined();
    },
  );
});

describe("Campfire at woodland outings", () => {
  const chunkOf = ({ wx, wy }: PositionComponent) =>
    [Math.floor(wx / 256), Math.floor(wy / 256)] as const;

  it.each([
    [2026, 38, 16],
    [42, 16, 10],
  ])(
    "seed %i: only camps offer the quest and its camper has one chunk",
    (seed, total, camps) => {
      const world = regionalWorld(seed);
      const generator = createGenerator(createDescriptor("regional", seed));
      const { nature } = generator.terrain as NaturalStrategy;
      let towns = 0;
      let crossedSeams = 0;
      const found = new Set<string>();
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          if (!settlementForOwner(world, x, y)) continue;
          towns++;
          const place = nature.outings.owner(x, y);
          if (!place) continue;
          const quest = campfireQuest(place, seed);
          expect(!!quest, place.name).toBe(place.kind === "camp");
          if (!quest) continue;
          found.add(quest.id);
          const { giver } = quest;
          const [cx, cy] = chunkOf(giver);
          const fire = questSpotAt(quest, step(quest, 1));
          const sticks = required(step(quest, 0).things);
          expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["collect", "use"]);
          expect(sticks).toHaveLength(3);
          expect(fire).toEqual({
            wx: required(place.fireCircle).x * 16,
            wy: required(place.fireCircle).y * 16,
          });
          expectClearGround(generator, giver);
          for (const [i, stick] of sticks.entries()) {
            expect(gap(giver, stick)).toBeLessThan(192);
            for (const other of sticks.slice(i + 1)) expect(gap(stick, other)).toBeGreaterThan(48);
          }
          if ([...sticks, fire].some((p) => chunkOf(p).join() !== `${cx},${cy}`)) crossedSeams++;
          for (let ny = cy - 1; ny <= cy + 1; ny++)
            for (let nx = cx - 1; nx <= cx + 1; nx++) {
              const owns = nx === cx && ny === cy;
              expect(generator.quests?.(nx, ny).filter((q) => q.id === quest.id)).toEqual(
                owns ? [quest] : [],
              );
              for (const actors of [
                generator.actors?.(nx, ny),
                generator.actorAdditions?.(nx, ny),
              ]) {
                expect(actors?.filter((actor) => actor.featureId === giver.featureId)).toEqual(
                  owns ? [giver] : [],
                );
                expect(actors?.some((actor) => actor.featureId === `${place.id}:fire`)).toBe(false);
              }
            }
        }
      expect(towns).toBe(total);
      expect(found.size).toBe(camps);
      expect(crossedSeams).toBeGreaterThan(0);
    },
    60_000,
  );

  it("lists the local offer by town on a camp-only Map and skips missing or blocked pieces", () => {
    const seed = 2026;
    const world = regionalWorld(seed);
    const generator = createGenerator(createDescriptor("regional", seed));
    const { nature } = generator.terrain as NaturalStrategy;
    const camp = required(nature.outings.owner(0, -2));
    const quest = required(campfireQuest(camp, seed));
    const { wx, wy } = quest.giver;
    const arrival = { x: wx / 16 - 1, y: wy / 16 + 2 };
    const map = overviewSteps(world, {
      bounds: {
        minX: arrival.x - 5,
        minY: arrival.y - 5,
        maxX: arrival.x + 5,
        maxY: arrival.y + 5,
      },
      detail: "region",
      sampleStep: 4,
      limits: QUERY_LIMITS,
    });
    let result = map.next();
    while (!result.done) result = map.next();
    expect(result.value.settlements).toEqual([]);
    expect(result.value.outings?.[0]).toEqual({
      id: quest.id,
      kind: "quest",
      name: "Brookhaven · Campfire",
      arrival,
    });

    const { fireCircle, ...withoutFire } = camp;
    expect(campfireQuest(withoutFire, seed)).toBeUndefined();
    expect(
      campfireQuest(
        { ...camp, props: camp.props.filter((p) => !p.propType.startsWith("prop-tent-")) },
        seed,
      ),
    ).toBeUndefined();
    const { x, y } = required(fireCircle);
    const blockage = {
      featureId: "blocked-fire",
      propType: "prop-oak-tree",
      wx: x * 16,
      wy: y * 16,
    };
    expect(campfireQuest({ ...camp, props: [...camp.props, blockage] }, seed)).toBeUndefined();
  });
});

describe("Forgotten suitcase", () => {
  it.each([
    [2026, 28, 18],
    [42, 10, 6],
  ])(
    "seed %i: one offer per eastbound link with both people in their own platform chunks",
    (seed, connected, offers) => {
      const generator = createGenerator(createDescriptor("regional", seed));
      const { railways } = generator.terrain as NaturalStrategy;
      const chunkOf = ({ wx, wy }: PositionComponent) =>
        [Math.floor(wx / 256), Math.floor(wy / 256)] as const;
      let stations = 0;
      const found = new Set<string>();
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const link = railways.owner(x, y);
          if (link || railways.owner(x - 1, y)) stations++;
          if (!link) continue;
          const [from, to] = link.stations;
          const { x: sx, y: sy } = from;
          const fromChunk = chunkOf({ wx: (sx - 5) * 16, wy: (sy - 4.5) * 16 });
          const plans = generator.quests?.(...fromChunk).filter((q) => q.kind === "suitcase");
          expect(plans).toHaveLength(1);
          const plan = required(plans?.[0]);
          found.add(plan.id);
          expect(plan.name).toBe(`Suitcase for ${to.town.name}`);
          expect(plan.handed).toBe("suitcase");
          const traveller = person(plan, 0);
          const trail = step(plan, 0).trail;
          expect(plan.steps).toHaveLength(1);
          expect(step(plan, 0)).toMatchObject({ do: "give", result: { item: "suitcase" } });
          expect(chunkOf(plan.giver)).toEqual(fromChunk);
          expect(chunkOf(traveller)).not.toEqual(fromChunk);
          expect(
            generator.quests?.(...chunkOf(traveller)).filter((q) => q.kind === "suitcase"),
          ).toEqual([]);
          for (const [actor, { platform }] of [
            [plan.giver, from],
            [traveller, to],
          ] as const) {
            expectClearGround(generator, actor);
            expect(actor.wx / 16).toBeGreaterThan(platform.minX);
            expect(actor.wx / 16).toBeLessThan(platform.maxX);
            expect(actor.wy / 16).toBeGreaterThan(platform.minY);
            expect(actor.wy / 16).toBeLessThan(platform.maxY);
            expect(
              generator.actors?.(...chunkOf(actor)).filter((a) => a.featureId === actor.featureId),
            ).toEqual([actor]);
            expect(
              generator
                .actorAdditions?.(...chunkOf(actor))
                .filter((a) => a.featureId === actor.featureId),
            ).toEqual([actor]);
          }
          expect(trail[0]).toEqual({ wx: plan.giver.wx, wy: plan.giver.wy });
          expect(gap(required(trail.at(-1)), { wx: sx * 16, wy: (sy - 3) * 16 })).toBeLessThan(32);
          expect(walk(trail)).toBeLessThan(160);
        }
      expect(stations).toBe(connected);
      expect(found.size).toBe(offers);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );

  it("lists the origin and names the destination on a Map showing just the starting platform", () => {
    const world = regionalWorld(2026);
    const generator = createGenerator(createDescriptor("regional", world.seed));
    const { railways } = generator.terrain as NaturalStrategy;
    const start = required(railways.start());
    const map = overviewSteps(world, {
      bounds: { minX: start.x - 16, minY: start.y - 8, maxX: start.x + 16, maxY: start.y + 8 },
      detail: "region",
      sampleStep: 4,
      limits: QUERY_LIMITS,
    });
    let result = map.next();
    while (!result.done) result = map.next();
    expect(result.value.outings?.filter((p) => p.kind === "quest")).toEqual([
      expect.objectContaining({ name: "Mapleford · Suitcase for Fernstead", kind: "quest" }),
    ]);
  });
});

describe("mail rounds", () => {
  it(
    "fits three streamed blue boxes and a short walk at all 29 sampled postal sites",
    () => {
      const offered = { post: 0, "postal-depot": 0 };
      let mixed = 0;
      for (const [, name, { generator, plan, quests }] of TOWNS) {
        const site = plan.civicSites?.find(
          ({ kind }) => kind === "postal-depot" || kind === "post",
        );
        const mail = quests.find(({ kind }) => kind === "mail-round");
        expect(!!mail, name).toBe(!!site);
        if (!site || !mail) continue;
        offered[site.kind === "post" ? "post" : "postal-depot"]++;
        const existing = [...(plan.neighborhoodProps ?? []), ...site.props].filter(
          ({ propType }) => propType === "prop-civic-mailbox",
        );
        const added = required(mail.mailboxes);
        if (added.length < 3) mixed++;
        const inChunk = ({ wx, wy }: PositionComponent) =>
          generator.placements(Math.floor(wx / 256), Math.floor(wy / 256), new Set()).placements;
        for (const box of existing) expect(inChunk(box)).toContainEqual(box);
        for (const box of added) {
          expect(box).toMatchObject({
            propType: "prop-civic-mailbox",
            featureId: `${mail.id}:box:${box.wx / 16},${box.wy / 16}`,
          });
          const frontage = required(
            plan.blocks.find(
              ({ kind, lots, bounds: b }) =>
                kind === "homes" &&
                lots.length > 0 &&
                box.wx / 16 > b.minX &&
                box.wx / 16 < b.maxX &&
                (box.wy / 16 === b.minY + 1 || box.wy / 16 === b.maxY - 1),
            ),
          );
          expect(plan.civicSites?.some((s) => s.id.startsWith(`${frontage.id}:`))).toBe(false);
        }
        expectClearGround(generator, mail.giver);
        expect(mail.giver.wy / 16).toBeCloseTo(site.bounds.maxY - 0.75);
        expect(mail.giver.wx / 16).toBeGreaterThan(site.bounds.minX);
        expect(mail.giver.wx / 16).toBeLessThan(site.bounds.maxX);
        expect(mail.steps).toHaveLength(1);
        const post = step(mail, 0);
        expect(post).toMatchObject({ do: "use", word: "Post", result: { item: "mailbox-flag" } });
        const stops = required(post.things);
        const paths = required(post.thingTrails);
        expect(new Set(stops.map(({ wx, wy }) => `${wx},${wy}`)).size).toBe(3);
        expect(paths).toHaveLength(3);
        const arrivals = paths.map((routes) => required(routes[0]?.at(-1)));
        const leg = (from: number, to: number) => {
          const origin = required(arrivals[from]);
          return walk(required(paths[to]?.find(([start]) => start && gap(start, origin) === 0)));
        };
        const lengths: number[] = [];
        for (const [i, box] of stops.entries()) {
          const routes = required(paths[i]);
          const arrival = required(arrivals[i]);
          const placed = required([...existing, ...added].find((p) => gap(p, box) === 0));
          expect(inChunk(box)).toContainEqual(placed);
          expectClearGround(generator, { ...mail.giver, ...arrival });
          expect(gap(box, arrival)).toBeLessThan(QUEST_REACH);
          expect(routes.map((route) => route[0])).toEqual([
            { wx: mail.giver.wx, wy: mail.giver.wy },
            ...arrivals.filter((_, n) => n !== i),
          ]);
          for (const path of routes) {
            expect(path.at(-1)).toEqual(arrival);
            expectSidewalkTrail(plan, path);
          }
          for (const [j, next] of stops.entries()) {
            if (j === i) continue;
            expect(gap(box, next)).toBeGreaterThan(2 * QUEST_REACH);
            lengths.push(walk(required(routes[0])) + leg(i, j) + leg(j, 3 - i - j));
          }
        }
        expect(Math.min(...lengths)).toBeLessThan(1600);
        expect(Math.max(...lengths)).toBeLessThanOrEqual(MAX_MAIL_ROUND_WALK);
      }
      expect(offered).toEqual({ post: 10, "postal-depot": 19 });
      expect(mixed).toBe(7);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );

  it("lists the round at its postal worker and skips a missing front path or unusable neighborhood", () => {
    const [seed, name, { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some(({ kind }) => kind === "mail-round")),
    );
    const mail = required(quests.find(({ kind }) => kind === "mail-round"));
    const overview = overviewSteps(regionalWorld(seed), {
      bounds: plan.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    expect(result.value.outings).toContainEqual({
      id: mail.id,
      kind: "quest",
      name: `${name} · Mail round`,
      arrival: { x: mail.giver.wx / 16 - 1, y: mail.giver.wy / 16 + 2 },
    });
    const others = quests.filter((quest) => quest !== mail);
    expect(mailRoundQuest({ ...plan, entrancePaths: [] }, seed, others)).toBeUndefined();
    expect(mailRoundQuest({ ...plan, civicSites: [] }, seed, others)).toBeUndefined();
    const blocks = plan.blocks.filter((block) =>
      plan.civicSites?.some((site) => site.id.startsWith(`${block.id}:`)),
    );
    expect(
      mailRoundQuest({ ...plan, blocks, neighborhoodProps: [] }, seed, others),
    ).toBeUndefined();
  });

  it("realizes one box across a chunk seam and restores its identity after an eviction", () => {
    const [seed, , town] = required(
      TOWNS.find(([, , { quests }]) =>
        quests.some((quest) => quest.mailboxes?.some(({ wy }) => wy % 256 === 0)),
      ),
    );
    const mailbox = required(
      town.quests.flatMap((quest) => quest.mailboxes ?? []).find(({ wy }) => wy % 256 === 0),
    );
    const cx = Math.floor(mailbox.wx / 256),
      cy = Math.floor(mailbox.wy / 256);
    const manager = new PropManager();
    const residency = new ProceduralProps(manager, () => {});
    const resident = () =>
      manager.props.filter(({ proceduralId }) => proceduralId === mailbox.featureId);
    residency.reconcile(town.generator, [`${cx},${cy - 1}`]);
    expect(resident()).toHaveLength(1);
    residency.reconcile(town.generator, [`${cx},${cy - 1}`, `${cx},${cy}`]);
    expect(resident()).toHaveLength(1);
    residency.reconcile(town.generator, []);
    expect(resident()).toHaveLength(0);
    residency.reconcile(createGenerator(createDescriptor("regional", seed)), [`${cx},${cy}`]);
    expect(resident()).toHaveLength(1);
    expect(resident()[0]).toMatchObject({ position: { wx: mailbox.wx, wy: mailbox.wy } });
  });
});

describe("planting a tree at a town's nursery", () => {
  it(
    "finds a clear park and a clear route in every sampled nursery town",
    () => {
      let planted = 0;
      for (const [, name, { generator, plan, quests }] of TOWNS) {
        const nursery = plan.civicSites?.find((site) => site.kind === "nursery");
        const plant = quests.find((quest) => quest.kind === "plant-tree");
        expect(Boolean(plant), name).toBe(Boolean(nursery));
        if (!plant || !nursery) continue;
        planted++;
        expect(plant).toMatchObject({
          name: "Plant a tree",
          handed: "sapling",
          picture: "sapling",
        });
        expect(plant.steps).toHaveLength(1);
        const planting = step(plant, 0);
        expect(planting).toMatchObject({
          do: "use",
          word: "Plant",
          spot: { who: "place" },
          result: { item: "young-tree" },
        });
        const at = questSpotAt(plant, planting);
        const x = at.wx / 16,
          y = at.wy / 16;
        expect(plant.giver.wy / 16).toBeCloseTo(nursery.bounds.maxY - 0.75);
        expect(plant.giver.wx / 16).toBeGreaterThan(nursery.bounds.minX);
        expect(plant.giver.wx / 16).toBeLessThan(nursery.bounds.maxX);
        expect(
          plan.blocks.some(
            ({ kind, bounds: b }) =>
              kind === "park" && x > b.minX && x < b.maxX && y > b.minY && y < b.maxY,
          ),
        ).toBe(true);
        expect(greenSurfaceAt(plan, Math.floor(x), Math.floor(y))).toBe(RoadType.None);
        expectClearGround(generator, { ...plant.giver, ...at });
        expect(planting.trail.at(-1)).toEqual(at);
        expectSidewalkTrail(plan, planting.trail);
        const reserved = [
          ...settlementGreenProps(plan),
          ...quests
            .filter((quest) => quest !== plant)
            .flatMap((quest) => [
              ...questActors(quest),
              ...(quest.spread ? [quest.spread] : []),
              ...quest.steps.flatMap((s) =>
                [s, ...(s.parts ?? [])].flatMap((part) => [
                  questSpotAt(quest, part),
                  ...(part.things ?? []),
                ]),
              ),
            ]),
        ];
        for (const point of reserved)
          expect(
            Math.max(Math.abs(point.wx - at.wx), Math.abs(point.wy - at.wy)),
          ).toBeGreaterThanOrEqual(64);
      }
      expect(planted).toBe(38);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );

  it("skips a nursery without a park or without a reachable door", () => {
    const [seed, , { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some((quest) => quest.kind === "plant-tree")),
    );
    const blocks = plan.blocks.filter((block) => block.kind !== "park");
    expect(plantTreeQuest({ ...plan, blocks }, seed, quests)).toBeUndefined();
    expect(plantTreeQuest({ ...plan, entrancePaths: [] }, seed, quests)).toBeUndefined();
  });
});

describe("Light the park lamps", () => {
  it.each([
    [2026, 38],
    [42, 16],
  ])(
    "seed %i fits a lamplighter and three lamps in all %i sampled towns",
    (seed, count) => {
      const sampled = TOWNS.filter(([worldSeed]) => worldSeed === seed);
      expect(sampled).toHaveLength(count);
      for (const [, name, { generator, plan, quests }] of sampled) {
        const quest = required(quests.find(({ kind }) => kind === "light-park-lamps"));
        const { giver, steps } = quest;
        const lamps = required(step(quest, 0).things);
        expect(steps).toHaveLength(1);
        expect(lamps).toHaveLength(3);
        const targets = [giver, ...lamps];
        const park = plan.blocks.find(
          ({ kind, bounds }) =>
            kind === "park" &&
            targets.every(({ wx, wy }) => {
              const x = wx / 16;
              const y = wy / 16;
              return (
                Math.min(x - bounds.minX, bounds.maxX - x, y - bounds.minY, bounds.maxY - y) === 3
              );
            }),
        );
        expect(park, name).toBeDefined();
        const reserved = [
          ...settlementGreenProps(plan),
          ...quests.filter((other) => other !== quest).flatMap(questLocations),
        ];
        const terrain = new Map<string, Chunk>();
        for (const [i, at] of [...targets, { wx: giver.wx - 16, wy: giver.wy + 32 }].entries()) {
          expectClearGround(generator, { ...giver, ...at });
          const cx = Math.floor(at.wx / 256),
            cy = Math.floor(at.wy / 256);
          const key = `${cx},${cy}`;
          let chunk = terrain.get(key);
          if (!chunk) {
            chunk = new Chunk();
            generator.terrain.generate(chunk, cx, cy);
            terrain.set(key, chunk);
          }
          const lx = Math.floor(at.wx / 16) - cx * 16,
            ly = Math.floor(at.wy / 16) - cy * 16;
          expect(chunk.getCollision(lx, ly) & (CollisionFlag.Water | CollisionFlag.Solid)).toBe(0);
          if (i >= targets.length) continue;
          expect(
            reserved.every((other) => gap(at, other) >= 48),
            name,
          ).toBe(true);
          expect(targets.slice(i + 1).every((other) => gap(at, other) > 2 * QUEST_REACH)).toBe(
            true,
          );
        }
        const cx = Math.floor(giver.wx / 256),
          cy = Math.floor(giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        for (const actors of [generator.actors, generator.actorAdditions]) {
          expect(actors?.(cx, cy).filter((actor) => gap(actor, giver) < 48)).toEqual([giver]);
        }
      }
    },
    REGIONAL_SWEEP_TIMEOUT,
  );

  it("lists the moon-badged night offer alongside the all-day memorial quest", () => {
    const [seed, name, { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some(({ kind }) => kind === "light-lanterns")),
    );
    const park = required(quests.find(({ kind }) => kind === "light-park-lamps"));
    const memorial = required(quests.find(({ kind }) => kind === "light-lanterns"));
    const overview = overviewSteps(regionalWorld(seed), {
      bounds: plan.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    const day = visibleMapVenues(result.value);
    const night = visibleMapVenues(result.value, [], true);
    expect(day.outings?.find(({ id }) => id === park.id)).toBeUndefined();
    expect(day.outings?.find(({ id }) => id === memorial.id)?.name).toBe(
      `${name} · Light the lanterns`,
    );
    const arrival = { x: park.giver.wx / 16 - 1, y: park.giver.wy / 16 + 2 };
    expect(night.outings).toContainEqual({
      id: park.id,
      kind: "quest",
      name: `${name} · Light the park lamps`,
      timeWindow: "night",
      arrival,
    });
    const button = vi.fn<Parameters<typeof venueButtons>[1]>();
    venueButtons(night, button);
    expect(button).toHaveBeenCalledWith(`❗🌙 ${name} · Light the park lamps`, arrival, true, {
      testid: "world-map-outing",
      outingId: park.id,
    });
  });
});

describe.each([
  { title: "Catch fireflies", kind: "fireflies" },
  { title: "Fallen shooting stars", kind: "shooting-stars" },
] as const)("$title", ({ kind }) => {
  it.each([
    [2026, 38],
    [42, 16],
  ])(
    "seed %i fits a clear collection patch in all %i sampled towns",
    (seed, count) => {
      const sampled = TOWNS.filter(([worldSeed]) => worldSeed === seed);
      expect(sampled).toHaveLength(count);
      for (const [, name, { generator, plan, quests }] of sampled) {
        const quest = required(quests.find((candidate) => candidate.kind === kind));
        expect(
          quests
            .filter(
              ({ kind }) =>
                ![
                  "midnight-campfire",
                  "walk-home",
                  "bedtime-fetch",
                  "owl-watch",
                  "midnight-snacks",
                  "firefly-pet",
                ].includes(kind),
            )
            .at(kind === "fireflies" ? -2 : -1),
        ).toBe(quest);
        const { giver } = quest;
        const pickups = required(step(quest, 0).things);
        const keepsake = required(step(quest, 1).result?.at);
        const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
        expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["collect", "give"]);
        expect(pickups).toHaveLength(3);
        expect(gap(keepsake, giver)).toBe(32);
        const targets = [...pickups, giver, keepsake];
        expect(
          plan.blocks.some(
            ({ kind, bounds }) =>
              kind === "park" &&
              targets.every(({ wx, wy }) => {
                const x = wx / 16;
                const y = wy / 16;
                return (
                  x > bounds.minX &&
                  x < bounds.maxX &&
                  y > bounds.minY &&
                  y < bounds.maxY &&
                  greenSurfaceAt(plan, Math.floor(x), Math.floor(y)) === RoadType.None
                );
              }),
          ),
          name,
        ).toBe(true);
        const reserved = [
          ...settlementGreenProps(plan),
          ...(plan.neighborhoodProps ?? []),
          ...plan.actors,
          ...settlementPets(plan, seed),
          ...quests.filter((other) => other !== quest).flatMap(questLocations),
        ];
        const planting = quests.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
        const terrain = new Map<string, Chunk>();
        for (const at of [...targets, arrival]) {
          expectClearGround(generator, { ...giver, ...at });
          const cx = Math.floor(at.wx / 256);
          const cy = Math.floor(at.wy / 256);
          const key = `${cx},${cy}`;
          let chunk = terrain.get(key);
          if (!chunk) {
            chunk = new Chunk();
            generator.terrain.generate(chunk, cx, cy);
            terrain.set(key, chunk);
          }
          const lx = Math.floor(at.wx / 16) - cx * 16;
          const ly = Math.floor(at.wy / 16) - cy * 16;
          expect(chunk.getCollision(lx, ly) & (CollisionFlag.Water | CollisionFlag.Solid)).toBe(0);
          expect(
            reserved.every((other) => gap(at, other) >= (at === arrival ? 24 : 48)),
            name,
          ).toBe(true);
          if (planting?.who === "place")
            expect(
              Math.max(Math.abs(at.wx - planting.at.wx), Math.abs(at.wy - planting.at.wy)),
            ).toBeGreaterThanOrEqual(PLANT_TREE_CLEARANCE);
        }
        for (const [i, pickup] of pickups.entries()) {
          expect(gap(pickup, arrival)).toBeGreaterThan(QUEST_PICKUP_REACH);
          expect(
            pickups.slice(i + 1).every((other) => gap(pickup, other) > 2 * QUEST_PICKUP_REACH),
          ).toBe(true);
        }
        const cx = Math.floor(giver.wx / 256);
        const cy = Math.floor(giver.wy / 256);
        expect(generator.quests?.(cx, cy)).toContainEqual(quest);
        for (const actors of [generator.actors, generator.actorAdditions]) {
          expect(
            actors?.(cx, cy).filter(
              (actor) => gap(actor, giver) < (actor.type === "gem" ? 24 : 48),
            ),
          ).toEqual([giver]);
        }
      }
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

it.each([
  { title: "Catch fireflies", kind: "fireflies" },
  { title: "Fallen shooting stars", kind: "shooting-stars" },
  { title: "Midnight campfire", kind: "midnight-campfire" },
  { title: "Walk me home", kind: "walk-home" },
  { kind: "bedtime-fetch" },
  { title: "Find the hooting owl", kind: "owl-watch" },
  { title: "Midnight snacks", kind: "midnight-snacks" },
  { title: "Firefly-chasing dog", kind: "firefly-pet", pet: "dog" },
  { title: "Firefly-chasing cat", kind: "firefly-pet", pet: "cat" },
] as const)(
  "$kind shows a moon-badged Map entry during its offer and progress",
  ({ kind, ...entry }) => {
    const matches = (quest: QuestPlan) =>
      quest.kind === kind && (!("pet" in entry) || quest.name.endsWith(entry.pet));
    const [seed, name, { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some(matches)),
    );
    const quest = required(quests.find(matches));
    const title = "title" in entry ? entry.title : quest.name;
    if (kind === "bedtime-fetch")
      expect(title).toMatch(/^Fetch (a bedtime book|warm milk|a nightlight)$/);
    const overview = overviewSteps(regionalWorld(seed), {
      bounds: plan.bounds,
      detail: "region",
      sampleStep: 16,
      limits: QUERY_LIMITS,
    });
    let result = overview.next();
    while (!result.done) result = overview.next();
    const arrival = quest.mapArrival
      ? { x: quest.mapArrival.wx / 16, y: quest.mapArrival.wy / 16 }
      : questMapArrival(quest.giver);
    const hasOffer = ({ id }: { id: string }) => id === quest.id;
    expect(visibleMapVenues(result.value).outings?.some(hasOffer)).toBe(false);
    expect(
      visibleMapVenues(result.value, [], false, { [quest.id]: "active" }).outings?.some(hasOffer),
    ).toBe(true);
    expect(
      visibleMapVenues(result.value, [], true, { [quest.id]: "done" }).outings?.some(hasOffer),
    ).toBe(false);
    const night = visibleMapVenues(result.value, [], true);
    expect(night.outings?.find(hasOffer)).toEqual({
      id: quest.id,
      kind: "quest",
      name: `${name} · ${title}`,
      timeWindow: "night",
      arrival,
    });
    const button = vi.fn<Parameters<typeof venueButtons>[1]>();
    venueButtons(night, button);
    expect(button).toHaveBeenCalledWith(`❗🌙 ${name} · ${title}`, arrival, true, {
      testid: "world-map-outing",
      outingId: quest.id,
    });
  },
);

describe("Fallen shooting stars with the earlier town plans", () => {
  // Recorded against Slice 3 (353dad19), before adding the stargazer.
  it.each([
    [7, 54, "3a8b6838ba4121dbdc0ff143483646d9d8891e5568d7452a5dd2da73320223ff"],
    [42, 52, "9038dd3185509c85663832642b2adcf717a9659d0ac929d32d68425911583ccc"],
    [2026, 78, "4803e61087600f50b775dda78bd9e36a5ac16c260bfe515654bf226ec7d36951"],
    [9001, 62, "294af0ac06e96d2594ae6083770bc587cca9af3f028aff26bb1070eaa4723744"],
  ])(
    "seed %i adds stars in %i towns and preserves every earlier plan",
    (seed, count, digest) => {
      const { towns } = nightSweep(seed);
      const previousPlans: QuestPlan[][] = [];
      for (const { town, plans: fullPlans } of towns) {
        const quests = fullPlans.filter(
          ({ kind }) =>
            ![
              "midnight-campfire",
              "walk-home",
              "bedtime-fetch",
              "owl-watch",
              "midnight-snacks",
              "firefly-pet",
            ].includes(kind),
        );
        expect(quests.at(-1)?.kind, town.settlementId).toBe("shooting-stars");
        previousPlans.push(quests.slice(0, -1));
      }
      expect(previousPlans).toHaveLength(count);
      expect(createHash("sha256").update(JSON.stringify(previousPlans)).digest("hex")).toBe(digest);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

describe("Midnight campfire", () => {
  // Recorded against Slice 4 (a68a6af4), including Shooting Stars.
  it.each([
    [7, 54, "8aa9bf1b84d8b4e20fd78e6cbe3611713e0a1756535866b8f3dd4927da0738b2"],
    [42, 52, "fa8142196e73968932dc8d4f66003e319330adaf47950045b70a75f33a2a1208"],
    [2026, 78, "7f9e35c2e9fe3497750ed5d359ab95193f2c904f2a66142efc5687695e19b3d9"],
    [9001, 62, "4cf03f2db1ee824b81c97208d879bac2d7e375dfabff3d84b40c8e62e0d0f113"],
  ])(
    "seed %i fits clear sites in all %i towns without moving earlier quests",
    (seed, count, digest) => {
      const { generator, towns } = nightSweep(seed);
      const previousPlans: QuestPlan[][] = [];
      for (const { town, plans: fullPlans } of towns) {
        const quests = fullPlans.filter(
          ({ kind }) =>
            !["walk-home", "bedtime-fetch", "owl-watch", "midnight-snacks", "firefly-pet"].includes(
              kind,
            ),
        );
        const quest = required(quests.pop());
        expect(quest.kind, town.settlementId).toBe("midnight-campfire");
        previousPlans.push(quests);
        const { giver } = quest;
        const fire = required(quest.spread);
        const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
        const seat = questSeat(fire, 0);
        const parts = required(step(quest, 0).parts);
        const pickups = required(parts[0]?.things);
        const helpers = questPeople(quest);
        expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["gather", "use"]);
        expect(parts.map(({ do: verb, item }) => [verb, item])).toEqual([
          ["collect", "firewood-bundle"],
          ["take", "hot-cocoa"],
          ["bring", "friend"],
        ]);
        expect(pickups).toHaveLength(3);
        expect(step(quest, 1).spot).toEqual({ who: "place", at: fire });
        expect(helpers).toHaveLength(2);
        const parkTargets = [giver, fire, seat, ...pickups];
        const park = town.blocks.find(
          ({ kind, bounds }) =>
            kind === "park" &&
            parkTargets.every(
              ({ wx, wy }) =>
                wx > bounds.minX * 16 &&
                wx < bounds.maxX * 16 &&
                wy > bounds.minY * 16 &&
                wy < bounds.maxY * 16 &&
                greenSurfaceAt(town, Math.floor(wx / 16), Math.floor(wy / 16)) === RoadType.None,
            ),
        );
        expect(park, town.settlementId).toBeDefined();
        const reserved = quests.flatMap(questLocations);
        const planting = quests.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
        for (const at of [...parkTargets, arrival, ...helpers]) {
          expectClearGround(generator, { ...giver, ...at });
          const cx = Math.floor(at.wx / 256),
            cy = Math.floor(at.wy / 256);
          const chunk = new Chunk();
          generator.terrain.generate(chunk, cx, cy);
          const lx = Math.floor(at.wx / 16) - cx * 16;
          const ly = Math.floor(at.wy / 16) - cy * 16;
          expect(chunk.getCollision(lx, ly) & (CollisionFlag.Water | CollisionFlag.Solid)).toBe(0);
          const spacing = helpers.some((helper) => helper === at) ? 16 : at === arrival ? 24 : 48;
          expect(
            reserved.every((other) => gap(at, other) >= spacing),
            town.settlementId,
          ).toBe(true);
          if (planting?.who === "place")
            expect(
              Math.max(Math.abs(at.wx - planting.at.wx), Math.abs(at.wy - planting.at.wy)),
            ).toBeGreaterThanOrEqual(PLANT_TREE_CLEARANCE);
        }
        const gx = Math.floor(giver.wx / 256),
          gy = Math.floor(giver.wy / 256);
        expect(generator.quests?.(gx, gy)).toContainEqual(quest);
        for (const actor of [giver, ...helpers]) {
          const cx = Math.floor(actor.wx / 256),
            cy = Math.floor(actor.wy / 256);
          expect(generator.actors?.(cx, cy)).toContainEqual(actor);
          expect(generator.actorAdditions?.(cx, cy)).toContainEqual(actor);
        }
      }
      expect(previousPlans).toHaveLength(count);
      expect(createHash("sha256").update(JSON.stringify(previousPlans)).digest("hex")).toBe(digest);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

describe("Walk me home", () => {
  // Exact plan bytes from Slice 5 (26eb0e88), including Midnight Campfire.
  it.each([
    [7, 54, "63ef7bc2c1b5fb9168712848294e077ccd6cfff554403700bade888e35c36ca5"],
    [42, 52, "1b7cee6055cdaf8030c2fcfc62815b1bc0b600a3301602b377054d2dc3fa5fde"],
    [2026, 78, "ec516b5a690ccc8370b938f8a6a798242fd99418828c9a0e056c6314e5130994"],
    [9001, 62, "7d2fdef697494090317a7cffd3950f405b801c544831b2715d7cc1c4c8156c0b"],
  ])(
    "seed %i fits clear walks in all %i towns without moving earlier quests",
    (seed, count, digest) => {
      const { generator, towns } = nightSweep(seed);
      const previous: QuestPlan[][] = [];
      for (const { town, plans: fullPlans } of towns) {
        const plans = fullPlans.filter(
          ({ kind }) =>
            !["bedtime-fetch", "owl-watch", "midnight-snacks", "firefly-pet"].includes(kind),
        );
        const escort = required(plans.pop());
        expect(escort.kind, town.settlementId).toBe("walk-home");
        previous.push(plans);
        expectEscortWalk(generator, town, escort, plans);
      }
      expect(previous).toHaveLength(count);
      expect(createHash("sha256").update(JSON.stringify(previous)).digest("hex")).toBe(digest);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

function expectEscortWalk(
  generator: WorldGenerator,
  town: DenseDistrictPlan,
  escort: QuestPlan,
  earlier: readonly QuestPlan[],
) {
  const { giver } = escort;
  const leg = step(escort, 0);
  const home = questSpotAt(escort, leg);
  const porch = required(leg.result?.at);
  const arrival = questMapArrival(giver);
  const pixels = ({ x, y }: { x: number; y: number }) => ({ wx: x * 16, wy: y * 16 });
  expect(leg).toMatchObject({ do: "escort", result: { item: "lit-porch-light" } });
  expect(leg.trail[0]).toEqual({ wx: giver.wx, wy: giver.wy });
  expect(leg.trail.at(-1)).toEqual(home);
  expect(gap(giver, home)).toBeGreaterThanOrEqual(300);
  expect(walk(leg.trail)).toBeLessThanOrEqual(1800);
  expect(town.entrancePaths?.some(({ threshold }) => gap(home, pixels(threshold)) < 28)).toBe(true);
  expect(denseSurfaceAt(town, Math.floor(giver.wx / 16), Math.floor(giver.wy / 16))).toBe(
    RoadType.CityPavement,
  );

  const reserved = [
    ...earlier.flatMap(questLocations),
    ...earlier.map((q) => pixels(questMapArrival(q.giver))),
  ];
  for (const where of [giver, pixels(arrival), home, porch])
    expect(
      reserved.every((other) => gap(where, other) >= 18),
      town.settlementId,
    ).toBe(true);
  const gx = Math.floor(giver.wx / 256),
    gy = Math.floor(giver.wy / 256);
  expect(generator.actors?.(gx, gy)).toContainEqual(giver);
  expect(generator.actorAdditions?.(gx, gy)).toContainEqual(giver);
  expect(generator.quests?.(gx, gy)).toContainEqual(escort);

  expectClearWalk(generator, town, leg.trail, [giver, pixels(arrival), home, porch]);
}

function expectClearWalk(
  generator: WorldGenerator,
  town: DenseDistrictPlan,
  trail: QuestStepPlan["trail"],
  sites: PositionComponent[],
) {
  const tiles = ({ wx, wy }: PositionComponent) => ({ x: wx / 16, y: wy / 16 });
  const chunks = new Map<string, ReturnType<typeof chunkAt>>();
  function chunkAt(cx: number, cy: number) {
    const chunk = new Chunk();
    generator.terrain.generate(chunk, cx, cy);
    const props = generator
      .placements(cx, cy, new Set())
      .placements.map(({ propType, wx, wy }) => createProp(propType, wx, wy));
    return { chunk, props };
  }
  const sample = (at: PositionComponent, from: PositionComponent) => {
    const x = Math.floor(at.wx / 16),
      y = Math.floor(at.wy / 16);
    const cx = Math.floor(x / 16),
      cy = Math.floor(y / 16);
    const key = `${cx},${cy}`;
    const record = chunks.get(key) ?? chunkAt(cx, cy);
    chunks.set(key, record);
    const flag = record.chunk.getCollision(x - cx * 16, y - cy * 16);
    expect(flag & (CollisionFlag.Water | CollisionFlag.Solid), town.settlementId).toBe(0);
    expect(
      openQuestWalk(record.props, tiles(from), tiles(at)),
      `${town.settlementId} at ${at.wx},${at.wy}`,
    ).toBe(true);
  };
  for (const at of sites) sample(at, at);
  for (const [i, from] of trail.slice(0, -1).entries()) {
    const to = required(trail[i + 1]);
    expect(from.wx === to.wx || from.wy === to.wy).toBe(true);
    const count = Math.ceil(gap(from, to) / 8);
    let last = from;
    for (let n = 1; n <= count; n++) {
      const at = {
        wx: from.wx + ((to.wx - from.wx) * n) / count,
        wy: from.wy + ((to.wy - from.wy) * n) / count,
      };
      sample(at, last);
      last = at;
    }
  }
}

describe("Bedtime fetch", () => {
  // Exact plan bytes from Slice 6 (50b7ce8c), including Walk Me Home.
  it.each([
    [7, 54, "36e35cec47886fb84e4c4f49fc3d80ae396e15ea9377499d50aa994509410263", [8, 11, 35]],
    [42, 52, "cee010c911bd0bfacd79e83933758bda7beb5dcce38b2313f0171067511f5090", [12, 6, 34]],
    [2026, 78, "225c43ece66d11b0cbb13c8580bdf97ca200716e8f8bb503525d0b554e177fc0", [10, 7, 61]],
    [9001, 62, "820e57d43d1800668e199364f49bd16debb3bb153258ade3b99ab9668aea0d32", [7, 8, 47]],
  ])(
    "seed %i fits bedtime errands in %i towns and preserves every earlier plan",
    (seed, count, digest, variants) => {
      const { generator, towns } = nightSweep(seed);
      const earlier: QuestPlan[][] = [];
      const items: string[] = [];
      for (const { town, plans: fullPlans } of towns) {
        const plans = fullPlans.filter(
          ({ kind }) => !["owl-watch", "midnight-snacks", "firefly-pet"].includes(kind),
        );
        const bedtime = required(plans.pop());
        expect(bedtime.kind, town.settlementId).toBe("bedtime-fetch");
        earlier.push(plans);
        items.push(bedtime.picture);
        expectBedtimeWalk(generator, town, bedtime, plans);
      }
      expect(earlier).toHaveLength(count);
      expect(createHash("sha256").update(JSON.stringify(earlier)).digest("hex")).toBe(digest);
      expect(
        ["bedtime-book", "warm-milk", "nightlight"].map(
          (item) => items.filter((i) => i === item).length,
        ),
      ).toEqual(variants);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

function expectBedtimeWalk(
  generator: WorldGenerator,
  town: DenseDistrictPlan,
  bedtime: QuestPlan,
  earlier: readonly QuestPlan[],
) {
  const { giver, picture } = bedtime;
  const keeper = person(bedtime, 0);
  const [take, give] = [step(bedtime, 0), step(bedtime, 1)];
  const lamp = required(give.result?.at);
  const pixels = ({ x, y }: { x: number; y: number }) => ({ wx: x * 16, wy: y * 16 });
  const arrival = pixels(questMapArrival(giver));
  expect(bedtime.timeWindow).toBe("night");
  expect(take).toMatchObject({ do: "take", item: picture });
  expect(give).toMatchObject({
    do: "give",
    spot: { who: "giver" },
    result: { item: "nightlight" },
  });
  expect(take.trail[0]).toEqual({ wx: giver.wx, wy: giver.wy });
  expect(take.trail.at(-1)).toEqual({ wx: keeper.wx, wy: keeper.wy });
  expect(give.trail).toEqual([...take.trail].reverse());
  expect(walk(take.trail)).toBeGreaterThanOrEqual(250);
  expect(walk(take.trail)).toBeLessThanOrEqual(2000);
  expectSidewalkTrail(town, take.trail);
  expect(town.entrancePaths?.some(({ threshold }) => gap(lamp, pixels(threshold)) < 49)).toBe(true);
  if (picture === "bedtime-book" || picture === "warm-milk") {
    const buildingPart = picture === "bedtime-book" ? "school" : "bakery";
    expect(
      town.entrancePaths?.some(
        ({ lotId, threshold, sidewalk }) =>
          town.blocks.some(({ lots }) =>
            lots.some(
              ({ id, buildingType }) => id === lotId && buildingType.includes(buildingPart),
            ),
          ) &&
          Math.abs(keeper.wx - threshold.x * 16) <= 65 &&
          keeper.wy >= threshold.y * 16 &&
          keeper.wy <= (sidewalk.y + 2.25) * 16,
      ),
    ).toBe(true);
  }
  const reserved = [
    ...earlier.flatMap(questLocations),
    ...earlier.map((quest) => pixels(questMapArrival(quest.giver))),
  ];
  for (const [site, distance] of [
    [giver, 32],
    [keeper, 32],
    [arrival, QUEST_REACH],
    [lamp, 18],
  ] as const)
    expect(
      reserved.every((at) => gap(site, at) >= distance),
      town.settlementId,
    ).toBe(true);
  expectClearWalk(generator, town, take.trail, [giver, keeper, arrival, lamp]);
  for (const actor of [giver, keeper]) {
    const chunk = [Math.floor(actor.wx / 256), Math.floor(actor.wy / 256)] as const;
    expect(generator.actors?.(...chunk)).toContainEqual(actor);
    expect(generator.actorAdditions?.(...chunk)).toContainEqual(actor);
  }
  expect(generator.quests?.(Math.floor(giver.wx / 256), Math.floor(giver.wy / 256))).toContainEqual(
    bedtime,
  );
}

describe("Find the hooting owl", () => {
  // Exact plan bytes from Slice 7 (e61e0400), including every Bedtime fetch.
  it.each([
    [7, 54, 39, "b5965118bbcbe4a0b52645a25fde4c90c6384e127462cd8c3edf3b962c9138ad"],
    [42, 52, 40, "19b1eb03637a58677e0aac0e60f4360bc76c9ddb93e88d34acc671c5aeb15bfc"],
    [2026, 78, 54, "079bb0e52c11f9949e538551201fe168be2197f3085c5db68eb8ef7ad8155f84"],
    [9001, 62, 39, "743720a83cbac4dddca4210517f7afb02da384e3e6b0a81bd4cfe8915217e545"],
  ])(
    "seed %i fits the owl in %i sampled towns wherever a crown is free",
    (seed, count, fits, digest) => {
      const { generator, towns } = nightSweep(seed);
      const earlier: QuestPlan[][] = [];
      let covered = 0;
      for (const { town, plans: fullPlans } of towns) {
        const plans = fullPlans.filter(
          ({ kind }) => kind !== "midnight-snacks" && kind !== "firefly-pet",
        );
        const owl = plans.at(-1)?.kind === "owl-watch" ? plans.pop() : undefined;
        earlier.push(plans);
        const taken = plans.find(({ kind }) => kind === "tree-rescue")?.pet?.tree;
        const trees = settlementGreenProps(town).filter(
          (p) => p.propType === "prop-oak-tree" && (!taken || gap(p, taken) > 0),
        );
        expect(!!owl, town.settlementId).toBe(trees.length > 0);
        if (!owl) continue;
        covered++;
        const { giver, pet } = owl;
        const perch = required(pet?.perch);
        expect(trees).toContainEqual(expect.objectContaining(perch));
        const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
        expect(gap(arrival, giver)).toBeLessThan(QUEST_REACH);
        expect(gap(arrival, required(pet).home)).toBeGreaterThan(PLAYER_LANTERN_REACH);
        const reserved = plans.flatMap(questLocations);
        expect(reserved.every((at) => gap(at, arrival) > QUEST_REACH)).toBe(true);
        expect(greenSurfaceAt(town, Math.floor(giver.wx / 16), Math.floor(giver.wy / 16))).toBe(
          RoadType.None,
        );
        const report = step(owl, 1);
        expect(step(owl, 0)).toMatchObject({ do: "spot", spot: { who: "pet" }, trail: [] });
        expect(report).toMatchObject({ do: "give", result: { item: "owl-watch-lamp" } });
        const lamp = required(report.result?.at);
        expect(reserved.every((at) => gap(at, giver) >= 48 && gap(at, lamp) >= 48)).toBe(true);
        expectClearWalk(generator, town, report.trail, [giver, arrival, lamp]);
        const placement = required(owl.actorAdditions?.[0]);
        expect(placement).toMatchObject({
          ...required(pet).home,
          featureId: pet?.featureId,
          type: "wildlife-owl-predator-v1",
          predator: { state: "perch" },
        });
        expect(required(placement.wz)).toBeGreaterThan(20);
        for (const actor of [giver, placement]) {
          const chunk = [Math.floor(actor.wx / 256), Math.floor(actor.wy / 256)] as const;
          for (const actors of [generator.actors, generator.actorAdditions])
            expect(actors?.(...chunk).filter((a) => a.featureId === actor.featureId)).toEqual([
              actor,
            ]);
        }
      }
      expect(earlier).toHaveLength(count);
      expect(covered).toBe(fits);
      expect(createHash("sha256").update(JSON.stringify(earlier)).digest("hex")).toBe(digest);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

describe("Midnight snacks", () => {
  // Exact plan bytes from Slice 8 (7ad309a3), including every owl.
  it.each([
    [7, 54, "a363351618da611bd3a9c53ce7cff36b2b0b2db8ce6f62fc6231880fd374d9a2"],
    [42, 52, "0e65a126d84265e6288e97e65ce16417c1b827479e51a5aaffabad0733b0be43"],
    [2026, 78, "8532e83c41fa87995b205d9fbc2095a30705ba185efc6cf5b4879fd8bceb941d"],
    [9001, 62, "26cc39dca0f775c43a0b92fad39fdfece6c9a0fbbe1a915f5b15177761ac0056"],
  ])(
    "seed %i fits snacks in all %i towns and preserves Slice 8",
    (seed, count, digest) => {
      const { generator, towns } = nightSweep(seed);
      const earlier: QuestPlan[][] = [];
      for (const { town, plans: fullPlans } of towns) {
        const plans = fullPlans.filter(({ kind }) => kind !== "firefly-pet");
        const snacks = required(plans.pop());
        expect(snacks.kind, town.settlementId).toBe("midnight-snacks");
        earlier.push(plans);
        expectSnackSite(generator, town, snacks, plans);
      }
      expect(earlier).toHaveLength(count);
      expect(createHash("sha256").update(JSON.stringify(earlier)).digest("hex")).toBe(digest);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

describe("Firefly-chasing pets", () => {
  // Exact plan bytes from Slice 9 (d7f65a88), including every Midnight snacks.
  it.each([
    [7, 54, 30, "5e2f496c6ab0a5093b883acd1cc420af84122eee3fe68ed0ebafa4de7f41e8cd"],
    [42, 52, 30, "4adb404947f76d088fdcd5296f0a5675ba326249e5ea601cd3f0361152d7b9ff"],
    [2026, 78, 36, "5c22fd938841c64525e9032655a0ea34c2bc9b37c22279bcee3d99db1630de04"],
    [9001, 62, 33, "09f2c1c43eaa7b1b2ff44b945bad69c9ab715e2cf3f39347e2c304ceffe3d5ed"],
  ])(
    "seed %i fits pets in all %i towns and preserves Slice 9",
    (seed, count, dogs, digest) => {
      const { generator, towns } = nightSweep(seed);
      const earlier: QuestPlan[][] = [];
      let dogCount = 0;
      for (const { town, plans: fullPlans } of towns) {
        const plans = [...fullPlans];
        const chase = required(plans.pop());
        expect(chase.kind, town.settlementId).toBe("firefly-pet");
        earlier.push(plans);
        const actor = required(chase.actorAdditions?.[0]);
        const animal = actor.type.includes("-dog") ? "dog" : "cat";
        expect(actor.type).toContain(`-${animal}`);
        if (animal === "dog") dogCount++;
        expect(chase).toMatchObject({
          timeWindow: "night",
          name: `Firefly-chasing ${animal}`,
          offer: `My ${animal} is chasing fireflies!`,
          picture: `glow-${animal}`,
        });
        expectFireflyPetSite(generator, town, chase, actor, plans);
      }
      expect(earlier).toHaveLength(count);
      expect(dogCount).toBe(dogs);
      expect(createHash("sha256").update(JSON.stringify(earlier)).digest("hex")).toBe(digest);
    },
    REGIONAL_SWEEP_TIMEOUT,
  );
});

function expectFireflyPetSite(
  generator: WorldGenerator,
  town: DenseDistrictPlan,
  quest: QuestPlan,
  actor: ActorPlacement,
  earlier: readonly QuestPlan[],
) {
  const { giver } = quest;
  const pet = required(quest.pet);
  const garden = required(pet.returnTo);
  const yard = required(pet.yard);
  const arrival = required(quest.mapArrival);
  const reserved = earlier.flatMap(questLocations);
  const trail = step(quest, 0).trail;
  const inBlock = ({ wx, wy }: PositionComponent, kind: "homes" | "park") =>
    town.blocks.some(
      ({ kind: actual, bounds }) =>
        actual === kind &&
        wx / 16 > bounds.minX &&
        wx / 16 < bounds.maxX &&
        wy / 16 > bounds.minY &&
        wy / 16 < bounds.maxY,
    );
  expect(inBlock(garden, "homes")).toBe(true);
  expect(inBlock(pet.home, "park")).toBe(true);
  for (const { wx, wy } of [garden, pet.home])
    expect(denseSurfaceAt(town, Math.floor(wx / 16), Math.floor(wy / 16))).toBe(RoadType.None);
  expect(gap(arrival, giver)).toBeLessThan(QUEST_REACH);
  expect(reserved.every((at) => gap(at, arrival) > QUEST_REACH)).toBe(true);
  expect(reserved.every((at) => gap(at, pet.home) >= 32 && gap(at, garden) >= 32)).toBe(true);
  const owl = earlier.find(({ pet }) => pet?.perch)?.pet;
  if (owl) expect(gap(arrival, owl.home)).toBeGreaterThan(PLAYER_LANTERN_REACH);
  expect(earlier.every((other) => other.pet?.featureId !== pet.featureId)).toBe(true);
  expect(actor).toMatchObject({ type: pet.type, featureId: `${quest.id}:pet`, ...pet.home });
  expect(quest.steps.map(({ do: verb }) => verb)).toEqual(["call", "home"]);
  expect(trail[0]).toMatchObject({ wx: giver.wx, wy: giver.wy });
  expect(trail.at(-1)).toEqual(pet.home);
  expect(trailMarks({ points: trail, dot: false }).length).toBeGreaterThan(5);
  expectClearWalk(generator, town, trail, [
    giver,
    arrival,
    pet.home,
    garden,
    { wx: yard.minX, wy: yard.minY },
    { wx: yard.maxX, wy: yard.maxY },
  ]);
  for (const addition of [giver, actor]) {
    const chunk = [Math.floor(addition.wx / 256), Math.floor(addition.wy / 256)] as const;
    for (const actors of [generator.actors, generator.actorAdditions])
      expect(actors?.(...chunk).filter((other) => other.featureId === addition.featureId)).toEqual([
        addition,
      ]);
  }
}

function expectSnackSite(
  generator: WorldGenerator,
  town: DenseDistrictPlan,
  snacks: QuestPlan,
  earlier: readonly QuestPlan[],
) {
  const { giver, timeWindow } = snacks;
  const { things, visitors } = step(snacks, 0);
  const bowls = required(things);
  const guests = required(visitors);
  const arrival = { wx: giver.wx - 16, wy: giver.wy + 32 };
  const spots = [giver, ...bowls];
  const seats = guests.map(({ at }) => at);
  const reserved = [
    ...earlier.flatMap(questLocations),
    ...earlier.map(({ giver }) => ({ wx: giver.wx - 16, wy: giver.wy + 32 })),
    ...districtFurnishings(town),
  ];
  expect(timeWindow).toBe("night");
  expect(bowls).toHaveLength(3);
  expect(guests.map(({ species }) => species)).toEqual(["hedgehog", "fox", "raccoon"]);
  expect(
    town.blocks.some(
      ({ kind, bounds }) =>
        kind === "park" &&
        [...spots, ...seats].every(
          ({ wx, wy }) =>
            wx / 16 > bounds.minX &&
            wx / 16 < bounds.maxX &&
            wy / 16 > bounds.minY &&
            wy / 16 < bounds.maxY &&
            greenSurfaceAt(town, Math.floor(wx / 16), Math.floor(wy / 16)) === RoadType.None,
        ),
    ),
  ).toBe(true);
  expect(gap(arrival, giver)).toBeLessThan(QUEST_REACH);
  expect(earlier.flatMap(questLocations).every((at) => gap(at, arrival) > QUEST_REACH)).toBe(true);
  const owl = earlier.find(({ pet }) => pet?.perch)?.pet;
  if (owl) expect(gap(arrival, owl.home)).toBeGreaterThan(PLAYER_LANTERN_REACH);
  const planting = earlier.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
  for (const at of [...spots, ...seats, arrival])
    if (planting?.who === "place")
      expect(
        Math.max(Math.abs(at.wx - planting.at.wx), Math.abs(at.wy - planting.at.wy)),
      ).toBeGreaterThanOrEqual(PLANT_TREE_CLEARANCE);
  for (const [i, at] of spots.entries()) {
    expect(reserved.every((other) => gap(at, other) >= 48)).toBe(true);
    expect(spots.slice(i + 1).every((other) => gap(at, other) >= 2 * QUEST_REACH)).toBe(true);
  }
  for (const [i, at] of seats.entries()) {
    expect(gap(at, required(bowls[i]))).toBe(20);
    expect(reserved.every((other) => gap(at, other) >= 48)).toBe(true);
  }
  expectClearWalk(generator, town, [], [...spots, ...seats, arrival]);
  const chunk = [Math.floor(giver.wx / 256), Math.floor(giver.wy / 256)] as const;
  expect(generator.quests?.(...chunk)).toContainEqual(snacks);
  for (const actors of [generator.actors, generator.actorAdditions])
    expect(actors?.(...chunk).filter((actor) => actor.featureId === giver.featureId)).toEqual([
      giver,
    ]);
}

describe("lighting a memorial garden's lanterns", () => {
  it("finds room on the path in all 26 gardens of 54 sampled towns", () => {
    let gardens = 0;
    for (const [, name, { generator, plan, quests }] of TOWNS) {
      const garden = plan.civicSites?.find((site) => site.kind === "cemetery");
      const lanterns = quests.find((quest) => quest.kind === "light-lanterns");
      expect(Boolean(lanterns), name).toBe(Boolean(garden));
      if (!garden || !lanterns) continue;
      gardens++;
      expect(lanterns).toMatchObject({
        name: "Light the lanterns",
        handed: "taper",
        picture: "taper",
        feedback: { quiet: true },
      });
      const gate = required(garden.props.find((prop) => prop.propType === "prop-civic-gate"));
      expect(gap(gate, lanterns.giver)).toBeLessThan(3 * 16);
      expectClearGround(generator, {
        ...lanterns.giver,
        wx: lanterns.giver.wx - 16,
        wy: lanterns.giver.wy + 32,
      });
      expect(lanterns.steps).toHaveLength(1);
      const light = step(lanterns, 0);
      expect(light).toMatchObject({
        do: "use",
        item: "lantern",
        word: "Light",
        result: { item: "lit-lantern", size: 24 },
      });
      const things = required(light.things);
      expect(things).toHaveLength(3);
      const reserved = [
        ...garden.props,
        ...quests.filter((quest) => quest !== lanterns).flatMap(questLocations),
      ];
      for (const [i, at] of things.entries()) {
        expect(civicPaving(garden, Math.floor(at.wx / 16), Math.floor(at.wy / 16))).toBe(
          RoadType.CityPavement,
        );
        expectClearGround(generator, { ...lanterns.giver, ...at });
        for (const other of reserved) expect(gap(at, other)).toBeGreaterThanOrEqual(32);
        for (const other of things.slice(i + 1))
          expect(gap(at, other)).toBeGreaterThan(2 * QUEST_REACH);
      }
    }
    expect(gardens).toBe(26);
  });

  it("stays off the map if the gate is missing or the path is obstructed", () => {
    const [seed, , { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some((quest) => quest.kind === "light-lanterns")),
    );
    const garden = required(plan.civicSites?.find((site) => site.kind === "cemetery"));
    const otherSites = required(plan.civicSites).filter((site) => site !== garden);
    const otherQuests = quests.filter((quest) => quest.kind !== "light-lanterns");
    const withProps = (props: typeof garden.props) =>
      lanternQuest(
        { ...plan, civicSites: [...otherSites, { ...garden, props }] },
        seed,
        otherQuests,
      );
    expect(
      withProps(garden.props.filter((prop) => prop.propType !== "prop-civic-gate")),
    ).toBeUndefined();
    expect(
      withProps([
        ...garden.props,
        {
          featureId: "bench-in-path",
          propType: "prop-bench",
          wx: (garden.center.x + 4) * 16,
          wy: garden.center.y * 16,
        },
      ]),
    ).toBeUndefined();
  });
});

describe("Teddy clinic", () => {
  it("finds a child and doctor in all 32 towns with a hospital or clinic", () => {
    let hospitals = 0;
    let clinics = 0;
    let atHome = 0;
    for (const [, name, { generator, plan, quests }] of TOWNS) {
      const site = plan.civicSites?.find(({ kind }) => kind === "hospital" || kind === "clinic");
      const teddy = quests.find(({ kind }) => kind === "teddy-clinic");
      expect(Boolean(teddy), name).toBe(Boolean(site));
      if (!teddy || !site) continue;
      if (site.kind === "hospital") hospitals++;
      else clinics++;
      const doctor = person(teddy, 0);
      const clinic = required(
        frontPaths(plan, false).find(({ block }) => site.id === `${block.id}:${site.kind}`),
      );
      const home = frontPaths(plan, true).find(({ stand, west }) =>
        [stand, west].some(({ x, y }) => teddy.giver.wx === x * 16 && teddy.giver.wy === y * 16),
      );
      if (home) atHome++;
      expect(teddy).toMatchObject({
        name: "Teddy clinic",
        handed: "torn-teddy",
        showHandoffs: true,
      });
      expect(teddy.steps.map(({ do: verb }) => verb)).toEqual(["give", "take", "give"]);
      expect(person(teddy, 1)).toEqual(doctor);
      expect(step(teddy, 1).item).toBe("bandaged-teddy");
      expect(step(teddy, 2)).toMatchObject({
        spot: { who: "giver" },
        result: { item: "bandaged-teddy" },
      });
      expect(questActors(teddy)).toEqual([teddy.giver, doctor]);
      expect(gap(doctor, teddy.giver)).toBeGreaterThan(QUEST_REACH);
      for (const actor of home ? [doctor] : [doctor, teddy.giver]) {
        expect(actor.wy).toBe(clinic.stand.y * 16);
        expect(Math.abs(actor.wx / 16 - clinic.lot.entrance.x)).toBeLessThanOrEqual(3.5);
      }
      for (const actor of questActors(teddy)) {
        expectClearGround(generator, actor);
        for (const other of quests.filter((q) => q !== teddy).flatMap(questActors))
          expect(gap(actor, other)).toBeGreaterThanOrEqual(20);
      }
      const { trail } = step(teddy, 0);
      expect(trail[0]).toEqual({ wx: teddy.giver.wx, wy: teddy.giver.wy });
      expect(trail.at(-1)).toEqual({ wx: doctor.wx, wy: doctor.wy });
      expect(step(teddy, 2).trail).toEqual([...trail].reverse());
      expectSidewalkTrail(plan, trail);
    }
    expect({ hospitals, clinics, atHome }).toEqual({ hospitals: 19, clinics: 13, atHome: 14 });
  });

  it("skips a clinic with no entrance path or no room for the child", () => {
    const [seed, , { plan, quests }] = required(
      TOWNS.find(([, , town]) => town.quests.some(({ kind }) => kind === "teddy-clinic")),
    );
    const others = quests.filter(({ kind }) => kind !== "teddy-clinic");
    const site = required(
      plan.civicSites?.find(({ kind }) => kind === "clinic" || kind === "hospital"),
    );
    const clinic = required(
      frontPaths(plan, false).find(({ block }) => site.id === `${block.id}:${site.kind}`),
    );
    const paths = required(plan.entrancePaths);
    expect(
      teddyClinicQuest(
        { ...plan, entrancePaths: paths.filter(({ lotId }) => lotId !== clinic.lot.id) },
        seed,
        others,
      ),
    ).toBeUndefined();
    // Only the clinic path survives, and a person fills its entire east side.
    const actors = [
      clinic.stand,
      clinic.west,
      { x: clinic.lot.entrance.x + 3.5, y: clinic.stand.y },
    ].map(({ x, y }, i) => ({
      featureId: `blocked:${i}`,
      type: "person1",
      wx: x * 16,
      wy: y * 16,
      route: [],
    }));
    expect(
      teddyClinicQuest(
        {
          ...plan,
          actors,
          entrancePaths: paths.filter(({ lotId }) => lotId === clinic.lot.id),
        },
        seed,
        others,
      ),
    ).toBeUndefined();
  });
});

describe("a lost-pet quest in every town", () => {
  it("covers villages and cities, each town with its own quest", () => {
    expect(TOWNS.length).toBeGreaterThan(30);
    expect(new Set(TOWNS.map(([seed, , town]) => `${seed}:${town.quest.id}`)).size).toBe(
      TOWNS.length,
    );
    expect(new Set(TOWNS.map(([, , town]) => town.plan.blocks.length)).size).toBeGreaterThan(1);
    // Some towns have lost a dog and others a cat.
    expect(new Set(TOWNS.map(([, , town]) => town.quest.name))).toEqual(
      new Set(["Lost dog", "Lost cat"]),
    );
    for (const [, , { quest }] of TOWNS) {
      const pet = quest.name === "Lost cat" ? "cat" : "dog";
      expect(quest).toMatchObject({ offer: `Find my ${pet}!`, picture: quest.pet?.type });
      expect(quest.steps.map((s) => [s.do, s.spot.who, s.line])).toEqual([
        ["call", "pet", "Follow the paws!"],
        ["home", "giver", `Bring the ${pet} home!`],
      ]);
    }
  });

  it.each(TOWNS)(
    "seed %i, %s: one giver, in its own chunk for new and visited worlds",
    (...row) => {
      const { generator, quest } = row[2];
      const cx = Math.floor(quest.giver.wx / 256),
        cy = Math.floor(quest.giver.wy / 256);
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let x = cx - 1; x <= cx + 1; x++) {
          const here = x === cx && y === cy;
          expect(generator.quests?.(x, y).filter((q) => q.kind === "lost-pet")).toEqual(
            here ? [quest] : [],
          );
          for (const actors of [generator.actors?.(x, y), generator.actorAdditions?.(x, y)])
            expect(actors?.filter((a) => a.featureId === quest.giver.featureId)).toHaveLength(
              here ? 1 : 0,
            );
        }
      // The neighbour waits: a route of one point.
      expect(quest.giver.route).toEqual([
        { wx: quest.giver.wx, wy: quest.giver.wy, waitSeconds: 30 },
      ]);
    },
  );

  it.each(TOWNS)("seed %i, %s: the giver stands on clear ground in front of a home", (...row) => {
    const { generator, plan, quest } = row[2];
    expectClearGround(generator, quest.giver);
    const block = required(
      plan.blocks.find(
        (b) =>
          b.kind === "homes" &&
          quest.giver.wx / 16 > b.bounds.minX &&
          quest.giver.wx / 16 < b.bounds.maxX &&
          quest.giver.wy / 16 > b.bounds.minY &&
          quest.giver.wy / 16 < b.bounds.maxY,
      ),
    );
    // The dog's later yard is the front garden and its sidewalk, short of the road.
    const yard = required(quest.pet?.yard);
    expect(yard.minX).toBeGreaterThanOrEqual(block.bounds.minX * 16);
    expect(yard.maxX).toBeLessThanOrEqual(block.bounds.maxX * 16);
    expect(yard.maxY).toBe((block.bounds.maxY + 3) * 16);
    expect(quest.giver.wy).toBeGreaterThan(yard.minY);
    expect(quest.giver.wy).toBeLessThan(yard.maxY);
  });

  it.each(TOWNS)(
    "seed %i, %s: the lost pet is a park's own dog or cat, reached along sidewalks",
    (...row) => {
      const { generator, plan, quest } = row[2];
      const lost = required(quest.pet);
      const { trail } = step(quest, 0);
      const pet = generator
        .actors?.(Math.floor(lost.home.wx / 256), Math.floor(lost.home.wy / 256))
        .filter((a) => a.featureId === lost.featureId);
      expect(pet).toEqual([expect.objectContaining({ type: lost.type, ...lost.home })]);
      expect(lost.type).toMatch(/^wildlife-(dog|cat)/);
      expect(lost.featureId).toMatch(lost.type.includes("-cat") ? /:cat$/ : /:dog$/);
      expect(lost.tree).toBeUndefined();
      expect(trail[0]).toEqual({ wx: quest.giver.wx, wy: quest.giver.wy });
      expect(trail.at(-1)).toEqual(lost.home);
      expectSidewalkTrail(plan, trail);
    },
  );

  it("are listed first on the map, at the sidewalk in front of the neighbour", () => {
    const seed = SEEDS[0] ?? 0;
    const sampled = TOWNS.filter(([worldSeed]) => worldSeed === seed).slice(0, 6);
    for (const [, name, { plan, quest, delivery, quests: all }] of sampled) {
      const map = overviewSteps(regionalWorld(seed), {
        bounds: plan.bounds,
        detail: "region",
        sampleStep: 16,
        limits: QUERY_LIMITS,
      });
      let step = map.next();
      while (!step.done) step = map.next();
      const quests = step.value.outings?.filter((place) => place.kind === "quest");
      expect(quests).toContainEqual({
        id: quest.id,
        kind: "quest",
        name: `${name} · ${quest.name}`,
        arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
      });
      expect(quests).toContainEqual({
        id: delivery.id,
        kind: "quest",
        name: `${name} · ${delivery.name}`,
        arrival: { x: delivery.giver.wx / 16 - 1, y: delivery.giver.wy / 16 + 2 },
      });
      expect(quests?.map((place) => place.id)).toEqual(all.map((q) => q.id));
      expect(step.value.outings?.slice(0, quests?.length)).toEqual(quests);
    }
  });
});

describe("something to deliver in every town", () => {
  it.each(TOWNS)("seed %i, %s: the friend is a short walk away along sidewalks", (...row) => {
    const { plan, delivery } = row[2];
    const { giver } = delivery;
    const recipient = person(delivery, 0);
    const { trail } = step(delivery, 0);
    expect(delivery.steps.map((s) => s.do)).toEqual(["give"]);
    expect(delivery.handed).toBe(delivery.picture);
    expect(trail[0]).toEqual({ wx: giver.wx, wy: giver.wy });
    expect(trail.at(-1)).toEqual({ wx: recipient.wx, wy: recipient.wy });
    expectSidewalkTrail(plan, trail);
    // Far enough to be a walk, near enough for a small child.
    expect(walk(trail)).toBeGreaterThan(200);
    expect(walk(trail)).toBeLessThan(2400);
  });
});

describe("a town's whole set of quests", () => {
  it("varies what is carried, and every town has something to fetch", () => {
    const carried = TOWNS.flatMap(([, , town]) => [town.delivery, ...town.fetches]);
    expect(new Set(carried.map((quest) => quest.picture)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(TOWNS.map(([, , town]) => town.delivery.handed)).size).toBeGreaterThan(1);
    expect(carried.map((quest) => quest.picture)).not.toContain("ladder");
    for (const [, name, town] of TOWNS) {
      expect(town.fetches.length, name).toBeGreaterThanOrEqual(1);
      expect(town.fetches.length, name).toBeLessThanOrEqual(2);
      expect(
        town.quests.filter(
          (quest) =>
            ![
              "picnic",
              "plant-tree",
              "light-lanterns",
              "light-park-lamps",
              "fireflies",
              "shooting-stars",
              "midnight-campfire",
              "walk-home",
              "bedtime-fetch",
              "owl-watch",
              "midnight-snacks",
              "firefly-pet",
              "teddy-clinic",
              "mail-round",
              "sort-pallet",
              "smoke",
              "school-bus",
            ].includes(quest.kind),
        ),
      ).toEqual([
        town.quest,
        town.delivery,
        ...town.fetches,
        ...(town.rescue ? [town.rescue] : []),
        ...town.easy,
      ]);
      expect(new Set(town.quests.map((quest) => quest.id)).size).toBe(town.quests.length);
      expect(new Set(town.fetches.map((quest) => quest.picture)).size).toBe(town.fetches.length);
    }
  });

  it.each(TOWNS)(
    "seed %i, %s: everyone waits on clear ground of their own, in their own chunk",
    (...row) => {
      const { generator, quests } = row[2];
      const people = quests.flatMap(questActors);
      expect(new Set(people.map((a) => a.featureId)).size).toBe(people.length);
      for (const [i, actor] of people.entries()) {
        expectClearGround(generator, actor);
        // Nobody stands on anybody else.
        for (const other of people.slice(i + 1))
          expect(Math.hypot(other.wx - actor.wx, other.wy - actor.wy)).toBeGreaterThan(18);
        expect(actor.route).toEqual([{ wx: actor.wx, wy: actor.wy, waitSeconds: 30 }]);
        const cx = Math.floor(actor.wx / 256),
          cy = Math.floor(actor.wy / 256);
        for (let y = cy - 1; y <= cy + 1; y++)
          for (let x = cx - 1; x <= cx + 1; x++)
            for (const actors of [generator.actors?.(x, y), generator.actorAdditions?.(x, y)])
              expect(actors?.filter((a) => a.featureId === actor.featureId)).toHaveLength(
                x === cx && y === cy ? 1 : 0,
              );
      }
      for (const quest of quests)
        expect(
          generator
            .quests?.(Math.floor(quest.giver.wx / 256), Math.floor(quest.giver.wy / 256))
            .filter((q) => q.id === quest.id),
        ).toEqual([quest]);
    },
  );

  it.each(TOWNS)("seed %i, %s: each fetch is a short sidewalk walk to its shop", (...row) => {
    const { plan, fetches } = row[2];
    for (const fetch of fetches) {
      const { giver } = fetch;
      const keeper = person(fetch, 0);
      const { trail } = step(fetch, 0);
      expect(fetch.steps.map((s) => [s.do, s.spot.who])).toEqual([
        ["take", "person"],
        ["give", "giver"],
      ]);
      expect(step(fetch, 0).item).toBe(fetch.picture);
      expect(step(fetch, 1).trail).toEqual(trail);
      expect(trail[0]).toEqual({ wx: giver.wx, wy: giver.wy });
      expect(trail.at(-1)).toEqual({ wx: keeper.wx, wy: keeper.wy });
      expectSidewalkTrail(plan, trail);
      // Walked there and back.
      expect(walk(trail)).toBeGreaterThan(150);
      expect(walk(trail)).toBeLessThan(2000);
    }
  });
});

describe("a cat in a tree", () => {
  const RESCUES = TOWNS.flatMap(([seed, name, town]) =>
    town.rescue ? [[seed, name, town, town.rescue] as const] : [],
  );

  it("is in the towns whose park has a cat to spare, which is many of them", () => {
    expect(RESCUES.length).toBeGreaterThan(TOWNS.length / 4);
    for (const [, name, town] of TOWNS) {
      const parks = town.plan.blocks.filter((block) => block.kind === "park").length;
      const spare = parks - (town.quest.name === "Lost cat" ? 1 : 0);
      expect(!!town.rescue, name).toBe(spare > 0);
    }
    // The ladder comes from a fire station wherever one has a free edge of its
    // front path: the town's other quests may already have someone on both.
    let atStation = 0;
    for (const [, name, town, rescue] of RESCUES) {
      const keeper = person(rescue, 0);
      const others = town.quests.filter((quest) => quest.id !== rescue.id).flatMap(questActors);
      const stations = town.plan.blocks
        .flatMap((block) => block.lots)
        .filter((lot) => lot.buildingType.includes("civic-fire"))
        .flatMap((lot) => town.plan.entrancePaths?.filter((path) => path.lotId === lot.id) ?? []);
      const edges = stations.flatMap(({ bounds, sidewalk }) =>
        [bounds.minX + 0.4, bounds.maxX - 0.4].map((x) => ({
          wx: x * 16,
          wy: (sidewalk.y - 0.75) * 16,
        })),
      );
      const free = edges.filter(
        (edge) => !others.some((p) => p.wx === edge.wx && p.wy === edge.wy),
      );
      const here = edges.some((edge) => edge.wx === keeper.wx && edge.wy === keeper.wy);
      expect(here, name).toBe(free.length > 0);
      if (here) atStation++;
    }
    expect(atStation).toBeGreaterThan(RESCUES.length / 4);
  });

  it.each(RESCUES)(
    "seed %i, %s: the owner waits under an oak with the park's other cat up in it",
    (...row) => {
      const { generator, plan, quest } = row[2];
      const rescue = row[3];
      const stuck = required(rescue.pet),
        tree = required(stuck.tree);
      expect(rescue).toMatchObject({
        name: "Cat in a tree",
        offer: "My cat is stuck!",
        picture: stuck.type,
      });
      expect(stuck.featureId).toMatch(/:cat$/);
      expect(stuck.featureId).not.toBe(quest.pet?.featureId);
      expect(stuck.yard).toBeUndefined();
      // The tree is one of the town's generated oaks, in the cat's own park.
      const oak = generator
        .placements(Math.floor(tree.wx / 256), Math.floor(tree.wy / 256), new Set())
        .placements.filter((p) => p.wx === tree.wx && p.wy === tree.wy);
      expect(oak.map((p) => p.propType)).toEqual(["prop-oak-tree"]);
      const park = required(
        plan.blocks.find((block) => stuck.featureId === `settlement-pet:${block.id}:cat`),
      );
      expect(tree.wx / 16).toBeGreaterThan(park.bounds.minX);
      expect(tree.wx / 16).toBeLessThan(park.bounds.maxX);
      // Beside the tree, clear of its trunk, and inside the park.
      expect(Math.hypot(rescue.giver.wx - tree.wx, rescue.giver.wy - tree.wy)).toBeLessThan(48);
      expect(rescue.giver.wx / 16).toBeGreaterThan(park.bounds.minX + 1);
      expectClearGround(generator, rescue.giver);
    },
  );

  it.each(RESCUES)("seed %i, %s: take a ladder, then use it at the tree", (...row) => {
    const { plan } = row[2];
    const rescue = row[3];
    const tree = required(rescue.pet?.tree);
    const keeper = person(rescue, 0);
    expect(rescue.steps.map((s) => [s.do, s.spot.who, s.item, s.line])).toEqual([
      ["take", "person", "ladder", "Get a ladder!"],
      ["use", "place", undefined, "Put it by the tree!"],
    ]);
    expect(step(rescue, 1).spot).toEqual({ who: "place", at: tree });
    const { trail } = step(rescue, 0);
    expect(step(rescue, 1).trail).toEqual(trail);
    expect(trail[0]).toEqual({ wx: keeper.wx, wy: keeper.wy });
    // It ends at the foot of the tree, within reach of the trunk, having come in
    // from the park's side along that row: not across the middle of the park.
    expect(trail.at(-1)).toEqual({ wx: tree.wx, wy: tree.wy + 32 });
    expect(trail.at(-2)?.wy).toBe(tree.wy + 32);
    expect(Math.abs((trail.at(-2)?.wx ?? 0) - tree.wx)).toBeLessThan(10 * 16);
    expectSidewalkTrail(plan, trail);
    expect(walk(trail)).toBeGreaterThan(100);
    expect(walk(trail)).toBeLessThan(3200);
  });
});

describe("easy quests in the park", () => {
  const EASY = TOWNS.flatMap(([seed, name, town]) =>
    town.easy.map((quest) => [seed, name, quest.kind, town, quest] as const),
  );

  it("gives every town a high five, and most towns all four, with both kinds of clearing", () => {
    for (const [, name, town] of TOWNS)
      expect(town.easy.map((quest) => quest.kind).slice(0, 1), name).toEqual(["greet"]);
    const full = TOWNS.filter(([, , town]) => town.easy.length === 4);
    expect(full.length).toBeGreaterThan(TOWNS.length * 0.8);
    for (const [, , town] of full)
      expect(town.easy.map((quest) => quest.kind)).toEqual(["greet", "collect", "tend", "clear"]);
    const of = (kind: string) => EASY.filter((row) => row[2] === kind).map((row) => row[4]);
    expect(new Set(of("clear").map((quest) => step(quest, 0).tool))).toEqual(
      new Set(["axe", "stick"]),
    );
    expect(new Set(of("collect").map((quest) => quest.picture)).size).toBeGreaterThan(1);
  });

  it("words each one and lists its steps", () => {
    const shape = (quest: QuestPlan) =>
      quest.steps.map((s) => [s.do, s.spot.who, s.item, s.tool, s.word, s.things?.length]);
    for (const [, , kind, , quest] of EASY) {
      expect(quest.offer.length).toBeLessThan(26);
      for (const s of quest.steps) expect(s.trail).toEqual([]);
      if (kind === "greet") {
        expect(quest).toMatchObject({ name: "High five", word: "High five", picture: "hand" });
        expect(quest.steps).toEqual([]);
      } else if (kind === "collect")
        expect(shape(quest)).toEqual([
          ["collect", "place", quest.picture, undefined, undefined, 3],
          ["give", "giver", undefined, undefined, undefined, undefined],
        ]);
      else if (kind === "tend") {
        expect(quest.handed).toBe("watering-can");
        expect(shape(quest)).toEqual([["use", "place", "flower", undefined, "Water", 3]]);
      } else {
        const tool = step(quest, 0).tool;
        expect(shape(quest)).toEqual([
          tool === "axe"
            ? ["use", "place", "branch", "axe", "Chop", 3]
            : ["use", "place", "litter", "stick", "Pick up", 3],
        ]);
      }
    }
  });

  it.each(EASY)(
    "seed %i, %s, %s: everything is in sight, inside a park and on clear ground",
    (...row) => {
      const { generator, plan, quests } = row[3];
      const quest = row[4];
      const { giver } = quest;
      const park = required(
        plan.blocks.find(
          ({ kind, bounds }) =>
            kind === "park" &&
            giver.wx > bounds.minX * 16 &&
            giver.wx < bounds.maxX * 16 &&
            giver.wy > bounds.minY * 16 &&
            giver.wy < bounds.maxY * 16,
        ),
      );
      const things = quest.steps.flatMap((s) => s.things ?? []);
      for (const thing of things) {
        // A few steps from whoever asks, never behind them.
        expect(thing.wx - giver.wx).toBeGreaterThan(24);
        expect(Math.hypot(thing.wx - giver.wx, thing.wy - giver.wy)).toBeLessThan(6 * 16);
        expect(thing.wx).toBeLessThan((park.bounds.maxX - 2) * 16);
        expectClearGround(generator, { ...giver, wx: thing.wx, wy: thing.wy });
      }
      // Clear of every other quest's people and things.
      for (const other of quests) {
        if (other.id === quest.id) continue;
        const theirs = [...questActors(other), ...other.steps.flatMap((s) => s.things ?? [])];
        for (const mine of [giver, ...things])
          for (const point of theirs)
            expect(Math.hypot(point.wx - mine.wx, point.wy - mine.wy)).toBeGreaterThan(40);
      }
    },
  );
});

describe("a picnic to gather", () => {
  const PICNICS = TOWNS.flatMap(([seed, name, town]) => {
    const picnic = town.quests.find((quest) => quest.kind === "picnic");
    return picnic ? [[seed, name, town, picnic] as const] : [];
  });

  it("is planned in most towns by the town's own planner", () => {
    expect(PICNICS.length).toBeGreaterThan(TOWNS.length * 0.8);
    for (const [seed, , town, picnic] of PICNICS) {
      expect(
        picnicQuest(town.plan, seed, town.quests.slice(0, town.quests.indexOf(picnic))),
      ).toEqual(picnic);
    }
  });

  it("is a list of three things in any order, then a hand-in beside the blanket", () => {
    for (const [, , , picnic] of PICNICS) {
      expect(picnic).toMatchObject({ offer: "Let's have a picnic!", picture: "picnic" });
      expect(picnic.steps.map((s) => [s.do, s.spot.who])).toEqual([
        ["gather", "giver"],
        ["give", "giver"],
      ]);
      const list = step(picnic, 0);
      expect(list.parts?.map((part) => [part.do, part.spot.who, part.item])).toEqual([
        ["collect", "place", "apple"],
        ["take", "person", "cake"],
        ["bring", "person", "friend"],
      ]);
      // Three apples, a cake and a friend: five things to tick off.
      expect(questBitCount(list)).toBe(5);
      expect(required(list.line).length).toBeLessThan(36);
    }
  });

  it.each(PICNICS)("seed %i, %s: everyone and everything has a place of its own", (...row) => {
    const { generator, plan, quests } = row[2];
    const picnic = row[3];
    const spread = required(picnic.spread);
    const inPark = ({ wx, wy }: { wx: number; wy: number }) =>
      plan.blocks.some(
        ({ kind, bounds: b }) =>
          kind === "park" &&
          wx > b.minX * 16 &&
          wx < b.maxX * 16 &&
          wy > b.minY * 16 &&
          wy < b.maxY * 16,
      );
    // The blanket lies just east of whoever asks, in a park.
    expect(spread.wx - picnic.giver.wx).toBe(40);
    expect(inPark(picnic.giver) && inPark(spread)).toBe(true);
    const [baker, friend] = questPeople(picnic);
    expect(required(baker).featureId).not.toBe(required(friend).featureId);
    for (const actor of questActors(picnic)) expectClearGround(generator, actor);
    const apples = required(required(step(picnic, 0).parts)[0]).things ?? [];
    expect(apples).toHaveLength(3);
    for (const apple of apples) {
      expect(inPark(apple)).toBe(true);
      expectClearGround(generator, { ...picnic.giver, ...apple });
      // Off the blanket.
      expect(Math.hypot(apple.wx - spread.wx, apple.wy - spread.wy)).toBeGreaterThan(48);
    }
    // Nobody stands where somebody of another quest does, and nothing lies on their things.
    for (const other of quests) {
      if (other === picnic) continue;
      const theirs = [...questActors(other), ...other.steps.flatMap((s) => s.things ?? [])];
      for (const mine of questActors(picnic))
        for (const point of theirs)
          expect(Math.hypot(point.wx - mine.wx, point.wy - mine.wy)).toBeGreaterThan(12);
      // Apples lie well clear of other quests' people and things.
      for (const apple of apples)
        for (const point of theirs)
          expect(Math.hypot(point.wx - apple.wx, point.wy - apple.wy)).toBeGreaterThan(40);
      for (const point of theirs)
        expect(Math.hypot(point.wx - spread.wx, point.wy - spread.wy)).toBeGreaterThan(40);
    }
  });
});

describe("School bus run", () => {
  it("fits three clear roadside stops and a schoolyard at all 25 equipped schools", () => {
    let schools = 0;
    let bookFetches = 0;
    for (const [seed, name, { plan, generator, quests, fetches }] of TOWNS) {
      const school = plan.civicSites?.find(({ kind }) => kind === "school");
      const quest = quests.find(({ kind }) => kind === "school-bus");
      if (!school) {
        expect(quest, name).toBeUndefined();
        continue;
      }
      schools++;
      expect(quest, name).toBeDefined();
      const route = required(quest);
      const board = step(route, 0);
      const drop = step(route, 1);
      expect(route.steps.map(({ do: verb }) => verb)).toEqual(["board", "deliver"]);
      expect(board.delivery?.vehicle).toEqual(
        school.vehicles.find(({ model }) => model === "school-bus"),
      );
      expect(questBitCount(board)).toBe(3);
      expectClearGround(generator, route.giver);
      const gate = questSpotAt(route, drop);
      const passengers = required(board.passengers);
      for (const [i, passenger] of passengers.entries()) {
        const { actor, stop, entrance, home } = passenger;
        expect(denseSurfaceAt(plan, Math.floor(actor.wx / 16), Math.floor(actor.wy / 16))).toBe(
          RoadType.CityPavement,
        );
        expect(
          denseSurfaceAt(plan, Math.floor(stop.wx / 16), Math.floor(stop.wy / 16)),
        ).toBeGreaterThanOrEqual(RoadType.CityAsphalt);
        expect(gap(actor, stop)).toBeLessThan(130);
        expect(gap(gate, stop)).toBeGreaterThanOrEqual(256);
        expect(gap(gate, stop)).toBeLessThan(1408);
        for (const other of passengers.slice(0, i))
          expect(gap(other.stop, stop)).toBeGreaterThanOrEqual(260);
        expectClearGround(generator, actor);
        expectClearGround(generator, { ...actor, ...entrance });
        expectClearGround(generator, { ...actor, ...home });
        expect(home.wy).toBeLessThan(entrance.wy - 32);
      }
      const book = fetches.find(({ picture }) => picture === "book");
      if (book) {
        bookFetches++;
        expect(gap(route.giver, person(book, 0))).toBeGreaterThanOrEqual(52);
      }
      if (schools === 1) {
        const map = overviewSteps(regionalWorld(seed), {
          bounds: plan.bounds,
          detail: "region",
          sampleStep: 16,
          limits: QUERY_LIMITS,
        });
        let result = map.next();
        while (!result.done) result = map.next();
        expect(result.value.outings).toContainEqual({
          id: route.id,
          name: `${name} · School bus run`,
          kind: "quest",
          arrival: { x: route.giver.wx / 16 - 1, y: route.giver.wy / 16 + 2 },
        });
        const unequipped = {
          ...plan,
          civicSites: [{ ...school, vehicles: [] }],
        };
        expect(schoolBusQuest(unequipped, seed, [])).toBeUndefined();
        expect(schoolBusQuest({ ...plan, streets: [] }, seed, [])).toBeUndefined();
      }
    }
    expect(schools).toBe(25);
    expect(bookFetches).toBe(6);
  });
});
