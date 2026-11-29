import { CHUNK_SIZE_PX } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import { heldItem, type ItemId } from "../inventory/Inventory.js";
import {
  QUEST_HOME_REACH,
  QUEST_PICKUP_REACH,
  QUEST_REACH,
  QUEST_REWARD_GEMS,
  QUEST_TOOLS,
  type QuestAction,
  type QuestPartPlan,
  type QuestPlan,
  type QuestStepPlan,
  type QuestView,
  questBitCount,
  questCarried,
  questMatchNear,
  questPartBits,
  questPartDone,
  questPeople,
  questPlaceReach,
  questSeat,
  questSpotAt,
  questStepNow,
  questThingNear,
  type SavedQuest,
} from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { isNightTime, type SkyClockView } from "../sky/Sky.js";
import type { PetRole } from "../wildlife/PetLead.js";
import { releasePet } from "../wildlife/PetLead.js";
import type { PlayerSession } from "./PlayerSession.js";
import { QuestCritters } from "./QuestCritters.js";
import { type DeliveryHost, QuestDeliveries } from "./QuestDeliveries.js";
import { QuestEscorts } from "./QuestEscorts.js";
import { type FollowerHost, QuestFollowers } from "./QuestFollowers.js";
import {
  callFriend,
  friendWalk,
  keepFriends,
  resetQuestFriends,
  SEAT_RANGE,
  seatFriend,
} from "./QuestFriends.js";
import { crossQuestGates } from "./QuestGateDriving.js";
import { QuestOwls } from "./QuestOwls.js";
import { updatePassengerActors } from "./QuestPassengerActors.js";
import { isFireflyPet, settleQuestPet } from "./QuestPets.js";
import { type QuestRewardHost, rewardQuest } from "./QuestReward.js";
import { blocksQuestTow } from "./QuestTowing.js";
import {
  questAvailable,
  questPerson,
  questResident,
  questView,
  savedQuestPlans,
  saveQuestProgress,
  type TrackedQuest,
  trackQuest,
} from "./RealmQuestView.js";

/** Actors are looked for while a player is this close to any part of a quest. */
const WATCH_RANGE = 2400;

/** A replica hears of the pet's place again once it has moved this far. */
const PET_MOVED = 24;

const TOO_FAR = "Move closer to use this.";
const CHANGED = "This has already changed.";
const NO_TOOL = "Hold the right tool for this.";

/** Chunks around each player whose givers are known: past the range an offer
 * points itself out from (`OFFER_RANGE` in the markers). */
const DISCOVER_CHUNKS = 13;
/** Offers are looked for on every fourth update: about once a second. */
const DISCOVER_EVERY = 4;

/** What quests need of their realm; read on use, so a reloaded world is seen. */
type QuestHost = FollowerHost &
  DeliveryHost &
  QuestRewardHost & {
    readonly interior: unknown;
    readonly sky?: { readonly clock: SkyClockView | null };
    readonly saveManager: { markMetaDirty(): void } | null;
  };

/**
 * A realm's quests: plans come from the generator, progress is saved with the
 * world and shared by everyone in it. A new revision sends visible offers and
 * accepted quests, including completed ones.
 */
export class RealmQuests {
  revision = 0;
  readonly escorts: QuestEscorts;
  readonly owls: QuestOwls;
  readonly critters: QuestCritters;
  private readonly quests = new Map<string, TrackedQuest>();
  /** Stable identities of rescued pets that are still climbing down. */
  private readonly descending = new Set<string>();
  private readonly followers: QuestFollowers;
  private readonly deliveries: QuestDeliveries;
  private updates = 0;
  private wasNight = false;

  /** `plansAt` reads the realm's current generator. */
  constructor(
    private readonly host: QuestHost,
    private readonly plansAt: (cx: number, cy: number) => readonly QuestPlan[],
  ) {
    this.escorts = new QuestEscorts(host);
    this.owls = new QuestOwls(host, () => this.revision++);
    this.critters = new QuestCritters(host);
    this.followers = new QuestFollowers(host);
    this.deliveries = new QuestDeliveries(host);
  }

