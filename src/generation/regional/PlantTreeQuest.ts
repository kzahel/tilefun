import { aabbOverlapsPropWalls } from "../../entities/collision.js";
import type { PositionComponent } from "../../entities/Entity.js";
import { createProp } from "../../entities/PropFactories.js";
import { type QuestPlan, questSeat, questSpotAt } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import type { DistrictBlock } from "./DistrictPlan.js";
import { frontPaths } from "./QuestDoors.js";
import { neighbour, questActors } from "./QuestPeople.js";
import { KERB, parkSide, parkSideTrail } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { greenSurfaceAt } from "./SettlementGreen.js";
import { settlementGreenProps } from "./SettlementPets.js";

const CLEAR = 4 * 16;
const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });

/** Room for a player along a straight leg or entering a prompt near its end. */
function openWalk(props: readonly ReturnType<typeof createProp>[], from: Point, to: Point) {
  const a = pixels(from),
    b = pixels(to);
  const box = {
    left: Math.min(a.wx, b.wx) - 10,
    right: Math.max(a.wx, b.wx) + 10,
    top: Math.min(a.wy, b.wy) - 10,
    bottom: Math.max(a.wy, b.wy) + 10,
  };
  return props.every((prop) => !aabbOverlapsPropWalls(box, prop.position, prop, 0, 24));
}

function occupied(quest: QuestPlan): PositionComponent[] {
  const places = quest.steps.flatMap((step) =>
    [step, ...(step.parts ?? [])].flatMap((s) => [questSpotAt(quest, s), ...(s.things ?? [])]),
  );
  places.push(quest.giver);
  if (quest.pet?.tree) places.push(quest.pet.tree);
  if (quest.spread) places.push(quest.spread, questSeat(quest.spread, 0));
  return places;
}

/** From the edge of a park on a clear row, leaving room around the new tree. */
function plantingSpot(
  plan: DenseDistrictPlan,
  others: readonly QuestPlan[],
  stand: Point,
  home: DistrictBlock,
) {
  const furniture = settlementGreenProps(plan);
  const props = furniture.map((p) => createProp(p.propType, p.wx, p.wy));
  const reserved = [...furniture, ...others.flatMap(occupied)];
  let best: { at: Point; park: DistrictBlock; score: number } | undefined;
  for (const park of plan.blocks) {
    if (park.kind !== "park") continue;
    const { minX, maxX, minY, maxY } = park.bounds;
    for (let y = minY + 4.5; y <= maxY - 4; y += 2) {
      for (const x of [minX + 4.5, maxX - 4.5]) {
        if (greenSurfaceAt(plan, Math.floor(x), Math.floor(y)) !== RoadType.None) continue;
        const at = { x, y };
        const side = parkSide(park, at);
        const { wx, wy } = pixels(at);
        if (reserved.some((p) => Math.abs(p.wx - wx) < CLEAR && Math.abs(p.wy - wy) < CLEAR))
          continue;
        if (!openWalk(props, { x: side, y }, at)) continue;
        const score =
          Math.abs(stand.x - side) + Math.abs(home.bounds.maxY + KERB - y) + Math.abs(side - x);
        if (!best || score < best.score) best = { at, park, score };
      }
    }
  }
  return best;
}

export function plantTreeQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const nursery = plan.civicSites?.find((site) => site.kind === "nursery");
  if (!nursery) return undefined;
  const door = frontPaths(plan, false).find(
    ({ block, lot }) =>
      nursery.id === `${block.id}:nursery` && lot.buildingType === "prop-city-civic-nursery",
  );
  if (!door) return undefined;

  const people = others.flatMap(questActors);
  const props = nursery.props.map((p) => createProp(p.propType, p.wx, p.wy));
  // Prefer the door. When both sides are taken, the gardener waits by the
  // nursery frontage with a clear route down to the sidewalk.
  const frontage = [-3, 3, -5, 5].map((dx) => ({
    x: door.lot.entrance.x + dx,
    y: door.stand.y,
  }));
  const stand = [door.stand, door.west, ...frontage].find((at) => {
    const { wx, wy } = pixels(at);
    return (
      at.x > door.block.bounds.minX + 1 &&
      at.x < door.block.bounds.maxX - 1 &&
      people.every((p) => Math.hypot(p.wx - wx, p.wy - wy) >= 24) &&
      openWalk(props, at, { x: at.x, y: door.block.bounds.maxY + KERB })
    );
  });
  if (!stand) return undefined;
  const spot = plantingSpot(plan, others, stand, door.block);
  if (!spot) return undefined;
  const id = `quest:plant-tree:${plan.settlementId}`;
  return {
    id,
    kind: "plant-tree",
    name: "Plant a tree",
    offer: "Help me plant a tree!",
    picture: "sapling",
    giver: neighbour(`${id}:giver`, stand, seed),
    handed: "sapling",
    steps: [
      {
        do: "use",
        spot: { who: "place", at: pixels(spot.at) },
        trail: parkSideTrail(stand, door.block, spot.park, spot.at),
        line: "Plant it in the park!",
        word: "Plant",
        result: { item: "young-tree", size: 32 },
      },
    ],
  };
}
