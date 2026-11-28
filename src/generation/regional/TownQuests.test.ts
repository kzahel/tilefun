import { describe, expect, it } from "vitest";
import { aabbOverlapsPropWalls, getEntityAABB } from "../../entities/collision.js";
import { ENTITY_FACTORIES } from "../../entities/EntityFactories.js";
import { createProp } from "../../entities/PropFactories.js";
import type { DeliveryPlan, LostPetPlan } from "../../quests/Quest.js";
import { required } from "../../shared/required.js";
import { createDescriptor } from "../GenerationDescriptor.js";
import type { ActorPlacement } from "../Generator.js";
import { createGenerator, type WorldGenerator } from "../Generator.js";
import { overviewSteps } from "../Overview.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import type { NaturalStrategy } from "./NaturalStrategy.js";
import { QUERY_LIMITS, settlementForOwner } from "./RegionalPlanner.js";
import { deliveryQuest, lostPetQuest } from "./TownQuests.js";
import { regionalWorld } from "./WorldDescriptor.js";

type Town = {
  name: string;
  generator: WorldGenerator;
  plan: DenseDistrictPlan;
  quest: LostPetPlan;
  delivery: DeliveryPlan;
};

/** No wall of a generated prop stands where the actor does. */
function expectClearGround(generator: WorldGenerator, actor: ActorPlacement) {
  const body = required(ENTITY_FACTORIES[actor.type])(actor.wx, actor.wy);
  const box = getEntityAABB(body.position, required(body.collider));
  const cx = Math.floor(actor.wx / 256),
    cy = Math.floor(actor.wy / 256);
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - 1; x <= cx + 1; x++)
      for (const placement of generator.placements(x, y, new Set()).placements) {
        const prop = createProp(placement.propType, placement.wx, placement.wy);
        expect(aabbOverlapsPropWalls(box, prop.position, prop, 0, 24), placement.propType).toBe(
          false,
        );
      }
}

/** Every leg runs along a street; between its first and last, none enters a block. */
function expectSidewalkTrail(plan: DenseDistrictPlan, trail: LostPetPlan["trail"]) {
  for (let i = 1; i < trail.length; i++) {
    const a = required(trail[i - 1]),
      b = required(trail[i]);
    expect(a.wx === b.wx || a.wy === b.wy).toBe(true);
    if (i === 1 || i === trail.length - 1) continue;
    for (let t = 0; t <= 1; t += 0.02) {
      const x = (a.wx + (b.wx - a.wx) * t) / 16,
        y = (a.wy + (b.wy - a.wy) * t) / 16;
      const inside = plan.blocks.find(
        ({ bounds }) => x > bounds.minX && x < bounds.maxX && y > bounds.minY && y < bounds.maxY,
      );
      expect(inside?.id, `leg ${i} at ${x}, ${y}`).toBeUndefined();
    }
  }
}

/** Every town in a 7 × 7 block of regions: villages and cities of each size. */
function towns(seed: number): Town[] {
  const world = regionalWorld(seed);
  const generator = createGenerator(createDescriptor("regional", seed));
  const { districts } = generator.terrain as NaturalStrategy;
  const found: Town[] = [];
  for (let oy = -3; oy <= 3; oy++)
    for (let ox = -3; ox <= 3; ox++) {
      const town = settlementForOwner(world, ox, oy);
      const plan = town && districts.owner(ox, oy);
      if (town && plan)
        found.push({
          name: town.name,
          generator,
          plan,
          quest: required(lostPetQuest(plan, seed)),
          delivery: required(deliveryQuest(plan, seed)),
        });
    }
  return found;
}
const SEEDS = [2026, 42];
const TOWNS = SEEDS.flatMap((seed) => towns(seed).map((town) => [seed, town.name, town] as const));

