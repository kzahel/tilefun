import { type QuestPlan, questSeat } from "../../quests/Quest.js";
import { gap } from "../../shared/gap.js";
import { buildingRecipe } from "./BuildingRecipes.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { nightCollectSite, nightParkStands, questSitePixels } from "./NightCollectSite.js";
import { frontPaths } from "./QuestDoors.js";
import { neighbour, questLocations } from "./QuestPeople.js";

export function midnightCampfireQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const site =
    nightCollectSite(plan, seed, others, { withSeat: true }) ??
    nightCollectSite(plan, seed, others, { withSeat: true, inset: 1 });
  if (!site) return undefined;

  const fire = questSitePixels(site.keepsake);
  const wood = site.things.map(questSitePixels);
  const camper = questSitePixels(site.stand);
  const reserved = [...others.flatMap(questLocations), ...plan.actors];
  const freeDoors = frontPaths(plan, false).flatMap(({ lot, stand, west }) => {
    const at = [stand, west].find((point) =>
      reserved.every((other) => gap(questSitePixels(point), other) >= 16),
    );
    if (!at) return [];
    const building = buildingRecipe(lot.buildingType)?.kind;
    const walk = Math.abs(gap(questSitePixels(at), fire) - 40 * 16);
    return [{ at, building, bakery: lot.buildingType.includes("bakery"), walk }];
  });
  freeDoors.sort((a, b) => a.walk - b.walk);
  const home = freeDoors.find(({ building }) => building === "apartment");
  const otherDoors = freeDoors.filter((door) => door !== home);
  const shop =
    otherDoors.find(({ bakery }) => bakery) ??
    otherDoors.find(({ building }) => building === "shop") ??
    otherDoors[0];

  // In small towns the front paths fill up. Keep the fallback far enough
  // from the fire that a friend at their starting spot still has a walk.
  const parkStands =
    home && shop
      ? []
      : nightParkStands(plan, seed, others).filter((at) => {
          const point = questSitePixels(at);
          return (
            gap(point, fire) >= 112 &&
            [camper, questSeat(fire, 0), ...wood].every((other) => gap(point, other) >= 48)
          );
        });
  const friend = home?.at ?? parkStands.shift();
  const keeper =
    shop?.at ??
    parkStands.find((at) => friend && gap(questSitePixels(at), questSitePixels(friend)) >= 48);
  if (!friend || !keeper) return undefined;

  const id = `quest:midnight-campfire:${plan.settlementId}`;
  return {
    id,
    kind: "midnight-campfire",
    timeWindow: "night",
    name: "Midnight campfire",
    offer: "Let's make a midnight campfire!",
    picture: "lit-midnight-fire-circle",
    feedback: { thanks: "Cozy and warm! Thank you!" },
    giver: neighbour(`${id}:giver`, site.stand, seed),
    showHandoffs: true,
    spread: fire,
    steps: [
      {
        do: "gather",
        spot: { who: "giver" },
        line: "Get firewood, hot cocoa and a friend!",
        speaker: "giver",
        trail: [],
        parts: [
          {
            do: "collect",
            spot: { who: "place", at: questSitePixels(site.things[1]) },
            item: "firewood-bundle",
            things: wood,
          },
          {
            do: "take",
            spot: { who: "person", actor: neighbour(`${id}:keeper`, keeper, seed) },
            item: "hot-cocoa",
          },
          {
            do: "bring",
            spot: { who: "person", actor: neighbour(`${id}:friend`, friend, seed) },
            item: "friend",
          },
        ],
      },
      {
        do: "use",
        spot: { who: "place", at: fire },
        item: "fire-circle",
        word: "Light",
        line: "Light the midnight campfire!",
        speaker: "giver",
        trail: [],
        result: { item: "lit-midnight-fire-circle", size: 34 },
      },
    ],
  };
}
