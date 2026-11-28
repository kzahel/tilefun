import { TerrainId } from "../../autotile/TerrainId.js";
import { CHUNK_SIZE } from "../../config/constants.js";
import { isFarmHen } from "../../farming/FarmFowl.js";
import { FARM_GATE } from "../../farming/FarmGate.js";
import type { QuestFollower, QuestPlan } from "../../quests/Quest.js";
import type { Farmstead, FarmsteadSource } from "./FarmsteadPlanner.js";
import { inActorChunk } from "./OutingRealization.js";
import { OwnerPlanCache } from "./OwnerPlanCache.js";
import { neighbour } from "./QuestPeople.js";
import { plannedElevation } from "./RegionalPlanner.js";
import { regionalTerrainForElevation } from "./RegionalTerrain.js";
import type { RegionalWorld } from "./WorldDescriptor.js";

/** The farm layout leaves an open strip south of the pen and east of the woodlot. */
export function hensOutQuest(farm: Farmstead, world: RegionalWorld): QuestPlan | undefined {
  const hens = farm.garden.filter((actor) => isFarmHen(actor.type));
  const gate = farm.props.find((prop) => prop.propType === FARM_GATE);
  if (hens.length !== 3 || !gate) return undefined;
  const yard = hens[0]?.fauna?.habitatBounds;
  if (!yard) return undefined;
  const { x, y } = farm.center;
  for (let dy = 20; dy <= 29; dy++)
    for (let dx = -26; dx <= -13; dx++)
      if (regionalTerrainForElevation(plannedElevation(world, x + dx, y + dy)) !== TerrainId.Grass)
        return undefined;

  const id = `${farm.id}:hens-out`;
  const giver = neighbour(`${id}:farmer`, { x: x - 24.5, y: y + 24.5 }, world.seed);
  const at = { wx: gate.wx, wy: gate.wy };
  const searchYard = {
    minX: (x - 23) * 16,
    maxX: (x - 14) * 16,
    minY: (y + 22.5) * 16,
    maxY: (y + 29) * 16,
  };
  const followers: QuestFollower[] = hens.map(({ featureId, type, wx, wy }, i) => ({
    featureId,
    type,
    home: { wx: (x - 21.5 + i * 3) * 16, wy: (y + (i === 1 ? 26 : 24)) * 16 },
    returnTo: { wx, wy },
    searchYard,
    yard,
  }));
  return {
    id,
    kind: "hens-out",
    name: "Hens are out",
    offer: "My hens got out!",
    picture: "hen",
    giver,
    followers,
    steps: [
      {
        do: "call",
        spot: { who: "pet" },
        word: "Call",
        trail: [],
        line: "Call my three hens!",
        speaker: "giver",
      },
      {
        do: "home",
        spot: { who: "place", at },
        destination: "hen-pen",
        trail: [],
        line: "Open the gate and bring them home!",
      },
    ],
    feedback: { thanks: "They're home! Thank you!" },
  };
}

export function farmQuests(farms: FarmsteadSource) {
  const plans = new WeakMap<Farmstead, QuestPlan | undefined>();
  const chunks = new OwnerPlanCache((_world, cx, cy): QuestPlan[] => {
    const minX = cx * CHUNK_SIZE;
    const minY = cy * CHUNK_SIZE;
    const owns = inActorChunk(cx, cy);
    return farms
      .query({ minX, minY, maxX: minX + CHUNK_SIZE, maxY: minY + CHUNK_SIZE })
      .flatMap((farm) => {
        if (!plans.has(farm)) plans.set(farm, hensOutQuest(farm, farms.world));
        const plan = plans.get(farm);
        return plan && owns(plan.giver) ? [plan] : [];
      });
  }, 1024);
  return (cx: number, cy: number) => chunks.get(farms.world, cx, cy);
}
