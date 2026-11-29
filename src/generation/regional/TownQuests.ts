import { CIVIC_SCENERY } from "../../entities/CivicScenery.js";
import { QUEST_ITEMS, type QuestItem, type QuestPlan } from "../../quests/Quest.js";
import type { ActorPlacement } from "../Generator.js";
import { edgeHash } from "../RoadGenerator.js";
import type { FeaturePlacement } from "../StructureGenerator.js";
import { bedtimeFetchQuest } from "./BedtimeFetchQuest.js";
import type { DenseDistrictPlan } from "./DenseDistrictPlanner.js";
import type { DenseDistrictSource } from "./DenseDistrictSource.js";
import type { DistrictBlock } from "./DistrictPlan.js";
import { fireflyPetQuest } from "./FireflyPetQuest.js";
import { fireflyQuest } from "./FireflyQuest.js";
import { lanternQuest } from "./LanternQuest.js";
import { mailRoundQuest } from "./MailRoundQuest.js";
import { midnightCampfireQuest } from "./MidnightCampfireQuest.js";
import { midnightSnacksQuest } from "./MidnightSnacksQuest.js";
import { inActorChunk } from "./OutingRealization.js";
import { owlWatchQuest } from "./OwlWatchQuest.js";
import { parkLampQuest } from "./ParkLampQuest.js";
import { parkQuests } from "./ParkQuests.js";
import { picnicQuest } from "./PicnicQuest.js";
import { plantTreeQuest } from "./PlantTreeQuest.js";
import { type Door, type FrontPath, frontPaths } from "./QuestDoors.js";
import { neighbour, questActors } from "./QuestPeople.js";
import { corners, frontPathTrail, KERB, parkSideTrail } from "./QuestWalks.js";
import { type Bounds, intersects, type Point } from "./RegionalPlanner.js";
import { schoolBusQuest } from "./SchoolBusQuest.js";
import { settlementGreenProps, settlementPets } from "./SettlementPets.js";
import { shootingStarsQuest } from "./ShootingStarsQuest.js";
import { smokeQuest } from "./SmokeQuest.js";
import { sortPalletQuest } from "./SortPalletQuest.js";
import { teddyClinicQuest } from "./TeddyClinicQuest.js";
import { walkHomeQuest } from "./WalkHomeQuest.js";

/** Generation-only additions. The quest replica only needs the stops. */
type TownQuest = QuestPlan & {
  mailboxes?: readonly FeaturePlacement[];
  actorAdditions?: readonly ActorPlacement[];
};

/** A town's quests: a lost pet where there is a home and a park pet, something
 * to deliver where two more buildings have front paths, up to two things to
 * fetch from the shops that have them, a cat to get down from a park's tree
 * where a park has a cat to spare, the easy ones in its parks, and a picnic
 * to gather where a park has room left for the blanket. A nursery with a
 * clear spot in a park also asks for a tree to plant, and a memorial garden
 * with room along its path asks for its lanterns to be lit. Towns with a
 * clinic and available front paths can also mend a teddy. Postal sites
 * offer a short mail round where they can fit three blue mailboxes. A clear
 * park edge can fit a lamplighter and three lamps, and an open patch can
 * fit a neighbour and three fireflies or fallen stars for the night. A
 * midnight campfire, a lantern escort and a bedtime fetch round out the night. */
