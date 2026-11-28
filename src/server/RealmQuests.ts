import { CHUNK_SIZE_PX } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { EntityManager } from "../entities/EntityManager.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import { heldItem, type ItemId } from "../inventory/Inventory.js";
import {
  QUEST_HOME_REACH,
  QUEST_PICKUP_REACH,
  QUEST_REACH,
  QUEST_REWARD_GEMS,
  QUEST_TOOLS,
  type QuestAction,
  type QuestPlan,
  type QuestStepPlan,
  type QuestStepView,
  type QuestView,
  questCarried,
  questPlaceReach,
  questStepNow,
  questThingNear,
  type SavedQuest,
} from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { releasePet } from "../wildlife/PetLead.js";
import type { PlayerSession } from "./PlayerSession.js";

/** Actors are looked for while a player is this close to any part of a quest. */
const WATCH_RANGE = 2400;

/** A replica hears of the pet's place again once it has moved this far. */
const PET_MOVED = 24;
const GEM_SPEED = 70;
const GEM_OFFSET = 10;

const TOO_FAR = "Move closer to use this.";
const CHANGED = "This has already changed.";
const NO_TOOL = "Hold the right tool for this.";

/** Chunks around each player whose givers are known: past the range an offer
 * points itself out from (`OFFER_RANGE` in the markers). */
const DISCOVER_CHUNKS = 13;
/** Offers are looked for on every fourth update: about once a second. */
const DISCOVER_EVERY = 4;

/** What quests need of their realm; read on use, so a reloaded world is seen. */
interface QuestHost {
  readonly entityManager: EntityManager;
  readonly interior: unknown;
  /** The mod API: its spawns are seen by tags and overlaps. */
  readonly worldAPI: {
    entities: {
      spawn(
        type: string,
        wx: number,
        wy: number,
      ): { setVelocity(vx: number, vy: number): void } | null;
    };
  };
  readonly saveManager: { markMetaDirty(): void } | null;
}

interface Tracked {
  readonly plan: QuestPlan;
  progress: number;
  /** The current step's things done so far, one bit each. */
  got: number;
  giver?: Entity | undefined;
  /** Each step's person while resident; the giver, the pet and places are held apart. */
  people: (Entity | undefined)[];
  pet?: Entity | undefined;
  /** Where the pet waits, then its last position. */
  petAt: PositionComponent;
  /** The player who last took something in hand. */
  holderId?: number | undefined;
}

/** A quest pet's part now: walked home, waiting to be found, or stuck in a tree
 * (`down` once the ladder is up and it may climb down). */
export type QuestPetRole =
  | { part: "led" | "sought" }
  | { part: "treed"; tree: PositionComponent; down: boolean };

const spotAt = (plan: QuestPlan, step: QuestStepPlan): PositionComponent =>
  step.spot.who === "person"
    ? step.spot.actor
    : step.spot.who === "place"
      ? step.spot.at
      : step.spot.who === "pet" && plan.pet
        ? plan.pet.home
        : plan.giver;

/**
 * A realm's quests: plans come from the generator, progress is saved with the
 * world and shared by everyone in it. Replicas get every known quest whenever
 * `revision` changes.
 */
export class RealmQuests {
  revision = 0;
  private readonly quests = new Map<string, Tracked>();
  /** Stable identities of rescued pets that are still climbing down. */
  private readonly descending = new Set<string>();
  private updates = 0;

  /** `plansAt` reads the realm's current generator. */
  constructor(
    private readonly host: QuestHost,
    private readonly plansAt: (cx: number, cy: number) => readonly QuestPlan[],
  ) {}

  /** A newly loaded world: its quests in progress or finished, by their giver's chunk. */
  load(saved: Readonly<Record<string, SavedQuest>> | undefined): void {
    this.quests.clear();
    this.descending.clear();
    this.revision++;
    for (const [id, quest] of Object.entries(saved ?? {})) {
      if (!Number.isSafeInteger(quest.cx) || !Number.isSafeInteger(quest.cy)) continue;
      if (!Number.isSafeInteger(quest.progress) || quest.progress < 1) continue;
      const plan = this.plansAt(quest.cx, quest.cy).find((p) => p.id === id);
      if (!plan) continue;
      const got = Number.isSafeInteger(quest.got) && quest.progress <= plan.steps.length;
      this.track(plan, Math.min(quest.progress, plan.steps.length + 1), got ? (quest.got ?? 0) : 0);
    }
  }

