import type { RouteWaypoint } from "../entities/Entity.js";
import { outdoorGems } from "./ExplorationGems.js";
import { FlatStrategy } from "./FlatStrategy.js";
import { type GenerationDescriptor, requireCurrentGeneration } from "./GenerationDescriptor.js";
import { OnionStrategy } from "./OnionStrategy.js";
import { farmQuests } from "./regional/HensOutQuest.js";
import { motocrossQuestPlans } from "./regional/MotocrossQuests.js";
import {
  DEFAULT_LANDSCAPE_PROFILE,
  type LandscapeProfile,
  landscapeProfile,
} from "./regional/NaturalLandscape.js";
import { NaturalStrategy } from "./regional/NaturalStrategy.js";
import { outingQuests } from "./regional/OutingRealization.js";
import { speedwayQuestPlans } from "./regional/SpeedwayQuests.js";
import { stationQuests } from "./regional/SuitcaseQuest.js";
import { townQuests } from "./regional/TownQuests.js";
import { regionalWorld } from "./regional/WorldDescriptor.js";
import { generateStructuresForChunk, type StructurePlacement } from "./StructureGenerator.js";
import type { TerrainStrategy } from "./TerrainStrategy.js";

export interface ActorPlacement {
  readonly predator?: import("../wildlife/Predator.js").PredatorBehavior;
  readonly resident?: import("../interiors/ResidentBehavior.js").ResidentBehavior;
  readonly fauna?: import("../wildlife/Fauna.js").FaunaBehavior;
  readonly deer?: import("../wildlife/Deer.js").DeerBehavior;
  readonly robin?: import("../wildlife/Robin.js").RobinBehavior;
  readonly rabbit?: import("../wildlife/Rabbit.js").RabbitBehavior;
  readonly frog?: import("../wildlife/Frog.js").FrogBehavior;
  readonly mallard?: import("../wildlife/Mallard.js").MallardBehavior;
  readonly featureId: string;
  readonly type: string;
  readonly wx: number;
  readonly wy: number;
  readonly wz?: number;
  readonly route: readonly RouteWaypoint[];
}
export interface WorldGenerator {
  actors?(cx: number, cy: number): ActorPlacement[];
  /** Explicit additions allowed in previously seeded chunks; identities still own lifecycle. */
  actorAdditions?(cx: number, cy: number): ActorPlacement[];
  /** Quests whose giver stands in this chunk. Their actors are among `actors`, each in its own chunk. */
  quests?(cx: number, cy: number): import("../quests/Quest.js").QuestPlan[];
  readonly descriptor: GenerationDescriptor;
  readonly terrain: TerrainStrategy;
  placements(
    cx: number,
    cy: number,
    processed: ReadonlySet<string>,
  ): { placements: StructurePlacement[]; newIntersectionKeys: string[] };
}

/** Shared factory. Hosts do not select terrain or structure implementations. */
export function createGenerator(
  input: GenerationDescriptor,
  landscape?: LandscapeProfile,
): WorldGenerator {
  const descriptor = requireCurrentGeneration(input);
  landscape = landscapeProfile(landscape);
  if (landscape && descriptor.type !== "regional")
    throw new Error("Landscape preview requires regional generation");
  switch (descriptor.type) {
    case "classic": {
      const radius = descriptor.preset === "island" ? 12 : 0;
      return {
        descriptor,
        terrain: new OnionStrategy(descriptor.seed, radius, descriptor.roads),
        placements: (cx, cy, processed) =>
          generateStructuresForChunk(cx, cy, descriptor.seed, descriptor.roads, radius, processed),
      };
    }
    case "flat":
      return {
        descriptor,
        terrain: new FlatStrategy(),
        placements: () => ({ placements: [], newIntersectionKeys: [] }),
      };
    case "regional": {
      const world = regionalWorld(descriptor.seed);
      const terrain = new NaturalStrategy(world, landscape ?? DEFAULT_LANDSCAPE_PROFILE);
      const quests = townQuests(terrain.districts, world.seed);
      const stations = stationQuests(terrain.railways, world.seed);
      const outings = outingQuests(terrain.nature);
      const farms = farmQuests(terrain.nature.farms);
      const venueQuests = (cx: number, cy: number) => [
        ...speedwayQuestPlans(terrain.racetracks, cx, cy),
        ...motocrossQuestPlans(terrain.motocross, cx, cy),
      ];
      const questPeople = (cx: number, cy: number) => [
        ...quests.actors(cx, cy),
        ...stations.actors(cx, cy),
        ...outings.actors(cx, cy),
        ...farms(cx, cy).map((quest) => quest.giver),
        ...venueQuests(cx, cy).map((quest) => quest.giver),
      ];
      return {
        descriptor,
        terrain,
        quests: (cx, cy) => [
          ...quests.at(cx, cy),
          ...stations.at(cx, cy),
          ...outings.at(cx, cy),
          ...farms(cx, cy),
          ...venueQuests(cx, cy),
        ],
        actors: (cx, cy) => [
          ...terrain.actors(cx, cy),
          ...questPeople(cx, cy),
          ...terrain.nature.farms.gardenActors(cx, cy),
          ...outdoorGems(terrain, cx, cy),
        ],
        actorAdditions: (cx, cy) => [
          ...questPeople(cx, cy),
          ...terrain.spectators(cx, cy),
          ...terrain.constructionCargo(cx, cy),
          ...terrain.nature.farms.gardenActors(cx, cy),
          ...outdoorGems(terrain, cx, cy),
        ],
        placements: (cx, cy) => ({
          placements: [...terrain.placements(cx, cy), ...quests.mailboxes(cx, cy)],
          newIntersectionKeys: [],
        }),
      };
    }
  }
}