export function planQuests(plan: DenseDistrictPlan, seed: number): TownQuest[] {
  const lost = lostPetQuest(plan, seed);
  const delivery = deliveryQuest(plan, seed, lost);
  const first = [
    ...(lost ? [lost] : []),
    ...(delivery ? [delivery] : []),
    ...fetchQuests(plan, seed, delivery?.handed),
  ];
  const rescue = treeRescueQuest(plan, seed, first);
  const errands = rescue ? [...first, rescue] : first;
  const quests: TownQuest[] = [...errands, ...parkQuests(plan, seed, errands)];
  const picnic = picnicQuest(plan, seed, quests);
  if (picnic) quests.push(picnic);
  const planting = plantTreeQuest(plan, seed, quests);
  if (planting) quests.push(planting);
  const lanterns = lanternQuest(plan, seed, quests);
  if (lanterns) quests.push(lanterns);
  const teddy = teddyClinicQuest(plan, seed, quests);
  if (teddy) quests.push(teddy);
  const mail = mailRoundQuest(plan, seed, quests);
  if (mail) quests.push(mail);
  const salvage = sortPalletQuest(plan, seed);
  if (salvage) quests.push(salvage);
  const smoke = smokeQuest(plan, seed, quests);
  if (smoke) quests.push(smoke);
  const school = schoolBusQuest(plan, seed, quests);
  if (school) quests.push(school);
  const lamps = parkLampQuest(plan, seed, quests);
  if (lamps) quests.push(lamps);
  const fireflies = fireflyQuest(plan, seed, quests);
  if (fireflies) quests.push(fireflies);
  const stars = shootingStarsQuest(plan, seed, quests);
  if (stars) quests.push(stars);
  const midnight = midnightCampfireQuest(plan, seed, quests);
  if (midnight) quests.push(midnight);
  const escort = walkHomeQuest(plan, seed, quests);
  if (escort) quests.push(escort);
  const bedtime = bedtimeFetchQuest(plan, seed, quests, mail?.mailboxes);
  if (bedtime) quests.push(bedtime);
  const owl = owlWatchQuest(plan, seed, quests, mail?.mailboxes);
  if (owl) quests.push(owl);
  const snacks = midnightSnacksQuest(plan, seed, quests, mail?.mailboxes);
  if (snacks) quests.push(snacks);
  const fireflyPet = fireflyPetQuest(plan, seed, quests, mail?.mailboxes);
  if (fireflyPet) quests.push(fireflyPet);
  return quests;
}

/** The same plans supply the Map, the quest itself and the things it adds. */
export function townQuests(districts: DenseDistrictSource, seed: number) {
  // District plans are held in the source's bounded memory; a replanned town replans its quests.
  const planned = new WeakMap<DenseDistrictPlan, TownQuest[]>();
  const chunk = (cx: number, cy: number) => ({
    minX: cx * 16,
    minY: cy * 16,
    maxX: (cx + 1) * 16,
    maxY: (cy + 1) * 16,
  });
  const near = (bounds: Bounds) =>
    districts.query(bounds).flatMap((town) => {
      const known = planned.get(town);
      if (known) return known;
      const quests = planQuests(town, seed);
      planned.set(town, quests);
      return quests;
    });
  return {
    at: (cx: number, cy: number): QuestPlan[] =>
      near(chunk(cx, cy)).filter((quest) => inActorChunk(cx, cy)(quest.giver)),
    actors: (cx: number, cy: number): ActorPlacement[] =>
      near(chunk(cx, cy))
        .flatMap((quest) => [...questActors(quest), ...(quest.actorAdditions ?? [])])
        .filter(inActorChunk(cx, cy)),
    mailboxes: (cx: number, cy: number): FeaturePlacement[] => {
      const bounds = chunk(cx, cy);
      // Like other civic mailboxes, include the sprite wherever it spans a chunk seam.
      const [, , w, h] = CIVIC_SCENERY.mailbox;
      const half = w / 32,
        height = h / 16;
      return near({
        minX: bounds.minX - half,
        maxX: bounds.maxX + half,
        minY: bounds.minY - 1,
        maxY: bounds.maxY + height,
      })
        .flatMap((quest) => quest.mailboxes ?? [])
        .filter(({ wx, wy }) => {
          const x = wx / 16,
            y = wy / 16;
          return intersects(bounds, {
            minX: x - half,
            maxX: x + half,
            minY: y - height,
            maxY: y + 1,
          });
        });
    },
  };
}

/** Two sidewalk rows this close face each other across one street. */
const ACROSS_STREET = 24;

/**
 * The corner route from a home's front path to a pet in a park, on sidewalks
 * all the way: along the home's own sidewalk, down the side street beside the
 * park, along the park's edge and in. Blocks in a row share their sidewalk row
 * and blocks in a column share their side streets, so no leg enters a block.
 */
