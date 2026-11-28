import type { QuestItem, QuestPlan, QuestStepPlan } from "../../quests/Quest.js";
import type { ActorPlacement } from "../Generator.js";
import { edgeHash } from "../RoadGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { neighbour, questActors } from "./QuestPeople.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";

/** A park plot: someone waiting, with room for three things in a row east of them. */
const PLOT = {
  /** Tiles from the park's edge to the nearest plot. */
  inset: 3,
  /** Plots are this far apart, east and south. */
  pitch: { x: 9, y: 6 },
  /** Each thing's place from the person, in tiles: a shallow zigzag, all in sight. */
  things: [
    { x: 2, y: 0.6 },
    { x: 3.5, y: -0.6 },
    { x: 5, y: 0.6 },
  ],
  /** Nothing of a plot is nearer than this to park furniture or another quest's people. */
  clear: 4,
} as const;

/** What somebody can drop: the offer names it, and it is carried back. */
const DROPPED: readonly (readonly [QuestItem, string])[] = [
  ["apple", "apples"],
  ["book", "books"],
  ["letter", "letters"],
];

export type Plot = { stand: Point; things: Point[] };

/** Free plots in a town's parks, each park's in a seeded order: clear of the
 * park's furniture and of `people` already placed. */
export function parkPlots(
  plan: DenseDistrictPlan,
  seed: number,
  people: readonly ActorPlacement[],
) {
  const taken = [...settlementGreenProps(plan), ...people].map((p) => ({
    x: p.wx / 16,
    y: p.wy / 16,
  }));
  const free = (at: Point) =>
    !taken.some((t) => Math.abs(t.x - at.x) < PLOT.clear && Math.abs(t.y - at.y) < PLOT.clear);
  const plots: Plot[] = [];
  for (const park of plan.blocks) {
    if (park.kind !== "park") continue;
    const { minX, minY, maxX, maxY } = park.bounds;
    const reach = (PLOT.things.at(-1)?.x ?? 0) + PLOT.inset;
    const found: Plot[] = [];
    for (let y = minY + PLOT.inset; y <= maxY - PLOT.inset; y += PLOT.pitch.y)
      for (let x = minX + PLOT.inset; x <= maxX - reach; x += PLOT.pitch.x) {
        const stand = { x: x + 0.5, y: y + 0.5 };
        const things = PLOT.things.map((t) => ({ x: stand.x + t.x, y: stand.y + t.y }));
        if ([stand, ...things].every(free)) found.push({ stand, things });
      }
    const order = (plot: Plot) => edgeHash(plot.stand.x * 16, plot.stand.y * 16, seed + 7759);
    plots.push(...found.sort((a, b) => order(a) - order(b)));
  }
  return plots;
}

/**
 * A town's easy quests, each on its own plot of a park with everything in
 * sight of whoever asks: a high five (one press), dropped things to walk over
 * and bring back, flowers to water one press each, and branches or litter to
 * clear with a tool from the hotbar. A town has as many as its parks have room
 * for, in that order; `others` are the town's quests so far.
 */
export function parkQuests(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan[] {
  const plots = parkPlots(plan, seed, others.flatMap(questActors));
  const pick = (salt: number) => edgeHash(plan.bounds.minX, plan.bounds.minY, seed + salt);
  const [dropped, plural] =
    DROPPED[Math.floor(pick(7763) * DROPPED.length)] ?? (["apple", "apples"] as const);
  const litter = pick(7789) < 0.5;
  const px = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
  /** A step done at each of a plot's things. */
  const at = (plot: Plot, step: Omit<QuestStepPlan, "spot" | "things" | "trail">) => ({
    ...step,
    spot: { who: "place" as const, at: px(plot.things[1] ?? plot.stand) },
    things: plot.things.map(px),
    trail: [],
  });
  const formulas: ((plot: Plot) => Omit<QuestPlan, "id" | "giver">)[] = [
    () => ({
      kind: "greet",
      name: "High five",
      offer: "High five!",
      word: "High five",
      picture: "hand",
      steps: [],
    }),
    (plot) => ({
      kind: "collect",
      name: `Pick up ${plural}`,
      offer: `I dropped my ${plural}!`,
      picture: dropped,
      steps: [
        at(plot, { do: "collect", item: dropped, line: "Pick them up!" }),
        { do: "give", spot: { who: "giver" }, trail: [], line: "Bring them back!" },
      ],
    }),
    (plot) => ({
      kind: "tend",
      name: "Water the flowers",
      offer: "My flowers are thirsty!",
      picture: "flower",
      handed: "watering-can",
      steps: [at(plot, { do: "use", item: "flower", word: "Water", line: "Water the flowers!" })],
    }),
    (plot) =>
      litter
        ? {
            kind: "clear",
            name: "Clean up litter",
            offer: "What a mess!",
            picture: "litter",
            steps: [
              at(plot, {
                do: "use",
                item: "litter",
                tool: "stick",
                word: "Pick up",
                line: "Pick up the litter!",
              }),
            ],
          }
        : {
            kind: "clear",
            name: "Chop the branches",
            offer: "Branches fell down!",
            picture: "branch",
            steps: [
              at(plot, {
                do: "use",
                item: "branch",
                tool: "axe",
                word: "Chop",
                line: "Chop them up!",
              }),
            ],
          },
  ];
  return formulas.flatMap((formula, i) => {
    const plot = plots[i];
    if (!plot) return [];
    const quest = formula(plot);
    const id = `quest:${quest.kind}:${plan.settlementId}`;
    return [{ ...quest, id, giver: neighbour(`${id}:giver`, plot.stand, seed) }];
  });
}
