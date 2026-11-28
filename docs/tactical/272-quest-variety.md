# 272 Quest variety

Status: delivered · 2026-11-28. Owner request: vary the two quests and add a
couple of fetch quests, "a good little bevy of quest variety with these simple
formulas".
Owner: [quests](../topics/quests.md).

## What a town has now

- **A lost pet:** the park's dog in some towns, its cat in others.
- **A delivery:** what the giver's shop has (flowers from the nursery, a letter
  from the post office and so on), or a present.
- **One or two fetches:** a neighbour asks for something, a keeper at the shop's
  door hands it over, and it is carried back.

Nine items, each a drawn picture: present, flowers, letter, bread, ice cream,
medicine, book, hat, wrench. The topic has the table of which building has which.

## Decisions

- **Fetch reuses all four stages** (`offer → search → return → done`): the
  keeper takes the lost pet's place, and the giver takes the hand-in.
- **A book, a hat and a wrench were added** because 17 of 107 towns over five
  seeds had no bakery, ice-cream shop, nursery, post office or clinic; every
  one of those had a school or a fire station. All 54 towns in the test regions
  now have a fetch.
- **Fetch people stand on the west edge of a front path.** Villages have as few
  as three doors, all used by the other quests' people on the east edge.
- **Only the nearest off-screen offer points itself out.** A town's four or
  five offers lie the same way from afar and stacked on the screen edge.
- **One tracker chip per quest under way**, as many as the view has room for.

## What changed

- **Shared** (`quests/Quest.ts`): `QUEST_ITEMS`; a `fetch` plan and view;
  `questStep`, the table of whom each step is asked of and the stages it joins;
  `questLines` and `questName` word the lines and the Map entry from the pet
  or item.
- **Generation** (`generation/regional/TownQuests.ts`): the lost pet's species
  by a per-town hash; `SHOP_ITEMS`; the delivery's item from its giver's
  building; `fetchQuests`.
- **Authority** (`server/RealmQuests.ts`): `perform` follows `questStep`.
- **Presentation** (`ui/QuestMarkers.ts`, `ui/QuestMarkerArt.ts`,
  `scenes/questPlay.ts`): item pictures, fetch marks and dots both ways, the
  nearest-offer rule and a row of chips.
- **Fix** (`wildlife/PetLead.ts`): a led pet behind a pedestrian walking the
  same way was carried along at the pedestrian's 24 px/s and fell behind, since
  that still counted as headway. Under half its own pace now counts as stalled,
  so it steps around. Found on seed 42 once that town's pet became the cat; the
  dog would have met it on the same sidewalk.
- **Capture** (`scripts/quests/capture.mjs`): `--quest=pet|deliver|fetch`.

## Validation

- `generation/regional/TownQuests.test.ts`: all 54 towns of two regions: both
  species occur; at least five different items; one or two fetches each with
  different items; everyone on clear ground, apart from everyone else and listed
  once in their own chunk; fetch trails on sidewalks.
- `server/RealmQuests.test.ts`: the pet on seeds 1 and 42 (cats) and 7 (a dog);
  the delivery and a fetch on seeds 1 and 42, with every out-of-turn step
  refused. Seed 42's pet walk failed before the `PetLead` fix and passes with it.
- `quests/Quest.test.ts`, `ui/QuestMarkers.test.ts`: prompts, names, lines, the
  step table, fetch marks, the nearest-offer rule and chip order.
- `scripts/quests/capture.mjs` in bundled Chromium, found on the Map and played
  by keyboard to the reward with no page errors: a hat fetch and a lost cat on
  seed 1, a letter delivery on seed 5.
- All nine item pictures were rendered in a chip, a bubble and an edge badge and
  looked at.
- `npm run typecheck`, Biome on the changed files, and the code-health ratchet
  (unchanged from the parent commit).

## Not verified

- Sound and speech; controller, touch, split screen or a second player by hand.
- Several chips in one row in a browser.
- A lost dog in a browser since this change (the server test covers it).

## Remaining

See [quests](../topics/quests.md#gaps-and-next-work).