function sidewalkTrail(stand: Point, home: DistrictBlock, park: DistrictBlock, pet: Point) {
  const row = home.bounds.maxY + KERB;
  const edge = row < park.bounds.minY ? park.bounds.minY - KERB : park.bounds.maxY + KERB;
  const west = park.bounds.minX - KERB,
    east = park.bounds.maxX + KERB;
  const side = Math.abs(stand.x - west) <= Math.abs(stand.x - east) ? west : east;
  const way =
    Math.abs(edge - row) <= ACROSS_STREET
      ? // The park is across the home's own street.
        [{ x: pet.x, y: row }]
      : [
          { x: side, y: row },
          { x: side, y: edge },
          { x: pet.x, y: edge },
        ];
  return corners([stand, { x: stand.x, y: row }, ...way, pet]);
}

/** The home's front garden and the sidewalk before it, short of the road. */
function frontYard(plan: DenseDistrictPlan, { block, lot }: FrontPath) {
  const sidewalk =
    plan.streets.find(
      (s) =>
        s.points[0]?.y === s.points[1]?.y &&
        (s.points[0]?.y ?? 0) - s.width / 2 - s.sidewalk === block.bounds.maxY,
    )?.sidewalk ?? 0;
  return {
    minX: (block.bounds.minX + 1) * 16,
    minY: (lot.anchor.y + 1) * 16,
    maxX: (block.bounds.maxX - 1) * 16,
    maxY: (block.bounds.maxY + sidewalk) * 16,
  };
}

/**
 * A town's lost-pet quest: a neighbour waits on the front path of the home
 * nearest a park, and that park's dog or cat (one or the other in each town)
 * is the one that wandered off. No actor is added for the pet, so the park
 * never holds two of them.
 */
export function lostPetQuest(plan: DenseDistrictPlan, seed: number): QuestPlan | undefined {
  const pets = settlementPets(plan, seed);
  const cat = edgeHash(plan.bounds.minX, plan.bounds.minY, seed + 7723) < 0.5;
  const kept = pets.filter((pet) => pet.featureId.endsWith(cat ? ":cat" : ":dog"));
  const dogs = kept.length ? kept : pets;
  let best:
    | { score: number; front: FrontPath; park: DistrictBlock; dog: ActorPlacement }
    | undefined;
  for (const front of frontPaths(plan, true))
    for (const dog of dogs) {
      const park = plan.blocks.find(
        (b) => b.kind === "park" && dog.featureId.startsWith(`settlement-pet:${b.id}:`),
      );
      const score = Math.abs(dog.wx / 16 - front.stand.x) + Math.abs(dog.wy / 16 - front.stand.y);
      if (park && !(best && best.score <= score)) best = { score, front, park, dog };
    }
  if (!best) return undefined;
  const { front, park, dog } = best;
  const id = `quest:lost-pet:${plan.settlementId}`;
  const pet = dog.type.includes("-cat") ? "cat" : "dog";
  const trail = sidewalkTrail(front.stand, front.block, park, { x: dog.wx / 16, y: dog.wy / 16 });
  return {
    id,
    kind: "lost-pet",
    name: `Lost ${pet}`,
    offer: `Find my ${pet}!`,
    picture: dog.type,
    giver: neighbour(`${id}:giver`, front.stand, seed),
    pet: {
      featureId: dog.featureId,
      type: dog.type,
      home: { wx: dog.wx, wy: dog.wy },
      yard: frontYard(plan, front),
    },
    steps: [
      { do: "call", spot: { who: "pet" }, trail, line: "Follow the paws!" },
      { do: "home", spot: { who: "giver" }, trail: [], line: `Bring the ${pet} home!` },
    ],
  };
}

/** Something is carried about this many tiles: a short walk, a few blocks at most. */
const DELIVERY_WALK = 60;
/** A fetch is walked both ways, so its shop is nearer. */
const FETCH_WALK = 45;
const MAX_FETCHES = 2;

/** What each kind of shop has to give, by a part of its building type. */
const SHOP_ITEMS: readonly (readonly [string, QuestItem])[] = [
  ["bakery", "bread"],
  ["ice-cream", "ice-cream"],
  ["nursery", "flowers"],
  ["civic-post", "letter"],
  ["clinic", "medicine"],
  ["hospital", "medicine"],
  ["school", "book"],
  ["civic-fire", "hat"],
  ["salvage", "wrench"],
];
const shopItem = (buildingType: string) =>
  SHOP_ITEMS.find(([part]) => buildingType.includes(part))?.[1];

