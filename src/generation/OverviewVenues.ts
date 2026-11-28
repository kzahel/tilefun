import type { QuestPlan } from "../quests/Quest.js";
import type { RailLine } from "../railway/RailwayPlanner.js";
import type { MapDestination, OverviewResult } from "./Overview.js";
import { constructionYard } from "./regional/ConstructionYard.js";
import type { DenseDistrictSource } from "./regional/DenseDistrictSource.js";
import { lakeBallQuest } from "./regional/LakeBallQuest.js";
import { lakeOutings } from "./regional/LakeShore.js";
import { leisureCells } from "./regional/LeisureCells.js";
import { MotocrossSource } from "./regional/MotocrossPlanner.js";
import type { NaturalLandscape } from "./regional/NaturalLandscape.js";
import { planOutingQuest } from "./regional/OutingRealization.js";
import { RacetrackSource } from "./regional/RacetrackPlanner.js";
import {
  intersects,
  REGION_SIZE,
  type RegionalRequest,
  type RegionalResult,
  settlementForOwner,
} from "./regional/RegionalPlanner.js";
import { suitcaseQuest } from "./regional/SuitcaseQuest.js";
import { planQuests } from "./regional/TownQuests.js";
import { vehicleDepot } from "./regional/VehicleDepotPlanner.js";
import type { RegionalWorld } from "./regional/WorldDescriptor.js";

export function* overviewVenues(
  world: RegionalWorld,
  result: RegionalResult,
  request: RegionalRequest,
) {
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
        const depot = vehicleDepot(track);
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
      for (const { id, name, center, arrival, bounds, access, straight } of parks)
        motocross.push({ id, name, center, arrival, bounds, access, straight });
      result.stats.features += parks.length;
    }
    if (motocross.length && result.stats.features + parks.length <= request.limits.maxFeatures) {
      for (const park of parks) {
        const { id, name, center, arrival, bounds } = constructionYard(park);
        constructionYards.push({ id, name, center, arrival, bounds });
      }
      result.stats.features += parks.length;
    }
  }
  return { racetracks, vehicleDepots, motocross, constructionYards };
}

/** Each town's quests as map destinations: the sidewalk in front of the neighbour
 * who asks. Listed first, so a quest is easy to find. */
function questPlaces(
  towns: RegionalResult["settlements"],
  districts: DenseDistrictSource,
  nature: NaturalLandscape,
  bounds: RegionalRequest["bounds"],
  limit: number,
  railways: readonly RailLine[],
  maxOwners: number,
): MapDestination[] {
  const places: MapDestination[] = [];
  const add = (townName: string, quest: QuestPlan) => {
    const x = quest.giver.wx / 16 - 1,
      y = quest.giver.wy / 16 + 2;
    if (places.length < limit && intersects(bounds, { minX: x, minY: y, maxX: x, maxY: y }))
      places.push({
        id: quest.id,
        name: `${townName} · ${quest.name}`,
        kind: "quest",
        arrival: { x, y },
      });
  };
  // The platform can be visible even when the town blocks are off the map.
  for (const line of railways) {
    if (places.length >= limit) break;
    add(line.stations[0].town.name, suitcaseQuest(line, nature.world.seed));
  }
  // A map focused on an outing can exclude its town's street grid.
  for (const { x, y } of leisureCells(bounds, REGION_SIZE, maxOwners)) {
    if (places.length >= limit) break;
    const place = nature.outings.owner(x, y);
    if (!place) continue;
    const town = settlementForOwner(nature.world, x, y);
    const quest = planOutingQuest(place, nature.world.seed);
    if (town && quest) add(town.name, quest);
  }
  for (const town of towns) {
    if (places.length >= limit) break;
    const plan = districts.owner(town.owner.cx, town.owner.cy);
    if (plan) for (const quest of planQuests(plan, nature.world.seed)) add(town.name, quest);
  }
  for (const { x, y } of leisureCells(bounds, 512, maxOwners)) {
    if (places.length >= limit) break;
    const lake = nature.lake(x, y);
    const quest = lake && lakeBallQuest(lake, nature);
    if (quest) add("Lake landing", quest);
  }
  for (const beach of lakeOutings(nature, bounds, maxOwners)) {
    if (places.length >= limit) break;
    const quest = planOutingQuest(beach, nature.world.seed);
    if (quest) add(beach.name, quest);
  }
  return places;
}

export function* overviewOutings(
  request: RegionalRequest,
  result: RegionalResult,
  nature: NaturalLandscape,
  districts: DenseDistrictSource,
  railways: readonly RailLine[],
) {
  const places = new Map<string, MapDestination>();
  const b = request.bounds;
  const available = request.limits.maxFeatures - result.stats.features;
  const quests = questPlaces(
    result.settlements,
    districts,
    nature,
    b,
    available,
    railways,
    request.limits.maxOwners,
  );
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
