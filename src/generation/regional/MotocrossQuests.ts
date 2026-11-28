import { CHUNK_SIZE_PX } from "../../config/constants.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { bigJumpQuest } from "./BigJumpQuest.js";
import { constructionYard } from "./ConstructionYard.js";
import { fillHoleQuest } from "./FillHoleQuest.js";
import type { MotocrossSource } from "./MotocrossPlanner.js";
import { inActorChunk } from "./OutingRealization.js";

/** Discovery, reload and actor backfill use each venue giver's chunk. */
export function motocrossQuestPlans(source: MotocrossSource, cx: number, cy: number) {
  const tiles = CHUNK_SIZE_PX / 16;
  const seed = source.world.seed;
  const contains = inActorChunk(cx, cy);
  return source
    .query({ minX: cx * tiles, minY: cy * tiles, maxX: (cx + 1) * tiles, maxY: (cy + 1) * tiles })
    .flatMap((park) =>
      [fillHoleQuest(constructionYard(park), seed), bigJumpQuest(park, seed)].filter(
        (quest): quest is QuestPlan => quest !== undefined && contains(quest.giver),
      ),
    );
}