/** The front path nearest a wanted walk from a door, in another block where there is one. */
function nearby(
  from: Door,
  doors: readonly FrontPath[],
  stand: (door: FrontPath) => Point,
  wanted: number,
  cost: (door: FrontPath) => number = () => 0,
): FrontPath | undefined {
  let found: FrontPath | undefined;
  let best = Infinity;
  for (const door of doors) {
    const at = stand(door);
    const walk = Math.abs(at.x - from.stand.x) + Math.abs(at.y - from.stand.y);
    const score = Math.abs(walk - wanted) + (door.block === from.block ? wanted : 0) + cost(door);
    if (score >= best) continue;
    found = door;
    best = score;
  }
  return found;
}

/**
 * A town's delivery quest: a neighbour on one building's front path has
 * something for a friend who waits on another's, a short walk away and in
 * another block where the town has one: what their shop sells, or a present.
 * Few towns have three houses, so a shop's or a civic building's front path
 * serves as well. The lost pet's owner keeps theirs.
 */
export function deliveryQuest(
  plan: DenseDistrictPlan,
  seed: number,
  lost = lostPetQuest(plan, seed),
): QuestPlan | undefined {
  const homes = frontPaths(plan, false).filter(
    ({ stand }) => stand.x * 16 !== lost?.giver.wx || stand.y * 16 !== lost?.giver.wy,
  );
  const pick = edgeHash(plan.bounds.minX, plan.bounds.minY, seed + 7717) * homes.length;
  const from = homes[Math.min(homes.length - 1, Math.floor(pick))];
  if (!from) return undefined;
  const to = nearby(
    from,
    homes.filter((home) => home !== from),
    (home) => home.stand,
    DELIVERY_WALK,
  );
  if (!to) return undefined;
  const id = `quest:delivery:${plan.settlementId}`;
  const item = shopItem(from.lot.buildingType) ?? "present";
  const { name } = QUEST_ITEMS[item];
  return {
    id,
    kind: "delivery",
    name: `Deliver ${name.toLowerCase()}`,
    offer: `${name} for my friend!`,
    picture: item,
    giver: neighbour(`${id}:giver`, from.stand, seed),
    handed: item,
    steps: [
      {
        do: "give",
        spot: { who: "person", actor: neighbour(`${id}:friend`, to.stand, seed) },
        trail: frontPathTrail(from, to),
        line: "Take it to my friend!",
        speaker: "giver",
      },
    ],
  };
}

/**
 * A town's fetch quests, one for each of up to two things its shops have: a
 * neighbour asks for it, the keeper at the shop's door hands it over, and it
 * is carried back. Their people wait on the west edge of front paths, houses
 * for choice, so a door can also have someone from another quest. What the
 * town's delivery already carries is fetched only when the shops have little else.
 */
export function fetchQuests(
  plan: DenseDistrictPlan,
  seed: number,
  delivered = deliveryQuest(plan, seed)?.handed,
): QuestPlan[] {
  const doors = frontPaths(plan, false);
  const order = (door: FrontPath) =>
    edgeHash(door.west.x * 16, door.west.y * 16, seed + 7741) +
    (shopItem(door.lot.buildingType) === delivered ? 1 : 0);
  const shops = doors
    .filter((door) => shopItem(door.lot.buildingType))
    .sort((a, b) => order(a) - order(b));
  const quests: QuestPlan[] = [];
  const taken = new Set<FrontPath>();
  for (const shop of shops) {
    const item = shopItem(shop.lot.buildingType);
    if (!item || taken.has(shop) || quests.some((quest) => quest.picture === item)) continue;
    const keeper: Door = { block: shop.block, stand: shop.west };
    const home = nearby(
      keeper,
      doors.filter((door) => door !== shop && !taken.has(door)),
      (door) => door.west,
      FETCH_WALK,
      // Someone at home asks for it, where the town has a house to spare.
      (door) => (shopItem(door.lot.buildingType) || door.block.kind !== "homes" ? FETCH_WALK : 0),
    );
    if (!home) continue;
    taken.add(shop).add(home);
    const id = `quest:fetch:${plan.settlementId}:${item}`;
    const { name } = QUEST_ITEMS[item];
    const trail = frontPathTrail({ block: home.block, stand: home.west }, keeper);
    quests.push({
      id,
      kind: "fetch",
      name: `Fetch ${name.toLowerCase()}`,
      offer: `${name}, please!`,
      picture: item,
      giver: neighbour(`${id}:giver`, home.west, seed),
      steps: [
        {
          do: "take",
          spot: { who: "person", actor: neighbour(`${id}:keeper`, shop.west, seed) },
          item,
          trail,
          line: "Go and get it!",
        },
        { do: "give", spot: { who: "giver" }, trail, line: "Bring it back!" },
      ],
    });
    if (quests.length === MAX_FETCHES) break;
  }
  return quests;
}

