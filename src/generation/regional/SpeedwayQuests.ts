import { CHUNK_SIZE } from "../../config/constants.js";
import { lapCar, lapSpectators, oneLapQuest } from "./OneLapQuest.js";
import { inActorChunk } from "./OutingRealization.js";
import type { RacetrackSource } from "./RacetrackPlanner.js";
import type { Bounds } from "./RegionalPlanner.js";
import { towHomeQuest } from "./TowHomeQuest.js";
import { vehicleDepot } from "./VehicleDepotPlanner.js";

/** Discovery and actor backfill use the giver's chunk. */
export function speedwayQuestPlans(source: RacetrackSource, cx: number, cy: number) {
  return source
    .query({
      minX: cx * CHUNK_SIZE,
      minY: cy * CHUNK_SIZE,
      maxX: (cx + 1) * CHUNK_SIZE,
      maxY: (cy + 1) * CHUNK_SIZE,
    })
    .flatMap((track) => [
      oneLapQuest(track, source.world.seed),
      towHomeQuest(vehicleDepot(track), source.world.seed),
    ])
    .flatMap((quest) => (quest && inActorChunk(cx, cy)(quest.giver) ? [quest] : []));
}

/** The marked infield car and the marshal's coupe use ordinary vehicle residency and saves. */
export function speedwayVehicles(source: RacetrackSource, bounds: Bounds) {
  return source.query(bounds).flatMap((track) => {
    const depot = vehicleDepot(track);
    const subject = towHomeQuest(depot, source.world.seed)?.steps[0]?.delivery?.subject;
    return [...depot.vehicles, lapCar(track), ...(subject?.kind === "tow" ? [subject.spawn] : [])];
  });
}

export function speedwaySpectators(source: RacetrackSource, bounds: Bounds) {
  return source
    .query(bounds)
    .flatMap((track) => [...track.actors, ...lapSpectators(track, source.world.seed)]);
}
