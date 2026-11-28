import type { OverviewResult } from "../generation/Overview.js";
import type { Point } from "../generation/regional/RegionalPlanner.js";
import { type QuestView, questDone } from "../quests/Quest.js";
import type { WorldMapMessage } from "../shared/protocol.js";

/** A quest destination shares its quest's id: once that quest is done, the map
 * no longer sends anyone there. */
export function visibleMapVenues(
  result: OverviewResult,
  quests: readonly QuestView[] = [],
  night = false,
  worldQuests?: WorldMapMessage["quests"],
): OverviewResult {
  if (!result.outings) return result;
  const status = new Map(Object.entries(worldQuests ?? {}));
  for (const quest of quests) {
    if (quest.progress > 0) status.set(quest.id, questDone(quest) ? "done" : "active");
  }
  const outings = result.outings.filter(({ id, timeWindow }) => {
    const progress = status.get(id);
    return progress !== "done" && (timeWindow !== "night" || night || progress === "active");
  });
  return outings.length === result.outings.length ? result : { ...result, outings };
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
      place(p.timeWindow === "night" ? `❗🌙 ${p.name}` : p.name, p.arrival, true, {
        testid: "world-map-outing",
        outingId: p.id,
      }),
    ),
  ];
}
