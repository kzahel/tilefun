import type { QuestPlan } from "../../quests/Quest.js";
import type { ActorPlacement } from "../Generator.js";
import { edgeHash } from "../RoadGenerator.js";
import type { Point } from "./RegionalPlanner.js";

const PEOPLE = 20;

/** The people a quest adds to its town: its giver and whoever its steps are asked of. */
export function questActors(quest: QuestPlan): ActorPlacement[] {
  return [
    quest.giver,
    ...quest.steps.flatMap(({ spot }) => (spot.who === "person" ? [spot.actor] : [])),
  ];
}

/** Someone who waits at a tile position for as long as their quest needs them. */
export function neighbour(featureId: string, stand: Point, seed: number): ActorPlacement {
  const wx = stand.x * 16,
    wy = stand.y * 16;
  const person = 1 + Math.floor(edgeHash(Math.floor(wx), Math.floor(wy), seed + 51803) * PEOPLE);
  return {
    featureId,
    type: `person${Math.min(PEOPLE, person)}`,
    wx,
    wy,
    // A one-point route keeps the neighbour waiting in place.
    route: [{ wx, wy, waitSeconds: 30 }],
  };
}