  /** The world meta's share: quests that are no longer just on offer. */
  saved(): { quests?: Record<string, SavedQuest> } {
    const saved: Record<string, SavedQuest> = {};
    for (const { plan, progress, got } of this.quests.values())
      if (progress > 0)
        saved[plan.id] = {
          progress,
          ...(got ? { got } : {}),
          cx: Math.floor(plan.giver.wx / CHUNK_SIZE_PX),
          cy: Math.floor(plan.giver.wy / CHUNK_SIZE_PX),
        };
    return Object.keys(saved).length ? { quests: saved } : {};
  }

  views(): QuestView[] {
    return [...this.quests.values()].map((quest) => {
      const { plan, progress, got, giver, pet, petAt, holderId } = quest;
      const at = (p: PositionComponent) => ({ wx: p.wx, wy: p.wy });
      const treed = plan.pet?.tree && this.role(plan.pet.featureId, quest)?.part === "treed";
      return {
        id: plan.id,
        kind: plan.kind,
        offer: plan.offer,
        ...(plan.word ? { word: plan.word } : {}),
        picture: plan.picture,
        progress,
        ...(got ? { got } : {}),
        giver: at(plan.giver),
        ...(giver ? { giverId: giver.id } : {}),
        ...(plan.handed ? { handed: plan.handed } : {}),
        steps: plan.steps.map((step, i) => this.stepView(quest, step, i)),
        ...(plan.pet
          ? {
              pet: {
                type: plan.pet.type,
                at: at(petAt),
                ...(pet ? { id: pet.id } : {}),
                ...(treed ? { treed: true as const } : {}),
              },
            }
          : {}),
        ...(holderId === undefined ? {} : { holderId }),
      };
    });
  }

  private stepView(quest: Tracked, step: QuestStepPlan, index: number): QuestStepView {
    const { who } = step.spot;
    const actor = who === "giver" ? quest.giver : who === "pet" ? quest.pet : quest.people[index];
    const { wx, wy } = who === "pet" ? quest.petAt : spotAt(quest.plan, step);
    const view: QuestStepView = {
      do: step.do,
      spot: who,
      at: { wx, wy },
      trail: step.trail.map((p) => ({ wx: p.wx, wy: p.wy })),
      line: step.line,
    };
    if (actor) view.actorId = actor.id;
    if (step.item) view.item = step.item;
    if (step.things) view.things = step.things.map((p) => ({ wx: p.wx, wy: p.wy }));
    if (step.tool) view.tool = step.tool;
    if (step.word) view.word = step.word;
    return view;
  }

  /** A quest pet's part now, by the step its quest has reached. */
  petRole(animal: Entity): QuestPetRole | undefined {
    const id = animal.proceduralId;
    if (id === undefined) return undefined;
    for (const quest of this.quests.values()) {
      const role = this.role(id, quest);
      if (role) return role;
    }
    return undefined;
  }

  private role(id: string, quest: Tracked): QuestPetRole | undefined {
    const { plan, progress } = quest;
    if (plan.pet?.featureId !== id) return undefined;
    const tree = plan.pet.tree;
    // Up the tree until the step that gets it down has been done.
    const used = plan.steps.findIndex((step) => step.do === "use") + 1;
    if (tree && used > 0 && progress <= used) return { part: "treed", tree, down: false };
    if (tree && this.descending.has(id)) return { part: "treed", tree, down: true };
    const step = questStepNow(this.state(quest));
    if (step?.do === "home") return { part: "led" };
    if (step?.do === "call") return { part: "sought" };
    return undefined;
  }

  /** A rescued pet has reached the ground. */
  landed(animal: Entity): void {
    // Replicas hear that it is no longer up there.
    if (animal.proceduralId !== undefined && this.descending.delete(animal.proceduralId))
      this.revision++;
  }