  load(saved: Readonly<Record<string, SavedQuest>> | undefined): void {
    this.quests.clear();
    this.descending.clear();
    this.followers.clear();
    this.escorts.clear();
    this.owls.clear();
    this.critters.clear();
    this.wasNight = isNightTime(this.host.sky?.clock?.time);
    this.revision++;
    for (const { plan, quest } of savedQuestPlans(saved, this.plansAt)) this.track(plan, quest);
  }

  /** The world meta's share: quests that are no longer just on offer. */
  saved(): { quests?: Record<string, SavedQuest> } {
    return saveQuestProgress(this.quests.values());
  }

  views(): QuestView[] {
    const night = isNightTime(this.host.sky?.clock?.time);
    return [...this.quests.values()]
      .filter((quest) => questAvailable(quest, night))
      .map((quest) => {
        const pet = quest.plan.pet;
        return questView(quest, !!pet?.tree && this.role(pet.featureId, quest)?.part === "treed");
      });
  }

  /** A quest pet's part now, by the step its quest has reached. */
  petRole(animal: Entity): PetRole | undefined {
    const id = animal.proceduralId;
    if (id === undefined) return undefined;
    const following = this.followers.role(animal);
    if (following) return following;
    if (!animal.fauna) return undefined;
    for (const quest of this.quests.values()) {
      const role = this.role(id, quest);
      if (role) return role;
    }
    return undefined;
  }

  blocksDriving(entity: Entity): boolean {
    return blocksQuestTow(entity, this.quests, this.plansAt);
  }

  protectsPet(animal: Entity): boolean {
    return isFireflyPet(animal) || this.followers.protects(animal) || this.owls.protects(animal);
  }

  private role(id: string, quest: TrackedQuest): PetRole | undefined {
    const { plan, progress } = quest;
    if (plan.pet?.featureId !== id) return undefined;
    const tree = plan.pet.tree;
    // Up the tree until the step that gets it down has been done.
    const used = plan.steps.findIndex((step) => step.do === "use") + 1;
    if (tree && used > 0 && progress <= used) return { part: "treed", tree, down: false };
    if (tree && this.descending.has(id)) return { part: "treed", tree, down: true };
    const step = questStepNow(this.state(quest));
    if (step?.do === "home") return { part: "led" };
    if (step?.do === "call" || (plan.kind === "firefly-pet" && progress === 0))
      return { part: "sought" };
    return undefined;
  }

  /** A rescued pet has reached the ground. */
  landed(animal: Entity): void {
    // Replicas hear that it is no longer up there.
    if (animal.proceduralId !== undefined && this.descending.delete(animal.proceduralId))
      this.revision++;
  }

  tick(sessions: readonly PlayerSession[], refresh: boolean): void {
    if (this.host.interior) return;
    const night = isNightTime(this.host.sky?.clock?.time);
    if (night !== this.wasNight) this.revision++;
    this.wasNight = night;
    if (refresh) this.update(sessions.map(({ player }) => player));
    if (this.escorts.update(sessions, refresh, (quest, home) => this.advance(quest, home))) {
      this.revision++;
      this.host.saveManager?.markMetaDirty();
    }
    crossQuestGates(this.host, sessions, this.quests.values(), {
      pass: (quest, step, index) => this.got(quest, step, index),
      changed: () => this.revision++,
    });
  }

  /** Offer quests near players, resolve resident actors and finish quests whose pet is home. */
  private update(players: readonly Entity[]): void {
    if (this.updates++ % DISCOVER_EVERY === 0)
      for (const { position } of players) this.discover(position);
    for (const quest of this.quests.values()) {
      this.critters.update(quest);
      if (this.escorts.owns(quest)) continue;
      const done = quest.progress > quest.plan.steps.length;
      if (
        !done ||
        quest.plan.kind === "firefly-pet" ||
        quest.followers.length ||
        quest.plan.steps.some((step) => step.do === "give" && step.result)
      )
        this.follow(quest, players);
      if (quest.progress > 1 && quest.plan.spread)
        keepFriends(this.host.entityManager, quest, players, WATCH_RANGE);
      const { changed, arrived, boarded } = this.deliveries.update(quest, players);
      if (changed) this.revision++;
      if (arrived) this.advance(quest, arrived);
      if (boarded !== undefined) this.got(quest, boarded.step, boarded.index);
      if (updatePassengerActors(this.host, quest, !!arrived)) this.revision++;
    }
  }

