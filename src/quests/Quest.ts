import type { PositionComponent } from "../entities/Entity.js";
import type { ActorPlacement } from "../generation/Generator.js";
import type { FaunaSpecies } from "../wildlife/Fauna.js";
import type { QuestDeliveryPlan, QuestDeliveryView } from "./QuestDelivery.js";
import type { QuestBedUse } from "./QuestDumpBed.js";
import type { QuestGateCue, QuestGateRun } from "./QuestGates.js";
import type { QuestItem, QuestTool } from "./QuestItems.js";
import type { QuestPassenger, QuestPassengerView } from "./QuestPassengers.js";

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
 * - `call`: the quest's pets are called and then follow (a `!` over each).
 * - `spot`: find a perched animal within lantern reach.
 * - `give`: what is carried is handed to a person (a gold `?` over them).
 * - `use`: what is carried is used at a place (a gold `?` over it).
 * - `home`: the pets are walked home; this step finishes by itself.
 * - `escort`: the giver follows a lantern and stops at the marked place.
 * - `collect`: several things lying about are walked over; no button.
 * - `gather`: several `parts` in any order, each done its own way (see below).
 * - `deliver`: bring a driven vehicle or its load to a marked spot; no button.
 * - `board`: stop a vehicle beside each waiting passenger in any order.
 * - `gates`: cross marked lines in order while driving; no button.
 * - `match`: choose one of several pictured things by pressing beside it.
 *
 * A quest with no steps finishes when accepted.
 * Prompts, marks and the authority all read the steps, never the kind.
 */
export type QuestVerb =
  | "take"
  | "call"
  | "spot"
  | "give"
  | "use"
  | "home"
  | "escort"
  | "collect"
  | "gather"
  | "match"
  | "deliver"
  | "gates"
  | "board";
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
  | "light-park-lamps"
  | "fireflies"
  | "shooting-stars"
  | "midnight-campfire"
  | "walk-home"
  | "bedtime-fetch"
  | "owl-watch"
  | "midnight-snacks"
  | "firefly-pet"
  | "teddy-clinic"
  | "mail-round"
  | "suitcase"
  | "campfire"
  | "buried-treasure"
  | "lake-ball"
  | "right-flower"
  | "hens-out"
  | "sort-pallet"
  | "smoke"
  | "tow-home"
  | "fill-hole"
  | "one-lap"
  | "big-jump"
  | "school-bus";
export type QuestAction = "quest-accept" | "quest-step" | "quest-cancel";
/** Quest prompts travel as place actions, beside farm work and parcels. */
export type QuestRequest = { type: "farm-action"; action: QuestAction; questId: string };
/** A place prompt: a button when there is a request, otherwise only a hint. */
export interface QuestChoice {
  request: QuestRequest | null;
  label: string;
  status?: string;
  picture?: QuestPromptPicture;
  /** A contextual action from the driver’s seat takes the Interact button. */
  driver?: true;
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
  /** Optional ground position for a handoff or a single-place use result. */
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
  /** What a completed collect step puts in hand when it differs from its pickups. */
  readonly carried?: QuestItem;
  /** `collect`, and `use` at several places: where each thing is, each done once. */
  readonly things?: readonly PositionComponent[];
  /** Wildlife that visits completed use places, indexed like `things`. */
  readonly visitors?: readonly { readonly species: FaunaSpecies; readonly at: PositionComponent }[];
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
  /** Equipment to deliver, or the required driver’s seat for a single-place use. */
  readonly delivery?: QuestDeliveryPlan;
  readonly gateRun?: QuestGateRun;
  readonly passengers?: readonly QuestPassenger[];
  /** A driver use that loads or tips a dump bed at this fixture. */
  readonly bedUse?: QuestBedUse;
  /** `use`: the picture left at each completed place. When provided, `item`
   * shows there at the same size until done. `give`: the picture left
   * with the recipient. */
  readonly result?: QuestResult;
  /** For a multi-place use, one result per action in completion order. */
  readonly resultsInOrder?: readonly QuestResult[];
  /** Replaces the ordinary star pop for this step's completion. */
  readonly effect?: "sand" | "spray" | "starlight";
  /** The tracker and edge picture for a destination. */
  readonly destination?: QuestItem;
  /** The prompt's one word, where the verb's own does not say it ("Water"). */
  readonly word?: string;
  /** Walkable corner route to this step, for the trail marks; empty for none. */
  readonly trail: readonly PositionComponent[];
  /** One short line, shown and read aloud when this step begins. */
  readonly line: string;
  /** Omit for guidance in the default voice. "Person" is this step's named person. */
  readonly speaker?: "giver" | "person";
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
  /** An explicitly cleared spot in that yard for the pet to walk to. */
  readonly returnTo?: PositionComponent;
  /** The tree it is stuck in until the quest's `use` step is done. */
  readonly tree?: PositionComponent;
  /** A specific generated crown this animal waits on until the quest is finished. */
  readonly perch?: PositionComponent & { readonly featureId: string };
}

