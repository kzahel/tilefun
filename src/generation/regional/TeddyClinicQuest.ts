import { createProp } from "../../entities/PropFactories.js";
import { QUEST_REACH, type QuestPlan } from "../../quests/Quest.js";
import { gap } from "../../shared/gap.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import { type Door, type FrontPath, frontPaths } from "./QuestDoors.js";
import { neighbour, questActors } from "./QuestPeople.js";
import { frontPathTrail, KERB, openQuestWalk } from "./QuestWalks.js";
import type { Point } from "./RegionalPlanner.js";

const pixels = ({ x, y }: Point) => ({ wx: x * 16, wy: y * 16 });
const PERSON_CLEARANCE = 20;
const MIN_WALK = QUEST_REACH + 16;

/** A doctor at an actual hospital or clinic, and a child with an open edge of
 * a nearby home's front path. When the homes are full, the clinic's front
 * path or the frontage beside it can serve as long as there's room for both. */
export function teddyClinicQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const sites = plan.civicSites?.filter(({ kind }) => kind === "clinic" || kind === "hospital");
  if (!sites?.length) return undefined;

  const people = [...plan.actors, ...others.flatMap(questActors)];
  const prop = (p: { propType: string; wx: number; wy: number }) =>
    createProp(p.propType, p.wx, p.wy);
  const neighborhood = (plan.neighborhoodProps ?? []).map(prop);
  const frontage = (door: FrontPath) => {
    const site = plan.civicSites?.find(({ id, kind }) => id === `${door.block.id}:${kind}`);
    const props = [
      ...neighborhood,
      ...door.block.lots.map((lot) =>
        createProp(lot.buildingType, lot.anchor.x * 16, lot.anchor.y * 16),
      ),
      ...(site?.props ?? []).map(prop),
    ];
    const row = door.block.bounds.maxY + KERB;
    return (stand: Point) => {
      const at = pixels(stand);
      return (
        stand.x > door.block.bounds.minX + 1 &&
        stand.x < door.block.bounds.maxX - 1 &&
        people.every((p) => gap(p, at) >= PERSON_CLEARANCE) &&
        (site?.actors ?? []).every((p) => gap(p, at) >= PERSON_CLEARANCE) &&
        (site?.vehicles ?? []).every((p) => gap(p, at) >= 48) &&
        openQuestWalk(props, stand, { x: stand.x, y: row })
      );
    };
  };
  const openEdges = (door: FrontPath, clear = frontage(door)): Door[] =>
    [door.stand, door.west].filter(clear).map((stand) => ({ block: door.block, stand }));
  const homes = frontPaths(plan, true).flatMap((door) => openEdges(door));
  for (const clinic of frontPaths(plan, false)) {
    if (
      !sites.some(
        ({ id, kind }) =>
          id === `${clinic.block.id}:${kind}` &&
          clinic.lot.buildingType === `prop-city-civic-${kind}`,
      )
    )
      continue;
    const clear = frontage(clinic);
    const edges = openEdges(clinic, clear);
    const clinicFrontage = [
      ...edges,
      ...[-3.5, 3.5].flatMap((dx) => {
        const stand = { x: clinic.lot.entrance.x + dx, y: clinic.stand.y };
        return clear(stand) ? [{ block: clinic.block, stand }] : [];
      }),
    ];
    const nearest = (doctor: Door, doors: readonly Door[]) =>
      doors
        .map((door) => ({ door, distance: gap(pixels(door.stand), pixels(doctor.stand)) }))
        .filter(({ distance }) => distance >= MIN_WALK)
        .sort((a, b) => a.distance - b.distance)[0]?.door;
    for (const candidates of [homes, clinicFrontage]) {
      for (const doctor of clinicFrontage) {
        const child = nearest(doctor, candidates);
        if (child) return teddyPlan(plan.settlementId, seed, child, doctor);
      }
    }
  }
  return undefined;
}

function teddyPlan(settlementId: string, seed: number, child: Door, doctor: Door): QuestPlan {
  const id = `quest:teddy-clinic:${settlementId}`;
  const giver = { ...neighbour(`${id}:giver`, child.stand, seed), type: "person6" };
  const spot = {
    who: "person" as const,
    actor: { ...neighbour(`${id}:doctor`, doctor.stand, seed), type: "person10" },
  };
  const trail = frontPathTrail(child, doctor);
  return {
    id,
    kind: "teddy-clinic",
    name: "Teddy clinic",
    offer: "Teddy is hurt!",
    picture: "torn-teddy",
    giver,
    handed: "torn-teddy",
    showHandoffs: true,
    feedback: { thanks: "Teddy feels better! Thank you!" },
    steps: [
      { do: "give", spot, trail, destination: "clinic", line: "Take Teddy to the doctor!" },
      {
        do: "take",
        spot,
        item: "bandaged-teddy",
        trail: [],
        line: "All better! Take Teddy!",
        speaker: "person",
      },
      {
        do: "give",
        spot: { who: "giver" },
        trail: [...trail].reverse(),
        line: child.block === doctor.block ? "Bring Teddy back!" : "Take Teddy home!",
        result: { item: "bandaged-teddy", size: 16 },
      },
    ],
  };
}