  /** Quests whose giver stands in the chunks around a player become known. */
  private discover(position: PositionComponent): void {
    const cx = Math.floor(position.wx / CHUNK_SIZE_PX),
      cy = Math.floor(position.wy / CHUNK_SIZE_PX);
    for (let y = cy - DISCOVER_CHUNKS; y <= cy + DISCOVER_CHUNKS; y++)
      for (let x = cx - DISCOVER_CHUNKS; x <= cx + DISCOVER_CHUNKS; x++)
        for (const plan of this.plansAt(x, y)) if (!this.quests.has(plan.id)) this.track(plan);
  }

  private follow(quest: TrackedQuest, players: readonly Entity[]): void {
    const { plan } = quest;
    const near = (at: PositionComponent) => players.some((p) => gap(p.position, at) < WATCH_RANGE);
    const watched =
      near(plan.giver) ||
      near(quest.petAt) ||
      quest.followers.some((follower) => near(follower.at)) ||
      plan.steps.some((step) =>
        [step, ...(step.parts ?? [])].some((s) => near(questSpotAt(plan, s))),
      );
    const resident = (cached: Entity | undefined, featureId: string | undefined) =>
      watched && featureId !== undefined
        ? questResident(this.host.entityManager, cached, featureId)
        : undefined;
    const giver = resident(quest.giver, plan.giver.featureId);
    const pet = resident(quest.pet, plan.pet?.featureId);
    const people = new Map<string, Entity>();
    for (const { featureId } of questPeople(plan)) {
      const person = resident(quest.people.get(featureId), featureId);
      if (person) people.set(featureId, person);
    }
    if (
      giver !== quest.giver ||
      pet !== quest.pet ||
      people.size !== quest.people.size ||
      [...people].some(([id, person]) => quest.people.get(id) !== person)
    ) {
      quest.giver = giver;
      quest.pet = pet;
      quest.people = people;
      this.revision++;
    }
    if (quest.followers.length) this.updateFollowers(quest, watched);
    if (quest.progress > plan.steps.length) {
      if (plan.kind === "firefly-pet") this.updatePetPosition(quest, pet);
      return;
    }
    // What is carried shows in the hands of someone who is here.
    if (quest.holderId !== undefined && !players.some((p) => p.id === quest.holderId)) {
      quest.holderId = undefined;
      this.revision++;
    }
    if (quest.holderId === undefined && players[0] && questCarried(this.state(quest))) {
      quest.holderId = players[0].id;
      this.revision++;
    }
    const step = questStepNow(this.state(quest));
    if (step?.parts && this.gather(quest, step, players)) return;
    if (step?.do === "collect" && this.pickUp(quest, step, step.things ?? [], 0, players)) return;
    // People wait in place; only a pet moves and comes home by itself.
    if (!pet) return;
    if (step?.do === "home" && gap(pet.position, plan.giver) <= QUEST_HOME_REACH) {
      this.complete(quest, pet);
      return;
    }
    this.updatePetPosition(quest, pet);
  }

  private updatePetPosition(quest: TrackedQuest, pet: Entity | undefined): void {
    if (pet && gap(pet.position, quest.petAt) > PET_MOVED) {
      quest.petAt = { ...pet.position };
      // An offered quest does not show where the pet is.
      if (quest.progress > 0) this.revision++;
    }
  }

  private updateFollowers(quest: TrackedQuest, watched: boolean): void {
    if (this.followers.update(quest, watched)) this.revision++;
    const step = questStepNow(this.state(quest));
    if (step?.do !== "home" || !this.followers.returnHome(quest)) return;
    if (quest.got === (1 << quest.followers.length) - 1)
      this.advance(quest, questSpotAt(quest.plan, step));
    else {
      this.revision++;
      this.host.saveManager?.markMetaDirty();
    }
  }

