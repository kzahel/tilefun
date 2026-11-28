# Quests

Topic: quests
Status: four to six quests in every town in Play (a lost dog or cat, a delivery, one or two fetches, and in most towns a cat in a tree); owner play review pending.
Updated: 2026-11-28.

Quests give a young player something to do for someone: a neighbour with a `!`
overhead needs help, and a `?` marks where to finish. The player is about six and
still learning to read, so pictures carry the meaning. Tacticals
[270](../tactical/270-lost-dog-quest.md), [271](../tactical/271-present-delivery-quest.md),
[272](../tactical/272-quest-variety.md) and [273](../tactical/273-quest-steps-and-tree-rescue.md)
record the slices.

Every town in a regional world has a lost pet, a delivery and one or two
fetches, each with its own neighbour. A town whose park has a cat the lost-pet
quest has not taken (33 of 54 sampled) also has a cat in a tree.
**Finding one:** open the **Map**. Each town's quests are listed first, marked
❗, with names such as "*Town* · Lost cat", "*Town* · Deliver flowers",
"*Town* · Fetch ice cream" and "*Town* · Cat in a tree". Choose one, then **Travel to selected point**, and
you arrive on the sidewalk in front of the neighbour. A finished quest leaves
the Map. In the world, the nearest quest on offer that is off screen points
itself out from the screen edge within about 3,200 world pixels, including from
where a new world starts.

## The lost pet

