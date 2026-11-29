import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { EntityManager } from "../entities/EntityManager.js";
import { setBodyPose, teleportBody } from "../physics/PhysicalEdits.js";
import { getSurfaceZ } from "../physics/surfaceHeight.js";
import { type QuestStepPlan, questPartDone, questSeat } from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import type { DeliveryHost } from "./QuestDeliveries.js";
import { questPerson, questResident, type TrackedQuest } from "./RealmQuestView.js";

/** A friend who has been called keeps this close behind, a little faster than
 * a walking player, and goes home if they are left this far behind. They have
 * arrived this close to the spread: behind whoever stands at its edge. */
const FRIEND = { gap: 26, leash: 320, speed: 76, arrive: 84 } as const;

/** A brought friend found away from their place is put back while a player is
 * this close to the spread: its chunk is then sure to be loaded. */
export const SEAT_RANGE = 640;

/** A waiting person starts to walk along with whoever is nearest; false for a body that cannot. */
export function callFriend(person: Entity): boolean {
  const ai = person.wanderAI;
  if (!ai) return false;
  ai.following = true;
  ai.followDistance = FRIEND.gap;
  ai.followLeash = FRIEND.leash;
  ai.chaseSpeed = FRIEND.speed;
  return true;
}

/**
 * How a called friend is getting on: still `coming`, `arrived` beside the
 * spread, or `lost` (left too far behind, or gone), in which case they stop
 * following and their own route takes them home to be called again.
 */
export function friendWalk(
  friend: Entity | undefined,
  players: readonly Entity[],
  spread: PositionComponent,
): "coming" | "arrived" | "lost" {
  const near = friend && players.some((p) => gap(p.position, friend.position) <= FRIEND.leash);
  if (!friend?.wanderAI?.following || !near) {
    if (friend?.wanderAI) friend.wanderAI.following = false;
    return "lost";
  }
  return gap(friend.position, spread) <= FRIEND.arrive ? "arrived" : "coming";
}

/** A friend who was brought stays `at` their place beside the spread. One who
 * has just `arrived` walks the last steps; one met anywhere else later (their
 * part of town was loaded again) is put there. */
export function seatFriend(friend: Entity, at: PositionComponent, arrived: boolean): void {
  const point = friend.routeAI?.points[0];
  if (point?.wx === at.wx && point.wy === at.wy) return;
  if (friend.wanderAI) friend.wanderAI.following = false;
  if (!arrived) setBodyPose(friend, at);
  friend.routeAI = {
    points: [{ ...at, waitSeconds: 30 }],
    index: 0,
    pause: 0,
    blocked: 0,
    last: { ...friend.position },
  };
}

/** Put the people who started walking or arrived back at their quest stops. */
export function resetQuestFriends(
  { entityManager, records, world }: Pick<DeliveryHost, "entityManager" | "records" | "world">,
  quest: TrackedQuest,
  step: QuestStepPlan,
): void {
  const { plan } = quest;
  const returnPerson = (cached: Entity | undefined, at: typeof plan.giver) => {
    const actor = questResident(entityManager, cached, at.featureId);
    if (!actor) return;
    if (actor.wanderAI) actor.wanderAI.following = false;
    if (actor.motionIntent) actor.motionIntent.vx = actor.motionIntent.vy = 0;
    seatFriend(actor, at, true);
    teleportBody(actor, {
      wx: at.wx,
      wy: at.wy,
      wz: getSurfaceZ(at.wx, at.wy, (x, y) => world.getHeightAt(x, y)),
    });
    entityManager.spatialHash.update(actor);
    records?.changed(actor);
  };
  if (quest.escort || step.do === "escort") returnPerson(quest.giver, plan.giver);
  for (const visited of plan.steps.slice(0, quest.progress)) {
    for (const [index, part] of (visited.parts ?? []).entries()) {
      if (
        part.do === "bring" &&
        part.spot.who === "person" &&
        (visited !== step || quest.led & (1 << index) || questPartDone(step, quest.got, index))
      )
        returnPerson(questPerson(quest, part), part.spot.actor);
    }
  }
}

/** Restore friends from finished gather steps whenever someone is near the spread. */
export function keepFriends(
  entities: EntityManager,
  quest: TrackedQuest,
  players: readonly Entity[],
  watchRange: number,
): void {
  const { plan } = quest;
  const { spread } = plan;
  if (!spread || !players.some((p) => gap(p.position, plan.giver) < watchRange)) return;
  const nearSpread = players.some((p) => gap(p.position, spread) < SEAT_RANGE);
  for (const step of plan.steps.slice(0, quest.progress - 1)) {
    const friends = (step.parts ?? []).filter((part) => part.do === "bring");
    for (const [index, { spot }] of friends.entries()) {
      if (spot.who !== "person") continue;
      const { featureId } = spot.actor;
      const friend = questResident(entities, quest.people.get(featureId), featureId);
      if (friend) {
        quest.people.set(featureId, friend);
        if (nearSpread) seatFriend(friend, questSeat(spread, index), false);
      } else quest.people.delete(featureId);
    }
  }
}
