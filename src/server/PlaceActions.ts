import type { FarmRequest } from "../farming/FarmInteraction.js";
import type { QuestRequest } from "../quests/Quest.js";
import { performFarmAction } from "./FarmPlay.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { Realm } from "./Realm.js";

const isQuest = (request: FarmRequest | QuestRequest): request is QuestRequest =>
  request.action === "quest-accept" || request.action === "quest-find";

/** A place prompt's request: a quest step, or farm work, a gate or a parcel. */
export function performPlaceAction(
  realm: Realm,
  session: PlayerSession,
  request: FarmRequest | QuestRequest,
): void {
  if (isQuest(request)) realm.quests.perform(session, request.action, request.entityId);
  else performFarmAction(realm, session, request);
}
