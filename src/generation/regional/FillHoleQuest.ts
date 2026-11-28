import { CHUNK_SIZE_PX } from "../../config/constants.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { QuestDeliveryPlan } from "../../quests/QuestDelivery.js";
import { type ConstructionYard, constructionYard } from "./ConstructionYard.js";
import type { MotocrossSource } from "./MotocrossPlanner.js";
import { inActorChunk } from "./OutingRealization.js";
import { neighbour } from "./QuestPeople.js";

export function fillHoleQuest(yard: ConstructionYard, seed: number): QuestPlan | undefined {
  const vehicle = yard.vehicles.find(({ model }) => model === "dump-truck");
  if (!vehicle) return undefined;
  const { x, y } = yard.center;
  const id = `${yard.id}:fill-hole`;
  const at = (dx: number, dy: number) => ({ wx: (x + dx) * 16, wy: (y + dy) * 16 });
  const pile = at(0.5, -0.5);
  const square = at(0.75, 6);
  const hole = at(-1.8, 7.4);
  const delivery: QuestDeliveryPlan = {
    vehicle,
    vehiclePicture: "dump-truck",
    subject: { kind: "vehicle" },
    halfSize: 25,
  };
  return {
    id,
    kind: "fill-hole",
    name: "Fill the hole",
    picture: "dirt-hole",
    giver: neighbour(`${id}:builder`, { x: x - 6.25, y: y + 7.5 }, seed),
    offer: "Fill the hole for me!",
    feedback: { thanks: "All filled in. Thanks!" },
    steps: [
      {
        do: "use",
        spot: { who: "place", at: pile },
        delivery,
        bedUse: { action: "load", reach: 90 },
        item: "dirt-pile",
        result: { item: "dirt-pile", size: 42 },
        destination: "dirt-load",
        word: "Load",
        line: "Load up at the dirt pile!",
        trail: [],
      },
      {
        do: "deliver",
        spot: { who: "place", at: square },
        delivery,
        item: "dirt-load",
        destination: "dirt-hole",
        line: "Drive to the gold square!",
        trail: [],
      },
      {
        do: "use",
        spot: { who: "place", at: square },
        delivery,
        bedUse: { action: "tip", reach: delivery.halfSize },
        item: "dirt-hole",
        result: { item: "filled-hole", size: 54, at: hole },
        word: "Tip",
        line: "Tip it in!",
        trail: [],
        effect: "sand",
      },
    ],
  };
}

/** Quest discovery, saved-plan lookup and actor backfill share the giver's chunk. */
export function yardQuestPlans(source: MotocrossSource, cx: number, cy: number) {
  const tiles = CHUNK_SIZE_PX / 16;
  return source
    .query({ minX: cx * tiles, minY: cy * tiles, maxX: (cx + 1) * tiles, maxY: (cy + 1) * tiles })
    .flatMap((park) => {
      const quest = fillHoleQuest(constructionYard(park), source.world.seed);
      return quest && inActorChunk(cx, cy)(quest.giver) ? [quest] : [];
    });
}
