import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { ActorPlacement } from "../generation/Generator.js";
import { gap } from "../shared/gap.js";

/**
 * A quest is offered by a giver, then moves through its stages once per world:
 * `offer` (a ! over the giver) → `search` (accepted, the pet is still lost) →
 * `return` (the pet has been found and follows) → `done`.
 */
export type QuestStage = "offer" | "search" | "return" | "done";
export type QuestAction = "quest-accept" | "quest-find";
/** Quest prompts travel as place actions, beside farm work and parcels. */
export type QuestRequest = { type: "farm-action"; action: QuestAction; entityId: number };
/** A place prompt: a button when there is a request, otherwise only a hint. */
export interface QuestChoice {
  request: QuestRequest | null;
  label: string;
  status?: string;
  use?: never;
}

/** Generator output: who offers the quest, which existing pet is lost and the way there. */
export interface QuestPlan {
  readonly id: string;
  readonly kind: "lost-pet";
  /** The stationary giver, a generated actor of its own. */
  readonly giver: ActorPlacement;
  /** An existing generated pet's stable identity and entity type. */
  readonly petFeatureId: string;
  readonly petType: string;
  /** Where the pet waits to be found. */
  readonly petHome: PositionComponent;
  /** Walkable corner route from the giver to the pet, for the paw prints. */
  readonly trail: readonly PositionComponent[];
  /** World-pixel yard the pet lives in once it is home. */
  readonly yard: { minX: number; minY: number; maxX: number; maxY: number };
}

/** What a replica needs to mark, prompt and guide one quest. */
export interface QuestView {
  id: string;
  kind: "lost-pet";
  stage: QuestStage;
  giver: PositionComponent;
  petType: string;
  /** The pet's waiting place, then its last position on authority. */
  pet: PositionComponent;
  trail: PositionComponent[];
  /** Runtime entity ids while the actors are resident on authority. */
  giverId?: number;
  petId?: number;
}

/** Saved with the world. An absent quest is still on offer. */
export interface SavedQuest {
  stage: Exclude<QuestStage, "offer">;
  /** The giver's chunk, which names the quest's plan in the generator. */
  cx: number;
  cy: number;
}

/** Reach for talking to the giver and calling the pet. */
export const QUEST_REACH = 40;
/** The pet is home once it is this close to its owner. */
export const QUEST_HOME_REACH = 56;
export const QUEST_REWARD_GEMS = 5;

export const QUEST_LINES = {
  offer: "Find my dog!",
  search: "Follow the paws!",
  return: "Bring the dog home!",
  done: "Thank you!",
} as const satisfies Record<QuestStage, string>;

/** Pictures carry the meaning; each prompt has at most one short word. */
export const petGlyph = (petType: string) => (petType.includes("-cat") ? "🐱" : "🐶");

/**
 * The quest prompt beside a player: talk to a giver with a quest on offer, or
 * call the lost pet. The authority rechecks the same reach and stage.
 */
export function questChoice(
  player: Entity,
  entities: readonly Entity[],
  quests: readonly QuestView[],
): QuestChoice | undefined {
  let best: QuestChoice | undefined;
  let score = Infinity;
  const offer = (choice: QuestChoice, target: PositionComponent) => {
    // Nearest first; a request the player can make wins over any hint.
    const next = gap(player.position, target) + (choice.request ? 0 : 4 * QUEST_REACH);
    if (next >= score) return;
    best = choice;
    score = next;
  };
  for (const quest of quests) {
    if (quest.stage === "done") continue;
    const glyph = petGlyph(quest.petType);
    const giver = quest.giverId === undefined ? undefined : byId(entities, quest.giverId);
    const pet = quest.petId === undefined ? undefined : byId(entities, quest.petId);
    if (quest.stage === "search" && pet && canReachFarmTarget(player, pet, QUEST_REACH))
      offer(
        {
          request: { type: "farm-action", action: "quest-find", entityId: pet.id },
          label: `${glyph}💛 Come`,
        },
        pet.position,
      );
    if (!giver || !canReachFarmTarget(player, giver, QUEST_REACH)) continue;
    if (quest.stage === "offer")
      offer(
        {
          request: { type: "farm-action", action: "quest-accept", entityId: giver.id },
          label: `${glyph}❓ Help`,
          status: QUEST_LINES.offer,
        },
        giver.position,
      );
    else
      offer(
        {
          request: null,
          label:
            quest.stage === "search"
              ? `🐾 ${QUEST_LINES.search}`
              : `${glyph} ${QUEST_LINES.return}`,
        },
        giver.position,
      );
  }
  return best;
}

function byId(entities: readonly Entity[], id: number): Entity | undefined {
  for (const entity of entities) if (entity.id === id) return entity;
  return undefined;
}
