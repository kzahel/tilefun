import type { QuestPlan } from "../quests/Quest.js";
import type { RailLine } from "../railway/RailwayPlanner.js";
import type { MapDestination, OverviewResult } from "./Overview.js";
import { bigJumpQuest } from "./regional/BigJumpQuest.js";
import { constructionYard } from "./regional/ConstructionYard.js";
import type { DenseDistrictSource } from "./regional/DenseDistrictSource.js";
import { fillHoleQuest } from "./regional/FillHoleQuest.js";
import { hensOutQuest } from "./regional/HensOutQuest.js";
import { lakeBallQuest } from "./regional/LakeBallQuest.js";
import { lakeOutings } from "./regional/LakeShore.js";
import { leisureCells } from "./regional/LeisureCells.js";
import { type MotocrossPark, MotocrossSource } from "./regional/MotocrossPlanner.js";
import type { NaturalLandscape } from "./regional/NaturalLandscape.js";
import { oneLapQuest } from "./regional/OneLapQuest.js";
import { planOutingQuest } from "./regional/OutingRealization.js";
import { questMapArrival } from "./regional/QuestPeople.js";
import { RacetrackSource } from "./regional/RacetrackPlanner.js";
import {
  intersects,
  REGION_SIZE,
  type RegionalRequest,
  type RegionalResult,
  settlementForOwner,
} from "./regional/RegionalPlanner.js";
import { suitcaseQuest } from "./regional/SuitcaseQuest.js";
import { towHomeQuest } from "./regional/TowHomeQuest.js";
import { planQuests } from "./regional/TownQuests.js";
import { vehicleDepot } from "./regional/VehicleDepotPlanner.js";
import type { RegionalWorld } from "./regional/WorldDescriptor.js";

export function* overviewVenues(
  world: RegionalWorld,
  result: RegionalResult,
  request: RegionalRequest,
) {
  const venueQuests: [string, QuestPlan][] = [];
  const racetracks: NonNullable<OverviewResult["racetracks"]> = [];
  const vehicleDepots: NonNullable<OverviewResult["vehicleDepots"]> = [];
  if (result.detail === "region") {
    const tracks = yield* new RacetrackSource(world).querySteps(
      request.bounds,
      request.limits.maxOwners,
    );
    if (result.stats.features + tracks.length * 2 <= request.limits.maxFeatures) {
      for (const track of tracks) {
        const { id, name, center, bounds, access } = track;
        racetracks.push({ id, name, center, bounds, access });
        const town = name.replace(/ Speedway$/, "");
        venueQuests.push([town, oneLapQuest(track, world.seed)]);
        const depot = vehicleDepot(track);
        const quest = towHomeQuest(depot, world.seed);
        if (quest) venueQuests.push([town, quest]);
        vehicleDepots.push({
          id: depot.id,
          name: depot.name,
          center: depot.center,
          arrival: depot.arrival,
          bounds: depot.bounds,
        });
      }
      result.stats.features += tracks.length * 2;
    }
  }
  const constructionYards: NonNullable<OverviewResult["constructionYards"]> = [];
  const motocross: NonNullable<OverviewResult["motocross"]> = [];
  if (result.detail === "region") {
    const parks = yield* new MotocrossSource(world).querySteps(
      request.bounds,
      request.limits.maxOwners,
    );
    if (result.stats.features + parks.length <= request.limits.maxFeatures) {
      for (const park of parks) {
        const { id, name, center, arrival, bounds, access, straight } = park;
        motocross.push({ id, name, center, arrival, bounds, access, straight });
        const quest = bigJumpQuest(park, world.seed);
        if (quest) venueQuests.push([name.replace(/ Motocross park$/, ""), quest]);
      }
      result.stats.features += parks.length;
    }
    if (motocross.length && result.stats.features + parks.length <= request.limits.maxFeatures) {
      addConstructionYards(parks, world.seed, constructionYards, venueQuests);
      result.stats.features += parks.length;
    }
  }
  return { racetracks, vehicleDepots, motocross, constructionYards, venueQuests };
}

function addConstructionYards(
  parks: readonly MotocrossPark[],
  seed: number,
  yards: NonNullable<OverviewResult["constructionYards"]>,
  offers: [string, QuestPlan][],
): void {
  for (const park of parks) {
    const yard = constructionYard(park);
    const { id, name, center, arrival, bounds } = yard;
    yards.push({ id, name, center, arrival, bounds });
    const quest = fillHoleQuest(yard, seed);
    if (quest) offers.push([name.replace(/ Construction yard$/, ""), quest]);
  }
}

