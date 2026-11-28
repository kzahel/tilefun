# 271 Present delivery quest

Status: delivered · 2026-11-28. Owner request: a second quest, simple, adding
variety to the lost-dog formula. Chosen from a short list: carry something from
one neighbour to another.
Owner: [quests](../topics/quests.md).

## Decisions

- **A present, not a parcel.** Postal parcels already run from the depot to
  mailboxes; a wrapped present for a friend is a different picture and needs no
  inventory.
- **Both quests in every town**, each on the Map, so either can be found and
  play tested anywhere. Alternating towns was considered and left out.
- **The present is quest state.** Accepting puts the quest in `return`; nothing
  is held, dropped or lost, and co-op shares it like the dog.
- **Any way of travelling.** The dog cannot keep up with a bicycle or a car; the
  present can go by either.

## Change from the proposal

The proposal was home to home. Most towns do not have three houses with front
paths (30 of 38 on seed 2026 had no spare pair once the dog's owner had theirs),
so the giver and the friend may stand at any building's front path, shops and
civic buildings included. Every lot has one.

## What changed

- **Shared** (`quests/Quest.ts`): plans and views are tagged unions (`lost-pet`,
  `delivery`); a new `quest-give` action; lines per kind; `questPicture`,
  `questTargetId` and `questGlyph` name what a quest shows and leads to.
- **Generation** (`generation/regional/TownQuests.ts`): `deliveryQuest` picks a
  giver by hash among front paths other than the dog owner's, and the friend
  about 60 tiles away, in another block where there is one. The trail runs
  along the first sidewalk, down the side street beside the second block and
  along its sidewalk. `townQuests` now also lists quest actors by their own
  chunk, since a friend seldom shares the giver's.
- **Authority** (`server/RealmQuests.ts`): a tracked quest has a target (the pet
  or the friend). Giving rechecks session, reach, kind and stage, completes the
  quest and spawns the gems beside the friend.
- **Presentation** (`ui/QuestMarkers.ts`, `ui/QuestMarkerArt.ts`,
  `scenes/questPlay.ts`): a drawn present in the offer bubble and tracker chip,
  gold trail dots, a gold `?` over the friend with an edge arrow, hearts over
  both at the end.
- **Map** (`generation/OverviewVenues.ts`): "*Town* · Present" beside
  "*Town* · Lost dog".
- **Capture** (`scripts/quests/capture.mjs`): `--quest=present`.

## Validation

- `generation/regional/TownQuests.test.ts`: all 54 towns of two regions have a
  delivery; giver and friend stand on clear ground at places other than the dog
  owner's, each appears once in its own chunk for new and visited worlds, and
  the trail stays on sidewalks and is 200 to 2,400 world pixels long.
- `server/RealmQuests.test.ts`, seeds 1 and 42, from where a new world starts:
  refusals (not yet accepted, wrong person, wrong action), accept, give, five
  gems once, the town's dog quest still on offer, and done after reopening.
- `quests/Quest.test.ts` and `ui/QuestMarkers.test.ts`: prompts and marks for
  each stage.
- `node scripts/quests/capture.mjs --quest=present` on seed 1: found on the Map,
  played by keyboard to the reward in bundled Chromium, no page errors. The
  bubble, chip, dots, edge arrow and hearts were looked at in the captures.
  The same runner without the option still plays the lost dog to its reward.
- `npm run typecheck`, Biome on the changed files and the code-health ratchet
  (unchanged from the parent commit, whose three failures remain).

## Not verified

- Sound and speech were not listened to: the capture runs headless.
- No controller, touch device, split screen or second player was driven by hand.
- Only seed 1 was played in a browser.

## Remaining

See [quests](../topics/quests.md#gaps-and-next-work).
