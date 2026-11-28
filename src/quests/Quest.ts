import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { ActorPlacement } from "../generation/Generator.js";
import { gap } from "../shared/gap.js";

/**
 * A quest is offered by a giver, then moves through its stages once per world.
 * A lost pet: `offer` (a ! over the giver) → `search` (accepted, the pet is
 * still lost) → `return` (the pet has been found and follows) → `done`.
 * A delivery: `offer` → `return` (the present is being carried to the friend)
 * → `done`. In `return` a gold ? always marks where to bring what you have.
 */
export type QuestStage = "offer" | "search" | "return" | "done";
export type QuestAction = "quest-accept" | "quest-find" | "quest-give";
/** Quest prompts travel as place actions, beside farm work and parcels. */
export type QuestRequest = { type: "farm-action"; action: QuestAction; entityId: number };
/** A place prompt: a button when there is a request, otherwise only a hint. */
export interface QuestChoice {
  request: QuestRequest | null;
  label: string;
  status?: string;
  use?: never;
}

interface PlanBase {
  readonly id: string;
  /** The stationary giver, a generated actor of its own. */
  readonly giver: ActorPlacement;
  /** Walkable corner route from the giver to the pet or the friend, for the trail marks. */
  readonly trail: readonly PositionComponent[];
}
/** Generator output: who offers the quest, which existing pet is lost and the way there. */
export interface LostPetPlan extends PlanBase {
  readonly kind: "lost-pet";
  /** An existing generated pet's stable identity and entity type. */
  readonly petFeatureId: string;
  readonly petType: string;
  /** Where the pet waits to be found. */
  readonly petHome: PositionComponent;
  /** World-pixel yard the pet lives in once it is home. */
  readonly yard: { minX: number; minY: number; maxX: number; maxY: number };
}
/** Generator output: a present to carry from the giver to a friend at another home. */
export interface DeliveryPlan extends PlanBase {
  readonly kind: "delivery";
  /** The stationary friend, a generated actor of its own. */
  readonly recipient: ActorPlacement;
}
export type QuestPlan = LostPetPlan | DeliveryPlan;
export type QuestKind = QuestPlan["kind"];

interface ViewBase {
  id: string;
  stage: QuestStage;
  giver: PositionComponent;
  trail: PositionComponent[];
  /** Runtime entity ids while the actors are resident on authority. */
  giverId?: number;
}
export interface LostPetView extends ViewBase {
  kind: "lost-pet";
  petType: string;
  /** The pet's waiting place, then its last position on authority. */
  pet: PositionComponent;
  petId?: number;
}
export interface DeliveryView extends ViewBase {
  kind: "delivery";
  recipient: PositionComponent;
  recipientId?: number;
}
/** What a replica needs to mark, prompt and guide one quest. */
export type QuestView = LostPetView | DeliveryView;

/** Saved with the world. An absent quest is still on offer. */
export interface SavedQuest {
  stage: Exclude<QuestStage, "offer">;
  /** The giver's chunk, which names the quest's plan in the generator. */
  cx: number;
  cy: number;
}

/** Reach for talking to the giver or the friend and calling the pet. */
export const QUEST_REACH = 40;
/** The pet is home once it is this close to its owner. */
export const QUEST_HOME_REACH = 56;
export const QUEST_REWARD_GEMS = 5;

/** One short line per stage, shown and read aloud. A delivery has nothing to search for. */
export const QUEST_LINES = {
  "lost-pet": {
    offer: "Find my dog!",
    search: "Follow the paws!",
    return: "Bring the dog home!",
    done: "Thank you!",
  },
  delivery: {
    offer: "A present for my friend!",
    search: "",
    return: "Take it to my friend!",
    done: "Thank you!",
  },
} as const satisfies Record<QuestKind, Record<QuestStage, string>>;

/** The picture a quest is known by: its pet's entity type, or the present. */
export const PRESENT = "present";
export const questPicture = (quest: QuestView) =>
  quest.kind === "lost-pet" ? quest.petType : PRESENT;
/** The actor a quest leads to: the lost pet, or the friend. */
export const questTargetId = (quest: QuestView) =>
  quest.kind === "lost-pet" ? quest.petId : quest.recipientId;

/** Pictures carry the meaning; each prompt has at most one short word. */
export const questGlyph = (quest: QuestView) =>
  quest.kind === "delivery" ? "🎁" : quest.petType.includes("-cat") ? "🐱" : "🐶";

/** One quest's prompts for a player, each with the actor it belongs to. */
function choices(
  player: Entity,
  entities: readonly Entity[],
  quest: QuestView,
): [QuestChoice, PositionComponent][] {
  const found: [QuestChoice, PositionComponent][] = [];
  const reached = (id: number | undefined) => {
    const actor = id === undefined ? undefined : byId(entities, id);
    return actor && canReachFarmTarget(player, actor, QUEST_REACH) ? actor : undefined;
  };
  const glyph = questGlyph(quest);
  const lines = QUEST_LINES[quest.kind];
  const pet = quest.kind === "lost-pet";
  // The pet is called while it is lost; the friend is given what is carried.
  const target = quest.stage === (pet ? "search" : "return") && reached(questTargetId(quest));
  if (target)
    found.push([
      {
        request: {
          type: "farm-action",
          action: pet ? "quest-find" : "quest-give",
          entityId: target.id,
        },
        label: `${glyph}💛 ${pet ? "Come" : "Give"}`,
      },
      target.position,
    ]);
  const giver = reached(quest.giverId);
  if (giver && quest.stage === "offer")
    found.push([
      {
        request: { type: "farm-action", action: "quest-accept", entityId: giver.id },
        label: `${glyph}❓ Help`,
        status: lines.offer,
      },
      giver.position,
    ]);
  else if (giver)
    found.push([
      { request: null, label: `${quest.stage === "search" ? "🐾" : glyph} ${lines[quest.stage]}` },
      giver.position,
    ]);
  return found;
}

/**
 * The quest prompt beside a player: talk to a giver with a quest on offer, call
 * the lost pet, or hand the present to the friend. The authority rechecks the
 * same reach and stage.
 */
export function questChoice(
  player: Entity,
  entities: readonly Entity[],
  quests: readonly QuestView[],
): QuestChoice | undefined {
  let best: QuestChoice | undefined;
  let score = Infinity;
  for (const quest of quests) {
    if (quest.stage === "done") continue;
    for (const [choice, at] of choices(player, entities, quest)) {
      // Nearest first; a request the player can make wins over any hint.
      const next = gap(player.position, at) + (choice.request ? 0 : 4 * QUEST_REACH);
      if (next >= score) continue;
      best = choice;
      score = next;
    }
  }
  return best;
}

function byId(entities: readonly Entity[], id: number): Entity | undefined {
  for (const entity of entities) if (entity.id === id) return entity;
  return undefined;
}
