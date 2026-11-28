# Quests

Topic: quests
Status: two quests in every town in Play (a lost dog, a present to deliver); owner play review pending.
Updated: 2026-11-28.

Quests give a young player something to do for someone: a neighbour with a `!`
overhead needs help, and a `?` marks where to finish. The player is about six and
still learning to read, so pictures carry the meaning. [270](../tactical/270-lost-dog-quest.md)
records the first quest and [271](../tactical/271-present-delivery-quest.md) the second.

Every town in a regional world has both quests, each with its own neighbour.
**Finding one:** open the **Map**. Each town's quests are listed first, marked
❗, as "*Town* · Lost dog" and "*Town* · Present". Choose one, then **Travel to
selected point**, and you arrive on the sidewalk in front of the neighbour. A
finished quest leaves the Map. In the world, a quest on offer also points itself
out from the screen edge within about 3,200 world pixels, including from where a
new world starts.

## The lost dog

A neighbour waits on the front path of a home; the town park's dog is theirs and
has wandered off.

1. **Offer.** A gold `!` bounces over the neighbour. Close up it opens into a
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

## The present

A second neighbour has a present for a friend who waits a short walk away
(about 300 to 2,200 world pixels along the sidewalks).

1. **Offer.** The same gold `!`; close up the bubble shows a wrapped present and
   a `?`. The prompt is `🎁❓ Help`, and "A present for my friend!" is shown and
   read aloud.
2. **Carry.** The chip shows present → house, and "Take it to my friend!" is
   read aloud. Gold dots lead along the sidewalks, and a gold `?` over the
   friend points itself out from the screen edge. Nothing is held in the hands,
   and walking, a bicycle or a car all work.
3. **Give.** `🎁💛 Give` beside the friend finishes it: five gems fan out toward
   the street, hearts show, and "Thank you!" is read aloud.

Few towns have three houses, so either person may stand at a shop's or a civic
building's front path instead of a home's. The dog's owner keeps their own path.

## Shared rules

There is no timer and no way to fail. Each quest happens once per town. Progress
is shared: in co-op any player can accept, find or bring the dog home, and any
player can accept the present or give it.

## Decisions and invariants

- **Pictures first.** A prompt has at most one short word beside its pictures,
  and one short line that is also spoken. Marks on the canvas are drawn shapes,
  not emoji, so every device shows the same picture.
- **`!` and `?` mean one thing each.** `!` is something to go to (an offer, the
  lost pet). `?` is where to bring it: grey while there is nothing to hand in,
  gold when there is.
- **One set of stages.** `offer → search → return → done`. In `return` the
  player has the thing and a gold `?` marks where it goes; a delivery skips
  `search`. Plans and views are tagged by `kind` (`lost-pet`, `delivery`).
- **A carried present is quest state, not an inventory item.** It cannot be
  dropped or lost, and it is shared like the rest of the quest.
- **The same action button.** Quest prompts are place prompts: the same control,
  hints, touch button and guest-seat prompts as farm work
  ([Steam Deck and menus](steam-deck-and-menus.md)).
- **Authority owns progress.** `RealmQuests` rechecks reach and stage for every
  request. Progress is saved in the outdoor realm's meta (`SavedMeta.quests`),
  keyed by quest id with the giver's chunk; an absent quest is still on offer.
- **Plans come from the generator.** `WorldGenerator.quests(cx, cy)` names the
  quests whose giver stands in a chunk. The lost dog needs a home with a front
  path and a park dog; the present needs two more buildings with front paths.
  Every town sampled has all of these. Givers and friends are ordinary generated
  actors, each listed in its own chunk (also in `actorAdditions`, so visited
  worlds gain them). The lost pet is the park's existing dog, never a second dog.
- **Replication is one message.** `sync-quests` carries every known quest whole
  whenever one changes, applied in order with the stream's other sync messages
  by game and lab replicas alike. Actor ids are included only while those actors
  are resident on authority.
- **The pet stays wildlife.** A found pet moves with ordinary fauna travel and
  collision (`wildlife/PetLead.ts`), hooked in where the realm binds animal work.
  Dogs are not small animals, so traffic cannot hurt them.

## Code and docs

- `quests/Quest.ts`: stages, the plan and view shapes, prompt lines, `questChoice`.
- `generation/regional/TownQuests.ts`: a town's plans (`lostPetQuest`: home, park
  dog, sidewalk trail, front yard; `deliveryQuest`: two front paths and the
  sidewalk trail between them). `generation/OverviewVenues.ts` lists them for
  the Map.
- `server/RealmQuests.ts`: discovery near players, accept/find/give, completion
  and reward, save and views. `server/PlaceActions.ts` routes quest requests.
- `wildlife/PetLead.ts`: following, waiting, the calm sought pet and going home.
- `ui/QuestMarkers.ts` (what to mark, pure) and `ui/QuestMarkerArt.ts` (drawing);
  `scenes/questPlay.ts` (sounds, speech, per-view overlays).
- `scripts/quests/capture.mjs`: plays a quest by keyboard in an isolated
  browser and photographs each stage (`--quest=dog` or `--quest=present`).

## Validation

- `server/RealmQuests.test.ts`: a real server and regional world, from where a
  new world starts, on two seeds. The dog: the offer in range, Map travel, reach
  check, accept, the calm dog, find, the walk home, reward, and the saved result
  after reopening the world. The present: refused before it is accepted and at
  the wrong person, accept, give, one reward, the dog quest untouched, and the
  saved result.
- `wildlife/PetLead.test.ts`, `generation/regional/TownQuests.test.ts` (every
  town in two regions, both quests: clear ground, sidewalk-only trails, three
  different standing places, Map listing), `quests/Quest.test.ts`,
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
- **The present is not seen in the player's hands**, only on the tracker chip.
- **A present's giver or friend can stand outside a fire station or a depot.**
  They wait on the pedestrian path; no vehicle was seen to reach them, and none
  was tested for it.
- **With both quests under way, the tracker chip shows only one** (the first
  listed that is in `return`, then one in `search`).
- **A new world must begin near a quest.** New worlds start at a railway
  station; the fresh-start test covers two seeds.
- **More quests.** Candidates: a cat in a tree (use a held item on a target),
  rounding up chicks, and a ride for a neighbour. A sticker book as quest log
  and keepsake was proposed with the second quest and is not built; gems still
  have nothing to buy
  ([gem progression](gem-progression.md)).
- **Indoors the tracker chip is hidden:** a building is its own realm, and quest
  progress belongs to the outdoor one.
- **The Map opened indoors** still lists finished quests, for the same reason.
