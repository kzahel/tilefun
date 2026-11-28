import type { OverviewResult } from "../generation/Overview.js";
import type { Point } from "../generation/regional/RegionalPlanner.js";
import type { QuestView } from "../quests/Quest.js";

/** A quest destination shares its quest's id: once that quest is done, the map
 * no longer sends anyone there. */
export function withoutFinishedQuests(
  result: OverviewResult,
  quests: readonly QuestView[] = [],
): OverviewResult {
  const done = new Set(quests.filter((quest) => quest.stage === "done").map((quest) => quest.id));
  if (!done.size || !result.outings) return result;
  return { ...result, outings: result.outings.filter((place) => !done.has(place.id)) };
}

export function venueButtons(
  result: OverviewResult,
  place: (
    name: string,
    p: Point,
    travel: boolean,
    data: Record<string, string>,
  ) => HTMLButtonElement,
) {
  return [
    ...(result.racetracks ?? []).map((p) =>
      place(p.name, p.center, false, { testid: "world-map-racetrack", trackId: p.id }),
    ),
    ...(result.motocross ?? []).map((p) =>
      place(p.name, p.arrival, true, { testid: "world-map-motocross", parkId: p.id }),
    ),
    ...(result.outings ?? []).map((p) =>
      place(p.name, p.arrival, true, { testid: "world-map-outing", outingId: p.id }),
    ),
  ];
}
