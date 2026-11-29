import { expect, it } from "vitest";
import { PLAYER_SPEED } from "../config/constants.js";
import { EntityManager } from "../entities/EntityManager.js";
import { createPerson1 } from "../entities/Person.js";
import { createPlayer } from "../entities/Player.js";
import { PHYSICS_DT } from "../physics/PhysicsDefaults.js";
import { PhysicsScene } from "../physics/PhysicsScene.js";
import { gap } from "../shared/gap.js";
import { createFauna } from "../wildlife/Fauna.js";
import { updateFaunaAI } from "../wildlife/faunaAI.js";
import { leadPet } from "../wildlife/PetLead.js";
import { updateOrdinaryAI } from "./ordinaryAI.js";
import { type EscortWalk, escortWalk } from "./QuestEscortWalk.js";
import { callFriend } from "./QuestFriends.js";

it.each(["picnic friend", "lantern escort", "lost dog"] as const)(
  "%s keeps moving once it catches up to a strolling player, then settles when they stop",
  async (kind) => {
    const entities = new EntityManager();
    const follower = entities.spawn(
      kind === "lost dog" ? createFauna("dog", 0, 0) : createPerson1(0, 0),
    );
    const player = entities.spawn(createPlayer(40, 0));
    const actors = [follower, player];
    const ground = { canOccupy: () => true, isWater: () => false };
    const geometry = {
      getCollision: () => 0,
      getHeight: () => 0,
      queryProps: () => [],
      geometryVersion: () => ({ identity: ground, revision: 0 }),
    };
    const walk: EscortWalk = {};
    if (kind === "picnic friend") callFriend(follower);

    const scene = await PhysicsScene.create();
    const tick = (speed: number) => {
      if (kind === "picnic friend")
        updateOrdinaryAI(follower, PHYSICS_DT, () => 0, [player.position], []);
      else if (kind === "lantern escort")
        escortWalk(follower, player, undefined, PHYSICS_DT, walk, actors, ground);
      else
        updateFaunaAI(
          follower,
          PHYSICS_DT,
          {
            ...ground,
            animalWork: (animal, dt) => leadPet(animal, [player], ground, () => {}, dt),
          },
          actors,
          [player.position],
        );
      const intents = entities.collectMotionIntents(actors, PHYSICS_DT, geometry.getCollision);
      intents.set(player.id, { vx: speed, vy: 0 });
      scene.synchronize(actors);
      scene.step(intents, geometry);
      entities.finishPhysics(actors, [player], PHYSICS_DT, geometry.getCollision);
    };
    try {
      for (const pace of [PLAYER_SPEED / 2, PLAYER_SPEED]) {
        for (let i = 0; i < 60; i++) tick(pace);
        const speeds = [];
        let walkingTicks = 0;
        for (let i = 0; i < 60; i++) {
          const before = follower.position.wx;
          tick(pace);
          speeds.push((follower.position.wx - before) / PHYSICS_DT);
          walkingTicks += Number(follower.sprite?.moving);
        }
        expect([Math.min(...speeds), Math.max(...speeds), walkingTicks]).toEqual([
          expect.closeTo(pace, 0),
          expect.closeTo(pace, 0),
          60,
        ]);
      }
      for (let i = 0; i < 60; i++) tick(0);
      expect(gap(follower.position, player.position)).toBeGreaterThanOrEqual(21);
      expect(gap(follower.position, player.position)).toBeLessThan(28);
      expect(follower.sprite?.moving).toBe(false);
    } finally {
      scene.dispose();
    }
  },
);
