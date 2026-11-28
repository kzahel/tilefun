import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { ActorPlacement } from "../generation/Generator.js";
import { heldItem, type Inventory } from "../inventory/Inventory.js";
import { gap } from "../shared/gap.js";
import {
  isQuestItem,
  QUEST_ITEMS,
  QUEST_TOOLS,
  type QuestItem,
  type QuestTool,
} from "./QuestItems.js";
import { QUEST_REACH, questMatchNear, questPlaceReach, questThingNear } from "./QuestTargets.js";

export {
  isQuestItem,
  QUEST_ITEMS,
  QUEST_TOOLS,
  type QuestItem,
  type QuestTool,
} from "./QuestItems.js";
export {
  QUEST_REACH,
  questGot,
  questMatchNear,
  questPlaceReach,
  questThingNear,
} from "./QuestTargets.js";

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
 * - `gather`: several `parts` in any order, each done its own way (see below).
 * - `match`: choose one of several pictured things by pressing beside it.
 *
 * A quest with no steps finishes when accepted.
 * Prompts, marks and the authority all read the steps, never the kind.
 */
export type QuestVerb = "take" | "call" | "give" | "use" | "home" | "collect" | "gather" | "match";
/** How one part of a `gather` step is done. */
export type QuestPartVerb = "take" | "collect" | "bring";
/** The formula a quest was planned from: a label for the Map, tests and tools. */
export type QuestKind =
  | "lost-pet"
  | "delivery"
  | "fetch"
  | "tree-rescue"
  | "greet"
  | "collect"
  | "tend"
  | "clear"
  | "picnic"
  | "plant-tree"
  | "light-lanterns"
  | "teddy-clinic"
  | "mail-round"
  | "suitcase"
  | "campfire"
  | "buried-treasure"
  | "lake-ball"
  | "right-flower";
export type QuestAction = "quest-accept" | "quest-step";
/** Quest prompts travel as place actions, beside farm work and parcels. */
export type QuestRequest = { type: "farm-action"; action: QuestAction; questId: string };
/** A place prompt: a button when there is a request, otherwise only a hint. */
export interface QuestChoice {
  request: QuestRequest | null;
  label: string;
  status?: string;
  picture?: QuestPromptPicture;
  /** The verb belongs to the tool in hand, so the prompt names the use button. */
  use?: true;
}

export interface QuestPromptPicture {
  item: QuestItem;
  mark: "?" | "heart";
}

/** The picture left permanently at a use place, on each thing, or with a recipient. */
export interface QuestResult {
  readonly item: QuestItem;
  /** Height of the picture in world pixels. */
  readonly size: number;
  /** For `give`, a ground position where the recipient keeps the item. */
  readonly at?: PositionComponent;
}

/** Whom or where a step is done: the giver, the quest's pet, another generated
 * person, or a place on the ground. */
export type QuestSpot =
  | { readonly who: "giver" }
  | { readonly who: "pet" }
  | { readonly who: "person"; readonly actor: ActorPlacement }
  | { readonly who: "place"; readonly at: PositionComponent };

/** One part of a `gather` step. */
export interface QuestPartPlan {
  readonly do: QuestPartVerb;
  /** `take`, `bring`: whom it is asked of. `collect`: the middle of its things. */
  readonly spot: QuestSpot;
  /** Its picture on the list: what is picked up or handed over, or the friend. */
  readonly item: QuestItem;
  /** `collect`: where each thing lies. */
  readonly things?: readonly PositionComponent[];
}

/** A match has one option whose picture equals the step's item. */
export interface QuestMatch {
  readonly options: readonly { readonly at: PositionComponent; readonly item: QuestItem }[];
  readonly retry: string;
}

