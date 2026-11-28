import type { FarmRequest } from "../farming/FarmInteraction.js";
import type { QuestRequest } from "../quests/Quest.js";
import { performFarmAction } from "./FarmPlay.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { Realm } from "./Realm.js";

const isQuest = (request: FarmRequest | QuestRequest): request is QuestRequest =>
  request.action.startsWith("quest-");

/** A place prompt's request: a quest step, or farm work, a gate or a parcel. */
export function performPlaceAction(
  realm: Realm | undefined,
  session: PlayerSession,
  request: FarmRequest | QuestRequest,
): void {
  if (
    !realm ||
    realm.interior ||
    session.transitioning ||
    Date.now() < session.doorArrivalUntil ||
    realm.saveManager?.pressured
  )
    throw new Error("Farming is unavailable right now.");
  if (isQuest(request)) realm.quests.perform(session, request.action, request.questId);
  else performFarmAction(realm, session, request);
}
