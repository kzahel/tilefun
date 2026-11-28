import { CONSTRUCTION_PALLET } from "../../entities/ConstructionCargo.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { insideDenseBounds } from "./PlanGeometry.js";
import { neighbour } from "./QuestPeople.js";

export function sortPalletQuest(plan: DenseDistrictPlan, seed: number): QuestPlan | undefined {
  const site = plan.civicSites?.find(({ kind }) => kind === "salvage");
  if (!site) return undefined;
  const vehicle = site.vehicles.find(({ model }) => model === "forklift");
  const pallet = site.actors.find(
    ({ featureId, type }) =>
      featureId === `${site.id}:salvage-pallet` && type === CONSTRUCTION_PALLET,
  );
  const { x, y } = site.center;
  const apron = { x: x - 2, y: y + 4.5 };
  const stand = { x: x - 2, y: y + 8 };
  if (!vehicle || !pallet || !insideDenseBounds(site.bounds, apron.x, apron.y)) return undefined;
  const id = `${site.id}:sort-pallet`;
  return {
    id,
    kind: "sort-pallet",
    name: "Sort the pallet",
    picture: "pallet",
    giver: neighbour(`${id}:keeper`, stand, seed),
    offer: "Move the pallet for me!",
    feedback: { thanks: "All sorted. Thanks!" },
    steps: [
      {
        do: "deliver",
        spot: { who: "place", at: { wx: apron.x * 16, wy: apron.y * 16 } },
        delivery: {
          vehicle,
          vehiclePicture: "forklift",
          subject: { kind: "cargo", spawn: pallet },
          halfSize: 19,
        },
        destination: "drop-square",
        trail: [],
        line: "Use the forklift!",
      },
    ],
  };
}