export interface QuestStepPlan {
  readonly do: QuestVerb;
  readonly spot: QuestSpot;
  /** What is handed over (`take`), picked up (`collect` or `match`), or what a `use`
   * step's place or things look like before the result. */
  readonly item?: QuestItem;
  /** `collect`, and `use` at several places: where each thing is, each done once. */
  readonly things?: readonly PositionComponent[];
  /** A multi-place `use` at existing fixtures. Height in world pixels for the result. */
  readonly fixtureHeight?: number;
  /** Walkable approaches to each thing, indexed like `things`. */
  readonly thingTrails?: readonly (readonly (readonly PositionComponent[])[])[];
  /** `use` only: the hotbar tool that must be in hand. */
  readonly tool?: QuestTool;
  /** `gather`: what there is to do, in any order. */
  readonly parts?: readonly QuestPartPlan[];
  /** `match`: the pictured choices and the friendly line for a different pick. */
  readonly match?: QuestMatch;
  /** `use`: the picture left at each completed place. When provided, `item`
   * shows there at the same size until done. `give`: the picture left
   * with the recipient. */
  readonly result?: QuestResult;
  /** For a multi-place use, one result per action in completion order. */
  readonly resultsInOrder?: readonly QuestResult[];
  /** Replaces the ordinary star pop for this step's completed things. */
  readonly effect?: "sand";
  /** The tracker and edge picture for a `give` destination other than home. */
  readonly destination?: QuestItem;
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
  readonly feedback?: QuestFeedback;
  /** Gem reward. Omit for the usual five. */
  readonly rewardGems?: number;
  /** The offer prompt's one word, where "Help" does not say it. */
  readonly word?: string;
  /** The picture it is known by: its pet's entity type, or an item. */
  readonly picture: string;
  /** The stationary giver, a generated actor of its own. */
  readonly giver: ActorPlacement;
  /** What the giver hands over when the quest is accepted. */
  readonly handed?: QuestItem;
  /** Show items with their actors while waiting to be handed to a player. */
  readonly showHandoffs?: true;
  readonly steps: readonly QuestStepPlan[];
  readonly pet?: QuestPet;
  /** The middle of a blanket where the quest ends: what was gathered is laid
   * out on it, and friends who were brought stay beside it. */
  readonly spread?: PositionComponent;
}

export interface QuestFeedback {
  /** The closing line, where the default thanks does not fit. */
  readonly thanks?: string;
  /** Soft notes for completed actions in place of stars and fanfare. */
  readonly quiet?: true;
}

/** The people a quest's steps and parts are asked of, besides its giver. */
export function questPeople(plan: Pick<QuestPlan, "steps">): ActorPlacement[] {
  const people = new Map<string, ActorPlacement>();
  for (const step of plan.steps)
    for (const { spot } of [step, ...(step.parts ?? [])])
      if (spot.who === "person") people.set(spot.actor.featureId, spot.actor);
  return [...people.values()];
}

/** Where a step or part is planned to be done: a pet's is where it waits to be found. */
export const questSpotAt = (
  plan: Pick<QuestPlan, "giver" | "pet">,
  { spot }: Pick<QuestStepPlan, "spot">,
): PositionComponent =>
  spot.who === "person"
    ? spot.actor
    : spot.who === "place"
      ? spot.at
      : spot.who === "pet" && plan.pet
        ? plan.pet.home
        : plan.giver;

/** Where the `n`th friend brought to a spread stays: east of the blanket. */
export const questSeat = (spread: PositionComponent, n: number): PositionComponent => ({
  wx: spread.wx + 38 + (n >> 1) * 16,
  wy: spread.wy + (n % 2 ? 14 : -4),
});

export interface QuestPartView {
  do: QuestPartVerb;
  at: PositionComponent;
  /** Its person while resident on authority. */
  actorId?: number;
  item: QuestItem;
  things?: PositionComponent[];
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
  fixtureHeight?: number;
  thingTrails?: QuestStepPlan["thingTrails"];
  tool?: QuestTool;
  parts?: QuestPartView[];
  match?: QuestMatch;
  result?: QuestResult;
  resultsInOrder?: QuestStepPlan["resultsInOrder"];
  effect?: QuestStepPlan["effect"];
  destination?: QuestItem;
  word?: string;
  trail: PositionComponent[];
  line: string;
}
/** What a replica needs to mark, prompt and guide one quest. */
export interface QuestView {
  id: string;
  kind: QuestKind;
  offer: string;
  feedback?: QuestFeedback;
  word?: string;
  picture: string;
  /** 0 while on offer, then the 1-based step being done; past the last when done. */
  progress: number;
  /** Which of the current step's things are done, one bit each from the first.
   * A `gather` step's parts follow one another: a bit for each thing of a
   * `collect` part, one bit for any other part. */
  got?: number;
  /** For ordered results, the completed thing indices keyed by 1-based step. */
  thingOrder?: Readonly<Record<number, readonly number[]>>;
  /** `gather`: the parts whose friend is walking along now, one bit per part. */
  led?: number;
  spread?: PositionComponent;
  giver: PositionComponent;
  /** Runtime entity ids while the actors are resident on authority. */
  giverId?: number;
  handed?: QuestItem;
  showHandoffs?: true;
  steps: QuestStepView[];
  pet?: { type: string; at: PositionComponent; id?: number; treed?: true };
  /** The player whose hands show what is carried. Any player can do any step. */
  holderId?: number;
  /** Latest try at a different option, while the step is active. Never saved. */
  matchMiss?: { option: number; revision: number };
}

