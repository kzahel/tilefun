import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { ActorPlacement } from "../generation/Generator.js";
import { gap } from "../shared/gap.js";

/**
 * A quest is offered by a giver and, once accepted, is a list of steps done in
 * order, once per world. Each step is one thing to do somewhere:
 *
 * - `take`: a person hands something over (a `!` over them).
 * - `call`: the quest's pet is called and then follows (a `!` over it).
 * - `give`: what is carried is handed to a person (a gold `?` over them).
 * - `use`: what is carried is used at a place (a gold `?` over it).
 * - `home`: the pet is walked to the giver; this step finishes by itself.
 *
 * A lost pet is `call, home`; a delivery is `give` (the giver hands the item
 * over on accepting); a fetch is `take, give`; a cat in a tree is `take, use`.
 * Prompts, marks and the authority all read the steps, never the kind.
 */
export type QuestVerb = "take" | "call" | "give" | "use" | "home";
/** The formula a quest was planned from: a label for the Map, tests and tools. */
export type QuestKind = "lost-pet" | "delivery" | "fetch" | "tree-rescue";
export type QuestAction = "quest-accept" | "quest-step";
/** Quest prompts travel as place actions, beside farm work and parcels. */
export type QuestRequest = { type: "farm-action"; action: QuestAction; questId: string };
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
  ladder: { glyph: "🪜", name: "A ladder" },
} as const;
export type QuestItem = keyof typeof QUEST_ITEMS;
export const isQuestItem = (picture: string): picture is QuestItem => picture in QUEST_ITEMS;

/** Whom or where a step is done: the giver, the quest's pet, another generated
 * person, or a place on the ground. */
export type QuestSpot =
  | { readonly who: "giver" }
  | { readonly who: "pet" }
  | { readonly who: "person"; readonly actor: ActorPlacement }
  | { readonly who: "place"; readonly at: PositionComponent };

export interface QuestStepPlan {
  readonly do: QuestVerb;
  readonly spot: QuestSpot;
  /** `take` only: what is handed over. */
  readonly item?: QuestItem;
  /** Walkable corner route to this step, for the trail marks; empty for none. */
  readonly trail: readonly PositionComponent[];
  /** One short line, shown and read aloud when this step begins. */
  readonly line: string;
}

/** An existing generated pet that a quest is about. */
export interface QuestPet {
  /** Its stable identity and entity type. */
  readonly featureId: string;
  readonly type: string;
  /** Where it waits to be found. */
  readonly home: PositionComponent;
  /** World-pixel yard it lives in once it has been walked home. */
  readonly yard?: { minX: number; minY: number; maxX: number; maxY: number };
  /** The tree it is stuck in until the quest's `use` step is done. */
  readonly tree?: PositionComponent;
}

/** Generator output: who offers a quest, what it is called and its steps. */
export interface QuestPlan {
  readonly id: string;
  readonly kind: QuestKind;
  /** Its name on the Map. */
  readonly name: string;
  /** The giver's one line, shown and read aloud beside them. */
  readonly offer: string;
  /** The picture it is known by: its pet's entity type, or an item. */
  readonly picture: string;
  /** The stationary giver, a generated actor of its own. */
  readonly giver: ActorPlacement;
  /** What the giver hands over when the quest is accepted. */
  readonly handed?: QuestItem;
  readonly steps: readonly QuestStepPlan[];
  readonly pet?: QuestPet;
}

export interface QuestStepView {
  do: QuestVerb;
  spot: QuestSpot["who"];
  /** Where it is done; a pet's last position on authority. */
  at: PositionComponent;
  /** The step's actor while it is resident on authority; a place has none. */
  actorId?: number;
  item?: QuestItem;
  trail: PositionComponent[];
  line: string;
}
/** What a replica needs to mark, prompt and guide one quest. */
export interface QuestView {
  id: string;
  kind: QuestKind;
  offer: string;
  picture: string;
  /** 0 while on offer, then the 1-based step being done; past the last when done. */
  progress: number;
  giver: PositionComponent;
  /** Runtime entity ids while the actors are resident on authority. */
  giverId?: number;
  handed?: QuestItem;
  steps: QuestStepView[];
  pet?: { type: string; at: PositionComponent; id?: number; treed?: true };
  /** The player whose hands show what is carried. Any player can do any step. */
  holderId?: number;
}

