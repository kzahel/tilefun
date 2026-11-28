# Quests

Topic: quests
Status: one proof quest (a lost dog in every town) in Play; owner play review pending.
Updated: 2026-11-28.

Quests give a young player something to do for someone: a neighbour with a `!`
overhead needs help, and a `?` marks where to finish. The player is about six and
still learning to read, so pictures carry the meaning. [270](../tactical/270-lost-dog-quest.md)
records the first slice.

## The lost dog

Every town in a regional world has one quest. A neighbour waits on the front
path of a home; the town park's dog is theirs and has wandered off.

**Finding one.** Open the **Map**: each town's quest is listed first as
"*Town* · Lost dog" and marked ❗. Choose it, then **Travel to selected point**,
and you arrive on the sidewalk in front of the neighbour. A finished quest
leaves the Map. In the world, a quest on offer also points itself out from the
screen edge, including from where a new world starts.

1. **Offer.** A gold `!` bounces over the neighbour, and points itself out from
   the screen edge within about 3,200 world pixels. Close up it opens into a
   bubble with the dog's own picture and a `?`. The prompt is `🐶❓ Help` on the
   Interact button (E, controller Y, or a tap), and "Find my dog!" is shown and
   read aloud.
2. **Search.** A tracker chip at the top of the view shows the dog and a `?`.
   Paw prints lead along the sidewalks to the park. An edge arrow with the dog's
   picture points at it, and it barks as often as its voice allows, louder when
   near. The neighbour shows a grey `?`. The dog has a gold `!` and does not run
   from a player who walks up to it.
3. **Found.** `🐶💛 Come` beside the dog. It then follows whoever walks near it,
   with a heart overhead. The chip shows dog → house and a gold `?` leads home.
   Something in its way (play equipment, a parked car) it steps around. If it is
   left behind (a bicycle's pace, a car, a wall) it looks for a way, then sits
   and waits where it is and rejoins the next player who comes close.
4. **Home.** The quest finishes by itself when the dog is beside the neighbour:
   five gems fan out toward the street, hearts show over both, "Thank you!" is
   read aloud, and the dog walks over to live in that home's front garden.

There is no timer and no way to fail. Each town's quest happens once. Progress
is shared: in co-op any player can accept, find or bring the dog home.

## Decisions and invariants

- **Pictures first.** A prompt has at most one short word beside its pictures,
  and one short line that is also spoken. Marks on the canvas are drawn shapes,
  not emoji, so every device shows the same picture.
- **`!` and `?` mean one thing each.** `!` is something to go to (an offer, the
  lost pet). `?` is where to bring it: grey while there is nothing to hand in,
  gold when there is.
- **The same action button.** Quest prompts are place prompts: the same control,
  hints, touch button and guest-seat prompts as farm work
  ([Steam Deck and menus](steam-deck-and-menus.md)).
- **Authority owns progress.** `RealmQuests` rechecks reach and stage for every
  request. Progress is saved in the outdoor realm's meta (`SavedMeta.quests`),
  keyed by quest id with the giver's chunk; an absent quest is still on offer.
- **Plans come from the generator.** `WorldGenerator.quests(cx, cy)` names the
  quests whose giver stands in a chunk. A town needs a home with a front path
  and a park dog; every town sampled has both. The giver is an ordinary generated actor
  (also in `actorAdditions`, so visited worlds gain it). The lost pet is the
  park's existing dog, never a second dog.
- **Replication is one message.** `sync-quests` carries every known quest whole
  whenever one changes, applied in order with the stream's other sync messages
  by game and lab replicas alike. Actor ids are included only while those actors
  are resident on authority.
- **The pet stays wildlife.** A found pet moves with ordinary fauna travel and
  collision (`wildlife/PetLead.ts`), hooked in where the realm binds animal work.
  Dogs are not small animals, so traffic cannot hurt them.

## Code and docs

- `quests/Quest.ts`: stages, the plan and view shapes, prompt lines, `questChoice`.
- `generation/regional/TownQuests.ts`: a town's plan (home, park dog, sidewalk
  trail, front yard). `generation/OverviewVenues.ts` lists it for the Map.
- `server/RealmQuests.ts`: discovery near players, accept/find, completion and
  reward, save and views. `server/PlaceActions.ts` routes quest requests.
- `wildlife/PetLead.ts`: following, waiting, the calm sought pet and going home.
- `ui/QuestMarkers.ts` (what to mark, pure) and `ui/QuestMarkerArt.ts` (drawing);
  `scenes/questPlay.ts` (sounds, speech, per-view overlays).
- `scripts/quests/capture.mjs`: plays the quest by keyboard in an isolated
  browser and photographs each stage.

## Validation

- `server/RealmQuests.test.ts`: a real server and regional world, from where a
  new world starts, on two seeds: the offer in range, Map travel, reach check, accept, the calm dog, find, the walk home, reward, and the saved result
  after reopening the world.
- `wildlife/PetLead.test.ts`, `generation/regional/TownQuests.test.ts` (every
  town in two regions: clear ground, sidewalk-only trail, Map listing), `quests/Quest.test.ts`,
  `ui/QuestMarkers.test.ts`, and a prompt case in `client/PlaceControls.test.ts`.

## Gaps and next work

- **Owner and child play review** of the whole loop, including the spoken lines
  on the child's device. Speech is English only.
- **First person and headset views** draw the tracker chip and prompts but not
  the world marks; they use the fixed camera's projection, as player markers do.
- **Paw prints and marks draw over the scene**, so a tree or roof does not hide
  them.
- **A led dog walks with its ordinary walk clip** at a faster pace; the two
  newer dog coats were authored for a very slow walk, so their feet slide.
- **Deleting the giver or the dog in Edit** leaves the quest unfinishable.
- **Some walks are long** (up to about 3,000 world pixels each way in a city).
- **A new world must begin near a quest.** New worlds start at a railway
  station; the fresh-start test covers two seeds.
- **More quests.** Candidates: a cat in a tree (use a held item on a target) and
  a lost item (carry something back). A sticker book as quest log and keepsake
  was proposed with the second quest; gems still have nothing to buy
  ([gem progression](gem-progression.md)).
- **Indoors the tracker chip is hidden:** a building is its own realm, and quest
  progress belongs to the outdoor one.
- **The Map opened indoors** still lists finished quests, for the same reason.
