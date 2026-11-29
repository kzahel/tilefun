import type { PositionComponent } from "../../entities/Entity.js";
import { type QuestPlan, questPeople, questSeat, questSpotAt } from "../../quests/Quest.js";
import type { ActorPlacement } from "../Generator.js";
import { edgeHash } from "../RoadGenerator.js";
import type { Point } from "./RegionalPlanner.js";

const PEOPLE = 20;

/** The people a quest adds to its town: its giver and whoever its steps are asked of. */
export function questActors(quest: QuestPlan): ActorPlacement[] {
  return [quest.giver, ...questPeople(quest)];
}

/** The Map puts players a step southwest of the giver, on the approach. */
export const questMapArrival = ({ wx, wy }: PositionComponent): Point => ({
  x: wx / 16 - 1,
  y: wy / 16 + 2,
});

/** Places to keep clear when planning another quest in the same town. */
export function questLocations(quest: QuestPlan): PositionComponent[] {
  const places = quest.steps.flatMap((step) => [
    ...[step, ...(step.parts ?? [])].flatMap((s) => [questSpotAt(quest, s), ...(s.things ?? [])]),
    ...(step.match?.options ?? []).map(({ at }) => at),
    ...(step.result?.at ? [step.result.at] : []),
    ...(step.visitors ?? []).map(({ at }) => at),
  ]);
  places.push(quest.giver, ...(quest.witnesses ?? []));
  if (quest.pet?.tree) places.push(quest.pet.tree);
  if (quest.spread) places.push(quest.spread, questSeat(quest.spread, 0));
  return places;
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