A neighbour waits on the front path of a home; one of the town park's pets is
theirs and has wandered off. It is the park's dog in some towns and its cat in
others, and the pictures, the prompt (`🐶` or `🐱`) and the line ("Find my
cat!") follow. The steps below say dog.

1. **Offer.** A gold `!` bounces over the neighbour. Close up it opens into a
   bubble with the dog's own picture and a `?`. The prompt is `🐶❓ Help` on the
   Interact button (E, controller Y, or a tap), and "Find my dog!" is shown and
   read aloud.
2. **Search.** A tracker chip at the top of the view shows the dog and a `?`.
   Paw prints lead along the sidewalks to the park. An edge arrow with the dog's
   picture points at it, and it calls as often as its voice allows, louder when
   near. The neighbour shows a grey `?`. The dog has a gold `!` and does not run
   from a player who walks up to it.
3. **Found.** `🐶💛 Come` beside the dog. It then follows whoever walks near it,
   with a heart overhead. The chip shows dog → house and a gold `?` leads home.
   Something in its way (play equipment, a parked car, a neighbour strolling the
   same way) it steps around. If it is left behind (a bicycle's pace, a car, a
   wall) it looks for a way, then sits and waits where it is and rejoins the
   next player who comes close.
4. **Home.** The quest finishes by itself when the dog is beside the neighbour:
   five gems fan out toward the street, hearts show over both, "Thank you!" is
   read aloud, and the dog walks over to live in that home's front garden.

## The delivery

A neighbour has something for a friend who waits a short walk away (about 300
to 2,200 world pixels along the sidewalks). What it is depends on where the
neighbour stands: what that shop has (see the table), or a present anywhere else.

1. **Offer.** The same gold `!`; close up the bubble shows the item and a `?`.
   The prompt is `🎁❓ Help`, and "A present for my friend!" is shown and read
   aloud.
2. **Carry.** The chip shows item → house, and "Take it to my friend!" is read
   aloud. Gold dots lead along the sidewalks, and a gold `?` over the friend
   points itself out from the screen edge. Nothing is held in the hands, and
   walking, a bicycle or a car all work.
3. **Give.** `🎁💛 Give` beside the friend finishes it: five gems fan out toward
   the street, hearts show, and "Thank you!" is read aloud.

## The fetch

A neighbour asks for something a shop has, and the player goes to get it.

1. **Offer.** The bubble shows the item and a `?`; the prompt is `🍦❓ Help` and
   "Ice cream, please!" is shown and read aloud.
2. **Go.** The chip shows the item and a `?`, and "Go and get it!" is read
   aloud. Gold dots lead to the shop, where a keeper waits at the door with a
   gold `!`; the item's picture points the way from the screen edge. The
   neighbour shows a grey `?`.
3. **Take.** `🍦💛 Take` beside the keeper. The chip then shows item → house,
   "Bring it back!" is read aloud, and a gold `?` leads back along the same dots.
4. **Give.** `🍦💛 Give` beside the neighbour finishes it, with the same reward.

A town has a fetch for each of up to two different things its shops have. It
avoids what the town's delivery already carries where the shops have anything else.

| Building | Item | Spoken when fetched |
| --- | --- | --- |
| Bakery | bread | "Bread, please!" |
| Ice-cream shop | ice cream | "Ice cream, please!" |
| Plant nursery | flowers | "Flowers, please!" |
| Post office, parcel depot | a letter | "A letter, please!" |
| Clinic, hospital | medicine | "Medicine, please!" |
| School | a book | "A book, please!" |
| Fire station | a hat (a red helmet) | "A hat, please!" |
| Salvage office | a wrench | "A wrench, please!" |
| Anywhere else (delivery only) | a present | |

## The cat in a tree

The first quest with a tool: something is fetched and then used on something.
The cat's owner waits under a park's oak, and the park's cat sits up in its
crown from the start, calling.

1. **Offer.** The bubble shows the cat and a `?`; the prompt is `🐱❓ Help` and
   "My cat is stuck!" is shown and read aloud.
2. **Go.** The chip shows a ladder and a `?`, and "Get a ladder!" is read aloud.
   Gold dots lead along the sidewalks to whoever lends one, who has a gold `!`:
   the fire station's door where the town has one with a free edge, otherwise the
   salvage office or the nearest door.
3. **Take.** `🪜💛 Take` beside the keeper. The ladder is now carried on its side
   over the player's head. The chip shows ladder → tree, "Put it by the tree!"
   is read aloud, and a gold `?` at the tree leads back along the same dots.
4. **Use.** `🪜💛 Use` within reach of the trunk finishes it. The ladder stands
   against the east side of the trunk, the cat climbs down beside it in about
   three seconds, five gems fan out beside the owner, hearts show and "Thank
   you!" is read aloud. The cat goes back to its life in the park; the ladder is
   gone when the thanks are over.

## Shared rules

There is no timer and no way to fail. Each quest happens once per town, and
several can be under way at once: each has its own chip, as many as the view
has room for. Progress is shared: in co-op any player can take any step.

Few towns have enough houses, so people may stand at a shop's or a civic
building's front path. The pet's owner and the delivery's two people stand on
the east edge of a path and the fetch's two on the west edge, so one door can
have two people with different quests.

## Decisions and invariants

- **Pictures first.** A prompt has at most one short word beside its pictures,
  and one short line that is also spoken. Marks on the canvas are drawn shapes,
  not emoji, so every device shows the same picture.
- **`!` and `?` mean one thing each.** `!` is something to go to (an offer, the
  lost pet, the keeper). `?` is where to bring it: grey while there is nothing to hand in,
  gold when there is.
- **A quest is a list of steps.** A plan names its giver, its offer line, its
  Map name and an ordered list of steps; `progress` is 0 on offer, then the
  1-based step being done, and one past the last when done. Each step is one
  verb at one spot, with its own trail and spoken line:

  | Verb | What happens | Mark |
  | --- | --- | --- |
  | `take` | a person hands something over | gold `!` over them |
  | `call` | the quest's pet is called and follows | gold `!` over it |
  | `give` | what is carried goes to a person | gold `?` over them |
  | `use` | what is carried is used at a place | gold `?` at the place |
  | `home` | the pet is walked to the giver; no button | gold `?` over the giver |

  A lost pet is `call, home`; a delivery is `give` (the giver hands the item
  over on accepting); a fetch is `take, give`; a cat in a tree is `take, use`.
  Prompts, marks, the chip, sounds and the authority read the steps. `kind`
  (`lost-pet`, `delivery`, `fetch`, `tree-rescue`) only labels the formula a
  plan came from, for tests and the capture runner. A new quest is a new list;
  a new verb is added in `Quest.ts`, `RealmQuests.perform` and `questMarks`.
- **Words come with the plan.** The generator writes the offer line, each
  step's line and the Map name; nothing downstream words a quest from its kind.
- **A spot is the giver, the pet, another generated person, or a place.** A
  place has no body: it is reached by distance alone, on foot.
- **A carried item is quest state, not an inventory item.** It cannot be
  dropped or lost, and it is shared like the rest of the quest. What is in hand
  is derived from the steps done: the last thing taken, until it is given or used.
- **A carried item is seen.** It is drawn over the head of the player who took
  it (`holderId`; authority moves it to another player if that one leaves). That
  is presentation only: any player can still do the next step. A thing just used
  stands at its place until the quest moves on or its thanks are over.
- **The same action button.** Quest prompts are place prompts: the same control,
  hints, touch button and guest-seat prompts as farm work
  ([Steam Deck and menus](steam-deck-and-menus.md)).
- **Authority owns progress.** A request names its quest (`quest-accept` or
  `quest-step` with `questId`); `RealmQuests` rechecks reach and progress for
  every one. Progress is saved in the outdoor realm's meta (`SavedMeta.quests`,
  `{ progress, cx, cy }`), keyed by quest id with the giver's chunk; an absent
  quest is still on offer. Saves from before the step list (a `stage` name) are
  not read: those quests are on offer again.
