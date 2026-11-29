import type { Entity } from "../entities/Entity.js";
import type { QuestPlan } from "../quests/Quest.js";
import { releasePet } from "../wildlife/PetLead.js";

/** The dedicated park pet stays safe before the quest is discovered and after it is done. */
export const isFireflyPet = (animal: Entity): boolean =>
  !!animal.fauna && (animal.proceduralId?.startsWith("quest:firefly-pet:") ?? false);

/** The pet walks to its owner's yard and resumes ordinary life there. */
export function settleQuestPet({ pet: plan, giver }: QuestPlan, pet: Entity): void {
  const { yard, returnTo } = plan ?? {};
  if (!yard) {
    releasePet(pet, pet.position);
    return;
  }
  releasePet(
    pet,
    returnTo ?? {
      wx: Math.min(yard.maxX - 12, Math.max(yard.minX + 12, giver.wx + 20)),
      wy: Math.min(yard.maxY - 4, Math.max(yard.minY + 12, giver.wy - 6)),
    },
    yard,
  );
}
