import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { civicPaving } from "./CivicSites.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { neighbour, questLocations } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
const CLEAR = 32;

/** A caretaker by the gate and three places to stop along the garden's path. */
export function lanternQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const garden = plan.civicSites?.find((site) => site.kind === "cemetery");
  if (!garden) return undefined;
  const gate = garden.props.find((prop) => prop.propType === "prop-civic-gate");
  if (!gate) return undefined;
  const block = plan.blocks.find((block) => garden.id === `${block.id}:cemetery`);
  if (!block) return undefined;
  const props = [
    ...garden.props.map((prop) => createProp(prop.propType, prop.wx, prop.wy)),
    ...block.lots.map((lot) => createProp(lot.buildingType, lot.anchor.x * 16, lot.anchor.y * 16)),
  ];
  const reserved = [
    ...garden.props,
    ...garden.actors,
    ...(plan.neighborhoodProps ?? []),
    ...others.flatMap(questLocations),
  ];
  const room = (at: Point) => {
    const { minX, minY, maxX, maxY } = garden.bounds;
    return (
      at.x > minX + 1 &&
      at.x < maxX - 1 &&
      at.y > minY + 1 &&
      at.y < maxY &&
      reserved.every((point) => gap(pixels(at), point) >= CLEAR) &&
      openQuestWalk(props, at, at)
    );
  };
  const pathX = gate.wx / 16;
  const gateY = gate.wy / 16;
  const stand = [2, -2]
    .map((dx) => ({ x: pathX + dx, y: gateY + 2 }))
    .find((at) => {
      const y = at.y + 2;
      return room(at) && openQuestWalk(props, { x: at.x - 1, y }, { x: pathX, y });
    });
  if (!stand) return undefined;
  const entry = { x: pathX, y: stand.y + 2 };
  // Leave the middle clear for walking through the gate. The first lantern is
  // beyond the arch, and the three rings are more than two prompt reaches apart.
  const row = [2, -3.5, -9];
  const things = row.map((dy) => {
    const y = garden.center.y + dy;
    const approach = { x: pathX, y };
    if (!openQuestWalk(props, entry, approach)) return undefined;
    return [0.5, -0.5]
      .map((dx) => ({ x: pathX + dx, y }))
      .find(
        (at) =>
          room(at) &&
          civicPaving(garden, Math.floor(at.x), Math.floor(at.y)) === RoadType.CityPavement,
      );
  });
  const [first, middle, last] = things;
  if (!first || !middle || !last) return undefined;
  const id = `quest:light-lanterns:${plan.settlementId}`;
  return {
    id,
    kind: "light-lanterns",
    name: "Light the lanterns",
    offer: "Help me light the lanterns!",
    feedback: { quiet: true, thanks: "Thank you for helping." },
    picture: "taper",
    handed: "taper",
    giver: neighbour(`${id}:giver`, stand, seed),
    steps: [
      {
        do: "use",
        spot: { who: "place", at: pixels(middle) },
        things: [first, middle, last].map(pixels),
        item: "lantern",
        word: "Light",
        line: "Light each lantern!",
        trail: [],
        result: { item: "lit-lantern", size: 24 },
      },
    ],
  };
}
