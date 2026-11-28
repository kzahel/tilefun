import { CHUNK_SIZE_PX } from "../../config/constants.js";
import { Direction } from "../../entities/Entity.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { type QuestTow, questTowIdentity } from "../../quests/QuestDelivery.js";
import { inActorChunk } from "./OutingRealization.js";
import { neighbour } from "./QuestPeople.js";
import type { RacetrackSource } from "./RacetrackPlanner.js";
import type { Bounds } from "./RegionalPlanner.js";
import type { VehicleDepot } from "./VehicleDepotPlanner.js";
import { vehicleDepot } from "./VehicleDepotPlanner.js";

export function towHomeQuest(depot: VehicleDepot, seed: number): QuestPlan | undefined {
  const vehicle = depot.vehicles.find(({ model }) => model === "tow-truck");
  if (!vehicle) return undefined;
  const { x, y } = depot.center;
  const id = `${depot.id}:tow-home`;
  const at = (dx: number, dy: number) => ({ wx: (x + dx) * 16, wy: (y + dy) * 16 });
  const giver = neighbour(`${id}:mechanic`, { x: x - 17, y: y - 5 }, seed);
  const spawn = {
    identity: questTowIdentity(
      Math.floor(giver.wx / CHUNK_SIZE_PX),
      Math.floor(giver.wy / CHUNK_SIZE_PX),
      id,
    ),
    model: "race-coupe",
    ...at(-39, 0),
    facing: Direction.Right,
  };
  const subject: QuestTow = { kind: "tow", spawn };
  return {
    id,
    kind: "tow-home",
    name: "Tow it home",
    picture: "race-car",
    giver,
    offer: "A car broke down!",
    feedback: { thanks: "You fixed it. Thanks!" },
    steps: [
      {
        do: "deliver",
        spot: { who: "place", at: at(-18, 0) },
        delivery: { vehicle, vehiclePicture: "tow-truck", subject, halfSize: 36 },
        destination: "drop-square",
        trail: [],
        line: "Tow it back here!",
      },
    ],
  };
}

/** Discovery and mechanic backfill use the giver's chunk, as town quests do. */
export function depotQuestPlans(source: RacetrackSource, cx: number, cy: number) {
  const tiles = CHUNK_SIZE_PX / 16;
  return source
    .query({ minX: cx * tiles, minY: cy * tiles, maxX: (cx + 1) * tiles, maxY: (cy + 1) * tiles })
    .flatMap((track) => {
      const quest = towHomeQuest(vehicleDepot(track), source.world.seed);
      return quest && inActorChunk(cx, cy)(quest.giver) ? [quest] : [];
    });
}

/** The marked infield car uses the same residency and save system as depot vehicles. */
export function speedwayVehicles(source: RacetrackSource, bounds: Bounds) {
  return source.query(bounds).flatMap((track) => {
    const depot = vehicleDepot(track);
    const subject = towHomeQuest(depot, source.world.seed)?.steps[0]?.delivery?.subject;
    return subject?.kind === "tow" ? [...depot.vehicles, subject.spawn] : depot.vehicles;
  });
}
