import { Direction } from "../../entities/Entity.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { QuestGate } from "../../quests/QuestGates.js";
import { neighbour } from "./QuestPeople.js";
import type { Racetrack } from "./RacetrackPlanner.js";
import type { DepotVehicle } from "./VehicleDepotPlanner.js";

export function lapCar({ id, center: { x, y } }: Racetrack): DepotVehicle {
  return {
    identity: `placed-vehicle-v1:${id}:lap-car`,
    model: "rosso-coupe",
    wx: (x + 4) * 16,
    wy: (y - 20.5) * 16,
    facing: Direction.Right,
  };
}

export function lapSpectators({ id, center: { x, y } }: Racetrack, seed: number) {
  return [
    neighbour(`${id}:finish-spectator:0`, { x: x + 7, y: y - 18 }, seed),
    neighbour(`${id}:finish-spectator:1`, { x: x + 11, y: y - 18.5 }, seed),
  ];
}

export function oneLapQuest(track: Racetrack, seed: number): QuestPlan {
  const { x, y } = track.center;
  const id = `${track.id}:one-lap`;
  const at = (dx: number, dy: number) => ({ wx: (x + dx) * 16, wy: (y + dy) * 16 });
  const gate = (dx: number, dy: number, forward: QuestGate["forward"]): QuestGate => ({
    at: at(dx, dy),
    forward,
    halfWidth: 8 * 16,
  });
  // Follow the ambient racers clockwise. The last gate shares the painted stripe.
  const finish = gate(1, -28, [1, 0]);
  return {
    id,
    kind: "one-lap",
    name: "One lap",
    picture: "race-flag",
    giver: neighbour(`${id}:marshal`, { x: x - 3, y: y - 18 }, seed),
    witnesses: lapSpectators(track, seed),
    offer: "Drive one lap!",
    feedback: { thanks: "Great lap!" },
    steps: [
      {
        do: "gates",
        spot: { who: "place", at: finish.at },
        item: "race-gate",
        gateRun: {
          gates: [gate(52, 0, [0, 1]), gate(0, 28, [-1, 0]), gate(-52, 0, [0, -1]), finish],
        },
        result: { item: "race-flag", at: at(1, -18), size: 30 },
        trail: [],
        line: "Go through the gates!",
      },
    ],
  };
}
