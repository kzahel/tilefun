import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { ActorPlacement } from "../generation/Generator.js";
import { AXE, heldItem, type Inventory, type ItemId, STICK } from "../inventory/Inventory.js";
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
 * - `collect`: several things lying about are walked over; no button.
 *
 * A `use` step may have several `things`, each used once (flowers to water),
 * and may ask for a `tool` from the hotbar instead of something carried
 * (branches to chop). A quest with no steps is finished by accepting it.
 *
 * A lost pet is `call, home`; a delivery is `give` (the giver hands the item
 * over on accepting); a fetch is `take, give`; a cat in a tree is `take, use`;
 * dropped things are `collect, give`; a high five has no steps.
 * Prompts, marks and the authority all read the steps, never the kind.
 */
export type QuestVerb = "take" | "call" | "give" | "use" | "home" | "collect";
/** The formula a quest was planned from: a label for the Map, tests and tools. */
export type QuestKind =
  | "lost-pet"
  | "delivery"
  | "fetch"
  | "tree-rescue"
  | "greet"
  | "collect"
  | "tend"
  | "clear";
export type QuestAction = "quest-accept" | "quest-step";
/** Quest prompts travel as place actions, beside farm work and parcels. */
export type QuestRequest = { type: "farm-action"; action: QuestAction; questId: string };
/** A place prompt: a button when there is a request, otherwise only a hint. */
export interface QuestChoice {
  request: QuestRequest | null;
  label: string;
  status?: string;
  /** The verb belongs to the tool in hand, so the prompt names the use button. */
  use?: true;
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
  apple: { glyph: "🍎", name: "An apple" },
  hand: { glyph: "🖐️", name: "A high five" },
  "watering-can": { glyph: "💧", name: "A watering can" },
  flower: { glyph: "🌷", name: "A flower" },
  branch: { glyph: "🪵", name: "A branch" },
  litter: { glyph: "🗑️", name: "Litter" },
} as const;
export type QuestItem = keyof typeof QUEST_ITEMS;
export const isQuestItem = (picture: string): picture is QuestItem => picture in QUEST_ITEMS;

/** Hotbar tools a `use` step can ask for; every player carries them. */
export const QUEST_TOOLS = {
  axe: { item: AXE, glyph: "🪓" },
  stick: { item: STICK, glyph: "🏒" },
} as const satisfies Record<string, { item: ItemId; glyph: string }>;
export type QuestTool = keyof typeof QUEST_TOOLS;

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
  /** What is handed over (`take`), picked up (`collect`), or what each of a
   * `use` step's things is. */
  readonly item?: QuestItem;
  /** `collect`, and `use` at several places: where each thing is, each done once. */
  readonly things?: readonly PositionComponent[];
  /** `use` only: the hotbar tool that must be in hand. */
  readonly tool?: QuestTool;
  /** The prompt's one word, where the verb's own does not say it ("Water"). */
  readonly word?: string;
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
  /** The offer prompt's one word, where "Help" does not say it. */
  readonly word?: string;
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
  things?: PositionComponent[];
  tool?: QuestTool;
  word?: string;
  trail: PositionComponent[];
  line: string;
}
/** What a replica needs to mark, prompt and guide one quest. */
export interface QuestView {
  id: string;
  kind: QuestKind;
  offer: string;
  word?: string;
  picture: string;
  /** 0 while on offer, then the 1-based step being done; past the last when done. */
  progress: number;
  /** Which of the current step's things are done, one bit each from the first. */
  got?: number;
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
  /** The current step's things done so far, one bit each. */
  got?: number;
  /** The giver's chunk, which names the quest's plan in the generator. */
  cx: number;
  cy: number;
}

/** Reach for talking to a quest's people, calling the pet and using a place. */
export const QUEST_REACH = 40;
/** The pet is home once it is this close to its owner. */
export const QUEST_HOME_REACH = 56;
/** A thing to collect is picked up by walking this close to it. */
export const QUEST_PICKUP_REACH = 24;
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
    if (step.do === "take" || step.do === "collect") item = step.item;
    else if (step.do === "give" || step.do === "use") item = undefined;
  return item;
}

