import { CHUNK_SIZE_PX } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { ENTITY_FACTORIES } from "../entities/EntityFactories.js";
import { getSurfaceZ } from "../physics/surfaceHeight.js";
import type { DeliveryHost } from "./QuestDeliveries.js";
import { seatFriend } from "./QuestFriends.js";
import type { TrackedQuest } from "./RealmQuestView.js";

/** Riders are derived from quest progress. They stream at their stops, disappear
 * on boarding, and stream at their destination when the quest is complete. */
export function updatePassengerActors(host: DeliveryHost, quest: TrackedQuest, arrived: boolean) {
  const boarding = quest.plan.steps.findIndex((step) => step.passengers);
  const passengers = quest.plan.steps[boarding]?.passengers;
  if (!passengers) return false;
  quest.passengerActors ??= new Map();
  const actors = quest.passengerActors;
  const home = quest.progress > quest.plan.steps.length;
  const { entityManager: entities, world } = host;
  const loaded = ({ wx, wy }: PositionComponent) =>
    !!world.getChunkIfLoaded(Math.floor(wx / CHUNK_SIZE_PX), Math.floor(wy / CHUNK_SIZE_PX));
  let changed = false;
  for (const [i, passenger] of passengers.entries()) {
    const { actor, entrance } = passenger;
    const at = home ? passenger.home : actor;
    const waiting =
      quest.progress <= boarding || (quest.progress === boarding + 1 && !(quest.got & (1 << i)));
    const here = (home || waiting) && loaded(at);
    const current = actors.get(i);
    if (current && (!here || (home && arrived))) {
      entities.remove(current.id, false);
      actors.delete(i);
      changed = true;
    }
    const resident = actors.get(i);
    if (!here || (resident && entities.byId.get(resident.id) === resident)) continue;
    const person = spawnPassenger(
      actor.type,
      home && arrived && loaded(entrance) ? entrance : at,
      at,
    );
    if (!person) continue;
    person.wz = person.groundZ = getSurfaceZ(person.position.wx, person.position.wy, (x, y) =>
      world.getHeightAt(x, y),
    );
    entities.spawn(person);
    actors.set(i, person);
    changed = true;
  }
  return changed;
}

function spawnPassenger(
  type: string,
  from: PositionComponent,
  to: PositionComponent,
): Entity | undefined {
  const person = ENTITY_FACTORIES[type]?.(from.wx, from.wy);
  if (!person?.wanderAI) return undefined;
  person.tags?.delete("befriendable");
  person.tags?.add("quest-passenger");
  person.wanderAI.befriendable = false;
  person.wanderAI.speed = 52;
  seatFriend(person, to, true);
  return person;
}
