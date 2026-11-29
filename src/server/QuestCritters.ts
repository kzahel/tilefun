import { CHUNK_SIZE_PX } from "../config/constants.js";
import {
  aabbOverlapsPropWalls,
  aabbOverlapsSolid,
  aabbsOverlap,
  getEntityAABB,
} from "../entities/collision.js";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { directionFromVelocity } from "../entities/wanderAI.js";
import { getSurfaceZ } from "../physics/surfaceHeight.js";
import { QUEST_VISITOR_TAG, questGot } from "../quests/Quest.js";
import { gap } from "../shared/gap.js";
import { createFauna, type FaunaSpecies, faunaProfile } from "../wildlife/Fauna.js";
import { restoreFaunaPose } from "../wildlife/faunaInteractions.js";
import type { WildlifeEnvironment } from "../wildlife/WildlifeEnvironment.js";
import { CollisionFlag } from "../world/TileRegistry.js";
import type { DeliveryHost } from "./QuestDeliveries.js";
import type { TrackedQuest } from "./RealmQuestView.js";

type Host = Pick<DeliveryHost, "entityManager" | "world" | "propManager">;
type Visitor = { animal: Entity; bowl: PositionComponent };
const WALK = 12;
const AT_BOWL = 3;

/** Bowl progress owns the visitors. Chunk residency removes them with other actors. */
export class QuestCritters {
  private readonly visitors = new Map<string, Visitor>();

  constructor(private readonly host: Host) {}

  clear(): void {
    this.visitors.clear();
  }

  update({ plan, progress, got }: TrackedQuest): void {
    if (progress <= 0) return;
    for (const [i, step] of plan.steps.entries()) {
      if (!step.visitors || progress <= i) continue;
      for (const [index, { species, at }] of step.visitors.entries()) {
        const bowl = step.things?.[index];
        if (bowl && (progress > i + 1 || questGot({ got }, index)))
          this.ensure(`${plan.id}:visitor:${i}:${index}`, species, at, bowl);
      }
    }
  }

  private ensure(
    id: string,
    species: FaunaSpecies,
    seat: PositionComponent,
    bowl: PositionComponent,
  ) {
    const { entityManager, world } = this.host;
    const current = this.visitors.get(id)?.animal;
    if (current && entityManager.byId.get(current.id) === current) return;
    this.visitors.delete(id);
    if (
      !world.getChunkIfLoaded(
        Math.floor(bowl.wx / CHUNK_SIZE_PX),
        Math.floor(bowl.wy / CHUNK_SIZE_PX),
      )
    )
      return;

    // A player can be standing where the visitor would go. Try across the bowl.
    const opposite = { wx: 2 * bowl.wx - seat.wx, wy: 2 * bowl.wy - seat.wy };
    const animal = this.atSeat(species, seat) ?? this.atSeat(species, opposite);
    if (!animal?.fauna) return;
    animal.proceduralId = id;
    animal.tags?.add(QUEST_VISITOR_TAG);
    animal.fauna.facing = directionFromVelocity(
      bowl.wx - animal.position.wx,
      bowl.wy - animal.position.wy,
    );
    restoreFaunaPose(animal);
    entityManager.spawn(animal);
    this.visitors.set(id, { animal, bowl });
  }

  private atSeat(species: FaunaSpecies, at: PositionComponent): Entity | undefined {
    const { entityManager, propManager, world } = this.host;
    const animal = createFauna(species, at.wx, at.wy);
    const { collider } = animal;
    if (!collider || entityManager.canSpawn?.(animal) === false) return undefined;
    const getHeight = (x: number, y: number) => world.getHeightAt(x, y);
    const z = getSurfaceZ(at.wx, at.wy, getHeight);
    const box = getEntityAABB(at, collider);
    if (
      aabbOverlapsSolid(
        box,
        (x, y) => world.getCollisionIfLoaded(x, y),
        CollisionFlag.Solid | CollisionFlag.Water,
      ) ||
      propManager
        .getPropsNearPosition(at, collider)
        .some((prop) =>
          aabbOverlapsPropWalls(
            box,
            prop.position,
            prop,
            z,
            collider.physicalHeight ?? 9,
            getHeight,
          ),
        ) ||
      entityManager.spatialHash
        .queryRadius(at.wx, at.wy, 32)
        .some(
          (other) =>
            other.collider?.solid &&
            Math.abs((other.wz ?? 0) - z) < 12 &&
            aabbsOverlap(box, getEntityAABB(other.position, other.collider)),
        )
    )
      return undefined;

    animal.wz = animal.groundZ = z;
    return animal;
  }

  tend(animal: Entity, dt: number, ground: WildlifeEnvironment): boolean {
    if (!animal.tags?.has(QUEST_VISITOR_TAG) || !animal.fauna) return false;
    const bowl = this.visitors.get(animal.proceduralId ?? "")?.bowl;
    if (!bowl) return true;
    const brain = animal.fauna;
    if (brain.motion) return true;
    const distance = gap(animal.position, brain.home);
    if (distance > AT_BOWL && ground.canOccupy(animal, brain.home)) {
      brain.state = "travel";
      brain.target = brain.home;
      brain.motion = { elapsed: 0, duration: distance / WALK, escaping: false, workSpeed: WALK };
      delete brain.actionElapsed;
      restoreFaunaPose(animal);
      return true;
    }

    brain.timer -= dt;
    if (brain.timer > 0) return true;
    brain.facing = directionFromVelocity(
      bowl.wx - animal.position.wx,
      bowl.wy - animal.position.wy,
    );
    if (brain.state === "action") {
      brain.state = "rest";
      brain.timer = 2;
      delete brain.actionElapsed;
    } else {
      const clip = faunaProfile(animal.type)?.clips.find(({ name }) => name === "action");
      brain.state = "action";
      brain.timer = clip ? (clip.count * clip.frameDuration) / 1000 : 1;
      brain.actionElapsed = 0;
    }
    restoreFaunaPose(animal);
    return true;
  }
}
