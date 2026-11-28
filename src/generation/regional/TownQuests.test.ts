import { describe, expect, it } from "vitest";
import { aabbOverlapsPropWalls, getEntityAABB } from "../../entities/collision.js";
import { ENTITY_FACTORIES } from "../../entities/EntityFactories.js";
import { createProp } from "../../entities/PropFactories.js";
import { required } from "../../shared/required.js";
import { createDescriptor } from "../GenerationDescriptor.js";
import { createGenerator } from "../Generator.js";
import type { NaturalStrategy } from "./NaturalStrategy.js";
import { regionalStart } from "./RegionalSpawn.js";
import { lostPetQuest } from "./TownQuests.js";
import { regionalWorld } from "./WorldDescriptor.js";

/** Two villages and two cities (16 and 24 blocks). */
const SEEDS = [1, 42, 8919, 88109];

function startTown(seed: number) {
  const generator = createGenerator(createDescriptor("regional", seed));
  const terrain = generator.terrain as NaturalStrategy;
  const start = regionalStart(regionalWorld(seed));
  const plan = required(terrain.districts.at(start.x, start.y));
  return { generator, plan, quest: required(lostPetQuest(plan, seed)) };
}

describe("the starting town's lost-pet quest", () => {
  it.each(SEEDS)(
    "seed %i: one giver, generated in its own chunk for new and visited worlds",
    (seed) => {
      const { generator, quest } = startTown(seed);
      const cx = Math.floor(quest.giver.wx / 256),
        cy = Math.floor(quest.giver.wy / 256);
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let x = cx - 1; x <= cx + 1; x++) {
          const here = x === cx && y === cy;
          expect(generator.quests?.(x, y)).toEqual(here ? [quest] : []);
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

  it.each(SEEDS)("seed %i: the giver stands on clear ground in front of a home", (seed) => {
    const { generator, plan, quest } = startTown(seed);
    const giver = required(ENTITY_FACTORIES[quest.giver.type])(quest.giver.wx, quest.giver.wy);
    const box = getEntityAABB(giver.position, required(giver.collider));
    const cx = Math.floor(quest.giver.wx / 256),
      cy = Math.floor(quest.giver.wy / 256);
    for (let y = cy - 1; y <= cy + 1; y++)
      for (let x = cx - 1; x <= cx + 1; x++)
        for (const placement of generator.placements(x, y, new Set()).placements) {
          const prop = createProp(placement.propType, placement.wx, placement.wy);
          expect(aabbOverlapsPropWalls(box, prop.position, prop, 0, 24), placement.propType).toBe(
            false,
          );
        }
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
    for (const point of [quest.trail[1], quest.trail[2]])
      expect(point?.wy).toBeLessThan(quest.yard.maxY);
  });

  it.each(SEEDS)("seed %i: the lost pet is the park's own dog, reached along sidewalks", (seed) => {
    const { generator, plan, quest } = startTown(seed);
    const pet = generator
      .actors?.(Math.floor(quest.petHome.wx / 256), Math.floor(quest.petHome.wy / 256))
      .filter((a) => a.featureId === quest.petFeatureId);
    expect(pet).toEqual([expect.objectContaining({ type: quest.petType, ...quest.petHome })]);
    expect(quest.petType).toMatch(/^wildlife-dog/);
    expect(quest.trail[0]).toEqual({ wx: quest.giver.wx, wy: quest.giver.wy });
    expect(quest.trail.at(-1)).toEqual(quest.petHome);
    for (let i = 1; i < quest.trail.length; i++) {
      const a = required(quest.trail[i - 1]),
        b = required(quest.trail[i]);
      // Every leg runs along a street, never diagonally across a block.
      expect(a.wx === b.wx || a.wy === b.wy).toBe(true);
      // Between the home's sidewalk and the park, no leg enters a block.
      if (i === 1 || i === quest.trail.length - 1) continue;
      for (let t = 0; t <= 1; t += 0.05) {
        const x = (a.wx + (b.wx - a.wx) * t) / 16,
          y = (a.wy + (b.wy - a.wy) * t) / 16;
        expect(
          plan.blocks.some(
            ({ bounds }) =>
              x > bounds.minX && x < bounds.maxX && y > bounds.minY && y < bounds.maxY,
          ),
        ).toBe(false);
      }
    }
  });
});