  /** A `gather` step's parts that go on by themselves: things walked over, and
   * a friend who has reached the spread. True once the quest has moved on. */
  private gather(quest: TrackedQuest, step: QuestStepPlan, players: readonly Entity[]): boolean {
    const bits = questPartBits(step);
    for (const [i, part] of (step.parts ?? []).entries()) {
      const from = bits[i]?.from ?? 0;
      if (questPartDone(step, quest.got, i)) this.seat(quest, step, i, players);
      else if (part.do === "collect") {
        if (this.pickUp(quest, step, part.things ?? [], from, players)) return true;
      } else if (part.do === "bring" && (quest.led >> i) & 1) {
        const { spread = quest.plan.giver } = quest.plan;
        const walk = friendWalk(questPerson(quest, part), players, spread);
        if (walk === "coming") continue;
        quest.led &= ~(1 << i);
        this.revision++;
        if (walk === "lost") {
          this.host.saveManager?.markMetaDirty();
          continue;
        }
        this.seat(quest, step, i);
        if (this.got(quest, step, from)) return true;
      }
    }
    return false;
  }

  /** Things lying about are picked up by whoever walks over them: `from` is
   * their first bit of `got`. True once the quest has moved on. */
  private pickUp(
    quest: TrackedQuest,
    step: QuestStepPlan,
    things: readonly PositionComponent[],
    from: number,
    players: readonly Entity[],
  ): boolean {
    for (const player of players) {
      const thing = questThingNear(player, things, quest.got >> from, QUEST_PICKUP_REACH);
      if (thing < 0) continue;
      quest.holderId = player.id;
      if (this.got(quest, step, from + thing)) return true;
    }
    return false;
  }

  /** A friend who was brought stays beside the spread (see `seatFriend`). One
   * who has just arrived walks there. One met away from it later is put there,
   * but only while one of `players` is close enough that the spread is loaded. */
  private seat(
    quest: TrackedQuest,
    step: QuestStepPlan,
    index: number,
    players?: readonly Entity[],
  ) {
    const part = step.parts?.[index];
    const friend = part?.do === "bring" ? questPerson(quest, part) : undefined;
    const { spread } = quest.plan;
    if (!friend || !spread) return;
    if (players && !players.some((p) => gap(p.position, spread) < SEAT_RANGE)) return;
    const brought = (step.parts ?? []).slice(0, index).filter((p) => p.do === "bring").length;
    seatFriend(friend, questSeat(spread, brought), !players);
  }

  private state(quest: TrackedQuest) {
    const { plan } = quest;
    return { progress: quest.progress, got: quest.got, steps: plan.steps, handed: plan.handed };
  }

  /** The authority rechecks the prompt's player, place, reach and progress. */
  perform(session: PlayerSession, action: QuestAction, questId: string): void {
    const quest = this.quests.get(questId);
    if (!quest || session.editorEnabled) throw new Error(TOO_FAR);
    const step = questStepNow(this.state(quest));
    if (action === "quest-cancel") {
      if (step) this.cancel(quest, step);
      return;
    }
    const driverUse =
      action === "quest-step" &&
      step?.delivery &&
      (step.do === "use" || step.delivery.subject.kind === "tow");
    if (session.debugPaused || (session.gameplaySession.mountId !== null && !driverUse))
      throw new Error(TOO_FAR);
    if (action === "quest-accept") this.accept(quest, session.player);
    else if (step?.delivery) {
      const atKeeper = !!this.reached(session.player, quest.giver, quest.plan.giver.featureId);
      if (!this.deliveries.perform(quest, step, session, atKeeper)) return;
    } else if (!this.doStep(quest, session.player, heldItem(session.gameplaySession.inventory)))
      return;
    this.advance(quest);
  }

  /** Return an unfinished quest to its offer. The same reset is seen by every seat. */
  private cancel(quest: TrackedQuest, step: QuestStepPlan): void {
    const { plan } = quest;
    if (plan.pet && step.do === "home") {
      const pet = questResident(this.host.entityManager, quest.pet, plan.pet.featureId);
      if (pet) {
        releasePet(pet, plan.pet.home);
        this.host.records?.changed(pet);
      }
    }
    this.followers.reset(quest);
    resetQuestFriends(this.host, quest, step);
    const reset = this.track(plan);
    reset.giver = quest.giver;
    if (quest.passengerActors) reset.passengerActors = quest.passengerActors;
    this.critters.update(reset);
    updatePassengerActors(this.host, reset, false);
    this.host.saveManager?.markMetaDirty();
  }