/** Saved with the world. An absent quest is still on offer. */
export interface SavedQuest {
  progress: number;
  /** The current step's things done so far, one bit each. */
  got?: number;
  thingOrder?: QuestView["thingOrder"];
  /** The giver's chunk, which names the quest's plan in the generator. */
  cx: number;
  cy: number;
}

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

/** The picture left at this thing once done, using the saved order where planned. */
export function questThingResult(
  quest: QuestView,
  step: QuestStepView,
  stepNumber: number,
  thing: number,
): QuestResult | undefined {
  const index = quest.thingOrder?.[stepNumber]?.indexOf(thing) ?? -1;
  return step.resultsInOrder?.[index] ?? step.result;
}

type Parted = {
  things?: readonly unknown[] | undefined;
  parts?: readonly { things?: readonly unknown[] | undefined }[] | undefined;
};
/** Each part's bits in `got`: its first, and how many. */
export function questPartBits(step: Parted): { from: number; count: number }[] {
  let from = 0;
  return (step.parts ?? []).map((part) => {
    const bits = { from, count: part.things?.length ?? 1 };
    from += bits.count;
    return bits;
  });
}
/** How many bits of `got` a step fills before it is done. */
export const questBitCount = (step: Parted) =>
  step.parts
    ? questPartBits(step).reduce((sum, { count }) => sum + count, 0)
    : (step.things?.length ?? 0);
/** Whether a `gather` step's part at `index` is done. */
export function questPartDone(step: Parted, got: number | undefined, index: number): boolean {
  const bits = questPartBits(step)[index];
  if (!bits) return false;
  const mask = ((1 << bits.count) - 1) << bits.from;
  return ((got ?? 0) & mask) === mask;
}

type Carrying = {
  progress: number;
  got?: number | undefined;
  handed?: QuestItem | undefined;
  steps: readonly {
    do: QuestVerb;
    item?: QuestItem | undefined;
    things?: readonly unknown[] | undefined;
    parts?:
      | readonly { do: QuestPartVerb; item: QuestItem; things?: readonly unknown[] | undefined }[]
      | undefined;
  }[];
};

/** Everything in hand now, oldest first: what was taken or picked up, until it
 * is given or used. A `gather` step fills the hands part by part. */
export function questHolding(quest: Carrying): QuestItem[] {
  if (questOffered(quest) || questDone(quest)) return [];
  let items: QuestItem[] = quest.handed ? [quest.handed] : [];
  for (const [i, step] of quest.steps.slice(0, quest.progress).entries()) {
    const now = i === quest.progress - 1;
    if (step.parts)
      items.push(
        ...step.parts
          .filter((part, n) => part.do !== "bring" && (!now || questPartDone(step, quest.got, n)))
          .map((part) => part.item),
      );
    else if (now) break;
    else if (step.do === "take" || step.do === "collect" || step.do === "match")
      items = step.item ? [step.item] : [];
    else if (step.do === "give" || step.do === "use") items = [];
  }
  return items;
}

/** What is in hand now: the last thing taken, until it is given or used. */
export const questCarried = (quest: Carrying): QuestItem | undefined => questHolding(quest).at(-1);

/** Where each bit of a step's `got` is done: its things, or its parts' things,
 * keepers and (for a friend) the quest's spread. */
export function questBitSpots(
  step: Pick<QuestStepView, "things" | "parts">,
  spread?: PositionComponent,
): PositionComponent[] {
  if (!step.parts) return step.things ?? [];
  return step.parts.flatMap(
    (part) => part.things ?? [part.do === "bring" ? (spread ?? part.at) : part.at],
  );
}

/** The picture of what the current step is about: the item wanted or carried,
 * or the pet. On offer and once done, the picture the quest is known by. */
export function questWants(quest: QuestView): string {
  const step = questStepNow(quest);
  if ((step?.do === "take" || step?.do === "collect" || step?.do === "match") && step.item)
    return step.item;
  if (step?.do === "use" && step.tool && step.item) return step.item;
  // What was gathered is handed in as the one thing the quest is known by.
  if (step?.do === "give" && quest.steps[quest.progress - 2]?.parts) return quest.picture;
  if (step?.do === "give" || step?.do === "use")
    return questCarried(quest) ?? step.item ?? quest.picture;
  return (step && quest.pet?.type) || quest.picture;
}

