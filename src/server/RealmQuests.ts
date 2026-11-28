import { CHUNK_SIZE_PX } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { EntityManager } from "../entities/EntityManager.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import {
  QUEST_HOME_REACH,
  QUEST_REACH,
  QUEST_REWARD_GEMS,
  type QuestAction,
  type QuestPlan,
  type QuestStage,
  type QuestView,
  questStep,
  type SavedQuest,
} from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { releasePet } from "../wildlife/PetLead.js";
import type { PlayerSession } from "./PlayerSession.js";

/** Actors are looked for while a player is this close to either end of a quest. */
const WATCH_RANGE = 2400;
/** The actor a quest leads to: the lost pet, the friend an item is for, or the keeper who has it. */
function target(plan: QuestPlan): { featureId: string; at: PositionComponent } {
  if (plan.kind === "lost-pet") return { featureId: plan.petFeatureId, at: plan.petHome };
  const actor = plan.kind === "delivery" ? plan.recipient : plan.keeper;
  return { featureId: actor.featureId, at: actor };
}

/** A replica hears of the pet's place again once it has moved this far. */
const PET_MOVED = 24;
const GEM_SPEED = 70;
const GEM_OFFSET = 10;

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
  stage: QuestStage;
  giver?: Entity | undefined;
  /** The pet, the friend or the keeper, and where it waits, then its last position. */
  target?: Entity | undefined;
  targetAt: PositionComponent;
}

/**
 * A realm's quests: plans come from the generator, progress is saved with the
 * world and shared by everyone in it. Replicas get every known quest whenever
 * `revision` changes.
 */
export class RealmQuests {
  revision = 0;
  private readonly quests = new Map<string, Tracked>();
  /** Stable identities of found pets that are following someone home. */
  private readonly led = new Set<string>();
  private updates = 0;

  /** `plansAt` reads the realm's current generator. */
  constructor(
    private readonly host: QuestHost,
    private readonly plansAt: (cx: number, cy: number) => readonly QuestPlan[],
  ) {}

  /** A newly loaded world: its quests in progress or finished, by their giver's chunk. */
  load(saved: Readonly<Record<string, SavedQuest>> | undefined): void {
    this.quests.clear();
    this.led.clear();
    this.revision++;
    for (const [id, quest] of Object.entries(saved ?? {})) {
      if (!Number.isSafeInteger(quest.cx) || !Number.isSafeInteger(quest.cy)) continue;
      if (!["search", "return", "done"].includes(quest.stage)) continue;
      const plan = this.plansAt(quest.cx, quest.cy).find((p) => p.id === id);
      if (plan) this.track(plan, quest.stage);
    }
  }

  /** The world meta's share: quests that are no longer just on offer. */
  saved(): { quests?: Record<string, SavedQuest> } {
    const saved: Record<string, SavedQuest> = {};
    for (const { plan, stage } of this.quests.values())
      if (stage !== "offer")
        saved[plan.id] = {
          stage,
          cx: Math.floor(plan.giver.wx / CHUNK_SIZE_PX),
          cy: Math.floor(plan.giver.wy / CHUNK_SIZE_PX),
        };
    return Object.keys(saved).length ? { quests: saved } : {};
  }

  views(): QuestView[] {
    return [...this.quests.values()].map(({ plan, stage, giver, target, targetAt }) => {
      const shared = {
        id: plan.id,
        stage,
        giver: { wx: plan.giver.wx, wy: plan.giver.wy },
        trail: plan.trail.map((p) => ({ ...p })),
        ...(giver ? { giverId: giver.id } : {}),
      };
      const at = { ...targetAt };
      const id = target?.id;
      if (plan.kind === "lost-pet")
        return {
          ...shared,
          kind: plan.kind,
          petType: plan.petType,
          pet: at,
          ...(id === undefined ? {} : { petId: id }),
        };
      if (plan.kind === "delivery")
        return {
          ...shared,
          kind: plan.kind,
          item: plan.item,
          recipient: at,
          ...(id === undefined ? {} : { recipientId: id }),
        };
      return {
        ...shared,
        kind: plan.kind,
        item: plan.item,
        keeper: at,
        ...(id === undefined ? {} : { keeperId: id }),
      };
    });
  }

  /** A quest pet's part now: `led` home by a player, or `sought` and waiting to be found. */
  role(animal: Entity): "led" | "sought" | undefined {
    const id = animal.proceduralId;
    if (id === undefined || this.quests.size === 0) return undefined;
    if (this.led.has(id)) return "led";
    for (const { plan, stage } of this.quests.values())
      if (stage === "search" && plan.kind === "lost-pet" && plan.petFeatureId === id)
        return "sought";
    return undefined;
  }

