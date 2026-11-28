import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { ActorPlacement } from "../generation/Generator.js";
import { gap } from "../shared/gap.js";

/**
 * A quest is offered by a giver, then moves through its stages once per world.
 * A lost pet: `offer` (a ! over the giver) → `search` (accepted, the pet is
 * still lost) → `return` (the pet has been found and follows) → `done`.
 * A delivery: `offer` → `return` (the item is being carried to the friend)
 * → `done`. A fetch: `offer` → `search` (on the way to the keeper who has the
 * item) → `return` (carrying it back to the giver) → `done`.
 * In `return` a gold ? always marks where to bring what you have.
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

/** Things to carry: the prompt's picture and the words of its one spoken line. */
export const QUEST_ITEMS = {
  present: { glyph: "🎁", name: "A present" },
  flowers: { glyph: "💐", name: "Flowers" },
  letter: { glyph: "✉️", name: "A letter" },
  bread: { glyph: "🍞", name: "Bread" },
  "ice-cream": { glyph: "🍦", name: "Ice cream" },
  medicine: { glyph: "💊", name: "Medicine" },
  book: { glyph: "📕", name: "A book" },
  hat: { glyph: "⛑️", name: "A hat" },
  wrench: { glyph: "🔧", name: "A wrench" },
} as const;
export type QuestItem = keyof typeof QUEST_ITEMS;
export const isQuestItem = (picture: string): picture is QuestItem => picture in QUEST_ITEMS;

interface PlanBase {
  readonly id: string;
  /** The stationary giver, a generated actor of its own. */
  readonly giver: ActorPlacement;
  /** Walkable corner route from the giver to the quest's other actor, for the trail marks. */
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
/** Generator output: something to carry from the giver to a friend at another door. */
export interface DeliveryPlan extends PlanBase {
  readonly kind: "delivery";
  readonly item: QuestItem;
  /** The stationary friend, a generated actor of its own. */
  readonly recipient: ActorPlacement;
}
/** Generator output: something the giver wants from a keeper at a shop's door. */
export interface FetchPlan extends PlanBase {
  readonly kind: "fetch";
  readonly item: QuestItem;
  /** The stationary keeper who hands the item over, a generated actor of its own. */
  readonly keeper: ActorPlacement;
}
export type QuestPlan = LostPetPlan | DeliveryPlan | FetchPlan;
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
  item: QuestItem;
  recipient: PositionComponent;
  recipientId?: number;
}
export interface FetchView extends ViewBase {
  kind: "fetch";
  item: QuestItem;
  keeper: PositionComponent;
  keeperId?: number;
}
/** What a replica needs to mark, prompt and guide one quest. */
export type QuestView = LostPetView | DeliveryView | FetchView;

/** Saved with the world. An absent quest is still on offer. */
export interface SavedQuest {
  stage: Exclude<QuestStage, "offer">;
  /** The giver's chunk, which names the quest's plan in the generator. */
  cx: number;
  cy: number;
}

/** Reach for talking to a quest's people and calling the pet. */
export const QUEST_REACH = 40;
/** The pet is home once it is this close to its owner. */
export const QUEST_HOME_REACH = 56;
export const QUEST_REWARD_GEMS = 5;

/**
 * A quest's steps: whom each is asked of, the stage it needs and the stage it
 * leads to. Prompts and the authority read the same table.
 */
export function questStep(
  kind: QuestKind,
  action: QuestAction,
): { of: "giver" | "target"; from: QuestStage; to: QuestStage } | undefined {
  if (action === "quest-accept")
    return { of: "giver", from: "offer", to: kind === "delivery" ? "return" : "search" };
  // The pet is called and the keeper asked while they are looked for.
  if (action === "quest-find")
    return kind === "delivery" ? undefined : { of: "target", from: "search", to: "return" };
  // What is carried goes to the friend, or back to the giver who asked for it.
  if (kind === "lost-pet") return undefined;
  return { of: kind === "delivery" ? "target" : "giver", from: "return", to: "done" };
}