/** Pictures carry the meaning; each prompt has at most one short word. */
function questGlyph(picture: string): string {
  if (!isQuestItem(picture)) return picture.includes("-cat") ? "🐱" : "🐶";
  const item = QUEST_ITEMS[picture];
  return "glyph" in item ? item.glyph : "";
}

/** Canvas pictures can share the place button with its text and input hint. */
function promptPicture(
  item: string,
  mark: QuestPromptPicture["mark"],
  label: string,
): Pick<QuestChoice, "label" | "picture"> {
  if (isQuestItem(item) && !("glyph" in QUEST_ITEMS[item]))
    return { label, picture: { item, mark } };
  return { label: `${questGlyph(item)}${mark === "?" ? "❓" : "💛"} ${label}` };
}

/** The one word beside each step's pictures. A walk home has no button. */
const WORDS: Record<QuestVerb, string> = {
  take: "Take",
  call: "Come",
  give: "Give",
  use: "Use",
  home: "",
  collect: "",
  gather: "",
  match: "Pick",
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
  const picture = questWants(quest);
  const drawn = isQuestItem(picture) && !("glyph" in QUEST_ITEMS[picture]);
  if (tool && heldItem(inventory) !== tool.item)
    return [{ request: null, label: `${drawn ? "" : `${tool.glyph} `}Hold the ${step.tool}!` }, at];
  return [
    {
      request: { type: "farm-action", action: "quest-step", questId: quest.id },
      ...(tool && !drawn
        ? { label: `${tool.glyph}💛 ${step.word ?? WORDS[step.do]}` }
        : promptPicture(picture, "heart", step.word ?? WORDS[step.do])),
      ...(tool ? { use: true as const } : {}),
    },
    at,
  ];
}

/** A list's prompts: each part still to do that has somebody to ask within
 * reach (`where` they are): a keeper, or a friend not yet called. */
function partChoices(
  quest: QuestView,
  step: QuestStepView,
  where: (actorId: number | undefined) => PositionComponent | undefined,
): [QuestChoice, PositionComponent][] {
  return (step.parts ?? []).flatMap((part, i): [QuestChoice, PositionComponent][] => {
    const at = part.do === "collect" ? undefined : where(part.actorId);
    if (!at || questPartDone(step, quest.got, i) || ((quest.led ?? 0) >> i) & 1) return [];
    return [
      [
        {
          request: { type: "farm-action", action: "quest-step", questId: quest.id },
          ...promptPicture(part.item, "heart", part.do === "bring" ? "Come" : "Take"),
        },
        at,
      ],
    ];
  });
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
  if (step?.parts) found.push(...partChoices(quest, step, (id) => reached(id)?.position));
  else if (step?.do === "match" && step.match) {
    const option = step.match.options[questMatchNear(player, step.match)];
    if (option)
      found.push([
        {
          request: { type: "farm-action", action: "quest-step", questId: quest.id },
          ...promptPicture(option.item, "heart", step.word ?? WORDS.match),
        },
        option.at,
      ]);
  } else if (step?.spot === "place") {
    const choice = step.do === "use" && placeChoice(player, quest, step, inventory);
    if (choice) found.push(choice);
  } else if (step && step.do !== "home") {
    const at = reached(step.actorId)?.position;
    if (at)
      found.push([
        {
          request: { type: "farm-action", action: "quest-step", questId: quest.id },
          ...promptPicture(questWants(quest), "heart", step.word ?? WORDS[step.do]),
        },
        at,
      ]);
  }
  if (giver && questOffered(quest))
    found.push([
      {
        request: { type: "farm-action", action: "quest-accept", questId: quest.id },
        ...promptPicture(quest.picture, "?", quest.word ?? "Help"),
        status: quest.offer,
      },
      giver.position,
    ]);
  // Beside the giver with nothing to hand in yet: a reminder of what to do.
  else if (giver && step && !found.some(([, at]) => at === giver.position))
    found.push([
      {
        request: null,
        ...(step.do === "match"
          ? promptPicture(questWants(quest), "?", step.line)
          : {
              label: [step.do === "call" ? "🐾" : questGlyph(questWants(quest)), step.line]
                .filter(Boolean)
                .join(" "),
            }),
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
