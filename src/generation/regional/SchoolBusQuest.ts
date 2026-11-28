import { createProp } from "../../entities/PropFactories.js";
import type { QuestPlan } from "../../quests/Quest.js";
import type { QuestDeliveryPlan } from "../../quests/QuestDelivery.js";
import type { QuestPassenger } from "../../quests/QuestPassengers.js";
import { RoadType } from "../../road/RoadType.js";
import { gap } from "../../shared/gap.js";
import { type DenseDistrictPlan, denseSurfaceAt } from "./DenseDistrictPlanner.js";
import type { DistrictStreet } from "./DistrictPlan.js";
import { frontPaths } from "./QuestDoors.js";
import { neighbour, questLocations } from "./QuestPeople.js";
import { openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";
import { settlementGreenProps } from "./SettlementPets.js";

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
const horizontal = ({ points: [a, b] }: DistrictStreet) => a?.y === b?.y;
const drivingSurface = (road: RoadType) =>
  road === RoadType.CityAsphalt ||
  (road >= RoadType.CityLineHTop && road <= RoadType.CityLineVRight);
const surface = (plan: DenseDistrictPlan, { x, y }: Point) =>
  denseSurfaceAt(plan, Math.floor(x), Math.floor(y));

interface Stop {
  at: Point;
  park: Point;
}

/** Put riders on sidewalks and stopping squares in the streets, clear of corners. */
function* sidewalkStops(plan: DenseDistrictPlan): Generator<Stop> {
  for (const street of plan.streets) {
    const [a, b] = street.points;
    if (!a || !b) continue;
    const alongX = horizontal(street);
    const across = alongX ? a.y : a.x;
    const start = alongX ? a.x : a.y;
    const end = alongX ? b.x : b.y;
    const crossings = plan.streets
      .filter((other) => horizontal(other) !== alongX)
      .map(({ points: [p], width }) => ({
        at: (alongX ? p?.x : p?.y) ?? 0,
        clearance: width / 2 + 7,
      }));
    for (let along = start + 12; along <= end - 12; along += 4) {
      if (crossings.some(({ at, clearance }) => Math.abs(along - at) <= clearance)) continue;
      for (const side of [-1, 1]) {
        const kerb = across + side * (street.width / 2 + 1.75);
        yield alongX
          ? { at: { x: along, y: kerb }, park: { x: along, y: across } }
          : { at: { x: kerb, y: along }, park: { x: across, y: along } };
      }
    }
  }
}

export function schoolBusQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const school = plan.civicSites?.find(({ kind }) => kind === "school");
  const vehicle = school?.vehicles.find(({ model }) => model === "school-bus");
  const door = frontPaths(plan, false).find(
    ({ lot }) => lot.buildingType === "prop-city-civic-school",
  );
  if (!school || !vehicle || !door) return undefined;
  const street = plan.streets.find(
    (s) => horizontal(s) && s.points[0]?.y === school.bounds.maxY + s.width / 2 + s.sidewalk,
  );
  const row = street?.points[0]?.y;
  if (row === undefined) return undefined;

  const props = plan.blocks.flatMap(({ lots }) =>
    lots.map(({ anchor, buildingType }) => createProp(buildingType, anchor.x * 16, anchor.y * 16)),
  );
  for (const { propType, wx, wy } of [
    ...(plan.neighborhoodProps ?? []),
    ...(plan.civicSites ?? []).flatMap((site) => site.props),
    ...settlementGreenProps(plan),
  ])
    props.push(createProp(propType, wx, wy));
  const taken = [...others.flatMap(questLocations), ...plan.actors, ...school.actors];
  const clear = (at: Point, radius: number) =>
    taken.every((p) => gap(pixels(at), p) >= radius) && openQuestWalk(props, at, at);

  const { x, y } = school.center;
  const gate = { x: x + 2.5, y: row };
  const stand = [6, -4, 8, -1, 10, -10]
    .map((dx) => ({ x: x + dx, y: school.bounds.maxY - 0.75 }))
    .find((at) => clear(at, 52) && openQuestWalk(props, at, { x: at.x - 1, y: at.y + 2 }));
  if (!stand) return undefined;

  const stops = [...sidewalkStops(plan)]
    .filter(
      ({ at, park }) =>
        surface(plan, at) === RoadType.CityPavement &&
        // The center is on the street; some center tiles carry lane paint.
        drivingSurface(surface(plan, park)) &&
        clear(at, 48) &&
        openQuestWalk(props, park, park),
    )
    .map((stop) => ({
      ...stop,
      drive: Math.abs(stop.park.x - gate.x) + Math.abs(stop.park.y - gate.y),
    }))
    .filter(({ drive }) => drive >= 16 && drive <= 88)
    .sort((a, b) => a.drive - b.drive);
  const id = `${school.id}:bus-run`;
  const passengers: QuestPassenger[] = [];
  for (const stop of stops) {
    if (passengers.some(({ stop: parked }) => gap(parked, pixels(stop.park)) < 260)) continue;
    const i = passengers.length;
    const entrance = { x: x + 1 + i * 1.75, y: school.bounds.maxY + 1.5 };
    const home = { x: entrance.x, y: y + 3.5 };
    if (!openQuestWalk(props, entrance, home)) return undefined;
    passengers.push({
      actor: neighbour(`${id}:child:${i}`, stop.at, seed),
      stop: pixels(stop.park),
      entrance: pixels(entrance),
      home: pixels(home),
    });
    if (passengers.length === 3) break;
  }
  if (passengers.length !== 3) return undefined;
  const delivery: QuestDeliveryPlan = {
    vehicle,
    vehiclePicture: "school-bus",
    subject: { kind: "vehicle" },
    halfSize: 38,
  };
  return {
    id,
    kind: "school-bus",
    name: "School bus run",
    offer: "The children need the bus!",
    picture: "school-bus",
    giver: neighbour(`${id}:teacher`, stand, seed),
    feedback: { thanks: "We're at school! Thank you!" },
    steps: [
      {
        do: "board",
        delivery,
        passengers,
        spot: { who: "giver" },
        item: "school-child",
        trail: [],
        line: "Stop beside each child!",
      },
      {
        do: "deliver",
        delivery,
        spot: { who: "place", at: pixels(gate) },
        item: "school-bus",
        destination: "school",
        trail: [],
        line: "Bring them to school!",
      },
    ],
  };
}
