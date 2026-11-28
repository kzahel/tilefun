import { CIVIC_SCENERY } from "../../entities/CivicScenery.js";
import type { PositionComponent } from "../../entities/Entity.js";
import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { gap } from "../../shared/gap.js";
import { required } from "../../shared/required.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { type Door, frontPaths } from "./QuestDoors.js";
import { neighbour, questActors } from "./QuestPeople.js";
import { frontPathTrail, KERB, openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";

const FIRST_BOX_WALK = 2450;
const ROUND_HOP = 1500;
const MAILBOX_APPROACH = 24;
const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
const tiles = ({ wx, wy }: PositionComponent) => ({ x: wx / 16, y: wy / 16 });

interface Mailbox extends Door {
  at: PositionComponent;
}

type Approach = { points: PositionComponent[]; length: number };
type Routes = ReadonlyMap<Mailbox, Approach | undefined>;

/** Prefer a short start and two short hops that link all three boxes. The
 * longer hop remains available so a player can choose any order. */
function shortestRound(approaches: Routes, links: ReadonlyMap<Mailbox, Routes>) {
  const hop = (a: Mailbox, b: Mailbox) =>
    Math.max(links.get(a)?.get(b)?.length ?? Infinity, links.get(b)?.get(a)?.length ?? Infinity);
  const reached = [...approaches].flatMap(([box, path]) => (path ? [{ box, path }] : []));
  let best: Mailbox[] | undefined;
  let distance = Infinity;
  for (const [i, a] of reached.entries())
    for (const [j, b] of reached.slice(i + 1).entries())
      for (const c of reached.slice(i + j + 2)) {
        const first = Math.min(a.path.length, b.path.length, c.path.length);
        const [short = Infinity, next = Infinity, longest] = [
          hop(a.box, b.box),
          hop(a.box, c.box),
          hop(b.box, c.box),
        ].sort((a, b) => a - b);
        if (first > FIRST_BOX_WALK || next > ROUND_HOP || !Number.isFinite(longest)) continue;
        const score = first + short + next;
        if (score >= distance) continue;
        distance = score;
        best = [a.box, b.box, c.box];
      }
  return best;
}

/** A postal worker and three existing blue boxes connected by clear sidewalk walks. */
export function mailRoundQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const sites = plan.civicSites ?? [];
  const postal = sites.filter(({ kind }) => kind === "postal-depot" || kind === "post");
  if (!postal.length) return undefined;
  const furnishings = [...(plan.neighborhoodProps ?? []), ...sites.flatMap((site) => site.props)];
  const mailboxes: Mailbox[] = furnishings.flatMap(({ propType, wx, wy }) => {
    if (propType !== "prop-civic-mailbox") return [];
    const { x, y } = tiles({ wx, wy });
    const block = plan.blocks.find(
      ({ bounds: b }) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY,
    );
    return block
      ? [{ block, at: { wx, wy }, stand: tiles({ wx, wy: wy + MAILBOX_APPROACH }) }]
      : [];
  });
  if (mailboxes.length < 3) return undefined;
  const props = [
    ...plan.blocks.flatMap((block) =>
      block.lots.map((lot) => createProp(lot.buildingType, lot.anchor.x * 16, lot.anchor.y * 16)),
    ),
    ...[...furnishings, ...settlementGreenProps(plan)].map(({ propType, wx, wy }) =>
      createProp(propType, wx, wy),
    ),
  ];
  const people = [...plan.actors, ...others.flatMap(questActors)];
  const route = (from: Door, to: Door) => {
    const points = frontPathTrail(from, to);
    let length = 0;
    for (const [i, at] of points.entries()) {
      const next = points[i + 1];
      if (!next) break;
      if (!openQuestWalk(props, tiles(at), tiles(next))) return undefined;
      length += gap(at, next);
    }
    return { points, length };
  };
  const links = new Map(
    mailboxes.map((a) => [
      a,
      new Map(mailboxes.filter((b) => a !== b).map((b) => [b, route(a, b)])),
    ]),
  );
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
        [...people, ...site.actors].some((p) => gap(p, at) < 20) ||
        site.vehicles.some((v) => gap(v, at) < 48) ||
        !openQuestWalk(props, stand, { x: stand.x - 1, y: door.block.bounds.maxY + KERB })
      )
        continue;
      const from = { block: door.block, stand };
      const approaches = new Map(mailboxes.map((box) => [box, route(from, box)]));
      const boxes = shortestRound(approaches, links);
      if (!boxes) continue;
      const things = boxes.map(({ at }) => at);
      const id = `quest:mail-round:${plan.settlementId}`;
      return {
        id,
        kind: "mail-round",
        name: "Mail round",
        offer: "Help me post the letters!",
        picture: "letters",
        giver: neighbour(`${id}:giver`, stand, seed),
        handed: "letters",
        feedback: { thanks: "All delivered! Thank you!" },
        steps: [
          {
            do: "use",
            spot: { who: "place", at },
            things,
            item: "letter",
            fixtureHeight: CIVIC_SCENERY.mailbox[6] - 4,
            result: { item: "mailbox-flag", size: 13 },
            thingTrails: boxes.map((to) => [
              required(approaches.get(to)).points,
              ...boxes
                .filter((box) => box !== to)
                .map((box) => required(links.get(box)?.get(to)).points),
            ]),
            word: "Post",
            trail: [],
            line: "Post one in each mailbox!",
          },
        ],
      };
    }
  }
  return undefined;
}