- **Plans come from the generator.** `WorldGenerator.quests(cx, cy)` names the
  quests whose giver stands in a chunk. The lost pet needs a home with a front
  path and a park pet; the delivery needs two more buildings with front paths;
  a fetch needs a shop from the table and another door. Every town sampled has
  all of these. A cat in a tree needs a park with an oak and a cat the lost pet
  did not take, and a door with a free edge for the ladder's keeper; the owner
  stands under the tree, so it needs no home. Givers, friends and keepers are ordinary generated actors, each
  listed in its own chunk (also in `actorAdditions`, so visited worlds gain
  them). The lost pet is the park's existing dog or cat, never a second one.
- **Replication is one message.** `sync-quests` carries every known quest whole
  whenever one changes, applied in order with the stream's other sync messages
  by game and lab replicas alike. Actor ids are included only while those actors
  are resident on authority.
- **The pet stays wildlife.** A found pet moves with ordinary fauna travel and
  collision (`wildlife/PetLead.ts`), hooked in where the realm binds animal work.
  Dogs are not small animals, so traffic cannot hurt them. A pet's part (led,
  sought, treed) follows from the step its quest has reached, so it needs no
  saved state of its own.
- **A treed cat really is in the tree.** It is set on the oak's walkable crown
  and held at that height with the altitude intent the woodland climbers use,
  from the moment the quest is known, and it climbs down the trunk's east side
  (`wildlife/TreedPet.ts`). If the oak is deleted it is simply on the ground and
  the ladder can still be used where the tree stood.

## Code and docs

- `quests/Quest.ts`: verbs, the plan and view shapes, progress helpers
  (`questStepNow`, `questCarried`, `questWants`) and `questChoice`.
