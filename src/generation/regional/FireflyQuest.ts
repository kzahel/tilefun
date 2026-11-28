import type { QuestPlan } from "../../quests/Quest.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { nightCollectSite, questSitePixels } from "./NightCollectSite.js";
import { neighbour } from "./QuestPeople.js";

export function fireflyQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const site = nightCollectSite(plan, seed, others);
  if (!site) return undefined;
  const { stand, things: flies, keepsake: jar } = site;
  const id = `quest:fireflies:${plan.settlementId}`;
  return {
    id,
    kind: "fireflies",
    timeWindow: "night",
    name: "Catch fireflies",
    offer: "Help me catch fireflies!",
    feedback: { thanks: "Look how they glow! Thank you!" },
    picture: "firefly-jar",
    giver: neighbour(`${id}:giver`, stand, seed),
    steps: [
      {
        do: "collect",
        spot: { who: "place", at: questSitePixels(flies[1]) },
        things: flies.map(questSitePixels),
        item: "firefly",
        carried: "firefly-jar",
        line: "Catch the fireflies!",
        speaker: "giver",
        trail: [],
      },
      {
        do: "give",
        spot: { who: "giver" },
        line: "Bring the jar back!",
        trail: [],
        result: { item: "firefly-jar", size: 20, at: questSitePixels(jar) },
      },
    ],
  };
}
