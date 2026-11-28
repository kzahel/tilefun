import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { QuestDeliveryPlan } from "../../quests/QuestDelivery.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { type DenseDistrictPlan, denseSurfaceAt } from "./DenseDistrictPlanner.js";
import { frontPaths } from "./QuestDoors.js";
import { neighbour, questLocations } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });

export function smokeQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const station = plan.civicSites?.find(({ kind }) => kind === "fire");
  const vehicle = station?.vehicles.find(({ model }) => model === "fire-truck-ladder-1");
  if (!station || !vehicle) return undefined;
  const door = frontPaths(plan, false).find(
    ({ lot }) => lot.buildingType === "prop-city-civic-fire",
  );
  if (!door) return undefined;
  const { x } = station.center;
  const street = plan.streets.find(({ points, width, sidewalk }) => {
    const [a, b] = points;
    return (
      a &&
      b &&
      a.y === b.y &&
      x > a.x &&
      x < b.x &&
      a.y - width / 2 - sidewalk === door.block.bounds.maxY
    );
  });
  if (!street) return undefined;
  const row = street.points[0]?.y ?? 0;

  const props = [
    ...plan.blocks.flatMap(({ lots }) =>
      lots.map(({ buildingType, anchor }) =>
        createProp(buildingType, anchor.x * 16, anchor.y * 16),
      ),
    ),
    ...[
      ...(plan.neighborhoodProps ?? []),
      ...(plan.civicSites ?? []).flatMap((site) => site.props),
      ...settlementGreenProps(plan),
    ].map(({ propType, wx, wy }) => createProp(propType, wx, wy)),
  ];
  const taken = [...others.flatMap(questLocations), ...plan.actors];
  const clear = (at: Point, reach: number) =>
    taken.every((p) => gap(pixels(at), p) >= reach) && openQuestWalk(props, at, at);
  const stand = [-6, 6, -8, 8, -10, 10]
    .map((dx) => ({ x: x + dx, y: door.block.bounds.maxY - 0.75 }))
    .find((at) => clear(at, 55) && openQuestWalk(props, at, { x: at.x - 1, y: at.y + 2 }));
  if (!stand) return undefined;

  const lanes = plan.streets.filter(({ points: [a, b] }) => a && b && a.x === b.x);
  for (let distance = 28; distance <= 58; distance += 2)
    for (const direction of [1, -1]) {
      const column = x + distance * direction;
      if (lanes.some(({ points: [a], width }) => a && Math.abs(column - a.x) < width / 2 + 7))
        continue;
      const park = { x: column, y: row };
      const road = denseSurfaceAt(plan, Math.floor(column), row);
      if (road !== RoadType.CityAsphalt && road !== RoadType.CityLineHBottom) continue;
      for (const side of [-1, 1]) {
        const bin = { x: column, y: row + side * (street.width / 2 + 1.5) };
        const watchers = [-4, 4].map((dx) => ({ x: column + dx, y: bin.y + side * 0.75 }));
        if (
          ![bin, ...watchers].every(
            (at) =>
              denseSurfaceAt(plan, Math.floor(at.x), Math.floor(at.y)) === RoadType.CityPavement &&
              clear(at, 44),
          )
        )
          continue;
        return smokePlan(station.id, seed, vehicle, stand, park, bin, watchers);
      }
    }
  return undefined;
}

function smokePlan(
  stationId: string,
  seed: number,
  vehicle: QuestDeliveryPlan["vehicle"],
  stand: Point,
  park: Point,
  bin: Point,
  watchers: readonly Point[],
): QuestPlan {
  const id = `${stationId}:smoke`;
  const delivery: QuestDeliveryPlan = {
    vehicle,
    vehiclePicture: "fire-engine",
    subject: { kind: "vehicle" },
    halfSize: 32,
  };
  return {
    id,
    kind: "smoke",
    name: "Smoke!",
    offer: "Smoke! Take the fire engine!",
    picture: "smoking-bin",
    giver: neighbour(`${id}:firefighter`, stand, seed),
    witnesses: watchers.map((at, i) => neighbour(`${id}:bystander:${i}`, at, seed)),
    feedback: { thanks: "Yay! The smoke is gone!" },
    steps: [
      {
        do: "deliver",
        delivery,
        spot: { who: "place", at: pixels(park) },
        item: "fire-engine",
        destination: "smoking-bin",
        trail: [],
        line: "Drive to the smoke and stop!",
      },
      {
        do: "use",
        delivery,
        spot: { who: "place", at: pixels(bin) },
        item: "smoking-bin",
        result: { item: "cooled-bin", size: 24 },
        effect: "spray",
        trail: [],
        word: "Spray",
        line: "Stay in the truck. Spray it!",
      },
    ],
  };
}
