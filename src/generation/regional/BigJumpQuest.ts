import { Direction } from "../../entities/Entity.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { QuestGate } from "../../quests/QuestGates.js";
import { JUMP_WIDTH, jumpPlacements, jumpSlabs } from "./JumpProfiles.js";
import type { MotocrossPark } from "./MotocrossPlanner.js";
import { neighbour } from "./QuestPeople.js";

export function bigJumpQuest(park: MotocrossPark, seed: number): QuestPlan | undefined {
  const car = park.vehicles.find(
    ({ identity, model }) =>
      identity.startsWith(`placed-vehicle-v1:${park.id}:start:`) && model === "rally-hatchback",
  );
  if (!car) return;
  const id = `${park.id}:big-jump`;
  const first = park.props.find(({ featureId }) => featureId === `${park.id}:jump:sky:0:0`);
  const slabs = jumpSlabs("sky");
  const foot = slabs[0];
  const lip = slabs.filter(({ run }) => run === 0).at(-1);
  if (!first || !foot || !lip) return;
  const startX = first.wx - (foot.start + foot.end) / 2;
  const laneY = first.wy - JUMP_WIDTH / 2;
  if (car.facing !== Direction.Right || car.wy !== laneY || startX - car.wx < 16 * 16) return;
  const expected = jumpPlacements("sky", "e", startX, laneY, `${park.id}:jump:sky`);
  if (
    !expected.every((slab) =>
      park.props.some(
        (prop) =>
          prop.featureId === slab.featureId &&
          prop.propType === slab.propType &&
          prop.wx === slab.wx &&
          prop.wy === slab.wy,
      ),
    )
  )
    return;
  // A car that rolls off the lip falls below this line. A straight,
  // unboosted run from the parked rally car clears it above the lip.
  const gate: QuestGate = {
    at: { wx: startX + lip.end + 56, wy: laneY },
    forward: [1, 0],
    halfWidth: JUMP_WIDTH / 2,
    airborne: true,
    minHeight: lip.z + lip.rise,
  };
  const witnesses = park.actors
    .filter(({ featureId }) => featureId.startsWith(`${park.id}:spectator:`))
    .sort((a, b) => Math.abs(a.wx - gate.at.wx) - Math.abs(b.wx - gate.at.wx))
    .slice(0, 3);
  if (!witnesses.length) return;
  const reward = { wx: gate.at.wx, wy: laneY + JUMP_WIDTH / 2 + 16 };
  return {
    id,
    kind: "big-jump",
    name: "Big jump",
    picture: "jump-gate",
    giver: neighbour(`${id}:driver`, { x: park.start.x - 1.5, y: park.start.y + 1 }, seed),
    witnesses,
    offer: "Do a big jump!",
    feedback: { thanks: "You did it!" },
    steps: [
      {
        do: "gates",
        spot: { who: "place", at: reward },
        item: "jump-gate",
        gateRun: { gates: [gate], landing: { retryLine: "Faster!" } },
        result: {
          item: "jump-star",
          size: 24,
          at: { wx: startX + lip.end - 12, wy: laneY - JUMP_WIDTH / 2 - 12 },
        },
        trail: [],
        line: "Drive straight through the gold arch!",
      },
    ],
  };
}