/** Whether the current step's thing at `index` is done. */
export const questGot = (quest: { got?: number | undefined }, index: number) =>
  (((quest.got ?? 0) >> index) & 1) === 1;

/** The nearest thing of a step that is still to do and within `reach` of a player on foot. */
export function questThingNear(
  player: Entity,
  things: readonly PositionComponent[],
  got: number | undefined,
  reach: number,
): number {
  if (player.parentId !== undefined) return -1;
  let found = -1;
  let best = reach;
  for (const [i, at] of things.entries()) {
    const distance = gap(player.position, at);
    if (questGot({ got }, i) || distance > best) continue;
    found = i;
    best = distance;
  }
  return found;
}

/** The picture of what the current step is about: the item wanted or carried,
 * or the pet. On offer and once done, the picture the quest is known by. */
export function questWants(quest: QuestView): string {
  const step = questStepNow(quest);
  if ((step?.do === "take" || step?.do === "collect") && step.item) return step.item;
  if (step?.do === "use" && step.tool && step.item) return step.item;
  if (step?.do === "give" || step?.do === "use")
    return questCarried(quest) ?? step.item ?? quest.picture;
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
  collect: "",
};

/** The current step's prompt at a place or one of its things: none out of
 * reach, a hint while the tool it needs is not in hand. */
function placeChoice(
  player: Entity,
  quest: QuestView,
  step: QuestStepView,
  inventory: Inventory | undefined,
): [QuestChoice, PositionComponent] | undefined {
  const thing = step.things && questThingNear(player, step.things, quest.got, QUEST_REACH);
  const at = step.things ? step.things[thing ?? -1] : questPlaceReach(player, step.at) && step.at;
  if (!at) return undefined;
  const tool = step.tool && QUEST_TOOLS[step.tool];
  if (tool && heldItem(inventory) !== tool.item)
    return [{ request: null, label: `${tool.glyph} Hold the ${step.tool}!` }, at];
  return [
    {
      request: { type: "farm-action", action: "quest-step", questId: quest.id },
      label: `${tool?.glyph ?? questGlyph(questWants(quest))}💛 ${step.word ?? WORDS[step.do]}`,
      ...(tool ? { use: true as const } : {}),
    },
    at,
  ];
}

/** One quest's prompts for a player, each with the place it belongs to. */
function choices(
  player: Entity,
  entities: readonly Entity[],
  quest: QuestView,
  inventory: Inventory | undefined,
): [QuestChoice, PositionComponent][] {
  const found: [QuestChoice, PositionComponent][] = [];
  const reached = (id: number | undefined) => {
    const actor = id === undefined ? undefined : byId(entities, id);
    return actor && canReachFarmTarget(player, actor, QUEST_REACH) ? actor : undefined;
  };
  const giver = reached(quest.giverId);
  const step = questStepNow(quest);
  if (step?.spot === "place") {
    const choice = step.do === "use" && placeChoice(player, quest, step, inventory);
    if (choice) found.push(choice);
  } else if (step && step.do !== "home") {
    const at = reached(step.actorId)?.position;
    if (at)
      found.push([
        {
          request: { type: "farm-action", action: "quest-step", questId: quest.id },
          label: `${questGlyph(questWants(quest))}💛 ${step.word ?? WORDS[step.do]}`,
        },
        at,
      ]);
  }
  if (giver && questOffered(quest))
    found.push([
      {
        request: { type: "farm-action", action: "quest-accept", questId: quest.id },
        label: `${questGlyph(quest.picture)}❓ ${quest.word ?? "Help"}`,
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
  inventory?: Inventory,
): QuestChoice | undefined {
  let best: QuestChoice | undefined;
  let score = Infinity;
  for (const quest of quests) {
    if (questDone(quest)) continue;
    for (const [choice, at] of choices(player, entities, quest, inventory)) {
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