/** Saved with the world. An absent quest is still on offer. */
export interface SavedQuest {
  progress: number;
  /** The giver's chunk, which names the quest's plan in the generator. */
  cx: number;
  cy: number;
}

/** Reach for talking to a quest's people, calling the pet and using a place. */
export const QUEST_REACH = 40;
/** The pet is home once it is this close to its owner. */
export const QUEST_HOME_REACH = 56;
export const QUEST_REWARD_GEMS = 5;
export const QUEST_THANKS = "Thank you!";

type Progress = Pick<QuestView, "progress"> & { steps: readonly unknown[] };
export const questOffered = (quest: Progress) => quest.progress <= 0;
export const questDone = (quest: Progress) => quest.progress > quest.steps.length;
/** The step being done now; none while on offer or once done. */
export function questStepNow<S>(quest: { progress: number; steps: readonly S[] }): S | undefined {
  return quest.progress > 0 ? quest.steps[quest.progress - 1] : undefined;
}

/** What is in hand now: the last thing taken, until it is given or used. */
export function questCarried(quest: {
  progress: number;
  handed?: QuestItem | undefined;
  steps: readonly { do: QuestVerb; item?: QuestItem | undefined }[];
}): QuestItem | undefined {
  if (questOffered(quest) || questDone(quest)) return undefined;
  let item = quest.handed;
  for (const step of quest.steps.slice(0, quest.progress - 1))
    if (step.do === "take") item = step.item;
    else if (step.do === "give" || step.do === "use") item = undefined;
  return item;
}

/** The picture of what the current step is about: the item wanted or carried,
 * or the pet. On offer and once done, the picture the quest is known by. */
export function questWants(quest: QuestView): string {
  const step = questStepNow(quest);
  if (step?.do === "take" && step.item) return step.item;
  if (step?.do === "give" || step?.do === "use") return questCarried(quest) ?? quest.picture;
  return (step && quest.pet?.type) || quest.picture;
}

/** Whether a player on foot can reach a step's place, which has no body or height. */
export const questPlaceReach = (player: Entity, at: PositionComponent) =>
  player.parentId === undefined && gap(player.position, at) <= QUEST_REACH;

/** Pictures carry the meaning; each prompt has at most one short word. */
export const questGlyph = (picture: string) =>
  isQuestItem(picture) ? QUEST_ITEMS[picture].glyph : picture.includes("-cat") ? "🐱" : "🐶";

/** The one word beside each step's pictures. A walk home has no button. */
const WORDS: Record<QuestVerb, string> = {
  take: "Take",
  call: "Come",
  give: "Give",
  use: "Use",
  home: "",
};

/** One quest's prompts for a player, each with the place it belongs to. */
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
  const giver = reached(quest.giverId);
  const step = questStepNow(quest);
  if (step && step.do !== "home") {
    const at =
      step.spot === "place"
        ? questPlaceReach(player, step.at) && step.at
        : reached(step.actorId)?.position;
    if (at)
      found.push([
        {
          request: { type: "farm-action", action: "quest-step", questId: quest.id },
          label: `${questGlyph(questWants(quest))}💛 ${WORDS[step.do]}`,
        },
        at,
      ]);
  }
  if (giver && questOffered(quest))
    found.push([
      {
        request: { type: "farm-action", action: "quest-accept", questId: quest.id },
        label: `${questGlyph(quest.picture)}❓ Help`,
        status: quest.offer,
      },
      giver.position,
    ]);
  // Beside the giver with nothing to hand in yet: a reminder of what to do.
  else if (giver && step && !found.some(([, at]) => at === giver.position))
    found.push([
      {
        request: null,
        label: `${step.do === "call" ? "🐾" : questGlyph(questWants(quest))} ${step.line}`,
      },
      giver.position,
    ]);
  return found;
}

/**
 * The quest prompt beside a player: talk to a giver with a quest on offer, or do
 * the current step where it belongs. The authority rechecks the same reach and
 * progress.
 */
export function questChoice(
  player: Entity,
  entities: readonly Entity[],
  quests: readonly QuestView[],
): QuestChoice | undefined {
  let best: QuestChoice | undefined;
  let score = Infinity;
  for (const quest of quests) {
    if (questDone(quest)) continue;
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
