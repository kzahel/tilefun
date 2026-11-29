import { CHUNK_SIZE_PX } from "../config/constants.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { EntityManager } from "../entities/EntityManager.js";
import {
  type QuestFollower,
  type QuestPlan,
  type QuestStepPlan,
  type QuestStepView,
  type QuestView,
  questSpotAt,
  type SavedQuest,
} from "../quests/Quest.js";
import { fnv1a32 } from "../shared/Determinism.js";

export interface TrackedQuest {
  readonly plan: QuestPlan;
  progress: number;
  /** The current step's things done so far, one bit each. */
  got: number;
  thingOrder?: QuestView["thingOrder"];
  /** A `gather` step's parts whose friend is walking along, one bit per part. */
  led: number;
  giver?: Entity | undefined;
  escort?: QuestView["escort"];
  /** The people of its steps and parts while resident, by their stable identity. */
  people: Map<string, Entity>;
  passengerActors?: Map<number, Entity>;
  pet?: Entity | undefined;
  /** Where the pet waits, then its last position. */
  petAt: PositionComponent;
  owlHoot?: number;
  followers: { plan: QuestFollower; at: PositionComponent; actor?: Entity | undefined }[];
  /** Follower indices in call order. */
  called: number[];
  /** The player who last took something in hand. */
  holderId?: number | undefined;
  matchMiss?: QuestView["matchMiss"];
  delivery?: QuestStepView["delivery"];
  effectFrom?: PositionComponent;
  gateFlight?: { vehicleId: number; driverId: number; apex: boolean };
  gateCue?: QuestView["gateCue"];
}

export function saveQuestProgress(quests: Iterable<TrackedQuest>): {
  quests?: Record<string, SavedQuest>;
} {
  const saved: Record<string, SavedQuest> = {};
  for (const { plan, progress, got, led, thingOrder, called, escort } of quests)
    if (progress > 0)
      saved[plan.id] = {
        progress,
        ...(got ? { got } : {}),
        ...(led ? { led } : {}),
        ...(thingOrder ? { thingOrder } : {}),
        ...(called.length && progress <= plan.steps.length ? { called } : {}),
        ...(escort && progress <= plan.steps.length ? { escortAt: escort.at } : {}),
        cx: Math.floor(plan.giver.wx / CHUNK_SIZE_PX),
        cy: Math.floor(plan.giver.wy / CHUNK_SIZE_PX),
      };
  return Object.keys(saved).length ? { quests: saved } : {};
}

export function* savedQuestPlans(
  saved: Readonly<Record<string, SavedQuest>> | undefined,
  plansAt: (cx: number, cy: number) => readonly QuestPlan[],
) {
  for (const [id, quest] of Object.entries(saved ?? {})) {
    if (!Number.isSafeInteger(quest.cx) || !Number.isSafeInteger(quest.cy)) continue;
    if (!Number.isSafeInteger(quest.progress) || quest.progress < 1) continue;
    const plan = plansAt(quest.cx, quest.cy).find((candidate) => candidate.id === id);
    if (plan) yield { plan, quest };
  }
}

export function questAvailable({ plan, progress }: TrackedQuest, night: boolean): boolean {
  return progress > 0 || plan.timeWindow !== "night" || night;
}

export function questView(quest: TrackedQuest, treed: boolean): QuestView {
  const { plan, progress, got, thingOrder, led, giver, holderId, matchMiss } = quest;
  const done = progress > plan.steps.length;
  const returning = plan.steps[progress - 1]?.do === "home";
  const finalStep = plan.steps.at(-1);
  const giverVoice = fnv1a32(plan.giver.featureId);
  const thanksVoice =
    finalStep?.spot.who === "person" ? fnv1a32(finalStep.spot.actor.featureId) : giverVoice;
  const at = (p: PositionComponent) => ({ wx: p.wx, wy: p.wy });
  return {
    id: plan.id,
    kind: plan.kind,
    ...(plan.timeWindow ? { timeWindow: plan.timeWindow } : {}),
    offer: plan.offer,
    ...(plan.feedback ? { feedback: plan.feedback } : {}),
    ...(plan.word ? { word: plan.word } : {}),
    picture: plan.picture,
    progress,
    ...(got ? { got } : {}),
    ...(thingOrder ? { thingOrder } : {}),
    ...(led ? { led } : {}),
    ...(plan.spread ? { spread: at(plan.spread) } : {}),
    ...questGiverPosition(quest, done),
    giverVoice,
    // The race and jump finish lines are announcements.
    ...(finalStep?.do === "gates" ? {} : { thanksVoice }),
    ...(giver ? { giverId: giver.id } : {}),
    ...questWitnesses(quest, done),
    ...(quest.effectFrom ? { effectFrom: at(quest.effectFrom) } : {}),
    ...(plan.handed ? { handed: plan.handed } : {}),
    ...(plan.showHandoffs ? { showHandoffs: true as const } : {}),
    steps: plan.steps.map((step) => stepView(quest, step)),
    ...questPetView(quest, treed),
    ...(quest.owlHoot ? { owlHoot: quest.owlHoot } : {}),
    ...(quest.followers.length
      ? {
          followers: quest.followers.map((follower, i) => ({
            at: at(follower.at),
            ...(follower.actor ? { id: follower.actor.id } : {}),
            called: done || quest.called.includes(i),
            home: done || (returning && !!(got & (1 << i))),
          })),
        }
      : {}),
    ...(holderId === undefined ? {} : { holderId }),
    ...(matchMiss ? { matchMiss } : {}),
    ...(quest.gateFlight ? { gateInFlight: true } : {}),
    ...(quest.gateCue ? { gateCue: quest.gateCue } : {}),
  };
}