/** A generated animal called as part of a group and returned to its own yard. */
export interface QuestFollower extends QuestPet {
  readonly searchYard: NonNullable<QuestPet["yard"]>;
  readonly yard: NonNullable<QuestPet["yard"]>;
  readonly returnTo: PositionComponent;
}

/** Generator output: who offers a quest, what it is called and its steps. */
export interface QuestPlan {
  readonly id: string;
  readonly kind: QuestKind;
  /** Limits when a quest can be offered. Accepted quests can always continue. */
  readonly timeWindow?: "night";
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
  /** A clear Map landing beside the giver, in world pixels. */
  readonly mapArrival?: PositionComponent;
  /** Stationary bystanders who celebrate the result. */
  readonly witnesses?: readonly ActorPlacement[];
  /** What the giver hands over when the quest is accepted. */
  readonly handed?: QuestItem;
  /** Show items with their actors while waiting to be handed to a player. */
  readonly showHandoffs?: true;
  readonly steps: readonly QuestStepPlan[];
  readonly pet?: QuestPet;
  /** Several animals called in any order, then walked inside their yards. */
  readonly followers?: readonly QuestFollower[];
  /** Where a gathering ends and the friends who were brought stay. */
  readonly spread?: PositionComponent;
}

export interface QuestFeedback {
  /** The closing line, where the default thanks does not fit. */
  readonly thanks?: string;
  /** Soft notes for completed actions in place of stars and fanfare. */
  readonly quiet?: true;
}

/** The people a quest's steps and parts are asked of, besides its giver. */
export function questPeople(plan: Pick<QuestPlan, "steps" | "witnesses">): ActorPlacement[] {
  const people = new Map(plan.witnesses?.map((actor) => [actor.featureId, actor]));
  for (const step of plan.steps)
    for (const { spot } of [step, ...(step.parts ?? [])])
      if (spot.who === "person") people.set(spot.actor.featureId, spot.actor);
  return [...people.values()];
}

/** Where a step or part is planned to be done, including the ground below a perch. */
export const questSpotAt = (
  plan: Pick<QuestPlan, "giver" | "pet">,
  { spot }: Pick<QuestStepPlan, "spot">,
): PositionComponent =>
  spot.who === "person"
    ? spot.actor
    : spot.who === "place"
      ? spot.at
      : spot.who === "pet" && plan.pet
        ? (plan.pet.perch ?? plan.pet.home)
        : plan.giver;

/** Where the `n`th friend brought to a spread stays: east of the gathering. */
export const questSeat = (spread: PositionComponent, n: number): PositionComponent => ({
  wx: spread.wx + 38 + (n >> 1) * 16,
  wy: spread.wy + (n % 2 ? 14 : -4),
});

export interface QuestPartView {
  do: QuestPartVerb;
  at: PositionComponent;
  /** Its person while resident on authority. */
  actorId?: number;
  voice?: number;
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
  carried?: QuestStepPlan["carried"];
  things?: PositionComponent[];
  fixtureHeight?: number;
  thingTrails?: QuestStepPlan["thingTrails"];
  tool?: QuestTool;
  parts?: QuestPartView[];
  match?: QuestMatch;
  delivery?: QuestDeliveryView;
  gateRun?: QuestGateRun;
  passengers?: QuestPassengerView[];
  driverModel?: string;
  bedUse?: QuestBedUse;
  /** Half the width of a delivery step’s painted ground square. */
  square?: number;
  result?: QuestResult;
  resultsInOrder?: QuestStepPlan["resultsInOrder"];
  effect?: QuestStepPlan["effect"];
  destination?: QuestItem;
  word?: string;
  trail: PositionComponent[];
  line: string;
  voice?: number;
}
/** What a replica needs to mark, prompt and guide one quest. */
export interface QuestView {
  id: string;
  kind: QuestKind;
  timeWindow?: "night";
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
  /** Stable voice seeds derived from the speaking actors' feature ids. */
  giverVoice?: number;
  thanksVoice?: number;
  /** Runtime entity ids while the actors are resident on authority. */
  giverId?: number;
  escort?: { at: PositionComponent; waiting: boolean };
  witnessIds?: number[];
  /** Live origin of a completed effect. Progress alone restores the lasting result. */
  effectFrom?: PositionComponent;
  handed?: QuestItem;
  showHandoffs?: true;
  steps: QuestStepView[];
  pet?: { type: string; at: PositionComponent; id?: number; treed?: true };
  /** Serial of the owl's latest search or greeting call, local to this realm load. */
  owlHoot?: number;
  followers?: {
    at: PositionComponent;
    id?: number;
    called: boolean;
    home: boolean;
  }[];
  /** The player whose hands show what is carried. Any player can do any step. */
  holderId?: number;
  /** Latest try at a different option, while the step is active. Never saved. */
  matchMiss?: { option: number; revision: number };
  gateInFlight?: true;
  gateCue?: QuestGateCue;
}

