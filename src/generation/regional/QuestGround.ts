import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { gap } from "../../shared/gap.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { districtFurnishings } from "./DistrictFurnishings.js";
import { questSitePixels } from "./NightCollectSite.js";
import { PLANT_TREE_CLEARANCE } from "./PlantTreeQuest.js";
import { questLocations, questMapArrival } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementPets } from "./SettlementPets.js";

/** Room for a player's walk and for new sites among the existing town placements. */
export function questGround(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
  extraProps: readonly FeaturePlacement[] = [],
) {
  const props = [
    ...plan.blocks.flatMap(({ lots }) =>
      lots.map(({ buildingType: propType, anchor }) => ({ propType, ...questSitePixels(anchor) })),
    ),
    ...districtFurnishings(plan),
    ...extraProps,
  ].map(({ propType, wx, wy }) => createProp(propType, wx, wy));
  const reserved = [
    ...plan.actors,
    ...(plan.civicSites ?? []).flatMap(({ actors, vehicles }) => [...actors, ...vehicles]),
    ...settlementPets(plan, seed),
    ...others.flatMap(questReservations),
  ];
  const planting = others.find(({ kind }) => kind === "plant-tree")?.steps[0]?.spot;
  const open = (from: Point, to: Point) => {
    if (!openQuestWalk(props, from, to)) return false;
    const along = ({ wx, wy }: { wx: number; wy: number }) => {
      const x = Math.max(Math.min(from.x, to.x), Math.min(wx / 16, Math.max(from.x, to.x)));
      const y = Math.max(Math.min(from.y, to.y), Math.min(wy / 16, Math.max(from.y, to.y)));
      return gap(questSitePixels({ x, y }), { wx, wy });
    };
    return (
      reserved.every((other) => along(other) >= 12) &&
      (planting?.who !== "place" || along(planting.at) >= PLANT_TREE_CLEARANCE)
    );
  };
  const clear = (at: Point, distance: number) =>
    open(at, at) && reserved.every((other) => gap(questSitePixels(at), other) >= distance);
  return { open, clear };
}

function questReservations(quest: QuestPlan) {
  return [
    ...questLocations(quest),
    quest.mapArrival ?? questSitePixels(questMapArrival(quest.giver)),
    ...quest.steps.flatMap(({ passengers, delivery }) => [
      ...(passengers ?? []).flatMap(({ actor, stop, entrance, home }) => [
        actor,
        stop,
        entrance,
        home,
      ]),
      ...(delivery ? [delivery.vehicle] : []),
      ...(delivery && delivery.subject.kind !== "vehicle" ? [delivery.subject.spawn] : []),
    ]),
  ];
}