  /** The use button with a tool in hand: a quest's thing within reach that wants
   * that tool is done. False when there is none. */
  toolUsed(session: PlayerSession, item: ItemId): boolean {
    for (const quest of this.quests.values()) {
      const step = questStepNow(this.state(quest));
      if (!step?.tool || QUEST_TOOLS[step.tool].item !== item || !step.things) continue;
      if (questThingNear(session.player, step.things, quest.got, QUEST_REACH) < 0) continue;
      try {
        this.perform(session, "quest-step", quest.plan.id);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  /** On to the next step, or done. */
  private advance(quest: TrackedQuest, resultAt?: PositionComponent): void {
    quest.progress++;
    quest.got = 0;
    quest.led = 0;
    quest.matchMiss = undefined;
    if (quest.progress > quest.plan.steps.length) {
      this.complete(quest, undefined, resultAt);
      return;
    }
    if (!questCarried(this.state(quest))) quest.holderId = undefined;
    this.revision++;
    this.host.saveManager?.markMetaDirty();
  }

  /** One of a step's things is done; true once that was the last and the quest has moved on. */
  private got(quest: TrackedQuest, step: QuestStepPlan, thing: number): boolean {
    quest.got |= 1 << thing;
    if (step.visitors) this.critters.update(quest);
    if (step.resultsInOrder) {
      const stepNumber = quest.progress;
      quest.thingOrder = {
        ...quest.thingOrder,
        [stepNumber]: [...(quest.thingOrder?.[stepNumber] ?? []), thing],
      };
    }
    if (quest.got === (1 << questBitCount(step)) - 1) {
      this.advance(quest, step.result || step.resultsInOrder ? step.things?.[thing] : undefined);
      return true;
    }
    this.revision++;
    this.host.saveManager?.markMetaDirty();
    return false;
  }

  /** The resident actor of that identity, if the player is within reach of them. */
  private reached(player: Entity, cached: Entity | undefined, featureId: string | undefined) {
    const actor =
      featureId === undefined
        ? undefined
        : questResident(this.host.entityManager, cached, featureId);
    return actor && canReachFarmTarget(player, actor, QUEST_REACH) ? actor : undefined;
  }

  private accept(quest: TrackedQuest, player: Entity): void {
    if (quest.progress !== 0) throw new Error(CHANGED);
    if (!questAvailable(quest, isNightTime(this.host.sky?.clock?.time)))
      throw new Error("Come back at night.");
    const giver = this.reached(player, quest.giver, quest.plan.giver.featureId);
    if (!giver) throw new Error(TOO_FAR);
    quest.giver = giver;
    if (quest.plan.handed) quest.holderId = player.id;
  }

  /** The current step, done where it belongs; false while a step with several
   * things has more to do. A walk home and things to collect have no button. */
  private doStep(quest: TrackedQuest, player: Entity, held: ItemId | undefined): boolean {
    const { plan } = quest;
    const step = questStepNow(this.state(quest));
    if (!step || ["home", "escort", "collect", "deliver", "gates"].includes(step.do))
      throw new Error(CHANGED);
    if (step.do === "spot") {
      if (!this.owls.spot(quest, player)) throw new Error(TOO_FAR);
      return true;
    }
    if (step.do === "call" && quest.followers.length) {
      if (!this.followers.call(quest, player)) throw new Error(TOO_FAR);
      this.revision++;
      this.host.saveManager?.markMetaDirty();
      return quest.called.length === quest.followers.length;
    }
    if (step.do === "match") return this.match(quest, player, step);
    if (step.parts) {
      this.doPart(quest, player, step);
      return false;
    }
    if (step.things) {
      const thing = questThingNear(player, step.things, quest.got, QUEST_REACH);
      if (thing < 0) throw new Error(TOO_FAR);
      if (step.tool && QUEST_TOOLS[step.tool].item !== held) throw new Error(NO_TOOL);
      // The last thing moves the quest on by itself.
      this.got(quest, step, thing);
      return false;
    }
    if (step.spot.who === "place") {
      if (!questPlaceReach(player, step.spot.at)) throw new Error(TOO_FAR);
    } else this.meet(quest, player, step);
    if (step.do === "take") quest.holderId = player.id;
    // The ladder is up: the pet may come down.
    if (step.do === "use" && plan.pet?.tree) this.descending.add(plan.pet.featureId);
    return true;
  }

  private match(quest: TrackedQuest, player: Entity, step: QuestStepPlan): boolean {
    if (!step.match) throw new Error(CHANGED);
    const option = questMatchNear(player, step.match);
    const choice = step.match.options[option];
    if (!choice) throw new Error(TOO_FAR);
    if (choice.item !== step.item) {
      quest.matchMiss = { option, revision: ++this.revision };
      return false;
    }
    quest.holderId = player.id;
    return true;
  }

  /** The giver, pet or person a step is asked of, within reach and remembered. */
  private meet(quest: TrackedQuest, player: Entity, { spot }: QuestStepPlan): void {
    const { plan } = quest;
    if (spot.who === "giver") {
      const giver = this.reached(player, quest.giver, plan.giver.featureId);
      if (!giver) throw new Error(TOO_FAR);
      quest.giver = giver;
    } else if (spot.who === "pet") {
      const pet = this.reached(player, quest.pet, plan.pet?.featureId);
      if (!pet) throw new Error(TOO_FAR);
      quest.pet = pet;
      quest.petAt = { ...pet.position };
    } else if (spot.who === "person") {
      const { featureId } = spot.actor;
      const person = this.reached(player, quest.people.get(featureId), featureId);
      if (!person) throw new Error(TOO_FAR);
      quest.people.set(featureId, person);
    }
  }

  /** The nearest part of a `gather` step that has somebody to ask and is still
   * to do: a keeper hands their thing over, a friend starts to walk along. */
  private doPart(quest: TrackedQuest, player: Entity, step: QuestStepPlan): void {
    const bits = questPartBits(step);
    let best: { part: QuestPartPlan; index: number; person: Entity; distance: number } | undefined;
    for (const [index, part] of (step.parts ?? []).entries()) {
      if (part.spot.who !== "person" || part.do === "collect") continue;
      if (questPartDone(step, quest.got, index) || (quest.led >> index) & 1) continue;
      const { featureId } = part.spot.actor;
      const person = this.reached(player, quest.people.get(featureId), featureId);
      const distance = person ? gap(player.position, person.position) : Infinity;
      if (person && !(best && best.distance <= distance)) best = { part, index, person, distance };
    }
    if (!best) throw new Error(TOO_FAR);
    const { part, index, person } = best;
    if (part.spot.who === "person") quest.people.set(part.spot.actor.featureId, person);
    if (part.do === "take") {
      quest.holderId = player.id;
      this.got(quest, step, bits[index]?.from ?? 0);
      return;
    }
    if (!callFriend(person)) throw new Error(CHANGED);
    quest.led |= 1 << index;
    this.revision++;
    this.host.saveManager?.markMetaDirty();
  }

  private track(plan: QuestPlan, saved?: SavedQuest): TrackedQuest {
    const quest = trackQuest(plan, saved);
    this.quests.set(plan.id, quest);
    this.followers.track(quest);
    this.escorts.track(quest);
    this.owls.track(quest);
    this.revision++;
    return quest;
  }

  /** `pet` is the one that has just been walked home, if that is how the quest ended. */
  private complete(quest: TrackedQuest, pet?: Entity, resultAt?: PositionComponent): void {
    const { plan } = quest;
    quest.progress = plan.steps.length + 1;
    quest.got = 0;
    quest.holderId = undefined;
    this.owls.release(quest);
    // At the new world picture, beside the friend, or beside the giver.
    const last = plan.steps.at(-1);
    const at =
      resultAt ??
      (last && (last.result || last.spot.who === "person") ? questSpotAt(plan, last) : plan.giver);
    if (pet) {
      quest.petAt = { ...pet.position };
      settleQuestPet(plan, pet);
    }
    rewardQuest(this.host, at, plan.rewardGems ?? QUEST_REWARD_GEMS);
    this.revision++;
    this.host.saveManager?.markMetaDirty();
  }
}
