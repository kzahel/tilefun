import { describe, expect, it, vi } from "vitest";
import type { Entity, PositionComponent } from "../entities/Entity.js";
import { createPlayer } from "../entities/Player.js";
import { gap } from "../shared/gap.js";
import { createFauna } from "./Fauna.js";
import { prepareFaunaTravel, settleFauna, startleFauna } from "./faunaInteractions.js";
import { leadPet, releasePet, tendQuestPet } from "./PetLead.js";
import type { WildlifeEnvironment } from "./WildlifeEnvironment.js";

const DT = 1 / 60;
const open: WildlifeEnvironment = { canOccupy: () => true, isWater: () => false };

/** The realm's order: decide, move by the travel intent, settle an arrived walk. */
function step(pet: Entity, players: Entity[], environment = open, cancel = () => {}) {
  const led = leadPet(pet, players, environment, cancel);
  prepareFaunaTravel(pet, DT);
  const intent = pet.motionIntent;
  if (intent) {
    pet.position.wx += intent.vx * DT;
    pet.position.wy += intent.vy * DT;
  }
  const motion = pet.fauna?.motion;
  if (motion && motion.elapsed >= motion.duration) settleFauna(pet);
  return led;
}

function scene() {
  const pet: Entity = { ...createFauna("dog", 0, 0), id: 2 };
  const player: Entity = { ...createPlayer(30, 0), id: 1, wz: 0 };
  return { pet, player };
}

function stroll(pet: Entity, player: Entity, to: PositionComponent, speed: number) {
  let furthest = 0;
  for (let guard = 0; gap(player.position, to) > 1 && guard < 4000; guard++) {
    const distance = gap(player.position, to),
      travel = Math.min(distance, speed * DT);
    player.position.wx += ((to.wx - player.position.wx) / distance) * travel;
    player.position.wy += ((to.wy - player.position.wy) / distance) * travel;
    step(pet, [player]);
    furthest = Math.max(furthest, gap(pet.position, player.position));
  }
  return furthest;
}

