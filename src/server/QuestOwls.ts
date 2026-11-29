import type { Entity } from "../entities/Entity.js";
import type { EntityManager } from "../entities/EntityManager.js";
import { questPlaceReach } from "../quests/Quest.js";
import { PLAYER_LANTERN_REACH } from "../sky/Atmosphere.js";
import { restorePredatorPose } from "../wildlife/PredatorPose.js";
import { holdCrown } from "../wildlife/TreeClimbing.js";
import type { WildlifeEnvironment } from "../wildlife/WildlifeEnvironment.js";
import { questResident, type TrackedQuest } from "./RealmQuestView.js";

const FIRST_HOOT = 1;
const HOOT_INTERVAL = 6;

/** The quest owns its owl until the birdwatcher hears the report. */
export class QuestOwls {
  private readonly byOwl = new Map<string, { quest: TrackedQuest; nextHoot: number }>();

  constructor(
    private readonly host: { readonly entityManager: EntityManager },
    private readonly changed: () => void,
  ) {}

  clear(): void {
    this.byOwl.clear();
  }

  track(quest: TrackedQuest): void {
    const { pet, steps } = quest.plan;
    if (pet?.perch && quest.progress <= steps.length)
      this.byOwl.set(pet.featureId, { quest, nextHoot: FIRST_HOOT });
  }

  protects(animal: Entity): boolean {
    return animal.proceduralId !== undefined && this.byOwl.has(animal.proceduralId);
  }

  move(owl: Entity, dt: number, ground: WildlifeEnvironment): boolean {
    if (owl.proceduralId === undefined) return false;
    const entry = this.byOwl.get(owl.proceduralId);
    const perch = entry?.quest.plan.pet?.perch;
    const brain = owl.predator;
    if (!entry || !perch || !brain) return false;
    const { quest } = entry;
    const crown = ground.climbTrees?.(perch, 48).find(({ id }) => id === perch.featureId);
    if (crown) holdCrown(owl, crown);
    else if (owl.motionIntent) {
      // Gravity takes over if the tree was removed.
      owl.motionIntent.vx = owl.motionIntent.vy = 0;
      delete owl.motionIntent.altitude;
    }
    const state = crown ? "perch" : "rest";
    if (brain.state !== state || brain.flight || brain.alarmFrom) {
      brain.state = state;
      brain.timer = 0;
      brain.elapsed = 0;
      delete brain.flight;
      delete brain.alarmFrom;
      delete brain.aim;
      delete brain.targetId;
      delete brain.huntElapsed;
      restorePredatorPose(owl);
    }
    if (quest.plan.steps[quest.progress - 1]?.do === "spot") {
      entry.nextHoot -= dt;
      if (entry.nextHoot <= 0) {
        entry.nextHoot += HOOT_INTERVAL;
        hoot(quest);
        this.changed();
      }
    }
    return true;
  }

  spot(quest: TrackedQuest, player: Entity): boolean {
    const owl = this.resident(quest);
    if (!owl || !questPlaceReach(player, owl.position, PLAYER_LANTERN_REACH)) return false;
    quest.pet = owl;
    quest.petAt = { ...owl.position };
    hoot(quest);
    return true;
  }

  release(quest: TrackedQuest): void {
    const id = quest.plan.pet?.featureId;
    if (id === undefined || !this.byOwl.delete(id)) return;
    const owl = this.resident(quest);
    if (owl?.motionIntent) delete owl.motionIntent.altitude;
  }

  private resident(quest: TrackedQuest): Entity | undefined {
    const id = quest.plan.pet?.featureId;
    return id === undefined ? undefined : questResident(this.host.entityManager, quest.pet, id);
  }
}

function hoot(quest: TrackedQuest): void {
  quest.owlHoot = (quest.owlHoot ?? 0) + 1;
}
