import type { Entity } from "../entities/Entity.js";
import { ENTITY_FACTORIES } from "../entities/EntityFactories.js";
import type { EntityManager } from "../entities/EntityManager.js";
import { canReachFarmTarget } from "../farming/FarmInteraction.js";
import type { RealmRecords } from "../persistence/RealmRecords.js";
import { teleportBody } from "../physics/PhysicalEdits.js";
import { getSurfaceZ } from "../physics/surfaceHeight.js";
import { QUEST_REACH, type QuestFollower } from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { type PetRole, releasePet } from "../wildlife/PetLead.js";
import type { TrackedQuest } from "./RealmQuestView.js";

export interface FollowerHost {
  readonly entityManager: EntityManager;
  readonly world: { getHeightAt(x: number, y: number): number };
  readonly records: Pick<RealmRecords, "changed" | "features"> | null;
}

const PET_MOVED = 24;
const YARD_MARGIN = 8;
const replacementId = (pet: QuestFollower) => `${pet.featureId}:quest-replacement`;
const active = (quest: TrackedQuest) => quest.progress <= quest.plan.steps.length;

/** The fauna of a grouped Call / Home quest. RealmQuests owns progress and saves. */
export class QuestFollowers {
  private readonly byFeature = new Map<string, { quest: TrackedQuest; index: number }>();

  constructor(private readonly host: FollowerHost) {}

  clear(): void {
    this.byFeature.clear();
  }

  track(quest: TrackedQuest): void {
    for (const [index, { plan }] of quest.followers.entries()) {
      this.byFeature.set(plan.featureId, { quest, index });
      this.byFeature.set(replacementId(plan), { quest, index });
    }
  }

  reset(quest: TrackedQuest): void {
    for (const index of quest.called) {
      const follower = quest.followers[index];
      if (!follower) continue;
      const { plan, actor: cached } = follower;
      const actor = this.resolve(plan, cached, false, false);
      if (!actor) continue;
      releasePet(actor, plan.home, plan.searchYard, actor.fauna?.groupId);
      this.host.records?.changed(actor);
    }
  }

  protects(animal: Entity): boolean {
    const member = this.byFeature.get(animal.proceduralId ?? "");
    return !!member && active(member.quest);
  }

  role(animal: Entity): PetRole | undefined {
    const member = this.byFeature.get(animal.proceduralId ?? "");
    if (!member) return undefined;
    const { quest, index } = member;
    if (!active(quest) || quest.got & (1 << index)) return undefined;
    const order = quest.called.indexOf(index);
    if (order < 0) return { part: "sought" };
    const ahead = quest.called
      .slice(0, order)
      .reverse()
      .flatMap((i) => {
        const actor = quest.followers[i]?.actor;
        return actor && !(quest.got & (1 << i)) ? [actor] : [];
      });
    return { part: "led", ahead };
  }

  /** An uncalled original keeps its generated identity, random state and group. */
  update(quest: TrackedQuest, watched: boolean): boolean {
    const running = active(quest);
    let changed = false;
    for (const [i, follower] of quest.followers.entries()) {
      const { plan } = follower;
      const home = !!(quest.got & (1 << i));
      const actor = watched ? this.resolve(plan, follower.actor, running, home) : undefined;
      if (
        actor?.fauna &&
        running &&
        !quest.called.includes(i) &&
        gap(actor.fauna.home, plan.home) > 1
      )
        this.letOut(actor, plan);
      if (actor === follower.actor && (!actor || gap(actor.position, follower.at) <= PET_MOVED))
        continue;
      follower.actor = actor;
      if (actor) follower.at = { ...actor.position };
      changed = true;
    }
    return changed;
  }

  call(quest: TrackedQuest, player: Entity): boolean {
    let next = -1;
    let nearest = Infinity;
    for (const [i, { actor }] of quest.followers.entries()) {
      if (
        quest.called.includes(i) ||
        !actor ||
        !this.resident(actor) ||
        !canReachFarmTarget(player, actor, QUEST_REACH)
      )
        continue;
      const distance = gap(actor.position, player.position);
      if (distance >= nearest) continue;
      nearest = distance;
      next = i;
    }
    if (next < 0) return false;
    quest.called.push(next);
    return true;
  }

  returnHome(quest: TrackedQuest): boolean {
    const before = quest.got;
    for (const [i, follower] of quest.followers.entries()) {
      const { actor, plan } = follower;
      if (!actor || quest.got & (1 << i)) continue;
      const { wx, wy } = actor.position;
      const { minX, minY, maxX, maxY } = plan.yard;
      if (
        wx < minX + YARD_MARGIN ||
        wx > maxX - YARD_MARGIN ||
        wy < minY + YARD_MARGIN ||
        wy > maxY - YARD_MARGIN
      )
        continue;
      follower.at = { wx, wy };
      releasePet(actor, plan.returnTo, plan.yard, actor.fauna?.groupId);
      quest.got |= 1 << i;
    }
    return quest.got !== before;
  }

  private resident(actor: Entity): boolean {
    return this.host.entityManager.byId.get(actor.id) === actor;
  }

  private letOut(actor: Entity, pet: QuestFollower): void {
    const { wx, wy } = pet.home;
    teleportBody(actor, {
      wx,
      wy,
      wz: getSurfaceZ(wx, wy, (x, y) => this.host.world.getHeightAt(x, y)),
    });
    this.host.entityManager.spatialHash.update(actor);
    releasePet(actor, pet.home, pet.searchYard, actor.fauna?.groupId);
    if (actor.fauna) delete actor.fauna.lured;
  }

  /** An older or edited world may have a tombstone for a pen bird. An
   * independent replacement uses the same origin chunk for durable lookup. */
  private resolve(
    pet: QuestFollower,
    cached: Entity | undefined,
    running: boolean,
    home: boolean,
  ): Entity | undefined {
    if (cached && this.resident(cached)) return cached;
    const { entities } = this.host.entityManager;
    const original = entities.find((actor) => actor.proceduralId === pet.featureId);
    if (original) return original;
    const features = this.host.records?.features;
    if (!features?.get(pet.featureId)?.deleted) return undefined;
    const id = replacementId(pet);
    const replacement = entities.find((actor) => actor.proceduralId === id);
    if (replacement || !running || features.get(id)?.deleted === false) return replacement;
    const { wx, wy } = pet.returnTo;
    const actor = ENTITY_FACTORIES[pet.type]?.(wx, wy);
    if (!actor) return undefined;
    actor.proceduralId = id;
    actor.persistentId = id;
    this.host.entityManager.spawn(actor);
    if (home) releasePet(actor, pet.returnTo, pet.yard);
    else this.letOut(actor, pet);
    return actor;
  }
}