  /** Offer quests near players, resolve resident actors and finish quests whose pet is home. */
  update(players: readonly Entity[]): void {
    if (this.host.interior) return;
    if (this.updates++ % DISCOVER_EVERY === 0)
      for (const { position } of players) this.discover(position);
    for (const quest of this.quests.values())
      if (quest.progress <= quest.plan.steps.length) this.follow(quest, players);
  }

  /** Quests whose giver stands in the chunks around a player become known. */
  private discover(position: PositionComponent): void {
    const cx = Math.floor(position.wx / CHUNK_SIZE_PX),
      cy = Math.floor(position.wy / CHUNK_SIZE_PX);
    for (let y = cy - DISCOVER_CHUNKS; y <= cy + DISCOVER_CHUNKS; y++)
      for (let x = cx - DISCOVER_CHUNKS; x <= cx + DISCOVER_CHUNKS; x++)
        for (const plan of this.plansAt(x, y)) if (!this.quests.has(plan.id)) this.track(plan);
  }

  private follow(quest: Tracked, players: readonly Entity[]): void {
    const { plan } = quest;
    const near = (at: PositionComponent) => players.some((p) => gap(p.position, at) < WATCH_RANGE);
    const watched =
      near(plan.giver) || near(quest.petAt) || plan.steps.some((step) => near(spotAt(plan, step)));
    const resident = (cached: Entity | undefined, featureId: string | undefined) =>
      watched && featureId !== undefined ? this.resident(cached, featureId) : undefined;
    const giver = resident(quest.giver, plan.giver.featureId);
    const pet = resident(quest.pet, plan.pet?.featureId);
    const people = plan.steps.map((step, i) =>
      step.spot.who === "person" ? resident(quest.people[i], step.spot.actor.featureId) : undefined,
    );
    if (
      giver !== quest.giver ||
      pet !== quest.pet ||
      people.some((person, i) => person !== quest.people[i])
    ) {
      quest.giver = giver;
      quest.pet = pet;
      quest.people = people;
      this.revision++;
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
    // Things to collect are picked up by whoever walks over them.
    if (step?.do === "collect" && step.things)
      for (const player of players) {
        const thing = questThingNear(player, step.things, quest.got, QUEST_PICKUP_REACH);
        if (thing < 0) continue;
        quest.holderId = player.id;
        if (this.got(quest, step, thing)) return;
      }
    // People wait in place; only a pet moves and comes home by itself.
    if (!pet) return;
    if (step?.do === "home" && gap(pet.position, plan.giver) <= QUEST_HOME_REACH) {
      this.complete(quest, pet);
      return;
    }
    if (gap(pet.position, quest.petAt) > PET_MOVED) {
      quest.petAt = { ...pet.position };
      // An offered quest does not show where the pet is.
      if (quest.progress > 0) this.revision++;
    }
  }

  private state(quest: Tracked) {
    const { plan } = quest;
    return { progress: quest.progress, steps: plan.steps, handed: plan.handed };
  }

  /** The authority rechecks the prompt's player, place, reach and progress. */
  perform(session: PlayerSession, action: QuestAction, questId: string): void {
    const quest = this.quests.get(questId);
    if (
      !quest ||
      session.editorEnabled ||
      session.debugPaused ||
      session.gameplaySession.mountId !== null
    )
      throw new Error(TOO_FAR);
    if (action === "quest-accept") this.accept(quest, session.player);
    else if (!this.doStep(quest, session.player, heldItem(session.gameplaySession.inventory)))
      return;
    this.advance(quest);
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
  private advance(quest: Tracked): void {
    quest.progress++;
    quest.got = 0;
    if (quest.progress > quest.plan.steps.length) {
      this.complete(quest);
      return;
    }
    if (!questCarried(this.state(quest))) quest.holderId = undefined;
    this.revision++;
    this.host.saveManager?.markMetaDirty();
  }

  /** One of a step's things is done; true once that was the last and the quest has moved on. */
  private got(quest: Tracked, step: QuestStepPlan, thing: number): boolean {
    quest.got |= 1 << thing;
    if (quest.got === (1 << (step.things?.length ?? 0)) - 1) {
      this.advance(quest);
      return true;
    }
    this.revision++;
    this.host.saveManager?.markMetaDirty();
    return false;
  }

  /** The resident actor of that identity, if the player is within reach of them. */
  private reached(player: Entity, cached: Entity | undefined, featureId: string | undefined) {
    const actor = featureId === undefined ? undefined : this.resident(cached, featureId);
    return actor && canReachFarmTarget(player, actor, QUEST_REACH) ? actor : undefined;
  }

  private accept(quest: Tracked, player: Entity): void {
    const giver = this.reached(player, quest.giver, quest.plan.giver.featureId);
    if (!giver) throw new Error(TOO_FAR);
    if (quest.progress !== 0) throw new Error(CHANGED);
    quest.giver = giver;
    if (quest.plan.handed) quest.holderId = player.id;
  }

  /** The current step, done where it belongs; false while a step with several
   * things has more to do. A walk home and things to collect have no button. */
  private doStep(quest: Tracked, player: Entity, held: ItemId | undefined): boolean {
    const { plan } = quest;
    const step = questStepNow(this.state(quest));
    if (!step || step.do === "home" || step.do === "collect") throw new Error(CHANGED);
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
    } else this.meet(quest, player, step, quest.progress - 1);
    if (step.do === "take") quest.holderId = player.id;
    // The ladder is up: the pet may come down.
    if (step.do === "use" && plan.pet?.tree) this.descending.add(plan.pet.featureId);
    return true;
  }

  /** The giver, pet or person a step is asked of, within reach and remembered. */
  private meet(quest: Tracked, player: Entity, { spot }: QuestStepPlan, index: number): void {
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
      const person = this.reached(player, quest.people[index], spot.actor.featureId);
      if (!person) throw new Error(TOO_FAR);
      quest.people[index] = person;
    }
  }

