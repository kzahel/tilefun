import type { FeaturePlacement } from "../StructureGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";
import { shoppingSceneryPlacements } from "./ShoppingScenery.js";

export function districtFurnishings(plan: DenseDistrictPlan): FeaturePlacement[] {
  const props: FeaturePlacement[] = [],
    { x, y } = plan.center;
  const add = (featureId: string, propType: string, x: number, y: number) =>
    props.push({ featureId, propType, wx: x * 16, wy: y * 16 });
  for (const dx of [-14, 14])
    for (const dy of [-4.5, 4.5])
      add(`${plan.id}:lamp:${dx}:${dy}`, "prop-street-lamp", x + dx, y + dy);
  props.push(...settlementGreenProps(plan), ...(plan.neighborhoodProps ?? []));
  for (const site of plan.civicSites ?? []) props.push(...site.props);
  for (const c of plan.shoppingCenters ?? []) props.push(...shoppingSceneryPlacements(c));
  return props;
}
