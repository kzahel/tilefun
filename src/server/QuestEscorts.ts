import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { EntityManager } from "../entities/EntityManager.js";
import { type QuestStepPlan, questSpotAt } from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { PLAYER_LANTERN_REACH } from "../sky/Atmosphere.js";
import type { WildlifeEnvironment } from "../wildlife/WildlifeEnvironment.js";
import type { PlayerSession } from "./PlayerSession.js";
import { type EscortWalk, escortWalk } from "./QuestEscortWalk.js";
import { seatFriend } from "./QuestFriends.js";
import { questResident, type TrackedQuest } from "./RealmQuestView.js";

const HOME_REACH = 12;
const HOME_APPROACH = 48;
const WATCH_RANGE = 640;
const VIEW_MOVED = 12;

interface Escort {
  quest: TrackedQuest;
  step: QuestStepPlan;
  home: PositionComponent;
  walk: EscortWalk;
  actor?: Entity;
}

/** The neighbour's durable position belongs to the normal streamed actor record. */
export class QuestEscorts {
  private readonly byGiver = new Map<string, Escort>();
  private players: readonly Entity[] = [];

  constructor(private readonly host: { readonly entityManager: EntityManager }) {}

  clear(): void {
    this.byGiver.clear();
    this.players = [];
  }

  track(quest: TrackedQuest): void {
    const step = quest.plan.steps.find(({ do: verb }) => verb === "escort");
    if (!step) return;
    const home = questSpotAt(quest.plan, step);
    this.byGiver.set(quest.plan.giver.featureId, { quest, step, home, walk: {} });
  }

  owns(quest: TrackedQuest): boolean {
    const escort = this.byGiver.get(quest.plan.giver.featureId);
    return (
      !!escort &&
      (quest.progress > quest.plan.steps.length ||
        quest.plan.steps[quest.progress - 1] === escort.step)
    );
  }

  /** Called during ordinary AI, before collision integrates the actor's movement. */
  move(
    entity: Entity,
    dt: number,
    bodies: readonly Entity[],
    ground: WildlifeEnvironment,
  ): boolean {
    const escort = entity.proceduralId && this.byGiver.get(entity.proceduralId);
    if (!escort || escort.quest.plan.steps[escort.quest.progress - 1] !== escort.step) return false;
    const { home, walk } = escort;
    escort.actor = entity;
    const leader = closestWalker(entity, this.players);
    const destination =
      leader &&
      gap(leader.position, home) <= HOME_APPROACH &&
      gap(entity.position, home) <= HOME_APPROACH;
    escortWalk(entity, leader, destination ? home : undefined, dt, walk, bodies, ground);
    return true;
  }

  /** Update the replica and finish automatically once the neighbour reaches the door. */
  update(
    sessions: readonly PlayerSession[],
    refresh: boolean,
    finish: (quest: TrackedQuest, home: PositionComponent) => void,
  ): boolean {
    if (!this.byGiver.size) return false;
    this.players = sessions.filter((session) => !session.editorEnabled).map(({ player }) => player);
    let changed = false;
    for (const escort of this.byGiver.values())
      if (this.sync(escort, refresh, finish)) changed = true;
    return changed;
  }

  private sync(
    escort: Escort,
    refresh: boolean,
    finish: (quest: TrackedQuest, home: PositionComponent) => void,
  ): boolean {
    const { quest, step, home } = escort;
    if (quest.progress === 0) return false;
    const near =
      refresh &&
      this.players.some(
        ({ position }) =>
          gap(position, quest.escort?.at ?? quest.plan.giver) < WATCH_RANGE ||
          gap(position, home) < WATCH_RANGE,
      );
    const giver = this.resident(escort, near);
    const changed = giver !== quest.giver;
    quest.giver = giver;
    if (quest.progress > quest.plan.steps.length) {
      if (giver && near) seatFriend(giver, home, false);
      return changed;
    }
    if (quest.plan.steps[quest.progress - 1] !== step) return changed;
    if (giver && gap(giver.position, home) <= HOME_REACH) {
      seatFriend(giver, home, true);
      finish(quest, home);
      return true;
    }
    const at = giver?.position ?? quest.escort?.at ?? quest.plan.giver;
    const waiting = !giver || !closestWalker(giver, this.players);
    if (quest.escort?.waiting === waiting && gap(quest.escort.at, at) < VIEW_MOVED) return changed;
    quest.escort = { at: { wx: at.wx, wy: at.wy }, waiting };
    return true;
  }

  private resident(escort: Escort, near: boolean): Entity | undefined {
    const { actor, quest } = escort;
    delete escort.actor;
    const entities = this.host.entityManager;
    const cached = actor ?? quest.giver;
    if (cached && entities.byId.get(cached.id) === cached) return cached;
    return near ? questResident(entities, undefined, quest.plan.giver.featureId) : undefined;
  }
}

function closestWalker(neighbour: Entity, players: readonly Entity[]): Entity | undefined {
  let best: Entity | undefined;
  let reach = PLAYER_LANTERN_REACH;
  for (const player of players) {
    if (player.parentId !== undefined || Math.abs((player.wz ?? 0) - (neighbour.wz ?? 0)) >= 8)
      continue;
    const distance = gap(player.position, neighbour.position);
    if (distance > reach) continue;
    best = player;
    reach = distance;
  }
  return best;
}