type Described =
  | { kind: "lost-pet"; petType: string }
  | { kind: "delivery" | "fetch"; item: QuestItem };
const isCat = (petType: string) => petType.includes("-cat");

/** One short line per stage, shown and read aloud. A delivery has nothing to search for. */
export function questLines(quest: Described): Record<QuestStage, string> {
  const done = "Thank you!";
  if (quest.kind === "lost-pet") {
    const pet = isCat(quest.petType) ? "cat" : "dog";
    return {
      offer: `Find my ${pet}!`,
      search: "Follow the paws!",
      return: `Bring the ${pet} home!`,
      done,
    };
  }
  const { name } = QUEST_ITEMS[quest.item];
  return quest.kind === "delivery"
    ? { offer: `${name} for my friend!`, search: "", return: "Take it to my friend!", done }
    : { offer: `${name}, please!`, search: "Go and get it!", return: "Bring it back!", done };
}

/** A quest's name on the Map. */
export function questName(quest: Described): string {
  if (quest.kind === "lost-pet") return isCat(quest.petType) ? "Lost cat" : "Lost dog";
  const name = QUEST_ITEMS[quest.item].name.toLowerCase();
  return `${quest.kind === "delivery" ? "Deliver" : "Fetch"} ${name}`;
}

/** The picture a quest is known by: its pet's entity type, or the item carried. */
export const questPicture = (quest: QuestView) =>
  quest.kind === "lost-pet" ? quest.petType : quest.item;
/** The actor a quest leads to: the lost pet, the friend, or the keeper. */
export const questTargetId = (quest: QuestView) =>
  quest.kind === "lost-pet"
    ? quest.petId
    : quest.kind === "delivery"
      ? quest.recipientId
      : quest.keeperId;
/** Where that actor waits, or was last seen. */
export const questTargetAt = (quest: QuestView) =>
  quest.kind === "lost-pet"
    ? quest.pet
    : quest.kind === "delivery"
      ? quest.recipient
      : quest.keeper;

/** Pictures carry the meaning; each prompt has at most one short word. */
export const questGlyph = (quest: QuestView) =>
  quest.kind !== "lost-pet" ? QUEST_ITEMS[quest.item].glyph : isCat(quest.petType) ? "🐱" : "🐶";

/** The one word beside each step's pictures. */
const WORDS = {
  "lost-pet": { "quest-find": "Come", "quest-give": "" },
  delivery: { "quest-find": "", "quest-give": "Give" },
  fetch: { "quest-find": "Take", "quest-give": "Give" },
} as const;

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
  const lines = questLines(quest);
  const actors = { giver: reached(quest.giverId), target: reached(questTargetId(quest)) };
  for (const action of ["quest-find", "quest-give"] as const) {
    const step = questStep(quest.kind, action);
    const actor = step?.from === quest.stage ? actors[step.of] : undefined;
    if (actor)
      found.push([
        {
          request: { type: "farm-action", action, entityId: actor.id },
          label: `${glyph}💛 ${WORDS[quest.kind][action]}`,
        },
        actor.position,
      ]);
  }
  const { giver } = actors;
  if (giver && quest.stage === "offer")
    found.push([
      {
        request: { type: "farm-action", action: "quest-accept", entityId: giver.id },
        label: `${glyph}❓ Help`,
        status: lines.offer,
      },
      giver.position,
    ]);
  // Beside the giver with nothing to hand in yet: a reminder of what to do.
  else if (giver && !found.some(([, at]) => at === giver.position))
    found.push([
      {
        request: null,
        label: `${quest.kind === "lost-pet" && quest.stage === "search" ? "🐾" : glyph} ${lines[quest.stage]}`,
      },
      giver.position,
    ]);
  return found;
}

/**
 * The quest prompt beside a player: talk to a giver with a quest on offer, call
 * the lost pet, take what a keeper has, or hand over what is carried. The
 * authority rechecks the same reach and stage.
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