/** Saved with the world. An absent quest is still on offer. */
export interface SavedQuest {
  progress: number;
  /** The current step's things done so far, one bit each. */
  got?: number;
  /** The current gather step's friends still walking along, one bit per part. */
  led?: number;
  thingOrder?: QuestView["thingOrder"];
  /** Indices into the plan's followers, in call order. */
  called?: readonly number[];
  /** Last known position of an escorted neighbour when their actor is out of view. */
  escortAt?: PositionComponent;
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
/** Visitors share the bowl's save and chunk lifetime. */
export const QUEST_VISITOR_TAG = "quest-visitor";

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
  gateRun?: QuestGateRun;
  passengers?: readonly unknown[];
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
    : (step.gateRun?.gates.length ?? step.passengers?.length ?? step.things?.length ?? 0);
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
    carried?: QuestItem | undefined;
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
    else if (step.do === "take" || step.do === "collect" || step.do === "match") {
      const item = step.do === "collect" ? (step.carried ?? step.item) : step.item;
      items = item ? [item] : [];
    } else if (step.do === "give" || step.do === "use") items = [];
  }
  return items;
}

/** Things a person is holding out, or keeps after a handoff. */
export function questActorItems(quest: QuestView) {
  const items = quest.steps.flatMap((step, i) =>
    step.do === "give" && step.result && !step.result.at && quest.progress > i + 1
      ? [{ actorId: step.actorId, ...step.result }]
      : [],
  );
  const now = questStepNow(quest);
  if (quest.showHandoffs && questOffered(quest) && quest.handed)
    items.push({ actorId: quest.giverId, item: quest.handed, size: 16 });
  if (quest.showHandoffs && now?.do === "take" && now.item)
    items.push({ actorId: now.actorId, item: now.item, size: 16 });
  if (quest.showHandoffs && now?.parts)
    for (const [i, part] of now.parts.entries())
      if (part.do === "take" && !questPartDone(now, quest.got, i))
        items.push({ actorId: part.actorId, item: part.item, size: 16 });
  return items;
}

/** What is in hand now: the last thing taken, until it is given or used. */
export const questCarried = (quest: Carrying): QuestItem | undefined => questHolding(quest).at(-1);

/** Where each bit of a step's `got` is done: its things, or its parts' things,
 * keepers and (for a friend) the quest's spread. */
export function questBitSpots(
  step: Pick<QuestStepView, "things" | "parts" | "gateRun" | "passengers">,
  spread?: PositionComponent,
): PositionComponent[] {
  if (!step.parts)
    return (
      step.gateRun?.gates.map(({ at }) => at) ??
      step.passengers?.map(({ at }) => at) ??
      step.things ??
      []
    );
  return step.parts.flatMap(
    (part) => part.things ?? [part.do === "bring" ? (spread ?? part.at) : part.at],
  );
}

/** The picture of what the current step is about: the item wanted or carried,
 * or the pet. On offer and once done, the picture the quest is known by. */
export function questWants(quest: QuestView): string {
  const step = questStepNow(quest);
  if (
    (step?.do === "take" ||
      step?.do === "collect" ||
      step?.do === "match" ||
      step?.do === "deliver") &&
    step.item
  )
    return step.item;
  if (step?.do === "use" && step.tool && step.item) return step.item;
  if (step?.do === "spot" || quest.kind === "firefly-pet") return quest.picture;
  if (quest.steps[quest.progress - 2]?.parts) {
    if (step?.do === "give") return quest.picture;
    if (step?.do === "use" && step.item) return step.item;
  }
  if (step?.do === "give" || step?.do === "use")
    return questCarried(quest) ?? step.item ?? quest.picture;
  return (step && quest.pet?.type) || quest.picture;
}
