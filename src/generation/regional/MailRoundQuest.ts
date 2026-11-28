import { CIVIC_SCENERY } from "../../entities/CivicScenery.js";
import type { PositionComponent } from "../../entities/Entity.js";
import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { gap } from "../../shared/gap.js";
import { required } from "../../shared/required.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { type Door, frontPaths } from "./QuestDoors.js";
import { neighbour, questActors } from "./QuestPeople.js";
import { corners, KERB, openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";

/** Including the walk from the worker, even if the boxes are visited in reverse. */
export const MAX_MAIL_ROUND_WALK = 2200;
const MAILBOX = "prop-civic-mailbox";
const STOP_SPACING = 104;
const APPROACH = 24;
/** Reuse a real box when the extra walk costs about a few dozen steps or less. */
const ADDED_BOX_COST = 96;
const CANDIDATES = 16;

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
const tiles = ({ wx, wy }: PositionComponent) => ({ x: wx / 16, y: wy / 16 });

interface Mailbox extends Door {
  at: PositionComponent;
  row: number;
  added?: FeaturePlacement;
}

type Approach = { points: PositionComponent[]; length: number };
type Stop = { box: Mailbox; fromGiver: Approach };
type SidewalkStop = Door & { row: number };

function boxAt(
  block: Door["block"],
  at: PositionComponent,
  approach = APPROACH,
  added?: FeaturePlacement,
): Mailbox {
  return {
    block,
    at,
    row: approach > 0 ? block.bounds.maxY + KERB : block.bounds.minY - KERB,
    stand: tiles({ wx: at.wx, wy: at.wy + approach }),
    ...(added ? { added } : {}),
  };
}

function existingBoxes(plan: DenseDistrictPlan, furnishings: readonly FeaturePlacement[]) {
  return furnishings.flatMap((prop) => {
    if (prop.propType !== MAILBOX) return [];
    const { x, y } = tiles(prop);
    const block = plan.blocks.find(
      ({ bounds: b }) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY,
    );
    return block ? [boxAt(block, { wx: prop.wx, wy: prop.wy })] : [];
  });
}

/** Land-side edge of the residential sidewalk, clear of the door paths even
 * when both sides already have a quest actor. */
function spareBoxes(plan: DenseDistrictPlan, existing: readonly Mailbox[], id: string) {
  const civicBlocks = new Set(
    plan.civicSites?.map((site) => site.id.slice(0, -(site.kind.length + 1))),
  );
  return plan.blocks.flatMap((block) => {
    if (block.kind !== "homes" || !block.lots.length || civicBlocks.has(block.id)) return [];
    const b = block.bounds;
    const paths = plan.entrancePaths?.filter((p) => block.lots.some((l) => l.id === p.lotId));
    if (!paths?.length) return [];
    const boxes: Mailbox[] = [];
    for (const [y, approach] of [
      [b.maxY - 1, APPROACH],
      [b.minY + 1, -APPROACH],
    ] as const)
      for (let x = b.minX + 2; x <= b.maxX - 2; x += 2) {
        if (
          paths.some(
            ({ bounds }) =>
              x > bounds.minX - 1 &&
              x < bounds.maxX + 1 &&
              y > bounds.minY - 1 &&
              y < bounds.maxY + 1,
          )
        )
          continue;
        const at = pixels({ x, y });
        if (existing.some((box) => gap(box.at, at) < STOP_SPACING)) continue;
        boxes.push(
          boxAt(block, at, approach, {
            ...at,
            featureId: `${id}:box:${x},${y}`,
            propType: MAILBOX,
          }),
        );
      }
    return boxes;
  });
}

/** Use the closer block corner for a change of street. Mailboxes may face
 * either sidewalk, staying on the land side and out of the walking lane. */
function sidewalkTrail(from: SidewalkStop, to: SidewalkStop) {
  const cost = (x: number) => Math.abs(from.stand.x - x) + Math.abs(to.stand.x - x);
  const sides = [from.block, to.block].flatMap(({ bounds }) => [
    bounds.minX - KERB,
    bounds.maxX + KERB,
  ]);
  const side = required(sides.sort((a, b) => cost(a) - cost(b))[0]);
  return corners([
    from.stand,
    { x: from.stand.x, y: from.row },
    ...(from.row === to.row
      ? []
      : [
          { x: side, y: from.row },
          { x: side, y: to.row },
        ]),
    { x: to.stand.x, y: to.row },
    to.stand,
  ]);
}

/** Every ordering must fit the walking budget. Prefer the shortest route, with
 * a small allowance for keeping blue boxes that are already by the sidewalk. */
function roundScore(stops: readonly Stop[], leg: (a: Mailbox, b: Mailbox) => Approach | undefined) {
  let shortest = Infinity;
  for (const first of stops)
    for (const second of stops) {
      if (first === second) continue;
      const third = required(stops.find((stop) => stop !== first && stop !== second));
      const length =
        first.fromGiver.length +
        (leg(first.box, second.box)?.length ?? Infinity) +
        (leg(second.box, third.box)?.length ?? Infinity);
      if (length > MAX_MAIL_ROUND_WALK) return Infinity;
      shortest = Math.min(shortest, length);
    }
  return shortest + stops.filter(({ box }) => box.added).length * ADDED_BOX_COST;
}

function shortRound(stops: readonly Stop[], leg: (a: Mailbox, b: Mailbox) => Approach | undefined) {
  let best: Stop[] | undefined;
  let score = Infinity;
  for (const [i, a] of stops.entries())
    for (const [j, b] of stops.slice(i + 1).entries()) {
      if (gap(a.box.at, b.box.at) < STOP_SPACING) continue;
      for (const c of stops.slice(i + j + 2)) {
        if (gap(a.box.at, c.box.at) < STOP_SPACING || gap(b.box.at, c.box.at) < STOP_SPACING)
          continue;
        const round = [a, b, c];
        const next = roundScore(round, leg);
        if (next >= score) continue;
        score = next;
        best = round;
      }
    }
  return best;
}

function mailPlan(
  id: string,
  seed: number,
  stand: Point,
  stops: readonly Stop[],
  leg: (a: Mailbox, b: Mailbox) => Approach | undefined,
): QuestPlan & { mailboxes: readonly FeaturePlacement[] } {
  return {
    id,
    kind: "mail-round",
    name: "Mail round",
    offer: "Help me post the letters!",
    picture: "letters",
    giver: neighbour(`${id}:giver`, stand, seed),
    handed: "letters",
    feedback: { thanks: "All delivered! Thank you!" },
    mailboxes: stops.flatMap(({ box }) => (box.added ? [box.added] : [])),
    steps: [
      {
        do: "use",
        spot: { who: "place", at: pixels(stand) },
        things: stops.map(({ box }) => box.at),
        item: "letter",
        fixtureHeight: CIVIC_SCENERY.mailbox[6] - 4,
        result: { item: "mailbox-flag", size: 13 },
        thingTrails: stops.map((to) => [
          to.fromGiver.points,
          ...stops
            .filter((from) => from !== to)
            .map((from) => required(leg(from.box, to.box)).points),
        ]),
        word: "Post",
        trail: [],
        line: "Post one in each mailbox!",
      },
    ],
  };
}

/** A postal worker and a short walk to three blue boxes, installed beside
 * residential sidewalks wherever the town needs nearer stops. */
export function mailRoundQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): ReturnType<typeof mailPlan> | undefined {
  const sites = plan.civicSites ?? [];
  const postal = sites.filter(({ kind }) => kind === "postal-depot" || kind === "post");
  if (!postal.length) return undefined;
  const id = `quest:mail-round:${plan.settlementId}`;
  const furnishings = [...(plan.neighborhoodProps ?? []), ...sites.flatMap((site) => site.props)];
  const existing = existingBoxes(plan, furnishings);
  const props = [
    ...plan.blocks.flatMap((block) =>
      block.lots.map((lot) => createProp(lot.buildingType, lot.anchor.x * 16, lot.anchor.y * 16)),
    ),
    ...[...furnishings, ...settlementGreenProps(plan)].map(({ propType, wx, wy }) =>
      createProp(propType, wx, wy),
    ),
  ];
  const people = [
    ...plan.actors,
    ...others.flatMap(questActors),
    ...sites.flatMap((s) => s.actors),
  ];
  const clear = (at: PositionComponent, distance: number) =>
    people.every((person) => gap(person, at) >= distance);
  const candidates = [
    ...existing,
    ...spareBoxes(plan, existing, id).filter(
      ({ at }) => clear(at, 32) && openQuestWalk(props, tiles(at), tiles(at)),
    ),
  ];
  const route = (from: SidewalkStop, to: SidewalkStop): Approach | undefined => {
    const points = sidewalkTrail(from, to);
    let length = 0;
    for (const [i, at] of points.entries()) {
      const next = points[i + 1];
      if (!next) break;
      if (!openQuestWalk(props, tiles(at), tiles(next))) return undefined;
      length += gap(at, next);
    }
    return { points, length };
  };
  const links = new Map<Mailbox, Map<Mailbox, Approach | undefined>>();
  const leg = (from: Mailbox, to: Mailbox) => {
    let destinations = links.get(from);
    if (!destinations) {
      destinations = new Map();
      links.set(from, destinations);
    }
    if (!destinations.has(to)) destinations.set(to, route(from, to));
    return destinations.get(to);
  };
  for (const door of frontPaths(plan, false)) {
    const site = postal.find(
      ({ id, kind }) =>
        id === `${door.block.id}:${kind}` && door.lot.buildingType === `prop-city-civic-${kind}`,
    );
    if (!site) continue;
    const stands = [
      door.west,
      door.stand,
      ...[-3.5, 3.5].map((dx) => ({ x: door.lot.entrance.x + dx, y: door.stand.y })),
    ];
    for (const stand of stands) {
      const at = pixels(stand);
      if (
        stand.x <= door.block.bounds.minX + 1 ||
        stand.x >= door.block.bounds.maxX - 1 ||
        !clear(at, 20) ||
        site.vehicles.some((v) => gap(v, at) < 48) ||
        !openQuestWalk(props, stand, { x: stand.x - 1, y: door.block.bounds.maxY + KERB })
      )
        continue;
      const from = { block: door.block, stand, row: door.block.bounds.maxY + KERB };
      const stops = candidates
        .flatMap((box) => {
          const distance = gap(at, box.at);
          if (distance < STOP_SPACING || distance > MAX_MAIL_ROUND_WALK) return [];
          const fromGiver = route(from, box);
          return fromGiver && fromGiver.length < MAX_MAIL_ROUND_WALK ? [{ box, fromGiver }] : [];
        })
        .sort((a, b) => a.fromGiver.length - b.fromGiver.length);
      const nearby = [...stops.filter(({ box }) => !box.added), ...stops.slice(0, CANDIDATES)];
      const round = shortRound([...new Set(nearby)], leg);
      if (round) return mailPlan(id, seed, stand, round, leg);
    }
  }
  return undefined;
}
