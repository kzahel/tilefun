import type { QuestPlan } from "../../quests/Quest.js";
import { edgeHash } from "../RoadGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { parkPlots } from "./ParkQuests.js";
import { type FrontPath, frontPaths } from "./QuestDoors.js";
import { neighbour, questActors } from "./QuestPeople.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";

/** The blanket's middle from whoever asks, in tiles: just east of them. */
const BLANKET = { x: 2.5, y: 0.3 };
/** Apples lie this far from an oak's trunk, in tiles: east and south of it,
 * clear of the trunk and of a cat's owner looking up from the west. */
const WINDFALL: readonly Point[] = [
  { x: 1.8, y: 0.4 },
  { x: 1.1, y: 2 },
  { x: 2.9, y: 1.6 },
];
/** Apples keep this many tiles from park furniture, and from people, whose
 * own things and bubbles need the room. */
const CLEAR = { props: 1.6, people: 3.5 } as const;
const near = (p: { wx: number; wy: number }, x: number, y: number, tiles: number) =>
  Math.abs(p.wx / 16 - x) < tiles && Math.abs(p.wy / 16 - y) < tiles;
/** The cake and the friend are each about this many tiles' walk from the blanket. */
const WALK = 40;

/**
 * A town's picnic: someone waits beside a blanket in a park and asks for three
 * things from around the town, in any order: apples from under a park's oak
 * (or lying elsewhere in the park where there is no oak with room), a cake from
 * somebody at a door (the bakery where the town has one) and a friend from
 * another door (a house for choice), who walks back along. Where the town's
 * doors are all taken, they wait in a park instead. `others` are the town's
 * quests so far; a town whose parks have too little room has no picnic.
 */
export function picnicQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const people = others.flatMap(questActors);
  const [plot, ...rest] = parkPlots(plan, seed, people);
  if (!plot) return undefined;
  const taken = (at: Point) => people.some((p) => p.wx === at.x * 16 && p.wy === at.y * 16);
  const away = ({ x, y }: Point) => Math.abs(x - plot.stand.x) + Math.abs(y - plot.stand.y);
  const doors = frontPaths(plan, false);
  /** The best door with a free edge, and that edge. */
  const door = (cost: (door: FrontPath) => number, not?: FrontPath) => {
    let best: { door: FrontPath; stand: Point; score: number } | undefined;
    for (const candidate of doors) {
      const stand = [candidate.stand, candidate.west].find((at) => !taken(at));
      if (!stand || candidate === not) continue;
      const score = cost(candidate) + Math.abs(away(stand) - WALK);
      if (!best || score < best.score) best = { door: candidate, stand, score };
    }
    return best;
  };
  // A village's few doors are soon taken: whoever has none waits in a park, the
  // farthest free plots from the blanket first.
  const spare = rest.sort((a, b) => away(b.stand) - away(a.stand));
  const bakery = door((d) => (d.lot.buildingType.includes("bakery") ? 0 : 1000));
  const home = door((d) => (d.block.kind === "homes" ? 0 : 1000), bakery?.door);
  const friend = home?.stand ?? spare.shift()?.stand;
  const baker = bakery?.stand ?? spare.shift()?.stand;
  const apples = windfall(plan, seed, others, people, plot.stand) ?? spare.shift()?.things;
  if (!baker || !friend || !apples) return undefined;
  const id = `quest:picnic:${plan.settlementId}`;
  const px = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
  return {
    id,
    kind: "picnic",
    name: "A picnic",
    offer: "Let's have a picnic!",
    picture: "picnic",
    giver: neighbour(`${id}:giver`, plot.stand, seed),
    spread: px({ x: plot.stand.x + BLANKET.x, y: plot.stand.y + BLANKET.y }),
    steps: [
      {
        do: "gather",
        spot: { who: "giver" },
        trail: [],
        line: "Get apples, a cake and a friend!",
        parts: [
          {
            do: "collect",
            spot: { who: "place", at: px(apples[1] ?? plot.stand) },
            item: "apple",
            things: apples.map(px),
          },
          {
            do: "take",
            spot: { who: "person", actor: neighbour(`${id}:baker`, baker, seed) },
            item: "cake",
          },
          {
            do: "bring",
            spot: { who: "person", actor: neighbour(`${id}:friend`, friend, seed) },
            item: "friend",
          },
        ],
      },
      {
        do: "give",
        spot: { who: "giver" },
        trail: [],
        line: "Come and sit down!",
        speaker: "giver",
      },
    ],
  };
}

/** Three apples under a park's oak, where one has room: an oak no cat is stuck
 * in for choice, then the one farthest down a seeded order. */
function windfall(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
  people: readonly { wx: number; wy: number }[],
  blanket: Point,
): Point[] | undefined {
  const props = settlementGreenProps(plan);
  const busy = (wx: number, wy: number) =>
    others.some((quest) => quest.pet?.tree?.wx === wx && quest.pet.tree.wy === wy);
  const oaks = props
    .filter((prop) => prop.propType === "prop-oak-tree")
    .map((oak) => ({
      oak,
      order: edgeHash(oak.wx, oak.wy, seed + 7793) + (busy(oak.wx, oak.wy) ? 1 : 0),
    }))
    .sort((a, b) => a.order - b.order);
  for (const { oak } of oaks) {
    const park = plan.blocks.find(
      ({ kind, bounds: b }) =>
        kind === "park" &&
        oak.wx > b.minX * 16 &&
        oak.wx < b.maxX * 16 &&
        oak.wy > b.minY * 16 &&
        oak.wy < b.maxY * 16,
    );
    if (!park) continue;
    const apples = WINDFALL.map(({ x, y }) => ({ x: oak.wx / 16 + x, y: oak.wy / 16 + y }));
    const free = ({ x, y }: Point) =>
      x > park.bounds.minX + 1 &&
      x < park.bounds.maxX - 1 &&
      y > park.bounds.minY + 1 &&
      y < park.bounds.maxY - 1 &&
      // Not on the blanket.
      Math.abs(x - blanket.x) + Math.abs(y - blanket.y) > 8 &&
      !props.some((p) => p !== oak && near(p, x, y, CLEAR.props)) &&
      !people.some((p) => near(p, x, y, CLEAR.people));
    if (apples.every(free)) return apples;
  }
  return undefined;
}
