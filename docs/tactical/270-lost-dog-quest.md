# 270 Lost-dog quest

Status: delivered · 2026-11-28. Owner request: add gameplay in the form of
quests (find a neighbour's missing dog, get a cat out of a tree, find a lost
thing), with a `!` or `?` over a character's head, for a six-year-old with
developing literacy: minimal text, helped by pictures. Prove the mechanics with
one sample quest and a reward.
Owner: [quests](../topics/quests.md).

## Decisions (owner-approved proposal)

- **First quest: the lost dog.** It needs no new player verb. Find the dog, it
  follows you home, the owner celebrates.
- **Reward: a burst of five gems** that scatter and are collected by walking over
  them. A sticker book (quest log and keepsake) waits for the second quest.
- **Once per world**, in the starting town only. Per-neighbourhood quests and
  repeat earning are later decisions.
- **No timer, no fail state.** A dog that is left behind waits.
- **Shared in co-op:** any player can accept, find or return the dog.

## Changes from the proposal

- **The lost dog is the park's own dog.** The proposal assumed tap-to-follow.
  Generated town dogs are not befriendable and run the wildlife brain, so the
  follow is built on the pattern hens use to follow corn. Using the existing park
  dog avoids two look-alike dogs in one park.
- **The quest is offered from the screen edge.** The neighbour is not on screen
  at the start, so an offer points itself out from about 1,400 world pixels.
- **An edge arrow also points at the dog** while searching. Paw prints are the
  friendly route; the arrow keeps a wandering child from losing the quest.
- **A sought dog does not bolt.** Dogs startle at about one tile. A child walking
  straight up would have scared it off before the prompt could be used.
- **Quest state is not an entity field.** A replicated byte would have used the
  last free slot of the entity delta mask. One `sync-quests` message also lets
  the arrow point at actors outside the replicated range.

## What changed

- **Shared** (`quests/Quest.ts`): stages `offer → search → return → done`,
  `QuestPlan` (generator), `QuestView` (replica), `SavedQuest`, the prompt lines
  and `questChoice`. Quest prompts are `farm-action` requests with actions
  `quest-accept` and `quest-find`.
- **Generation** (`generation/regional/TownQuests.ts`, `Generator.ts`): the
  starting town's plan picks the home (a residential lot with a front path, not a
  civic site) nearest a park dog. The neighbour stands on the path's east edge
  with a one-point route, so they wait in place. The trail follows the home's
  sidewalk and the sidewalk beside the park. `WorldGenerator.quests(cx, cy)`
  lists plans by the giver's chunk; the giver is in `actors` and `actorAdditions`.
- **Authority** (`server/RealmQuests.ts`, `PlaceActions.ts`, six lines in
  `Realm.ts`): plans near players become offers; accept and find recheck the
  session, reach and stage; a led pet within 56 px of the giver completes the
  quest, releases the pet into the home's front yard and spawns the gems through
  the mod API. Progress is in `SavedMeta.quests`.
- **Wildlife** (`wildlife/PetLead.ts`, bound in `RealmWildlife.ts`): `leadPet`
  follows a walking player in one continuous fauna walk (68 px/s, 112 to catch
  up), takes the clear axis around corners, waits where it is left and rejoins
  whoever comes within 72 px. `tendQuestPet` also keeps a sought pet from
  startling. `releasePet` walks it to its new home.
- **Replication:** `sync-quests` in the shared sync, resent on a revision
  change and applied with the stream's other sync messages
  (`RemoteStateView.quests`), for the game and labs alike.
- **Presentation** (`ui/QuestMarkers.ts`, `ui/QuestMarkerArt.ts`,
  `scenes/questPlay.ts`): overhead `!`/`?`/heart, the offer bubble, edge arrows
  clear of the top buttons and the hotbar, paw prints, the tracker chip in every
  view, chimes on the pickup sound and the spoken line. The pet's picture is its
  own side-view sprite frame.
- **Audio:** `AnimalAudio.hurry` lets the lost pet's recorded voice call as often
  as its cooldown allows.
- **Prompts:** `PlaceControls`, `GuestPlaces` and `FarmControl` accept quest
  choices, so keyboard, controller, touch and guest seats all get them.

## Validation

- Unit and headless integration: `server/RealmQuests.test.ts` (full loop on a
  real server and regional world, including reopening the saved world),
  `wildlife/PetLead.test.ts`, `generation/regional/TownQuests.test.ts` (two
  villages, two cities), `quests/Quest.test.ts`, `ui/QuestMarkers.test.ts`,
  `client/PlaceControls.test.ts`. The scare check was confirmed to fail with the
  calm branch removed.
- A one-off scan of 43 seeds placed a quest on clear ground in every starting
  town (28 villages, 15 cities).
- `node scripts/quests/capture.mjs` played the quest by keyboard in bundled
  Chromium on seed 1 and photographed nine stages; the page reported no errors.
- `npm run typecheck`, Biome on the changed files and the affected test
  directories pass. The code-health ratchet baseline rises by this change's own
  lines in four already-listed files (`Realm.ts` +6, `AnimalAudio.ts` +6,
  `AudioManager.ts` +5, `ClientStateView.ts` +6); its three failures at the
  parent commit are unchanged.

## Not verified

- Sound and speech were not listened to: the capture runs headless.
- No controller, touch device, split screen or second player was driven by hand;
  those paths share the place-prompt code that the unit tests cover.
- Only seed 1 was played in a browser.

## Follow-up, same day: a quest in every town

Owner report after the first commit: the quest could not be found. Request: put
it in every town so it is easy to find and can be play tested.

- **Cause.** The first slice placed the quest in the town `regionalStart`
  names, but a new world starts at `railways.start()` (a station town) and only
  falls back to `regionalStart`. The first browser check arrived at the quest's
  own coordinates, so it never showed this.
- **Every town.** `townQuests` plans one quest per town (329 of 329 towns over
  five seeds have a home with a front path and a park dog). Quest ids are per
  town; saved progress is per quest as before.
- **On the Map.** Each town's quest is a map destination, listed first as
  "*Town* · Lost dog" with a ❗. Travel arrives on the sidewalk in front of the
  neighbour. Finished quests are filtered out with the replica's quest list.
- **Seen from the start.** Offers point themselves out from 3,200 world pixels
  (was 1,400), and authority looks for plans 13 chunks around each player, once
  a second.
- **Trail fix.** The first route stayed on sidewalks only for the layouts
  tested. In another town it ran through a greenhouse. The route now goes along
  the home's sidewalk, the side street beside the park and the park's edge, and
  the test checks every town in two regions (54 towns).
- **Stuck dog fix.** A led dog wedged against a park climbing arch, which the
  planner calls passable. A pet that makes no headway now sidesteps, longer each
  time and then to the other side, and after six tries waits until its leader
  moves on. It also joins from 96 px and stays out to 240 px.
- **Validation.** `RealmQuests.test.ts` now starts where a new world starts, on
  seeds 1 and 42, travels as the Map does and requires the dog to stay within
  120 px all the way home. `scripts/quests/capture.mjs` now starts a new world,
  opens the Map, travels by the quest's entry and plays it; it completed on
  seeds 1, 42 and 2026 with no page errors.

## Remaining

See [quests](../topics/quests.md#gaps-and-next-work).