  /** Offer quests near players, resolve resident actors and finish quests whose pet is home. */
  update(players: readonly Entity[]): void {
    if (this.host.interior) return;
    if (this.updates++ % DISCOVER_EVERY === 0)
      for (const { position } of players) this.discover(position);
    for (const quest of this.quests.values())
      if (quest.stage !== "done") this.follow(quest, players);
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
    const watched = players.some(
      (p) =>
        gap(p.position, plan.giver) < WATCH_RANGE || gap(p.position, quest.targetAt) < WATCH_RANGE,
    );
    const giver = watched ? this.resident(quest.giver, plan.giver.featureId) : undefined;
    const pet = watched ? this.resident(quest.target, target(plan).featureId) : undefined;
    if (giver !== quest.giver || pet !== quest.target) {
      quest.giver = giver;
      quest.target = pet;
      this.revision++;
    }
    // People wait in place; only a pet moves and comes home by itself.
    if (!pet || plan.kind !== "lost-pet") return;
    if (quest.stage === "return" && gap(pet.position, plan.giver) <= QUEST_HOME_REACH) {
      this.complete(quest, pet);
      return;
    }
    if (gap(pet.position, quest.targetAt) > PET_MOVED) {
      quest.targetAt = { ...pet.position };
      // An offered quest does not show where the pet is.
      if (quest.stage !== "offer") this.revision++;
    }
  }

  /** The authority rechecks the prompt's player, target, reach and stage. */
  perform(session: PlayerSession, action: QuestAction, entityId: number): void {
    const player = session.player;
    if (session.editorEnabled || session.debugPaused || session.gameplaySession.mountId !== null)
      throw new Error("Move closer to use this.");
    const actor = this.host.entityManager.byId.get(entityId);
    // The quest whose step this is: asked of its giver, or of its pet, friend or keeper.
    const asked = (plan: QuestPlan) => {
      const step = questStep(plan.kind, action);
      const featureId = step?.of === "giver" ? plan.giver.featureId : target(plan).featureId;
      return step && actor?.proceduralId === featureId ? step : undefined;
    };
    const quest = [...this.quests.values()].find(({ plan }) => asked(plan));
    const step = quest && asked(quest.plan);
    if (!actor || !quest || !step || !canReachFarmTarget(player, actor, QUEST_REACH))
      throw new Error("Move closer to use this.");
    if (quest.stage !== step.from) throw new Error("This has already changed.");
    const { plan } = quest;
    if (step.of === "giver") quest.giver = actor;
    else {
      quest.target = actor;
      quest.targetAt = { ...actor.position };
    }
    if (step.to === "done") {
      this.complete(quest, actor);
      return;
    }
    // A found pet follows whoever is near; an item is simply carried.
    if (action === "quest-find" && plan.kind === "lost-pet") this.led.add(plan.petFeatureId);
    quest.stage = step.to;
    this.revision++;
    this.host.saveManager?.markMetaDirty();
  }

  private track(plan: QuestPlan, stage: QuestStage = "offer"): void {
    const { wx, wy } = target(plan).at;
    this.quests.set(plan.id, { plan, stage, targetAt: { wx, wy } });
    if (stage === "return" && plan.kind === "lost-pet") this.led.add(plan.petFeatureId);
    this.revision++;
  }

  private resident(cached: Entity | undefined, featureId: string): Entity | undefined {
    const { byId, entities } = this.host.entityManager;
    if (cached && byId.get(cached.id) === cached) return cached;
    for (const entity of entities) if (entity.proceduralId === featureId) return entity;
    return undefined;
  }

  /** `actor` is the pet that came home, or whoever was handed what they waited for. */
  private complete(quest: Tracked, actor: Entity): void {
    const { plan } = quest;
    quest.stage = "done";
    // The reward appears where the quest ends: beside the owner, the friend or the giver.
    const at: PositionComponent = plan.kind === "delivery" ? plan.recipient : plan.giver;
    if (plan.kind === "lost-pet") {
      quest.targetAt = { ...actor.position };
      this.led.delete(plan.petFeatureId);
      // The pet now lives in its owner's front yard, beside them.
      const { yard } = plan;
      releasePet(
        actor,
        {
          wx: Math.min(yard.maxX - 12, Math.max(yard.minX + 12, plan.giver.wx + 20)),
          wy: Math.min(yard.maxY - 4, Math.max(yard.minY + 12, plan.giver.wy - 6)),
        },
        yard,
      );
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