  private track(plan: QuestPlan, progress = 0, got = 0): void {
    const { wx, wy } = plan.pet?.home ?? plan.giver;
    this.quests.set(plan.id, { plan, progress, got, people: [], petAt: { wx, wy } });
    this.revision++;
  }

  private resident(cached: Entity | undefined, featureId: string): Entity | undefined {
    const { byId, entities } = this.host.entityManager;
    if (cached && byId.get(cached.id) === cached) return cached;
    for (const entity of entities) if (entity.proceduralId === featureId) return entity;
    return undefined;
  }

  /** `pet` is the one that has just been walked home, if that is how the quest ended. */
  private complete(quest: Tracked, pet?: Entity): void {
    const { plan } = quest;
    quest.progress = plan.steps.length + 1;
    quest.got = 0;
    quest.holderId = undefined;
    // The reward appears where the quest ends: beside the friend, or the giver.
    const last = plan.steps.at(-1)?.spot;
    const at: PositionComponent = last?.who === "person" ? last.actor : plan.giver;
    if (pet) {
      quest.petAt = { ...pet.position };
      // The pet now lives in its owner's front yard, beside them.
      const { yard } = plan.pet ?? {};
      if (yard)
        releasePet(
          pet,
          {
            wx: Math.min(yard.maxX - 12, Math.max(yard.minX + 12, plan.giver.wx + 20)),
            wy: Math.min(yard.maxY - 4, Math.max(yard.minY + 12, plan.giver.wy - 6)),
          },
          yard,
        );
      else releasePet(pet, pet.position);
    }
    // A fan of gems toward the street, where the ground is open.
    for (let i = 0; i < QUEST_REWARD_GEMS; i++) {
      const angle = Math.PI * (0.15 + (0.7 * i) / Math.max(1, QUEST_REWARD_GEMS - 1));
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      this.host.worldAPI.entities
        .spawn("gem", at.wx + dx * GEM_OFFSET, at.wy + 6 + dy * GEM_OFFSET)
        ?.setVelocity(dx * GEM_SPEED, dy * GEM_SPEED);
    }
    this.revision++;
    this.host.saveManager?.markMetaDirty();
  }
}
