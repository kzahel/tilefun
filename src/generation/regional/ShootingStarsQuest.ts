import type { QuestPlan } from "../../quests/Quest.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { nightCollectSite, questSitePixels } from "./NightCollectSite.js";
import { neighbour } from "./QuestPeople.js";

export function shootingStarsQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  // Crowded parks can still have clear grass closer to the sidewalk.
  const site =
    nightCollectSite(plan, seed, others) ?? nightCollectSite(plan, seed, others, { inset: 1 });
  if (!site) return undefined;
  const id = `quest:shooting-stars:${plan.settlementId}`;
  return {
    id,
    kind: "shooting-stars",
    timeWindow: "night",
    name: "Fallen shooting stars",
    offer: "I saw falling stars!",
    feedback: { thanks: "Make a wish! Thank you!" },
    picture: "star-shard",
    giver: neighbour(`${id}:giver`, site.stand, seed),
    steps: [
      {
        do: "collect",
        spot: { who: "place", at: questSitePixels(site.things[1]) },
        things: site.things.map(questSitePixels),
        item: "star-shard",
        carried: "gathered-stars",
        line: "Find the falling stars!",
        speaker: "giver",
        trail: [],
      },
      {
        do: "give",
        spot: { who: "giver" },
        line: "Bring the stars back!",
        trail: [],
        result: { item: "starlight-stand", size: 24, at: questSitePixels(site.keepsake) },
        effect: "starlight",
      },
    ],
  };
}