/** Whoever lends the ladder, for choice: the fire station, then the salvage office. */
const LADDER_DOORS = ["civic-fire", "salvage"];
/** The cat's owner waits this far west and south of the trunk, looking up: far
 * enough that their speech bubble does not cover the cat. */
const UNDER_TREE = { x: -2.25, y: 0.75 };
/** The ladder's trail ends this far south of the trunk, clear of the owner. */
const TREE_FOOT = 2;

/**
 * A town's cat in a tree: the owner waits under a park's oak with the park's
 * cat up in its crown, someone at a door lends a ladder (the fire station where
 * the town has one), and using it at the tree lets the cat climb down. It needs
 * a park cat the lost-pet quest has not taken and a door with a free edge;
 * `others` are the town's quests so far.
 */
export function treeRescueQuest(
  plan: DenseDistrictPlan,
  seed: number,
  others: readonly QuestPlan[],
): QuestPlan | undefined {
  const pets = settlementPets(plan, seed);
  const oaks = settlementGreenProps(plan).filter((prop) => prop.propType === "prop-oak-tree");
  const people = others.flatMap(questActors);
  const free = (at: Point) => !people.some((p) => p.wx === at.x * 16 && p.wy === at.y * 16);
  for (const park of plan.blocks) {
    const cat = pets.find((pet) => pet.featureId === `settlement-pet:${park.id}:cat`);
    const { minX, minY, maxX, maxY } = park.bounds;
    const oak = oaks.find(
      ({ wx, wy }) => wx > minX * 16 && wx < maxX * 16 && wy > minY * 16 && wy < maxY * 16,
    );
    if (park.kind !== "park" || !cat || !oak) continue;
    if (others.some((quest) => quest.pet?.featureId === cat.featureId)) continue;
    const tree = { x: oak.wx / 16, y: oak.wy / 16 };
    let lender: { door: FrontPath; stand: Point; score: number } | undefined;
    for (const door of frontPaths(plan, false)) {
      const stand = [door.west, door.stand].find(free);
      if (!stand) continue;
      const rank = LADDER_DOORS.findIndex((part) => door.lot.buildingType.includes(part));
      // A ladder's proper home first, then the nearest door.
      const score =
        (rank < 0 ? LADDER_DOORS.length : rank) * 1000 +
        Math.abs(stand.x - tree.x) +
        Math.abs(stand.y - tree.y);
      if (!lender || score < lender.score) lender = { door, stand, score };
    }
    if (!lender) continue;
    const id = `quest:tree:${plan.settlementId}`;
    const trail = parkSideTrail(lender.stand, lender.door.block, park, {
      x: tree.x,
      y: tree.y + TREE_FOOT,
    });
    return {
      id,
      kind: "tree-rescue",
      name: "Cat in a tree",
      offer: "My cat is stuck!",
      picture: cat.type,
      giver: neighbour(`${id}:giver`, { x: tree.x + UNDER_TREE.x, y: tree.y + UNDER_TREE.y }, seed),
      pet: {
        featureId: cat.featureId,
        type: cat.type,
        home: { wx: cat.wx, wy: cat.wy },
        tree: { wx: oak.wx, wy: oak.wy },
      },
      steps: [
        {
          do: "take",
          spot: { who: "person", actor: neighbour(`${id}:keeper`, lender.stand, seed) },
          item: "ladder",
          trail,
          line: "Get a ladder!",
        },
        {
          do: "use",
          spot: { who: "place", at: { wx: oak.wx, wy: oak.wy } },
          trail,
          line: "Put it by the tree!",
        },
      ],
    };
  }
  return undefined;
}

export { parkQuests, picnicQuest, questActors };