function questPetView({ plan, pet, petAt }: TrackedQuest, treed: boolean): Pick<QuestView, "pet"> {
  if (!plan.pet) return {};
  const { wx, wy } = plan.kind === "firefly-pet" && pet ? pet.position : petAt;
  return {
    pet: {
      type: plan.pet.type,
      at: { wx, wy },
      ...(pet ? { id: pet.id } : {}),
      ...(treed ? { treed: true } : {}),
    },
  };
}

function questGiverPosition(
  quest: TrackedQuest,
  done: boolean,
): Pick<QuestView, "giver" | "escort"> {
  const { plan, escort } = quest;
  const last = plan.steps.at(-1);
  const { wx, wy } = done && last?.do === "escort" ? questSpotAt(plan, last) : plan.giver;
  return { giver: { wx, wy }, ...(!done && escort ? { escort } : {}) };
}

function questWitnesses(quest: TrackedQuest, done: boolean): Pick<QuestView, "witnessIds"> {
  const { witnesses } = quest.plan;
  const riders = done ? quest.passengerActors : undefined;
  if (!witnesses && !riders) return {};
  const witnessIds = (witnesses ?? []).flatMap(({ featureId }) => {
    const actor = quest.people.get(featureId);
    return actor ? [actor.id] : [];
  });
  for (const { id } of riders?.values() ?? []) witnessIds.push(id);
  return { witnessIds };
}

function stepView(quest: TrackedQuest, step: QuestStepPlan): QuestStepView {
  const {
    spot,
    parts,
    things,
    trail,
    passengers,
    speaker,
    delivery: _delivery,
    ...presentation
  } = step;
  const { who } = spot;
  const actor =
    who === "giver" ? quest.giver : who === "pet" ? quest.pet : questPerson(quest, step);
  const { wx, wy } = who === "pet" ? quest.petAt : questSpotAt(quest.plan, step);
  const view: QuestStepView = {
    ...presentation,
    spot: who,
    ...(step.delivery && (step.do === "deliver" || step.do === "board")
      ? { square: step.delivery.halfSize }
      : {}),
    ...(step.delivery && step.do === "use" ? { driverModel: step.delivery.vehicle.model } : {}),
    at: { wx, wy },
    trail: trail.map((p) => ({ wx: p.wx, wy: p.wy })),
  };
  if (speaker === "giver") view.voice = fnv1a32(quest.plan.giver.featureId);
  if (speaker === "person" && spot.who === "person") view.voice = fnv1a32(spot.actor.featureId);
  if (step.delivery && quest.delivery && quest.plan.steps[Math.max(0, quest.progress - 1)] === step)
    view.delivery = quest.delivery;
  if (passengers)
    view.passengers = passengers.map(({ actor, stop }, index) => {
      const resident = quest.passengerActors?.get(index);
      return { at: atPosition(actor), stop, ...(resident ? { id: resident.id } : {}) };
    });
  if (actor) view.actorId = actor.id;
  if (things) view.things = things.map((p) => ({ wx: p.wx, wy: p.wy }));
  if (parts)
    view.parts = parts.map((part) => {
      const person = questPerson(quest, part);
      const { wx, wy } = questSpotAt(quest.plan, part);
      return {
        do: part.do,
        at: { wx, wy },
        ...(person ? { actorId: person.id } : {}),
        ...(part.do === "bring" && part.spot.who === "person"
          ? { voice: fnv1a32(part.spot.actor.featureId) }
          : {}),
        item: part.item,
        ...(part.things ? { things: part.things.map((p) => ({ wx: p.wx, wy: p.wy })) } : {}),
      };
    });
  return view;
}

const atPosition = ({ wx, wy }: PositionComponent) => ({ wx, wy });

/** The resident person a step or part is asked of. */
export function questPerson(
  quest: TrackedQuest,
  { spot }: Pick<QuestStepPlan, "spot">,
): Entity | undefined {
  return spot.who === "person" ? quest.people.get(spot.actor.featureId) : undefined;
}

export function questResident(
  { byId, entities }: EntityManager,
  cached: Entity | undefined,
  featureId: string,
): Entity | undefined {
  if (cached && byId.get(cached.id) === cached) return cached;
  return entities.find((entity) => entity.proceduralId === featureId);
}

export function trackQuest(plan: QuestPlan, saved?: SavedQuest): TrackedQuest {
  const progress = Math.min(saved?.progress ?? 0, plan.steps.length + 1);
  const { got, led, thingOrder, called, escortAt } = saved ?? {};
  const parts = plan.steps[progress - 1]?.parts ?? [];
  const bringBits = parts.reduce(
    (bits, part, i) => (part.do === "bring" ? bits | (1 << i) : bits),
    0,
  );
  const returnTo = progress > plan.steps.length ? plan.pet?.returnTo : undefined;
  const { wx, wy } = returnTo ?? plan.pet?.home ?? plan.giver;
  const followers = (plan.followers ?? []).map((pet) => ({ plan: pet, at: pet.home }));
  return {
    plan,
    progress,
    got: progress <= plan.steps.length && Number.isSafeInteger(got) ? (got ?? 0) : 0,
    ...(thingOrder ? { thingOrder } : {}),
    led: Number.isSafeInteger(led) ? (led ?? 0) & bringBits : 0,
    people: new Map(),
    ...(escortAt && Number.isFinite(escortAt.wx) && Number.isFinite(escortAt.wy)
      ? { escort: { at: escortAt, waiting: true } }
      : {}),
    petAt: { wx, wy },
    followers,
    called: Array.isArray(called)
      ? [...new Set(called.filter((index) => Number.isInteger(index) && !!followers[index]))]
      : [],
  };
}