/** Read plans lazily so a full Map does not plan the remaining venues. */
function* questOffers(
  towns: RegionalResult["settlements"],
  districts: DenseDistrictSource,
  nature: NaturalLandscape,
  bounds: RegionalRequest["bounds"],
  railways: readonly RailLine[],
  maxOwners: number,
  venueQuests: readonly [string, QuestPlan][],
): Generator<[string, QuestPlan]> {
  // The platform can be visible even when the town blocks are off the map.
  for (const line of railways)
    yield [line.stations[0].town.name, suitcaseQuest(line, nature.world.seed)];

  yield* venueQuests;

  // A map focused on an outing can exclude its town's street grid.
  for (const { x, y } of leisureCells(bounds, REGION_SIZE, maxOwners)) {
    const place = nature.outings.owner(x, y);
    if (!place) continue;
    const town = settlementForOwner(nature.world, x, y);
    const quest = planOutingQuest(place, nature.world.seed);
    if (town && quest) yield [town.name, quest];
  }
  for (const town of towns) {
    const plan = districts.owner(town.owner.cx, town.owner.cy);
    if (plan) for (const quest of planQuests(plan, nature.world.seed)) yield [town.name, quest];
  }
  for (const farm of nature.farms.query(bounds)) {
    const quest = hensOutQuest(farm, nature.world);
    if (quest) yield [farm.townName, quest];
  }
  for (const { x, y } of leisureCells(bounds, 512, maxOwners)) {
    const lake = nature.lake(x, y);
    const quest = lake && lakeBallQuest(lake, nature);
    if (quest) yield ["Lake landing", quest];
  }
  for (const beach of lakeOutings(nature, bounds, maxOwners)) {
    const quest = planOutingQuest(beach, nature.world.seed);
    if (quest) yield [beach.name, quest];
  }
}

/** List quests first and put each arrival on clear ground beside its giver. */
function questPlaces(
  request: RegionalRequest,
  result: RegionalResult,
  nature: NaturalLandscape,
  districts: DenseDistrictSource,
  limit: number,
  railways: readonly RailLine[],
  venueQuests: readonly [string, QuestPlan][],
): MapDestination[] {
  const places: MapDestination[] = [];
  if (limit < 1) return places;
  const { bounds } = request;
  for (const [name, quest] of questOffers(
    result.settlements,
    districts,
    nature,
    bounds,
    railways,
    request.limits.maxOwners,
    venueQuests,
  )) {
    const { x, y } = quest.mapArrival
      ? { x: quest.mapArrival.wx / 16, y: quest.mapArrival.wy / 16 }
      : questMapArrival(quest.giver);
    if (!intersects(bounds, { minX: x, minY: y, maxX: x, maxY: y })) continue;
    places.push({
      id: quest.id,
      name: `${name} · ${quest.name}`,
      kind: "quest",
      ...(quest.timeWindow ? { timeWindow: quest.timeWindow } : {}),
      arrival: { x, y },
    });
    if (places.length >= limit) break;
  }
  return places;
}

export function* overviewOutings(
  request: RegionalRequest,
  result: RegionalResult,
  nature: NaturalLandscape,
  districts: DenseDistrictSource,
  railways: readonly RailLine[],
  venueQuests: readonly [string, QuestPlan][],
) {
  const places = new Map<string, MapDestination>();
  const b = request.bounds;
  const available = request.limits.maxFeatures - result.stats.features;
  const quests = questPlaces(request, result, nature, districts, available, railways, venueQuests);
  const limit = available - quests.length;
  for (const town of result.settlements) {
    if (places.size >= limit) break;
    const plan = districts.owner(town.owner.cx, town.owner.cy);
    for (const s of plan?.civicSites ?? []) {
      if (places.size >= limit) break;
      if (intersects(b, s.bounds))
        places.set(s.id, { id: s.id, kind: s.kind, name: s.name, arrival: s.arrival });
    }
    if (!plan || places.size >= limit || !intersects(b, plan.park)) continue;
    const id = `${town.id}:play`;
    places.set(id, {
      id,
      name: `${town.name} · Play yard`,
      kind: "play",
      arrival: {
        x: (plan.park.minX + plan.park.maxX) / 2,
        y: (plan.park.minY + plan.park.maxY) / 2,
      },
    });
  }
  for (const { x, y } of leisureCells(b, 512, request.limits.maxOwners)) {
    if (places.size >= limit) break;
    const cell = {
      minX: Math.max(b.minX, x * 512),
      minY: Math.max(b.minY, y * 512),
      maxX: Math.min(b.maxX, (x + 1) * 512),
      maxY: Math.min(b.maxY, (y + 1) * 512),
    };
    for (const { id, name, kind, arrival } of nature.leisure(cell)) {
      if (places.size >= limit) break;
      places.set(id, { id, name, kind, arrival });
    }
    yield;
  }
  return [...quests, ...places.values()];
}