describe("a found pet following a player", () => {
  it("keeps pace with a walk in one continuous walk cycle and stops beside its leader", () => {
    const { pet, player } = scene();
    const cancel = vi.fn();
    expect(step(pet, [player], open, cancel)).toBe(true);
    expect(cancel).toHaveBeenCalledOnce();
    expect(stroll(pet, player, { wx: 600, wy: 180 }, 64)).toBeLessThan(60);
    expect(pet.fauna?.state).toBe("travel");
    expect(pet.sprite?.moving).toBe(true);
    // The replicated clip phase stays inside the walk cycle (16-bit milliseconds).
    expect(pet.sprite?.clipElapsedMs ?? 0).toBeLessThan(10_000);
    for (let i = 0; i < 120; i++) step(pet, [player]);
    expect(gap(pet.position, player.position)).toBeLessThan(30);
    expect(pet.fauna?.state).toBe("rest");
    expect(pet.sprite?.moving).toBe(false);
  });

  it("sits where it was left behind, then rejoins whoever comes back for it", () => {
    const { pet, player } = scene();
    step(pet, [player]);
    // A bicycle's pace outruns the dog.
    expect(stroll(pet, player, { wx: 1200, wy: 0 }, 220)).toBeGreaterThan(240);
    for (let i = 0; i < 60; i++) step(pet, [player]);
    const waiting = { ...pet.position };
    expect(pet.fauna?.state).toBe("rest");
    expect(pet.fauna?.home).toEqual(waiting);
    expect(pet.fauna?.habitatBounds).toBeUndefined();
    for (let i = 0; i < 120; i++) expect(step(pet, [player])).toBe(true);
    expect(pet.position).toEqual(waiting);
    // Another player walks up: the dog joins them.
    const friend: Entity = { ...createPlayer(waiting.wx + 40, waiting.wy), id: 7, wz: 0 };
    expect(stroll(pet, friend, { wx: waiting.wx + 300, wy: 0 }, 64)).toBeLessThan(60);
    expect(gap(pet.position, waiting)).toBeGreaterThan(200);
  });

  it("does not follow a rider or driver, and is not scared off while led", () => {
    const { pet, player } = scene();
    player.parentId = 9;
    player.position.wx = 60;
    step(pet, [player]);
    expect(pet.position).toEqual({ wx: 0, wy: 0 });
    delete player.parentId;
    startleFauna(pet, player.position);
    expect(pet.fauna?.alarmFrom).toBeDefined();
    step(pet, [player]);
    expect(pet.fauna?.alarmFrom).toBeUndefined();
    expect(pet.fauna?.state).toBe("travel");
  });

  it("takes the clear axis around a corner, looks for a way past a wall, then waits", () => {
    const { pet, player } = scene();
    // A wall across the diagonal: only the row y = 0 is open.
    const corridor: WildlifeEnvironment = { ...open, canOccupy: (_, p) => Math.abs(p.wy) < 1 };
    step(pet, [player], corridor);
    player.position = { wx: 120, wy: 120 };
    let reach = 0;
    for (let i = 0; i < 1800; i++) {
      step(pet, [player], corridor);
      reach = Math.max(reach, Math.abs(pet.position.wx - 120));
    }
    // It went along the wall to the leader's column, paced either way for a gap,
    // and then sat down there instead of pacing for ever.
    expect(Math.abs(pet.position.wy)).toBeLessThan(1);
    expect(reach).toBeGreaterThan(40);
    expect(pet.fauna?.state).toBe("rest");
    const waiting = { ...pet.position };
    for (let i = 0; i < 300; i++) step(pet, [player], corridor);
    expect(pet.position).toEqual(waiting);
    // The leader moves on: the dog tries again.
    player.position = { wx: 260, wy: 120 };
    for (let i = 0; i < 120; i++) step(pet, [player], corridor);
    expect(pet.position.wx).toBeGreaterThan(waiting.wx + 60);
  });

  it("steps around something in its way that the planner cannot see", () => {
    const { pet, player } = scene();
    step(pet, [player]);
    player.position = { wx: 0, wy: -150 };
    // A post the planner calls clear, as a climbable prop or another body is.
    const post = { wx: 0, wy: -60 };
    for (let i = 0; i < 900; i++) {
      const before = { ...pet.position };
      leadPet(pet, [player], open, () => {}, DT);
      prepareFaunaTravel(pet, DT);
      pet.position.wx += (pet.motionIntent?.vx ?? 0) * DT;
      pet.position.wy += (pet.motionIntent?.vy ?? 0) * DT;
      // Physics, not the planner, keeps the pet out of the post.
      if (Math.abs(pet.position.wx - post.wx) < 14 && Math.abs(pet.position.wy - post.wy) < 10)
        pet.position = before;
      const motion = pet.fauna?.motion;
      if (motion && motion.elapsed >= motion.duration) settleFauna(pet);
    }
    expect(gap(pet.position, player.position)).toBeLessThan(30);
  });

  const noop = () => {};

  it("a sought pet holds still for someone walking up, and otherwise lives as usual", () => {
    const { pet, player } = scene();
    // Not a quest pet: nothing changes, and a scare stands.
    startleFauna(pet, player.position);
    expect(tendQuestPet(undefined, pet, [player], open, noop, noop)).toBe(false);
    expect(pet.fauna?.state).toBe("startle");
    // Sought: the scare is forgotten, but its ordinary decisions go on.
    expect(tendQuestPet({ part: "sought" }, pet, [player], open, noop, noop)).toBe(false);
    expect(pet.fauna?.alarmFrom).toBeUndefined();
    expect(pet.fauna?.state).toBe("rest");
    expect(pet.position).toEqual({ wx: 0, wy: 0 });
    // Led: the quest owns it.
    expect(tendQuestPet({ part: "led" }, pet, [player], open, noop, noop)).toBe(true);
  });

  it("settles into its new yard when it is released", () => {
    const { pet, player } = scene();
    step(pet, [player]);
    stroll(pet, player, { wx: 200, wy: 0 }, 64);
    const yard = { minX: 100, minY: -40, maxX: 400, maxY: 40 };
    releasePet(pet, { wx: 150, wy: 12 }, yard);
    expect(pet.fauna).toMatchObject({
      state: "travel",
      target: { wx: 150, wy: 12 },
      home: { wx: 150, wy: 12 },
      shelter: { wx: 150, wy: 12 },
      habitatBounds: yard,
    });
    // It walks over to its new home by itself and rests there.
    for (let i = 0; i < 300; i++) {
      prepareFaunaTravel(pet, DT);
      pet.position.wx += (pet.motionIntent?.vx ?? 0) * DT;
      pet.position.wy += (pet.motionIntent?.vy ?? 0) * DT;
      const motion = pet.fauna?.motion;
      if (motion && motion.elapsed >= motion.duration) settleFauna(pet);
    }
    expect(gap(pet.position, { wx: 150, wy: 12 })).toBeLessThan(2);
    expect(pet.fauna?.state).toBe("rest");
  });
});
