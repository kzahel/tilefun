import { CHUNK_SIZE_PX } from "../../config/constants.js";
import { Direction } from "../../entities/Entity.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { type QuestTow, questTowIdentity } from "../../quests/QuestDelivery.js";
import { neighbour } from "./QuestPeople.js";
import type { VehicleDepot } from "./VehicleDepotPlanner.js";

export function towHomeQuest(depot: VehicleDepot, seed: number): QuestPlan | undefined {
  const vehicle = depot.vehicles.find(({ model }) => model === "tow-truck");
  if (!vehicle) return undefined;
  const { x, y } = depot.center;
  const id = `${depot.id}:tow-home`;
  const at = (dx: number, dy: number) => ({ wx: (x + dx) * 16, wy: (y + dy) * 16 });
  const giver = neighbour(`${id}:mechanic`, { x: x - 17, y: y - 5 }, seed);
  const spawn = {
    identity: questTowIdentity(
      Math.floor(giver.wx / CHUNK_SIZE_PX),
      Math.floor(giver.wy / CHUNK_SIZE_PX),
      id,
    ),
    model: "race-coupe",
    ...at(-39, 0),
    facing: Direction.Right,
  };
  const subject: QuestTow = { kind: "tow", spawn };
  return {
    id,
    kind: "tow-home",
    name: "Tow it home",
    picture: "race-car",
    giver,
    offer: "A car broke down!",
    feedback: { thanks: "You fixed it. Thanks!" },
    steps: [
      {
        do: "deliver",
        spot: { who: "place", at: at(-18, 0) },
        delivery: { vehicle, vehiclePicture: "tow-truck", subject, halfSize: 36 },
        destination: "drop-square",
        trail: [],
        line: "Tow it back here!",
        speaker: "giver",
      },
    ],
  };
}