describe("a lost-pet quest in every town", () => {
  it("covers villages and cities, each town with its own quest", () => {
    expect(TOWNS.length).toBeGreaterThan(30);
    expect(new Set(TOWNS.map(([seed, , town]) => `${seed}:${town.quest.id}`)).size).toBe(
      TOWNS.length,
    );
    expect(new Set(TOWNS.map(([, , town]) => town.plan.blocks.length)).size).toBeGreaterThan(1);
  });

  it.each(TOWNS)(
    "seed %i, %s: one giver, in its own chunk for new and visited worlds",
    (...row) => {
      const { generator, quest } = row[2];
      const cx = Math.floor(quest.giver.wx / 256),
        cy = Math.floor(quest.giver.wy / 256);
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let x = cx - 1; x <= cx + 1; x++) {
          const here = x === cx && y === cy;
          expect(generator.quests?.(x, y).filter((q) => q.kind === "lost-pet")).toEqual(
            here ? [quest] : [],
          );
          for (const actors of [generator.actors?.(x, y), generator.actorAdditions?.(x, y)])
            expect(actors?.filter((a) => a.featureId === quest.giver.featureId)).toHaveLength(
              here ? 1 : 0,
            );
        }
      // The neighbour waits: a route of one point.
      expect(quest.giver.route).toEqual([
        { wx: quest.giver.wx, wy: quest.giver.wy, waitSeconds: 30 },
      ]);
    },
  );

  it.each(TOWNS)("seed %i, %s: the giver stands on clear ground in front of a home", (...row) => {
    const { generator, plan, quest } = row[2];
    expectClearGround(generator, quest.giver);
    const block = required(
      plan.blocks.find(
        (b) =>
          b.kind === "homes" &&
          quest.giver.wx / 16 > b.bounds.minX &&
          quest.giver.wx / 16 < b.bounds.maxX &&
          quest.giver.wy / 16 > b.bounds.minY &&
          quest.giver.wy / 16 < b.bounds.maxY,
      ),
    );
    // The dog's later yard is the front garden and its sidewalk, short of the road.
    expect(quest.yard.minX).toBeGreaterThanOrEqual(block.bounds.minX * 16);
    expect(quest.yard.maxX).toBeLessThanOrEqual(block.bounds.maxX * 16);
    expect(quest.yard.maxY).toBe((block.bounds.maxY + 3) * 16);
    expect(quest.giver.wy).toBeGreaterThan(quest.yard.minY);
    expect(quest.giver.wy).toBeLessThan(quest.yard.maxY);
  });

  it.each(TOWNS)(
    "seed %i, %s: the lost pet is a park's own dog, reached along sidewalks",
    (...row) => {
      const { generator, plan, quest } = row[2];
      const pet = generator
        .actors?.(Math.floor(quest.petHome.wx / 256), Math.floor(quest.petHome.wy / 256))
        .filter((a) => a.featureId === quest.petFeatureId);
      expect(pet).toEqual([expect.objectContaining({ type: quest.petType, ...quest.petHome })]);
      expect(quest.petType).toMatch(/^wildlife-dog/);
      expect(quest.trail[0]).toEqual({ wx: quest.giver.wx, wy: quest.giver.wy });
      expect(quest.trail.at(-1)).toEqual(quest.petHome);
      expectSidewalkTrail(plan, quest.trail);
    },
  );

  it("are listed first on the map, at the sidewalk in front of the neighbour", () => {
    const seed = SEEDS[0] ?? 0;
    for (const { name, plan, quest, delivery } of towns(seed).slice(0, 6)) {
      const map = overviewSteps(regionalWorld(seed), {
        bounds: plan.bounds,
        detail: "region",
        sampleStep: 16,
        limits: QUERY_LIMITS,
      });
      let step = map.next();
      while (!step.done) step = map.next();
      const quests = step.value.outings?.filter((place) => place.kind === "quest");
      expect(quests).toContainEqual({
        id: quest.id,
        kind: "quest",
        name: `${name} · Lost dog`,
        arrival: { x: quest.giver.wx / 16 - 1, y: quest.giver.wy / 16 + 2 },
      });
      expect(quests).toContainEqual({
        id: delivery.id,
        kind: "quest",
        name: `${name} · Present`,
        arrival: { x: delivery.giver.wx / 16 - 1, y: delivery.giver.wy / 16 + 2 },
      });
      expect(step.value.outings?.slice(0, quests?.length)).toEqual(quests);
    }
  });
});

describe("a present to deliver in every town", () => {
  it.each(TOWNS)(
    "seed %i, %s: a neighbour and a friend wait at two more doors, each in its own chunk",
    (...row) => {
      const { generator, quest, delivery } = row[2];
      const { giver, recipient } = delivery;
      const stands = [quest.giver, giver, recipient].map((a) => `${a.wx},${a.wy}`);
      expect(new Set(stands).size).toBe(3);
      expect(new Set([quest.giver, giver, recipient].map((a) => a.featureId)).size).toBe(3);
      for (const actor of [giver, recipient]) {
        expectClearGround(generator, actor);
        // They wait: a route of one point.
        expect(actor.route).toEqual([{ wx: actor.wx, wy: actor.wy, waitSeconds: 30 }]);
        const cx = Math.floor(actor.wx / 256),
          cy = Math.floor(actor.wy / 256);
        for (let y = cy - 1; y <= cy + 1; y++)
          for (let x = cx - 1; x <= cx + 1; x++) {
            const here = x === cx && y === cy;
            if (actor === giver)
              expect(generator.quests?.(x, y).filter((q) => q.kind === "delivery")).toEqual(
                here ? [delivery] : [],
              );
            for (const actors of [generator.actors?.(x, y), generator.actorAdditions?.(x, y)])
              expect(actors?.filter((a) => a.featureId === actor.featureId)).toHaveLength(
                here ? 1 : 0,
              );
          }
      }
    },
  );

  it.each(TOWNS)("seed %i, %s: the friend is a short walk away along sidewalks", (...row) => {
    const { plan, delivery } = row[2];
    const { giver, recipient, trail } = delivery;
    expect(trail[0]).toEqual({ wx: giver.wx, wy: giver.wy });
    expect(trail.at(-1)).toEqual({ wx: recipient.wx, wy: recipient.wy });
    expectSidewalkTrail(plan, trail);
    let length = 0;
    for (let i = 1; i < trail.length; i++) {
      const a = required(trail[i - 1]),
        b = required(trail[i]);
      length += Math.abs(b.wx - a.wx) + Math.abs(b.wy - a.wy);
    }
    // Far enough to be a walk, near enough for a small child.
    expect(length).toBeGreaterThan(200);
    expect(length).toBeLessThan(2400);
  });
});
