import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import { heldItem, type Inventory } from "../inventory/Inventory.js";
import { gap } from "../shared/gap.js";
import { PLAYER_LANTERN_REACH } from "../sky/Atmosphere.js";
import {
  type QuestChoice,
  type QuestPromptPicture,
  type QuestStepView,
  type QuestVerb,
  type QuestView,
  questDone,
  questOffered,
  questPartDone,
  questStepNow,
  questWants,
} from "./Quest.js";
import { questDriverAt, questHookPose } from "./QuestDelivery.js";
import { questBedAt, questBedDown } from "./QuestDumpBed.js";
import { isQuestItem, QUEST_ITEMS, QUEST_TOOLS } from "./QuestItems.js";
import { QUEST_REACH, questMatchNear, questPlaceReach, questThingNear } from "./QuestTargets.js";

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
  escort: "",
  take: "Take",
  call: "Come",
  spot: "Spot",
  give: "Give",
  use: "Use",
  home: "",
  collect: "",
  gather: "",
  deliver: "",
  gates: "",
  board: "",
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

type ChoiceAt = [QuestChoice, PositionComponent];
type Reach = (id: number | undefined) => PositionComponent | undefined;

function stepChoice(
  quest: QuestView,
  picture: string,
  word: string,
  at: PositionComponent,
): ChoiceAt {
  return [
    {
      request: { type: "farm-action", action: "quest-step", questId: quest.id },
      ...promptPicture(picture, "heart", word),
    },
    at,
  ];
}

function followerChoices(
  player: Entity,
  quest: QuestView,
  step: QuestStepView,
  reached: Reach,
): ChoiceAt[] {
  const followers = quest.followers ?? [];
  if (step.do === "call")
    return followers.flatMap((follower) => {
      const at = follower.called ? undefined : reached(follower.id);
      return at ? [stepChoice(quest, quest.picture, step.word ?? WORDS.call, at)] : [];
    });
  // Leave the gate's ordinary action available on the approach.
  if (questPlaceReach(player, step.at)) return [];
  const nearby = followers.find((follower) => !follower.home && reached(follower.id));
  return nearby
    ? [[{ request: null, ...promptPicture(quest.picture, "?", step.line) }, nearby.at]]
    : [];
}

function stepChoices(
  player: Entity,
  quest: QuestView,
  step: QuestStepView,
  inventory: Inventory | undefined,
  reached: Reach,
): ChoiceAt[] {
  if (step.do === "board") return [];
  if (step.do === "spot")
    return step.actorId !== undefined && questPlaceReach(player, step.at, PLAYER_LANTERN_REACH)
      ? [stepChoice(quest, questWants(quest), WORDS.spot, step.at)]
      : [];
  if (quest.followers && (step.do === "call" || step.do === "home"))
    return followerChoices(player, quest, step, reached);
  if (step.parts) return partChoices(quest, step, reached);
  if (step.do === "match" && step.match) {
    const option = step.match.options[questMatchNear(player, step.match)];
    return option ? [stepChoice(quest, option.item, step.word ?? WORDS.match, option.at)] : [];
  }
  if (step.spot === "place") {
    const choice = step.do === "use" && placeChoice(player, quest, step, inventory);
    return choice ? [choice] : [];
  }
  const at = step.do === "home" ? undefined : reached(step.actorId);
  return at ? [stepChoice(quest, questWants(quest), step.word ?? WORDS[step.do], at)] : [];
}

/** One quest's prompts for a player, each with the place it belongs to. */
function hookChoice(
  player: Entity,
  entities: readonly Entity[],
  quest: QuestView,
  step: QuestStepView,
): ChoiceAt[] {
  const { tow, load } = step.delivery ?? {};
  if (!tow || tow.coupled || load?.id === undefined) return [];
  const car = byId(entities, load.id);
  const truck = player.parentId === undefined ? undefined : byId(entities, player.parentId);
  if (!car || truck?.type !== `vehicle-v1:${tow.model}` || !questHookPose(truck, car)) return [];
  const [choice, at] = stepChoice(quest, quest.picture, "Hook", car.position);
  return [[{ ...choice, driver: true }, at]];
}

function choices(
  player: Entity,
  entities: readonly Entity[],
  quest: QuestView,
  inventory: Inventory | undefined,
): ChoiceAt[] {
  const reached: Reach = (id) => {
    const actor = id === undefined ? undefined : byId(entities, id);
    return actor && canReachFarmTarget(player, actor, QUEST_REACH) ? actor.position : undefined;
  };
  const giver = reached(quest.giverId);
  const step = questStepNow(quest);
  if (player.parentId !== undefined && step?.delivery?.tow)
    return hookChoice(player, entities, quest, step);
  if (step?.driverModel && player.parentId !== undefined) {
    const vehicle = questDriverAt(player, entities, step.at, step.driverModel);
    if (
      !vehicle ||
      (step.bedUse && (!questBedDown(vehicle) || !questBedAt(vehicle, step.at, step.bedUse)))
    )
      return [];
    const [choice, at] = stepChoice(quest, questWants(quest), step.word ?? WORDS.use, step.at);
    return [[{ ...choice, driver: true, status: step.line }, at]];
  }
  const found =
    step && !step.driverModel ? stepChoices(player, quest, step, inventory, reached) : [];
  if (giver && questOffered(quest))
    found.push([
      {
        request: { type: "farm-action", action: "quest-accept", questId: quest.id },
        ...promptPicture(quest.picture, "?", quest.word ?? "Help"),
        status: quest.offer,
      },
      giver,
    ]);
  else if (giver && step?.delivery?.recall)
    found.push(stepChoice(quest, step.delivery.vehiclePicture, "Recall", giver));
  // Beside the giver with nothing to hand in yet: a reminder of what to do.
  else if (giver && step && step.do !== "escort" && !found.some(([, at]) => at === giver))
    found.push([
      {
        request: null,
        ...(step.do === "spot" ||
        step.do === "match" ||
        step.do === "deliver" ||
        step.do === "board" ||
        step.gateRun ||
        step.driverModel ||
        quest.followers
          ? promptPicture(questWants(quest), "?", step.line)
          : {
              label: [step.do === "call" ? "🐾" : questGlyph(questWants(quest)), step.line]
                .filter(Boolean)
                .join(" "),
            }),
      },
      giver,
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