- `generation/regional/TownQuests.ts`: a town's plans and their words
  (`lostPetQuest`: home, park pet, sidewalk trail, front yard; `deliveryQuest`:
  two front paths and the sidewalk trail between them; `fetchQuests`: a shop's
  keeper and a neighbour; `treeRescueQuest`: a park's oak and spare cat, the
  owner under it and the ladder's keeper; `SHOP_ITEMS`: what each building has). `generation/OverviewVenues.ts` lists them for
  the Map.
- `server/RealmQuests.ts`: discovery near players, accepting and doing steps,
  each pet's part, completion and reward, save and views.
  `server/PlaceActions.ts` routes quest requests.
- `wildlife/PetLead.ts`: following, waiting, the calm sought pet and going home.
  `wildlife/TreedPet.ts`: waiting in the crown and climbing down.
- `ui/QuestMarkers.ts` (what to mark and what is held, pure) and
  `ui/QuestMarkerArt.ts` (drawing); `scenes/questPlay.ts` (sounds, speech,
  per-view overlays).
- `scripts/quests/capture.mjs`: plays a quest by keyboard in an isolated
  browser and photographs each step (`--quest=pet`, `deliver`, `fetch` or `tree`).

## Validation

- `server/RealmQuests.test.ts`: a real server and regional world, from where a
  new world starts. The pet (two cat towns and a dog town): the offer in range,
  Map travel, reach check, accept, the calm pet, find, the walk home, reward,
  and the saved result after reopening the world. The delivery and the fetch
  (two seeds each): every step refused out of turn or at the wrong person, then
  the steps in order, one reward, and the saved result. The cat in a tree (seeds
  7 and 4): the cat up in the crown before anyone helps and after the whole
  errand, the tree refusing without the ladder and from too far, the climb down,
  one reward, and no cat put back up after reopening.
- `wildlife/PetLead.test.ts`, `wildlife/TreedPet.test.ts`,
  `generation/regional/TownQuests.test.ts` (every town in two regions, every
  quest: clear ground, sidewalk-only trails, nobody standing on anybody else, at
  least one fetch, the tree rescue's oak, cat, owner and ladder door, Map
  listing), `quests/Quest.test.ts`, `ui/QuestMarkers.test.ts`, and a prompt case
  in `client/PlaceControls.test.ts`.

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
- **A carried item is drawn over the scene**, like the other marks: above the
  player's head in top-down views only, and not hidden by a roof or a tree. The
  player's own body does not hold it.
- **The cat climbs down in its sitting pose**, sliding along the trunk; it has
  no climbing clip here. The ladder is a drawn picture, not a prop: nobody
  climbs it, and it vanishes when the thanks are over.
- **No rescue in a town whose only park cat is the lost pet** (21 of 54 sampled).
- **The ladder's keeper is at the fire station only when its front path has a
  free edge**; another quest's people may hold both.
- **The stuck cat calls from the start**, before the quest is accepted, wherever
  a player is near enough to hear the park.
- **Quest people can stand outside a fire station or a depot.** They wait on
  the pedestrian path; no vehicle was seen to reach them, and none was tested
  for it.
- **Two people at one door crowd their marks.** A bubble or heart over one can
  overlap the other's.
- **A town can deliver and fetch the same thing** (a village whose only shop is
  a post office has two letters).
- **Several chips in one row were not looked at in a browser**, nor on a narrow
  split view, where only the first shows.
- **A led cat uses the dog's following rules.** It walked home in the server
  test and one browser run; its walk animation at that pace was not reviewed.
- **A new world must begin near a quest.** New worlds start at a railway
  station; the fresh-start test covers two seeds.
- **More quests.** With the step list, a new quest is a new list of steps.
  Candidates that reuse `take` and `use`: a watering can on wilted flowers, a
  wrench on a broken-down car. Candidates with a new verb: rounding up chicks
  (several things to gather), a ride for a neighbour (a passenger). A rescue
  that ends with a walk home (`take, use, home`) is already expressible and is
  not planned by the generator.
- **A town finale.** Proposed: finishing a town's quests unlocks one gathering
  in the park with everyone who was helped. Not designed.
- **A sticker book** as quest log and keepsake was proposed and is not built;
  gems still have nothing to buy ([gem progression](gem-progression.md)).
- **Indoors the tracker chip is hidden:** a building is its own realm, and quest
  progress belongs to the outdoor one.
- **The Map opened indoors** still lists finished quests, for the same reason.
