# 273 Quest steps and the cat in a tree

Status: delivered · 2026-11-28. Owner request: something more elaborate than
the simple formulas, "like using a ladder to rescue a cat from a tree", with
more steps and more moving pieces. Agreed direction: tool quests first (a new
verb, "use this thing on that thing"), a town finale and a sticker book later.
Owner: [quests](../topics/quests.md).

## What a town has now

Most towns (33 of 54 sampled) gain a fifth or sixth quest, **Cat in a tree**:
the owner waits under a park's oak with the park's cat up in its crown; a ladder
is fetched from the fire station (or another door), carried back over the
player's head and used at the tree; the ladder stands against the trunk and the
cat climbs down. The topic has the steps as the player sees them.

## Decisions

- **Quests became lists of steps.** The fixed `offer → search → return → done`
  and the per-kind `questStep` table are gone. A plan is a giver plus ordered
  steps, each one verb (`take`, `call`, `give`, `use`, `home`) at one spot (the
  giver, the pet, a person, a place) with its own trail and spoken line. The
  three older quests are now plain lists, and nothing downstream branches on a
  quest's kind.
- **The generator words a quest.** Offer line, step lines and Map name travel in
  the plan and its view; `questLines` and `questName` are gone.
- **Requests name their quest** (`quest-accept`, `quest-step` with `questId`)
  instead of an action per verb and an entity id, since a place has no entity.
- **The owner stands under the tree, not at a home.** The first plan ended with
  a walk home. Villages have as few as three doors and the other quests already
  fill them, and the rescue reads better in one place: owner, cat, tree, ladder.
  A walk home afterwards (`take, use, home`) is expressible and unused.
- **The cat is really up there.** The oak's crown is a walkable platform that
  woodland cats already climb to, so the quest sets its cat on it and holds it
  with the same altitude intent, then lowers it down the trunk's east side.
- **A carried item is drawn over its holder's head**, at their appearance's
  height, and a used one stands at its place. Drawn on the UI canvas like the
  other marks; the ladder is not a prop.
- **The ladder trail comes into the park from its side**, along the tree's own
  row. The first route crossed the middle of the park and ran through the play
  equipment; the capture runner's player got stuck on a climbing arch.
- **Old quest saves are not read.** A quest saved by stage name is on offer
  again; development worlds are disposable.

## What changed

- **Shared** (`quests/Quest.ts`): verbs, spots, step plans and views,
  `progress`, `questStepNow`, `questCarried`, `questWants`, `questPlaceReach`;
  a `ladder` item; `questChoice` reads the current step.
- **Generation** (`generation/regional/TownQuests.ts`): every plan built as
  steps with its words; `treeRescueQuest` and `parkSideTrail`; `questActors`
  lists whoever a plan's steps are asked of.
- **Authority** (`server/RealmQuests.ts`): `accept` and `doStep` by quest id; a
  pet's part (`led`, `sought`, `treed`) derived from progress; `holderId`;
  `landed` when a rescued pet reaches the ground.
- **Wildlife** (`wildlife/TreedPet.ts`, `PetLead.ts`, `TreeClimbing.ts`): the
  treed pet's wait and climb down; `canopyClimbPoint` is exported for it.
- **Presentation** (`ui/QuestMarkers.ts`, `ui/QuestMarkerArt.ts`,
  `scenes/questPlay.ts`): marks by verb, `collectQuestHeld` and `drawQuestHeld`,
  a ladder picture, a chip arrow to a little tree for `use`, and the stuck cat's
  calls. Edge marks start a little lower, clear of the tracker chips.
- **Capture** (`scripts/quests/capture.mjs`): `--quest=tree`.

## Validation

- `quests/Quest.test.ts`: progress, what is carried, each verb's prompt, a
  place reached on foot by distance.
- `ui/QuestMarkers.test.ts`: marks for each step of all four quests, the held
  item over tall and short holders, the standing ladder during the thanks.
- `wildlife/TreedPet.test.ts`: the wait on the crown through a scare, the climb
  down without rising, and a missing tree.
- `generation/regional/TownQuests.test.ts`: all 54 towns of two regions. A
  rescue exists exactly where a park has a spare cat (33 towns); its oak is a
  generated one in the cat's park; the owner is on clear ground beside it; the
  keeper is at the fire station whenever its path has a free edge; the trail
  keeps to sidewalks and comes in along the tree's row.
- `server/RealmQuests.test.ts`: the three older quests on the new model, and
  the rescue on seeds 7 and 4 with a real server: cat in the crown before and
  after the errand, every step refused out of turn or out of reach, the climb
  down, one reward, the saved result.
- 65 test files that mention quests or replication, 993 tests, pass.
- `npm run typecheck`; Biome on the changed files; `npm run art:catalog` and
  `npm run workshop:manifest`.
- `scripts/quests/capture.mjs` in bundled Chromium, each found on the Map and
  played by keyboard to the reward with no page errors: the cat in a tree on
  seed 4 (Brookhaven, ladder from the fire station), a hat fetch on seed 1, a
  lost dog on seed 7 and a letter delivery on seed 5. Looked at in the rescue's
  pictures: the cat in the crown beside the offer bubble, the ladder over the
  player's head, the dots coming in along the tree's row, the `Use` prompt, the
  ladder against the trunk with the cat stepping onto it, gems and hearts, and
  the cat on the grass afterwards. In the fetch's: the hat over the player's head.
- Code-health ratchet: no new entries. It fails on three files this work did
  not touch (`SkinnedWildlifeBatch.ts`, `Realm.ts`, `predatorAI.ts`), as it did
  at the parent commit.

## Not verified

- Sound and speech; controller, touch, split screen or a second player by hand.
- First-person and headset views, which draw the chip and prompts but not the
  held ladder or the world marks.
- The carried item over each of the player appearances; one short appearance
  and the test's tall one were looked at.

## Remaining

See [quests](../topics/quests.md#gaps-and-next-work).
