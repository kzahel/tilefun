# Quests

Topic: quests
Status: town errands, easy park quests, picnics, all 17 special-place quests and all ten Night Quests slices are delivered. Owner and child play review is pending.
Updated: 2026-11-29.

Quests give a young player something to do for someone: a neighbour with a `!`
overhead needs help, and a `?` marks where to finish. The player is about six and
still learning to read, so pictures carry the meaning. Tacticals
[270](../tactical/270-lost-dog-quest.md), [271](../tactical/271-present-delivery-quest.md),
[272](../tactical/272-quest-variety.md), [273](../tactical/273-quest-steps-and-tree-rescue.md),
[274](../tactical/274-easy-park-quests.md), [275](../tactical/275-picnic-list-quest.md)
and [276](../tactical/276-special-place-quests.md) record the slices.

Every town in a regional world has a lost pet, a delivery and one or two
fetches, each with its own neighbour. A town whose park has a cat the lost-pet
quest has not taken (33 of 54 sampled) also has a cat in a tree. Every town
also has easy quests in a park, for learning the buttons: always a high five,
and in over four towns in five all four of them. Over four towns in five
also have a picnic with a list to gather in any order.
A town with a plant nursery and a clear grass spot in a park offers Plant a tree
(38 of 54 sampled towns, including all 38 with a nursery).
A town with a memorial garden and room along its path offers Light the
lanterns (26 of 54 sampled towns, including all 26 with a memorial garden).
Light the park lamps is planned in all 54 sampled towns, including those
with memorial gardens, and is offered after dark.
Catch fireflies is planned on clear park grass in all 54 sampled towns.
Fallen shooting stars fits in all 246 towns sampled across four seeds.
Midnight campfire, Walk me home and Bedtime fetch fit in all 246 towns in the
same sample. Find the hooting owl fits in all 172 of those towns with a park
crown free after Cat in a tree.
Midnight snacks fits in all 246 sampled towns, with clear grass for a
neighbour and three bowls.
Firefly-chasing pet fits in all 246 sampled towns, with 129 dogs and 117 cats.
Teddy clinic is planned in 32 of 54 sampled towns, covering all 19 hospitals
and 13 clinics in the sample.
Mail round is planned in all 29 postal sites across the standard 54-town
sample, covering 19 parcel depots and 10 post offices.
Forgotten suitcase is offered in 24 of those 54 towns, including 24 of the 38
towns with a rail connection. Each admitted link has one eastbound offer.
Campfire is planned at all 26 woodland camps in the 54-town sample.
Buried treasure is planned at all four town beaches in that sample and at all
six lake beaches across the corresponding seven-by-seven lake-owner samples.
Ball on the water is planned at the northern landing of all six of those lakes.
The right flower is planned at all 20 garden parks in the same 54-town sample.
Hens are out is planned at all 69 farmsteads across the two seven-by-seven
owner samples, including 34 on town outskirts and 35 along inter-town roads.
Sort the pallet is planned at all 28 salvage yards in the 54-town sample.
Smoke! is planned at all 25 fire stations in that sample.
Tow it home is planned at all 19 speedway depots in that sample, nine in
seed 2026 and ten in seed 42.
Fill the hole is planned at all 13 construction yards in the same sample,
seven in seed 2026 and six in seed 42.
One lap is planned at all 19 racetracks in the same owner sample, nine in
seed 2026 and ten in seed 42.
Big jump is planned at all 13 motocross parks in that owner sample, seven in
seed 2026 and six in seed 42.
School bus run is planned at all 25 equipped clocktower schools in the
54-town sample, 14 in seed 2026 and 11 in seed 42.

**Finding one:** open the **Map**. Each town's quests are listed first, marked
❗, with names such as "*Town* · Lost cat", "*Town* · Deliver flowers",
"*Town* · Fetch ice cream" and "*Town* · Cat in a tree". Choose one, then **Travel to selected point**, and
you arrive on clear ground near the person offering it. A finished quest leaves
the Map. In the world, the nearest quest on offer that is off screen points
itself out from the screen edge within about 3,200 world pixels, including from
where a new world starts.

**Night quests.** Plans with `timeWindow: "night"` offer help between 8 PM
and 4:30 AM. The Map shows ❗🌙, and the quest's markers and edge arrow carry a
moon. Once anyone accepts, the quest stays visible, finishable and saved
through dawn. There is no timer or failure at sunrise. Completed quests leave
the Map and stay in the realm's quest state so their fixtures can light up on
subsequent nights. Clockless worlds keep night offers hidden. The Phone's
**Night** button jumps to the start of the window.
[Night Quests](../tactical/278-night-quests.md) records the series.

Outdoors, in every camera, paw prints and gold dots sit on the terrain. People,
vehicles, trees and roofs can cover them. The trail follows the height of each
ground tile, while the arrow at the edge of the screen stays visible.

**World marks.** The `!`, `?` and hearts over people, pets and places, and a
nearby offer's picture bubble, stand in the unified 3D scene for every camera:
top-down, first and third person and headsets. Top-down they keep the size the
screen overlay drew them at; an eye sees them at that size in the world close
by and no smaller than 60% of it on screen far away. They are signals, so they
stay self-lit: drawn after the night tint, without fog. Nearer things hide
them, and a faint ghost (32%) shows where a hidden mark is. Edge marks toward
things out of view stay on the screen and are placed through the view's own
camera, so first and third person point the way too; a target behind the eye
points from the bottom edge toward the side to turn. Headsets have no screen
overlay, so they show world marks only.

**Squares and gates.** Delivery and pickup squares, the chequered crossing
lines of a run, the next gate's arrow and the gold jump arch are also in the
3D scene for every camera (`quests/QuestGroundPaint.ts` collects them,
`FirstPersonQuestPaint` draws them). Squares, lines and arrows are paint on
the terrain, lit with it and covered by whatever stands on them; gates other
than the next are faint, and the next one's line pulses gold. The arch stands
over the jump with its top leaning back toward the approach, stroked as a
ribbon turned toward the camera so it keeps its width from every side; the
arrow of a jump sits at the height the jump must clear. The flags beside the
lines and the finish flag are world things (`collectWorldQuestThings`): the
finish flag stays at rest and waves while its thanks show.

**Effects.** Pops of stars, sand and starlight where something has just been
done, the fire engine's jet and steam, a towed car's bonnet steam, rings round
a spotted owl's crown and a glowing pet's collar and fireflies are also in the
3D scene for every camera (`quests/QuestWorldEffects.ts` collects them from
play's burst state, `FirstPersonQuestEffects` draws them). Steam, water and
sand are lit by the scene; stars, sparks, rings and glows shine by themselves,
drawn after the night tint, and nearer things hide both. The dirt load rides
in the dump truck's bed as a world item (`collectWorldQuestHeld`).

Carried, handed, standing and ground-placed quest items — including apples,
flowers, branches, lamps, campfires, dig marks, pulsing pickup rings and picnic
blankets — render in the unified 3D world scene rather than in the 2D screen
overlay. Flat ground marks and blankets lie on the terrain beneath actors and
grass, upright items depth-sort with characters, buildings, trees and vehicles,
and non-glowing items receive sun shadows and night atmosphere lighting while
glowing items stay self-lit.

When a quest offers an action beside a building entrance, Interact takes the
quest action. The doorway still works on foot.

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

## Easy quests in the park

Training quests: each has its own plot of a park, with everything in sight of
whoever asks and nothing to find. They are planned in this order, as many as
the town's parks have room for.

| Quest | What the player does | Buttons |
| --- | --- | --- |
| **High five** | Walks up to the neighbour and presses once: `🖐️❓ High five`. Stars pop, hearts and gems. | the action button once |
| **Pick up apples** (or books, or letters) | Accepts ("I dropped my apples!"), walks over the three lying beside the neighbour, then `🍎💛 Give`. | walking, the action button twice |
| **Water the flowers** | Accepts and is handed a watering can; `💧💛 Water` beside each of three wilted flowers, which bloom and stay in bloom. | the action button four times |
| **Chop the branches** or **Clean up litter** (one or the other per town) | Accepts, picks the axe (branches) or the stick (litter) on the hotbar, and uses it beside each of three. | the hotbar and the use button |

- Things lie on the ground from the moment the quest is known, each on a
  pulsing gold ring until it is done. Picked-up and cleared things are gone;
  watered flowers stay.
- The tracker chip shows one picture per thing, faint until it is done.
- Each thing done pops gold stars and plays a note one step higher.
- Without the right tool in hand the prompt is a hint: `🪓 Hold the axe!`.
  With it, the prompt names the use button; the action button and a tap on the
  prompt do the same. Every player always carries the axe and the stick.
- Things to pick up need no button: whoever walks within 24 world pixels has
  it. All three are then shown over that player's head as one.

## The picnic

The first quest with a list: three things from around the town, in any order.
It is listed on the Map as "*Town* · A picnic".

1. **The offer.** Somebody waits in a park beside a red and white blanket:
   "Let's have a picnic!", `🧺❓ Help`.
2. **The list.** "Get apples, a cake and a friend!" The chip shows the three
   pictures, faint. Each part still to do has its own mark: its picture on the
   screen edge while it is out of sight, a `!` over the person in sight.
   - **Apples:** three lie under a park's oak (elsewhere in a park where no
     oak has room). Walking over each picks it up.
   - **A cake:** somebody at a door has it, at the bakery where the town has
     one: `🎂💛 Take`.
   - **A friend:** somebody at another door, a house for choice: `🧒💛 Come`.
     They say "I'm coming!" and walk along behind the player with a heart
     overhead, and a gold `?` points back to the blanket. Near the blanket they
     walk to their place east of it and stay.
3. **Back at the blanket** with all three: `🧺💛 Give` beside whoever asked.
   The cake, apples and plates appear on the blanket, stars pop, hearts over
   the giver and the friend, and gems.

- Apples and cake are held up side by side over the player's head.
- A friend left more than 320 world pixels behind walks home and can be called
  again. Nothing else is lost.
- The friend counts on the Gems chip as a follower (`♥ 1`) while they walk
  along, as befriended characters do.
- The laid blanket and the friend beside it stay for good, including after the
  world is saved and opened again.
- In a village whose doors are all taken, the cake's keeper and the friend
  wait at free spots in a park instead.

## Plant a tree

Find **Town · Plant a tree** on the Map. The keeper waits on the nursery's
front path. If both sides of the path are occupied, the gardener waits beside it.

1. **Help.** The offer bubble and the Help button show a sapling and a question
   mark. The keeper says "Help me plant a tree!" and hands over the sapling
   when the player accepts.
2. **Carry.** The sapling rides overhead. "Plant it in the park!" Gold dots run
   along the sidewalks and into the park from the side. The chip shows a
   sapling pointing to a young tree, and the edge arrow leads to a gold ring.
3. **Plant.** Use the Plant prompt beside the ring with Interact (E, controller
   Y, or tap). A young tree takes its place, stars pop, five gems appear there
   and "Thank you!" is read aloud. Any co-op player can plant it. The tree stays
   when the world is reopened, and the quest leaves the Map.

The planner picks an open grass spot with a clear approach and gives nearby
furniture and quest locations four tiles of room. The tree is drawn with the
other quest objects in top-down play and has no collider.

## Light the lanterns

Each lit memorial lantern adds a warm pool of light after dark, including
lanterns lit before the quest is complete. The quest is available all day.

Find **Town · Light the lanterns** on the Map. The caretaker waits outside
the memorial garden's stone gate. Dark lanterns stand at three gold rings
along the paved path inside.

1. **Help.** The caretaker says "Help me light the lanterns!" and hands over
   a lit taper. Its picture rides overhead. The chip shows three dark
   lanterns and the next line is "Light each lantern!"
2. **Light.** Use the Light prompt beside each lantern with Interact (E,
   controller Y, or tap). Any player can light any lantern in any order.
   Each ring goes away, the glass glows, the chip updates, and a soft note
   sounds a little higher each time.
3. **Finish.** The caretaker says "Thank you for helping." Five gems appear
   by the last lantern lit. The quest leaves the Map and the lanterns keep
   their glow, including after saving and reopening mid-quest or after completion.

The planner needs a stone gate, a clear approach and room for all three
lanterns away from memorial markers, props and other quests. The lanterns
are drawn quest objects with no colliders.

## Light the park lamps

From 8 PM to 4:30 AM, look for **❗🌙 Town · Light the park lamps** on the
Map. A lamplighter waits by the park edge near three tall iron lamp posts.
Choose **Help** to take a lit taper overhead and hear "Light each park lamp!"

Walk beside a dark post and use **Light** (E, controller Y, or tap). Any
co-op player can go to any lamp. Its gold ring disappears, the globe
lights, stars pop and a chime sounds as the tracker fills. Each lit lamp
casts its own warm light at night.

The last lamp pays five gems, shows hearts, and the lamplighter says
"Now the park is bright! Thank you!" The quest leaves the Map. Before
acceptance, the posts and rings appear only during the offer window.
After acceptance, the quest stays playable into daylight, and partial
or completed lighting survives reopening the world. The planner gives
the posts their own clear stretch of park edge, with access from the sidewalks.

## Catch fireflies

From 8 PM to 4:30 AM, look for **❗🌙 Town · Catch fireflies** on the Map.
The neighbour says "Help me catch fireflies!" when you come close.
Choose **Help** to hear "Catch the fireflies!" and see three firefly
pictures on the tracker.

Walk over the three gold rings in any order. Each firefly bobs and blinks
above the grass, with a small warm light while it waits to be caught.
Each catch removes one light, pops stars, plays a chime and fills a
tracker picture. Any co-op player can catch a firefly. The last catch
puts the glowing jar over that player's head, says "Bring the jar back!"
and marks the neighbour with a gold question mark.

Anyone in co-op can use **Give** (E, controller Y, or tap) beside the
neighbour. "Look how they glow! Thank you!" plays with hearts and a
one-time reward of five gems. The entry leaves the Map and the jar
stays beside the neighbour, lighting the grass each night after a reload.
Accepted progress survives dawn and reopening, including partial catches.

The planner picks a park grass pocket after the other town quests.
It leaves the lamplighter, lamps and nursery tree clearing their room
and checks sidewalk access and clear walks between the firefly spots.

## Fallen shooting stars

From 8 PM to 4:30 AM, look for **❗🌙 Town · Fallen shooting stars** on the
Map. The stargazer says "I saw falling stars!" when you approach. Choose
**Help** to hear "Find the falling stars!" and start a tracker with three
star shards.

Walk over the three twinkling shards in any order. Each casts a soft
light on the grass until collected, then pops gold stars, chimes and fills
a tracker picture. Any co-op player can pick one up. The last pickup puts
the gathered stars over that player's head. "Bring the stars back!"
and a gold question mark lead you to the stargazer.

Use **Give** (E, controller Y, or tap) beside the stargazer. Any co-op
player can finish. A shower of sparks rises overhead with hearts, five
gems and "Make a wish! Thank you!" The offer leaves the Map and the
starlight stand beside the stargazer glows each night after reopening.
Accepted progress, including individual shards, survives dawn and reloads.

The planner fits the stargazer and shards on clear park grass after the
lamps, fireflies and every other town quest. It checks routes between
the shards, from the Map arrival and to the sidewalk.

## Midnight campfire

From 8 PM to 4:30 AM, look for **❗🌙 Town · Midnight campfire** on the Map.
The camper waits by an unlit stone circle in a town park and says
“Let's make a midnight campfire!” The **Help** picture shows the fire
and two cocoa mugs. The unaccepted circle and bundles are visible
during the offer window.

“Get firewood, hot cocoa and a friend!” The tracker fills in any order.
Walk over three bundles on pulsing gold rings to pick them up with
stars and rising notes. Use **Take** beside the keeper for a steaming
mug. Use **Come** beside the friend. They say “I'm coming!”, follow
with a heart overhead, and walk to their place beside the circle.
The firewood and cocoa ride overhead once gathered.

When the list is ready, use **Light** (E, controller Y, or tap) beside
the circle. Any co-op player can gather or light. The flames flicker and
crackle, mugs appear beside the fire, and stars and hearts accompany
“Cozy and warm! Thank you!” Five gems fan out once and the quest leaves
the Map. The fire and waiting friend stay after reopening. The result
casts a warm, 104-world-pixel light every night.

Acceptance, pickups, cocoa and the friend’s progress survive dawn and
reloads. A friend left behind can be called again. The town planner
reserves the fire circle, the friend’s seat and three clear grass spots
after its earlier quests. It favors a bakery or shop for the keeper
and a home for the friend, with clear park spots when paths fill.
The all-day woodland **Campfire** has its own location and progress.

## Walk me home

Between 8 PM and 4:30 AM, look for **❗🌙 Town · Walk me home** on the Map.
A neighbour waits on a sidewalk and says “It's dark! Walk me home!”
Use **Help** (E, controller Y, or tap). The neighbour says “Lead the way!”
and follows the nearest on-foot player with a heart overhead. Gold sidewalk
dots, a question mark and a house arrow lead to their front door.

If everyone leaves the neighbour outside their lanterns' 120-world-pixel
reach, the neighbour stays where they are. A gold lantern mark and
“Wait for me!” show who needs a light. Any co-op player can walk back into
range and lead the rest of the way. Accepting keeps the quest playable after
sunrise, and the neighbour's position survives reopening.

The walk finishes automatically at the door. The neighbour says “Home safe!
Thank you!” with hearts and a fan of five gems. The Map offer leaves and
the neighbour keeps their spot beside the porch lantern, which casts a warm
68-world-pixel light every night.

The planner finds a clear sidewalk start, a front door and a route of
300–1,800 world pixels after the earlier town quests, including their Map
arrivals. It favors a park edge and a residential front door.

## Bedtime fetch

Between 8 PM and 4:30 AM, look for **❗🌙 Town · Fetch a bedtime book**,
**Fetch warm milk** or **Fetch a nightlight** on the Map. The neighbour waits
on a front path or next to it. Their **Help** prompt shows the requested
item and a question mark.

Gold sidewalk dots lead to a night-shift keeper. A school lends the bedtime
book, a bakery supplies the warm milk, and a clinic, hospital, nursery or
other building supplies the nightlight. **Take** puts the pictured item
overhead. The dots then lead back to the neighbour. Any co-op player can
**Take** or **Give** using E, controller Y, or tap. The accepted errand stays
available after sunrise and after reopening, before and after taking the item.

At the handoff, the neighbour says “Good night! Thank you!” with hearts and
five gems. The quest leaves the Map. Every variant leaves a crescent nightlight
beside the neighbour's door. It casts a warm light with a 60-world-pixel
radius every night and returns from saved progress when the world reopens.

The planner runs after Walk me home and the earlier town quests. It favors
residential paths, uses other clear front paths when needed, and finds a
250–2,000 world-pixel route that leaves earlier actors, fixtures and Map
arrivals clear.

## Find the hooting owl

The birdwatcher waits in the park from 20:00 to 04:30, and the Map lists
**Town · Find the hooting owl** with a moon. The planner runs after the other
town quests. It looks for a free oak or palm crown, prefers a short search
across the park and keeps the Map arrival clear of earlier quest prompts.
The tawny owl and birdwatcher stream into visited worlds under their own
stable actor identities.

1. **Help.** The owl picture and a `?` accompany “Where is the owl? Listen
   for its hoot!” Accepting starts “Follow the owl's hoot!”
2. **Spot.** The owl calls after a short pause, then about every six seconds.
   The recorded call is louder nearby. Soft expanding rings on the crown
   and an owl arrow at the edge of the screen guide the search with sound
   off. Within 120 world pixels, use Interact (E, controller Y or tap).
   A hoot, gold stars and a heart mark the find. If the tree is removed,
   the owl drops to the ground and can be spotted there.
3. **Tell.** “You found the owl! Tell the birdwatcher!” The chip points from
   the owl to the birdwatcher, and a gold `?` leads back. Any co-op player
   can finish for hearts, “What a lovely owl! Thank you!” and five gems.
   The Map offer clears, the owl resumes its normal day and night behavior,
   and the lantern beside the birdwatcher lights a 64-world-pixel radius
   at 0.9 strength each night.

The owl waits at its crown until the report. Acceptance and spotting survive
dawn and reopening. The completed quest restores the lantern from saved
progress. [Slice 8 validation](../tactical/278-night-quests.md#slice-8-validation).

## Midnight snacks

From 20:00 to 04:30, look for **❗🌙 Town · Midnight snacks** on the Map.
The neighbour says “Leave snacks for the night animals!” beside the park.
Choose **Help** to carry the pictured snack basket overhead and hear
“Put down three snack bowls!”

Walk beside any of the three gold rings and use **Place** (E, controller
Y, or tap). Any co-op player can place a bowl, in any order. Each bowl
replaces the ring, fills one tracker picture and answers with stars and a
rising note. The hedgehog, fox and raccoon each come to their own bowl as
it is placed. They stay nearby and feed calmly around players.

The third bowl pays five gems once and the neighbour answers with hearts
and “They love the snacks! Thank you!” The finished offer leaves the Map.
Accepted quests keep going after dawn. Reopening restores each placed
bowl and its visitor, and the bowl's tealight casts a 44-world-pixel glow
at 0.75 strength each night.

The planner places the neighbour and bowls on park grass after the owl
quest and every earlier town quest, with clear approaches to the bowls
and room around earlier Map arrivals and the nursery's future tree.
Quest progress owns the visitors. Their stable identities come from the
quest and bowl index, and they stream in with their park chunks.
[Slice 9 validation](../tactical/278-night-quests.md#slice-9-validation).

## Firefly-chasing pet

From 20:00 to 04:30, look for **❗🌙 Town · Firefly-chasing dog** or
**❗🌙 Town · Firefly-chasing cat** on the Map. The neighbour waits on the
front path. Choose **Help** beside their picture of the pet with its
glowing collar. Paw prints lead along sidewalks to a park clearing.
The pet calls as you approach, and three golden fireflies flutter around
it after dark.

Use **Come** (E, controller Y, or tap) to call the pet. The fireflies
scatter and a heart rides overhead on the way home. The pet waits if
left behind and follows any co-op player who comes back for it. Walking
it beside the neighbour automatically pays five gems, shows hearts over
both and plays “Back from the fireflies! Thank you!” The finished quest
leaves the Map.

Accepted quests carry on at sunrise and after reopening, both before and
after **Come**. The pet moves into the front garden once home. Its collar
keeps a warm light centered on the moving pet after dark and returns
every night after completion, including after saving and reopening.
The planner adds the giver and a dedicated dog or cat after every earlier
town quest. Its actor identity is separate from the daytime lost and treed
pets. The Map lands beside the giver clear of earlier prompt reaches.
[Slice 10 validation](../tactical/278-night-quests.md#slice-10-validation).

## Teddy clinic

Find **Town · Teddy clinic** on the Map. A child waits with a torn teddy on
a free edge of a home's front path. When home paths are occupied, the child
waits beside the medical entrance. The doctor stands on an open edge of
the hospital or clinic path, or beside that path when both edges are taken.

1. **Help.** The child says "Teddy is hurt!" The offer and Help prompt show
   the teddy's torn arm. Accepting puts Teddy overhead and starts the line
   "Take Teddy to the doctor!" Gold dots lead along the sidewalks, and the
   chip shows Teddy pointing to a clinic cross.
2. **Give and take.** Give Teddy to the doctor. The doctor holds up the
   bandaged teddy and says "All better! Take Teddy!" A second press on Take
   carries the mended teddy. The repair is immediate.
3. **Return.** Follow the dots back to the child and press Give. The child
   says "Teddy feels better! Thank you!" Five gems appear, the quest leaves
   the Map, and the child keeps the bandaged teddy through reloads.

Each handoff uses Interact (E, controller Y, or tap), and the ordinary
quest chimes accompany the new steps and reward. Any co-op player can do
any of the handoffs. Of the 32 offers sampled, 14 children wait at a home
and 18 at the medical entrance. Both actors need clear ground and
enough separation for a walk. Existing standing person sprites represent
the child and doctor, with Teddy drawn at chest height.

## Mail round

Find **Town · Mail round** on the Map. The postal worker waits on the front
path of a parcel depot or post office.

1. **Help.** The worker says "Help me post the letters!" Accepting puts a
   bundle of envelopes overhead and starts the line "Post one in each mailbox!"
2. **Post.** Gold question marks identify three blue mailboxes. The trail
   leads along the sidewalks toward the nearest unfinished box. Use **Post**
   with Interact (E, controller Y, or a tap). Any co-op player can post at any
   box in any order. A red flag rises, a star pops with a chime, and one of
   the three envelopes brightens on the chip.
3. **Finish.** The last box pays five gems. All three envelopes light up and
   "All delivered! Thank you!" is read aloud. The offer leaves the Map and
   the flags stay up, including after reopening the world.

The planner uses nearby blue boxes and installs ordinary ones where needed at
clear residential sidewalk edges, away from doorway paths and other boxes.
Routes use either side of the street. Existing boxes get a small preference
when the walks are similar. The whole walk from the worker to the third box
is capped at 2,200 world pixels in every order. In the 54-town sample the
shortest walk for each round ranges from 778 to 1,594 pixels. Across all six
orders the range is 778 to 2,042 pixels. Seven rounds mix existing and added
boxes. A wider six-seed survey across 356 towns found rounds at 204 of 207
postal sites.

The usual one-gem parcel delivery uses its own inventory. When a box has
both actions, **Post** comes up first. **Deliver parcel** is available there
once the letter is posted, including at added boxes. Each addition has a stable
identity based on the quest and its location, streamed like the original blue
boxes.

## Forgotten suitcase

Find **Mapleford · Suitcase for Fernstead**, or the equivalent for another
linked pair, on the Map. The offer stands near where a fresh world starts on
the west town's platform.

1. **Help.** The finder holds a brown suitcase with a blue tag and says
   "Someone forgot a suitcase!" Accept to carry it overhead.
2. **Travel.** "Take the train to Fernstead!" Gold dots lead to the middle of
   the platform. The chip shows a suitcase and a blue train, and a train arrow
   on the screen edge points toward the traveller's station. Ride the shuttle
   or reach the other platform by any route, including the Map. The suitcase
   and guidance stay with the quest if you save and reopen between towns.
3. **Give.** The traveller on the destination platform has a gold question
   mark. Press Give with Interact (E, controller Y, or tap). Any co-op player
   can do the handoff. "My suitcase! Thank you!" plays with the usual quest
   chime, five gems appear by the traveller, and the suitcase stays with them
   after reopening. The completed offer leaves the Map.

The planner uses the two platforms from each admitted railway link. It offers
one delivery from west to east so the spawn platform can introduce the quest
and each link has only one pair of quest actors. Both people wait clear of
the rails and station furniture. The dots end on the boarding platform. The
edge arrow covers the rest of the distance and the question mark takes over
in view of the traveller.

## Campfire

The finished fire circle adds a warm pool of light after dark. The quest is
available all day.

Find **Town · Campfire** on the Map. Travel arrives by the camper, near the
log seat and stone fire circle at the woodland outing outside the street grid.

1. **Help.** The camper says “Help me make a campfire!” and the offer shows
   a flame above a ring of stones.
2. **Collect.** “Find three sticks!” Walk over the sticks on gold rings
   around the tents in any order. Each disappears, ticks its picture on the
   chip and gives a star pop and chime. After the third, the wood rides
   overhead and the chip points from the sticks to a flame.
3. **Light.** “Put the sticks on the fire!” Press **Light** within reach of
   the circle with Interact (E, controller Y, or tap). Anyone in co-op can
   gather or light. The fire flickers and crackles, the camper says “Now we
   can get warm. Thank you!”, and five gems fan out beside the fire. The
   completed offer leaves the Map. The fire stays lit after reopening.

The planner uses the outing’s pitched tents, reserved fire circle and clear
dry ground, including the approach from the north and the Map arrival. The
circle uses the existing `use` result with an unlit picture while waiting.
This replaces the always-lit woodland decoration, including in visited
chunks. The circle is a top-down quest drawing without a collider or the
ordinary campfire entity's trap behavior. The sticks are shared quest items.

## Buried treasure

Find **Town · Buried treasure** or **Lakeside beach · Buried treasure** on
the Map. Travel arrives by a beachgoer where the path meets the sand.

1. **Help.** “I found a treasure map!” Accept and carry the map overhead.
2. **Dig.** “Dig at the X!” Choose the stick on the hotbar and walk up to
   any of the three red X marks. Press **Dig** with the use button, Interact,
   or a tap on the prompt. A sand puff and a scrape accompany each dig, and
   the chip shows what came out. The first two spots reveal a shell and a
   bottle. Any co-op player can dig at any unfinished X.
3. **Find the chest.** The last spot opens a chest and pays ten gems there.
   “You found the treasure!” plays with the quest chime and the offer leaves
   the Map. The open chest and the two holes with their finds stay in place
   when the world is reopened.

The planner uses the same outing source as the beaches themselves. It checks
three spaced patches of open sand, including room for the chest artwork,
clear of the volleyball court and beach furniture. The beachgoer and Map
arrival use the open path at the south of the beach on every furnishing variant.

## Ball on the water

Choose **Lake landing · Ball on the water** on the Map to arrive by the child
on the northern beach of a large lake.

1. **Help.** “My ball floated away!” Press **Help** at the child. A beach ball
   bobs over a gold ring in the shallows. Its picture points from the edge if
   the ball is outside the view.
2. **Collect.** “Walk to the last dot!” Follow the trail across the sand.
   Getting close picks the ball up automatically from the last dry tile. Any
   co-op player can collect it.
3. **Give.** “Bring it back!” Walk back to the child and press **Give** on
   keyboard, controller or the touch prompt. Any co-op player can do this.
   “You found my ball!” plays with the chime. Five gems fan out on the beach
   and the ball stays on the sand beside the child after saving and reopening.

The [shared physics reset](../tactical/205-physics-reset.md) deferred natural
boat spawning and boat controls. The dry pickup uses the existing `collect`
reach at the same northern landing. The planner checks the sand approach and a
clear shallow patch in sight of the child. The boat ride awaits working
watercraft. Seat-based steps are open for a later driven quest.

## The right flower

Choose **Town · The right flower** on the Map to arrive beside the gardener
on the walking loop, south of the flower beds.

1. **Help.** The gardener's bubble shows a red tulip, yellow daisy or blue
   bellflower. The requested flower is seeded per garden. “I need a red
   flower!” is spoken for the tulip. The same silhouette appears on the
   tracker chip after accepting.
2. **Pick.** Walk up to a flower on a gold ring and press **Pick** with
   Interact (keyboard, controller Y, or tap). The prompt pictures the flower
   you are beside. A different flower stays in its ring and wobbles with a
   soft boing. The gardener repeats the clue, for example “Not that one.
   A red one!” A match gives a chime, and the picked flower rides overhead.
3. **Give.** Return to the gardener and press **Give**. Any co-op player can
   pick or give. “Just right! Thank you!” plays with the reward of five gems.
   The completed offer leaves the Map. The matching flower stays in a pot
   beside the gardener after reopening, and the other two flowers stay by
   the beds with their rings gone.

The planner needs the garden's flower beds and clear ground for all three
flowers, the gardener, the pot and the Map arrival. Paths between the flowers
and the gardener are checked against the outing's props. The matching
silhouettes carry the clue independently of colour or reading.

## Hens are out

Find **Town · Hens are out** on the Map. The farmer stands on the grass just
south of the pen. Three Buff hens peck around nearby while the rooster stays
inside.

1. **Help.** “My hens got out!” The farmer's bubble and Help prompt show
   a Buff hen. Accepting starts “Call my three hens!” and puts a gold
   exclamation mark over each hen.
2. **Call.** Walk up to each hen in any order and press **Call** with
   Interact (E, controller Y, or a tap). The hen's mark becomes a heart and
   its picture on the chip brightens with a chime. Called hens walk in a
   line behind a player. If they fall behind, they wait and rejoin a nearby
   walker without another call. Co-op players can call and lead the hens.
3. **Home.** “Open the gate and bring them home!” Use the usual **Open gate**
   prompt and walk through the south entrance far enough for the line to
   follow. A gold question mark points at the gate. Each hen that goes
   inside settles into the pen and fills in its picture on the chip.
   After the third, five gems fan out from the entrance, the offer leaves
   the Map, and the farmer says “They're home! Thank you!”

The farm's generated hens keep their identities, original spawn records,
random streams and flock membership. Authority moves them to a dry search
yard while the quest is offered, then restores each bird's pen habitat as
it returns. A saved deletion supplies an independent Buff hen for that one
slot through ordinary actor persistence. The original deletion stays intact.
The hens are protected from traffic and predation until the round-up ends.
Afterwards the returned hens forage and lay eggs in their pen as usual.

## Sort the pallet

Find **Town · Sort the pallet** on the Map. The yard keeper waits south of
the sorting apron. “Move the pallet for me!” Accept **Help** to hear “Use
the forklift!” and reveal the gold square. A gold `!` marks one pallet,
an edge arrow can point toward the forklift, and the chip shows the pallet
going to the square.

Board with the usual Interact action and drive straight in under the marked
pallet. Open **Work forks** with F, D-pad Down or the on-screen button. Hold
**Raise forks** (I on the keyboard, focused A on the controller, or press and
hold the touch button). Close the panel to reverse toward the square, then
open it to lower the load with K or **Lower forks**. Back the tines out
while staying in the seat. As soon as a pallet rests on the square, the
keeper says “All sorted. Thanks!” and five gems fan out from the apron.
The pallet and painted square survive a reload, and the offer leaves the Map.
On a local guest seat, **Work forks** uses that seat's equipment button to
switch between driving and fork controls. Hold the seat's forward or reverse
key or stick direction to raise or lower the forks.

The generated forklift and two pallets retain their normal physical bodies
and identities. Any forklift and any grounded pallet can count. When the
yard's preferred gear moves, its mark uses the live position while the body
is resident. If there is no forklift or pallet near its yard origin, return
to the keeper and choose **Recall** to get the missing equipment on a clear
pad near its usual spot. Recall supplies an ordinary saved replacement
and preserves equipment elsewhere. If all pads are blocked, clear one
and ask again. One co-op player can accept or recall while another drives.

## Smoke!

Find **Town · Smoke!** on the Map. The firefighter waits off to one side of
the bay and says “Smoke! Take the fire engine!” Smoke is already rising from
the bin down the street.

1. **Help.** Accept and hear “Drive to the smoke and stop!” The chip shows
   the ladder engine and bin. Follow the marks to the truck and the gold
   parking square on the street. Drive the truck's centre into the square
   and let it stop.
2. **Spray.** “Stay in the truck. Spray it!” Press **Spray** once from the
   driver's seat with Interact (E or the current keyboard layout's equivalent,
   controller Y, or a tap on the pictured button). A water arc crosses from
   the engine to the bin, followed by steam and a hiss. The bystanders
   show hearts and cheer “Yay! The smoke is gone!”
3. **Done.** Five gems appear beside the bin. It stays cooled after saving
   and reopening, and the offer leaves the Map.

The planner needs the bay engine, its street and a clear stretch of sidewalk.
It puts the square and bin about 450–930 world pixels from the bay along the
street, with two bystanders on the sidewalk. The firefighter uses a separate
stand beside the apron, leaving the fire station's door to the ladder keeper
when the tree rescue uses it. The firefighter and bystanders use the
existing standing person sprites.

The bay engine's mark follows its live position while resident. Any matching
ladder engine works. If there is none near the bay, **Recall** at the
firefighter supplies an ordinary saved replacement on a clear pad. Recall
works during either step, so leaving the truck or losing it after parking
keeps Spray available once a driver returns. One player can ask for help
or recall the truck while another drives and sprays.

## Tow it home

Find **Town · Tow it home** on the Map. The mechanic stands on the west
side of the depot aisle. A race coupe waits on the west infield edge, clear
of the racing lanes, with a gold exclamation mark and a little steam over
its bonnet.

1. **Help.** “A car broke down!” Accept to hear “Tow it back here!” The
   chip shows the tow truck and the coupe, and the gold square appears.
2. **Hook.** Board the tow truck with Interact and stop beside the coupe
   with clear space behind the truck. Press **Hook** once with Interact
   (E or the chosen keyboard layout, controller Y, or the touch button).
   The lift lines up the nearby car and attaches it. A chime plays and the
   chip switches to the car and parking square. The car trails on its
   rear wheels using the ordinary shared towing joint.
3. **Park.** Bring the coupe's centre into the gold square and stop while
   still driving. The lift releases it automatically. The mechanic says
   “You fixed it. Thanks!” and five gems fan out from the bay. The offer
   leaves the Map. The steam and exclamation mark go away, and the coupe
   stays parked and can be driven after saving and reopening.

The planner uses each equipped speedway's existing tow truck and a
separate race coupe so the practice compact stays available. The broad
one-press hookup handles small angle and position differences at the lift.
Any tow truck works. **Recall** at the mechanic supplies a saved truck
when none is near its usual pad or a saved coupe when the marked one is
missing from the venue. It respects the original's placement and deletion
records, and waits for a clear pad if space is blocked. A co-op player can
take over driving an attached pair or fetch equipment while another helps.

## Fill the hole

Find **Town · Fill the hole** on the Map. The builder waits on the
construction yard's south apron near the dump truck.

1. **Help.** “Fill the hole for me!” The builder points out the truck and
   the dirt pile beside the excavator. Board the dump truck with Interact.
2. **Load.** “Load up at the dirt pile!” Drive up and stop with the bed
   down. Press **Load** with Interact (E or the chosen keyboard layout,
   controller Y, or tap the pictured prompt). One load is enough. Dirt
   appears in the bed, and the chip points to the hole.
3. **Park and tip.** “Drive to the gold square!” Stop the truck in the
   square beside the hole. “Tip it in!” Press **Tip** with Interact to
   raise the real bed. The open tailgate lets the dirt fall with a
   scrape and a dust puff, leaving a flat patch. The builder says “All
   filled in. Thanks!” and five gems fan out by the patch. The offer and
   square go away. Use **Lower bed** to drive again.

The dirt pile, bed load and hole are canvas pictures. Loading uses one
press from the seat so the excavator is free for ordinary yard play. The
shared load comes from quest progress and works with any dump truck, so a
co-op partner can take over in a different one. **Recall** from the
builder supplies a saved truck when there is none near the yard. A saved
filled patch replaces the hole picture on the existing level apron.

## One lap

Find **Town · One lap** on the Map. The marshal waits on the infield verge
beside the painted start line, with a parked sports car a short walk east.

1. **Help.** “Drive one lap!” Use Interact or tap the pictured flag prompt.
   “Go through the gates!” The chip shows four gates, and the usual **Drive
   car** prompt boards the car.
2. **Drive.** Follow the clockwise traffic through the east bend, south
   straight, west bend and painted finish. Only the next gate glows gold.
   Its picture points from the screen edge until it is in view. Each
   crossing fills one icon and plays a higher note. A wrong-way crossing
   or a missed gate leaves the next gate waiting, with no time limit.
3. **Finish.** The flag waves, the spectators beside the line show hearts
   and the crowd cheers. “Great lap!” Five gems fan out at the line, the
   offer leaves the Map and the flag stays beside the track after reopening.

Any road vehicle works, including depot cars if the parked coupe has moved.
Co-op drivers share the gate count and can take turns in different cars. A
partner can also ride on the roof using the ordinary vehicle controls.

## Big jump

Find **Town · Big jump** on the Map. The driver waits off the north straight
beside the rally hatchback, which is already facing the jump.

1. **Help.** “Do a big jump!” Use Interact or tap the pictured gold arch
   prompt. “Drive straight through the gold arch!” The chip and edge arrow
   show the same arch. Use the ordinary **Drive car** prompt to board.
2. **Jump.** Hold forward from the starting car's parking place. It can clear
   the arch in an ordinary full-speed run without Boost. The arch spans the
   dirt lane just beyond the sky lip. A slow crossing gets “Faster!” and
   leaves the arch waiting. A qualifying jump pops stars and plays a rising
   chime near the top of the flight.
3. **Land.** The crowd cheers and the nearby spectators wave and show hearts.
   “You did it!” Five gems fan out on the grass beside the jump. The offer goes
   off the Map and a little star flag stays beside the ramp lip after reopening.

Normal dirt-bike riding is still deferred.
The quest uses the park's existing rally hatchback and accepts any driven
vehicle that clears the arch in the air. Any co-op player can accept or jump.
The driver who clears the arch completes it by landing in the same vehicle.
[Vehicle riders](vehicle-riders.md#gate-and-next-work)

## School bus run

Find **Town · School bus run** on the Map. The teacher waits by the school
entrance, beside the forecourt with the yellow bus.

1. **Help.** “The children need the bus!” Accept with the pictured Help prompt.
   Board with the ordinary **Drive car** prompt. Help, boarding and Recall
   use Interact (E or the chosen keyboard layout, controller Y, or a tap).
2. **Pick up.** “Stop beside each child!” Three children on nearby sidewalks
   have gold exclamation marks. An off-screen face points toward each
   unvisited stop. Pull the bus into each gold square and let it come to a
   stop. Any order works. The waiting child hops aboard automatically,
   their face fills in on the chip, and stars and a higher note mark each pickup.
3. **Return.** “Bring them to school!” The chip and edge arrow show the
   clocktower school. Stop in the gold square outside the entrance. The
   children appear by the gate and walk into the schoolyard, where they keep
   their places on later visits and after reopening. “We're at school!
   Thank you!” Five gems appear by the gate and the completed offer leaves
   the Map.

Stops are spaced along the town's street grid and use paved sidewalks clear
of props and quest actors. The teacher stands clear of the school door so
the book fetch can still use its own keeper. Six of the sampled towns have
both offers. Use **Recall** at the teacher if the home pad has lost its bus.
Any school bus can finish the run, and the pickup count carries across buses,
co-op drivers and saves. The route uses ordinary standing and walking people,
with faces on the chip for riders because people lack a seated pose and the
vehicle has a driver seat for players.

## Shared rules

There is no timer and no way to fail. Each offer can be completed once, and
several can be under way at once: each has its own chip, as many as the view
has room for. Progress is shared: in co-op any player can take any step.

Choose **×** beside a quest hint at the top of the screen to give it up.
With a keyboard or controller, open the pause menu with **Esc** or **Menu**
and choose **Quests**, then select **Give up** beside the quest. It lists every
current quest, including those whose hints do not fit on screen. Giving up
resets that quest's steps for everyone in the world. Its giver can offer it
again during the usual hours.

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
  | `call` | the quest's pets are called and follow | gold `!` over each |
  | `spot` | identify an animal within lantern reach | ripple and an off-screen arrow |
  | `give` | hand over an item or tell a person what was found | gold `?` over them |
  | `use` | use a carried item, a tool or nearby equipment at a place | gold `?` at the place |
  | `home` | the pets are walked to their destination; no button | gold `?` at the destination |
  | `escort` | the giver follows a player in lantern reach and stops at the door | gold `?` at the door and a heart or lantern above the giver |
  | `collect` | several things are walked over; no button | each thing on a gold ring |
  | `gather` | a list of parts in any order, each done its own way | one mark per part still to do, each with its picture |
  | `match` | press beside the pictured thing that matches the request | all options on gold rings and the wanted picture in the giver's near bubble and chip |
  | `deliver` | stop the vehicle or its load in a square while driving | gold square and vehicle or load marks |
  | `board` | stop a matching driven vehicle beside each passenger in any order | gold `!` over those still waiting and squares in the road |
  | `gates` | cross the marked lines in order in the driver's seat | faint chequered gates and one gold crossing, or a gold jump arch |

  A lost pet is `call, home`; a delivery is `give` (the giver hands the item
  over on accepting); daytime fetches and Bedtime fetch are `take, give`; a
  cat in a tree is `take, use`; Find the hooting owl is `spot, give`;
  dropped things are `collect, give`; watering and clearing are one `use`; a
  high five has no steps and is done by accepting it; a picnic is
  `gather, give`; Midnight campfire is `gather, use`; Walk me home is one
  `escort`; planting is one `use`
  with a sapling handed over on accepting,
  each lighting quest is one `use` at three fixtures with a taper handed over
  on accepting. Catch fireflies is `collect, give`, with a `carried` jar
  from the completed collect step and a placed `give` result.
  Teddy clinic is `give, take, give` with the torn teddy handed over on accepting,
  Mail round is one `use` at three mailboxes with letters handed over on accepting,
  Forgotten suitcase is one `give` with the suitcase handed over on accepting,
  Campfire is `collect, use`, Buried treasure is one `use` with three things
  and a stick, Ball on the water is `collect, give`, The right flower is
  `match, give`, Hens are out is `call, home` with three followers, and Sort
  the pallet and Tow it home each use one `deliver` step. Smoke! is
  `deliver, use`, Fill the hole is `use, deliver, use`, and One lap and Big jump
  each use one `gates` step. School bus run is `board, deliver`.
  Prompts, marks, the chip, sounds and the authority read the steps. `kind`
  (`lost-pet`, `delivery`, `fetch`, `tree-rescue`, `greet`, `collect`, `tend`,
  `clear`, `picnic`, `plant-tree`, `light-lanterns`, `light-park-lamps`, `fireflies`,
  `shooting-stars`, `midnight-campfire`, `walk-home`, `bedtime-fetch`,
  `teddy-clinic`, `mail-round`, `suitcase`, `campfire`, `buried-treasure`,
  `lake-ball`, `right-flower`,
  `hens-out`, `sort-pallet`, `smoke`, `tow-home`, `fill-hole`, `one-lap`,
  `big-jump`, `school-bus`) labels the plan's formula for tests and the capture runner. Each
  added verb has a shared shape in `Quest.ts`, an authority handler and a way
  to mark the target.
- **A step can have several things.** `collect`, and a `use` with `things`, is
  done once at each of up to a few places; `got` holds one bit per thing done
  and is saved with the quest (`{ progress, got, cx, cy }`). The last thing
  moves the quest on by itself. A `use` step with a `tool` (`axe` or `stick`)
  wants that hotbar item in hand instead of something carried; the use button
  reaches it through `RealmQuests.toolUsed`, before the axe looks for a
  woodlot tree. A step may carry its own prompt word ("Water", "Chop"), and a
  plan its own offer word ("High five").
- **A `use` can leave a `result`.** A single place draws a gold ring during
  its step. When a single place has an `item` picture, it appears from the
  offer onward at the result's size. With several things, each starts on its
  own ring with the step's item picture. Each finished place draws the result's
  picture at its planned size for good. Replicas get the result in the step
  view and use `got` for the active step and `progress` for finished steps.
  A quest ending with this step puts the reward at the place that completed it.
- **A multi-place `use` can reveal results in the order of play.** A plan
  with `resultsInOrder` gives one picture and size for each completed action.
  Authority records the thing indices in `thingOrder`, keyed by 1-based step.
  The bits in `got` still decide what is available. The saved and replicated
  order keeps the result of each action at its own spot after the step advances.
  A step with `effect: "sand"` plays the sand scrape and puff with each action.
- **A multi-place `use` can target fixtures and guide each player.**
  With `fixtureHeight`, a gold question mark sits above each unfinished
  fixture and the result is drawn at that height once done. The chip fills
  in the same item picture at each stop. Optional `thingTrails` give
  walkable approaches indexed by thing. The top-down renderer selects the
  nearest unfinished thing to the view's player, or to the shared camera
  on a shared screen, and uses the closest leg of an approach. Terrain
  batches are reused while the chosen route and its terrain stay the same.
  The existing progress bits save and replicate each result.
- **A `give` can leave a `result` with its recipient.** After that step,
  the view draws the picture on the resident actor at chest height. The
  authority keeps resolving the recipient after completion, including
  when the actor streams back in. The item is derived from `progress` and
  the plan. A `give` can also name a `destination` picture for the tracker
  and edge arrow. The step's trail can cover the local approach while the
  arrow points to its final spot in another town.
- **A plan can set its feedback.** `feedback.quiet` uses a soft note in place
  of stars and the ordinary chimes, rising as a step's things are finished.
  `feedback.thanks` sets the closing spoken line.
  `rewardGems` sets the gem count. Its default is five.
- **A step can be a list.** A `gather` step has `parts`, done in any order:
  `collect` (things walked over), `take` (handed over by a person) or `bring`
  (a person called, who walks along to the quest's `spread`). The parts share
  the step's `got`, one after another: a bit for each thing of a `collect`
  part and one bit for any other. A `quest-step` request does the nearest part
  that has somebody to ask. The last part moves the quest on by itself.
- **A step can ask for one matching thing.** A `match` step lists
  `match.options` with a position and picture for each choice. Exactly one
  option has the step's `item`. The usual `quest-step` request and prompt use
  the same nearest-on-foot check. Picking the match advances the step and
  carries the item. A different pick changes only the transient, replicated
  `matchMiss` option and revision, which trigger a wobble and the planned
  `match.retry` line. The option stays available and progress has no retry
  limit. The saved step progress determines which picture was carried and
  which option disappears. Match steps use no `got` bits.
- **A delivery can finish from the driver's seat.** The `deliver` verb
  names a vehicle model, its preferred generated rig, a subject and a
  square. Its subject can be the driven vehicle itself, a loose load of a
  specified type, or a named towed vehicle still coupled to the driver's rig.
  Authority checks an active driver's seat, the subject's position and the
  shared physics body's ground support and speed. A loose load counts when
  its centre is within the square, it is at rest on the ground and clear of
  the driver's rig. The next ordinary quest update advances the step.
  A driven vehicle uses its ground centre for the square and its horizontal
  speed while grounded, so its orientation and suspension settle do not
  change the required stop.
  The keeper's reach-checked Recall uses the usual quest-step
  request when there is missing gear. It supplies equipment without advancing
  progress. Runtime target positions, resident ids and Recall availability
  ride in `sync-quests`. Completion queues the ordinary physical record
  for the same save as the quest progress, which also keeps the square.
  A `tow` subject names its generated vehicle's identity and fallback spawn.
  Active drivers can use `quest-step` to hook it. Authority rechecks the
  seat, stopped bodies, reach and clearance before aligning the load at
  the standard lift. The replica gets the named load and current coupling
  for its Hook prompt and chip. The existing vehicle link saves the attached
  pair and replicates the joint. A stopped coupled load counts with its rear
  wheels grounded and its centre in the square. Completion releases and
  saves both bodies, and the saved quest progress lets the coupe be driven.
- **Passengers board when a driver stops.** A `board` step's `passengers`
  describe a waiting actor, stopping square, destination entrance and
  standing place. The step uses the existing delivery plan for the matching
  vehicle, Recall and the square size. Authority checks an active driver's
  ownership plus solved ground support, speed and position. One bit per
  rider in `got` tracks pickups; the last advances to ordinary `deliver`.
  The bits and stop locations replicate with `sync-quests`. Rider actors
  occupy the loaded stop chunks until their bit is set. At completion they
  walk from the destination entrance to their standing places, and the
  saved progress streams them directly to those places on later visits.
  The quest owns their lifetime and positions on reopening. They use
  ordinary streamed simulation and carry no individual actor saves.
- **Gates advance in driving order.** A `gates` step has a `gateRun` with
  ordered crossing lines. Each has a centre, a forward unit vector and a
  half-width. An optional `vehicleModel` restricts the run, and a gate can
  require the vehicle to be airborne. Authority reads the driven chassis's
  swept centre after each simulation tick and checks the next gate's width
  and direction at the intersection. The physics scene resets the sweep on
  relocation. A foot crossing, roof rider or autonomous racer cannot advance
  it. There is no action request from the seat. Each completed gate sets its
  existing `got` bit, and the last advances the step. `sync-quests` carries
  the run and bits. If a gate step leaves a result, the view draws its
  planned picture from the completed step after reopening.
- **A gate can wait for landing.** A gate may set a minimum height, tested at
  the swept crossing point. A run with `landing` requires an airborne cross
  and keeps the driver and chassis together until the physics scene finds
  support. A low or grounded forward crossing issues the run's retry line.
  While flying the tracker fills the current picture and the crossing mark
  waits out of sight. A missing driver or vehicle reopens that gate. The
  in-flight state and latest retry or apex cue replicate through `sync-quests`
  and are transient. A reload mid-flight leaves the gate ready to try again.
  Landing uses the ordinary gate bit and step completion, plays the crowd
  cheer and triggers the witnesses' existing empty-hand wave. The flag is
  drawn from the completed step in the save.
- **A single-place `use` can require a driver's seat.** Putting a
  vehicle delivery plan on the use step identifies the model and preferred
  vehicle and keeps Recall available. The replica checks for a matching
  vehicle within reach of the fixture and offers its word on Interact in
  place of Get out. Authority also checks actual driver ownership. A
  successful `effect: "spray"` replicates the live vehicle position for the
  transient water arc. The bin's picture follows the ordinary `use` result
  and saved progress. A plan's `witnesses` stream as ordinary quest actors
  whose resident ids let the completion marks show hearts above them.
- **Bed work uses the existing seat and equipment controls.** A driver
  `use` step with `bedUse` gives the prompt and authority a shared stop
  and reach check. Loading advances the step with the bed level. Tipping
  asks ordinary vehicle equipment to raise the bed and advances when
  authority sees the real tailgate open at the square with a driver still
  aboard. The square allows any truck heading. Load and hole state follow
  saved progress, so deleting or replacing the truck keeps the load
  available. A single-place `use` can draw its before and after pictures
  at `result.at` beside the vehicle's stopping point. The small patch is
  a quest overlay on the apron. Its fill does not require a terrain or
  collision edit or a rebuild of cached terrain cells.
- **A called friend follows as befriended characters do**
  (`wanderAI.following`, set in `server/QuestFriends.ts`). Who is walking along
  is `led`, one bit per part, replicated and not saved. `RealmQuests` decides
  lost (more than 320 world pixels from every player) and arrived (within 84
  of the spread) itself, at its own four checks a second, because distant
  actors are not simulated. An arrived friend's route becomes one point beside
  the spread, so ordinary actor residency keeps them there; one found away
  from it later is put back while a player is within 640 pixels of the spread.
- **A plan can call several fauna followers.** Each plan entry identifies
  a generated actor, an outdoor search yard and its return yard. On `call`,
  the nearest reachable uncalled actor starts following. The saved `called`
  list records call order and the `home` step's `got` bits record arrivals.
  A following animal uses ordinary fauna motion and walks toward the last
  called animal ahead of it that is following the same player. If it loses
  its player it waits, ready to join another walker. Entering its yard
  releases that animal from the line to its durable habitat. The last
  arrival completes the step at its planned place. Each follower's last
  position, resident id and called/home flags are in `sync-quests`.
- Called friends, lantern escorts and led animals ease their speed as they
  close the gap. This keeps their walk cycles running at a steady player pace
  and lets them settle beside a stopped player. A shared-physics regression
  records follower speed and walk state at half and full walking pace.
- **A spread is drawn quest state.** The blanket is a picture on the ground
  from the offer on, and laid once the quest is done, for good.
- **Things on the ground are quest state, not entities.** They are drawn from
  the quest's view, cannot be pushed or lost, and are shared like the rest.
- **Words come with the plan.** The generator writes the offer line, each
  step's line and the Map name; nothing downstream words a quest from its kind.
- **NPC voices follow the speaker.** The giver reads the offer. The person
  receiving the final handoff, or the giver for other ordinary quests, says
  thanks. A step can name its speaker for dialogue such as the doctor's handoff.
  Guidance and race announcements use the default browser voice. The game
  chooses an available English voice and a stable pitch and pace for each NPC.
- **A spot is the giver, the pet, another generated person, or a place.** A
  place has no body. Ordinary place actions use on-foot reach. A delivery
  checks its subject at the square, and a driver use checks the rig at the fixture.
- **A carried item is quest state, not an inventory item.** It cannot be
  dropped or lost, and it is shared like the rest of the quest. What is in hand
  is derived from the steps done: the last thing taken, until it is given or used.
  A list fills the hands part by part (`questHolding`), and all of it is shown.
  Giving one picture and taking a different item back changes what is carried
  using those same steps. A plan with `showHandoffs` shows the offered item
  with its giver and the active `take` item's picture with its keeper. A `give`
  result can specify an `at` position to leave the picture on the ground near
  the recipient. The result is derived from saved progress and the plan.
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
  `{ progress, cx, cy, got?, thingOrder?, called? }`), keyed by quest id with the giver's chunk; an absent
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
  For the suitcase, both platform chunks can reconstruct their actors from
  the same rail link. Discovery and saved-plan lookup remain keyed to the
  giver's chunk. An accepted quest keeps its full view, including the planned
  destination, when both actor ids are absent. The recipient can stream in
  and resolve independently on the far platform.
  An outing offer is read from its settlement or lake leisure owner and belongs
  to the giver's chunk. Targets may lie across chunk seams. Map queries can
  name the town even when the visible area covers only its outing.
  A farm offer uses the same giver-chunk rule and shares the farm planner
  with the Map. Its follower records retain their original farm owner chunks.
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
  (`questStepNow`, `questCarried`, `questHolding`, `questWants`, a list's
  `questPartBits` and `questPartDone`). `QuestChoices.ts` selects prompts for
  each player. `QuestItems.ts` lists the item pictures and tool names.
- `generation/regional/TownQuests.ts`: a town's plans and their words
  (`ParkQuests.ts`: the easy quests and their park plots; `PicnicQuest.ts`:
  the picnic's blanket, apples, keeper and friend; `PlantTreeQuest.ts`: nursery
  giver and clear planting spot; `LanternQuest.ts`: garden gate and clear
  lantern spots; `ParkLampQuest.ts`: lamplighter and park-edge lamp spots;
  `TeddyClinicQuest.ts`: medical entrance and child placement;
  `QuestWalks.ts`: shared trails and clearance checks;
  `QuestDoors.ts`: front paths
  people can wait on; `QuestPeople.ts`: a waiting neighbour and a quest's actors; `lostPetQuest`: home, park pet, sidewalk trail, front yard; `deliveryQuest`:
  two front paths and the sidewalk trail between them; `fetchQuests`: a shop's
  keeper and a neighbour; `treeRescueQuest`: a park's oak and spare cat, the
  owner under it and the ladder's keeper; `SHOP_ITEMS`: what each building has). `generation/OverviewVenues.ts` lists them for
  the Map.
- `generation/regional/WalkHomeQuest.ts` chooses the sidewalk and porch,
  and `QuestEscorts.ts` owns the neighbour's progress. `QuestEscortWalk.ts`
  sets their ordinary motion intent and plans short obstacle detours.
  `QuestPorchArt.ts` draws the porch lantern and house pictures.
- `generation/regional/OwlWatchQuest.ts` reserves the crown and the
  birdwatcher's site. `server/QuestOwls.ts` holds the owl on its crown and
  publishes its call cues. `ui/QuestOwlArt.ts` draws the pictures and lantern;
  `QuestWorldEffects.ts` places the search ripples. `QuestLights.ts` restores the completed light.
- `generation/regional/MailRoundQuest.ts` selects the postal frontage, existing
  and added mailboxes, and short sidewalk routes. `TownQuests.ts` feeds the
  chosen additions to the ordinary prop streaming path.
- `generation/regional/SuitcaseQuest.ts` plans the cross-town delivery from a
  `RailwayPlanner` link. `Generator.ts` streams people at each platform and
  `OverviewVenues.ts` lists the offer even when the town blocks are off the Map.
- `generation/regional/CampfireQuest.ts` checks the woodland layout from
  `LeisurePlaces.ts`. `OutingRealization.ts` gives the camper and plan to
  `Generator.ts` by chunk, including actor additions for visited camps.
  `OverviewVenues.ts` lists the outing offer. `AmbientSystem.ts` plays
  crackle at the completed `use` result.
- `generation/regional/BuriedTreasureQuest.ts` plans the beachgoer and marks
  from the same leisure source, including south-bank lake outings from
  `LakeShore.ts`. The Map and chunk discovery share the outing planner.
- `generation/regional/LakeBallQuest.ts` plans the northern landing quest from
  the lake's shoreline sampler. `OutingRealization.ts` owns discovery and actor
  additions in the child's chunk, and `OverviewVenues.ts` uses the same plan
  for the Map.
- `generation/regional/RightFlowerQuest.ts` checks the garden's beds and
  walking space and seeds the requested flower. It uses the same outing
  routes for chunk discovery, actor additions and the Map. Canvas silhouettes
  for each flower and its potted form are in `ui/QuestFlowerArt.ts`.
- `generation/regional/HensOutQuest.ts` finds the pen gate and three Buff
  hens and checks the grass around the southern approach. The giver streams
  through `Generator.ts` and the offer is listed by `OverviewVenues.ts`.
  `server/QuestFollowers.ts` manages the followers' call order, protection,
  yard arrivals and saved replacements. `PetLead.ts` handles the line and
  waits. `ui/QuestHenArt.ts` draws the hen and pen signs on the canvas.
- `generation/regional/SortPalletQuest.ts` plans the keeper and square at an
  equipped salvage site. The existing town planning route supplies both
  streamed offers and the Map. `quests/QuestDelivery.ts` defines the vehicle
  and delivery subject. `server/QuestDeliveries.ts` resolves bodies, checks
  arrival and supplies missing gear. `QuestGroundPaint.ts` places the square;
  `ui/QuestDeliveryArt.ts` draws the marks' pictures and the canvas icons
  used by the chip and prompts.
- `generation/regional/SmokeQuest.ts` selects a clear stop, bin and
  bystander positions from the fire station's street, using the same town
  planning path for chunk discovery and the Map. `QuestDeliveries.ts` and
  `QuestDelivery.ts` share driver-seat reach with `QuestChoices.ts`.
  `PlaceControls.ts` and `GuestPlaces.ts` route the contextual Interact
  prompt. `ui/QuestSprayArt.ts` draws the engine and bins;
  `QuestWorldEffects.ts` places the jet and steam.
  `audio/QuestSprayAudio.ts` makes the spray sound on the game output bus.
- `generation/regional/TowHomeQuest.ts` plans the mechanic, car and bay
  from the speedway depot. The regional generator streams the person and
  car through ordinary actor and vehicle residency. `OverviewVenues.ts`
  lists the offer from the same admitted speedways. `server/QuestTowing.ts`
  aligns, couples, replaces and releases the quest car. `ui/QuestTowArt.ts`
  draws the vehicle pictures, `QuestWorldEffects.ts` the bonnet steam, and `questPlay.ts` plays
  the hookup and completion chimes.
- `generation/regional/FillHoleQuest.ts` places the builder, pile, stop
  and hole in the motocross infield yard. `Generator.ts` and
  `OverviewVenues.ts` share the yard plan. `QuestDumpBed.ts` shares the
  seat checks with `QuestChoices.ts` and `QuestDeliveries.ts`. Tipping
  calls `EquipmentControl.ts` and reads the solved angle. The canvas
  pictures are in `QuestConstructionArt.ts`; `QuestHeld.ts` puts the load
  in the bed. `questPlay.ts` uses the sand sound and chimes.
- `generation/regional/OneLapQuest.ts` plans the marshal, parked coupe and
  four crossings from the track layout. `SpeedwayQuests.ts` and
  `OverviewVenues.ts` use the same plan, and `NaturalStrategy.ts` streams and
  backfills the two finish spectators with the crowd. `QuestGates.ts` defines the run
  and crossing test. `QuestGateDriving.ts` checks active drivers against
  solved physics. `QuestGroundPaint.ts` collects the lines and
  `QuestRacePictures.ts` draws the chip and flag pictures. `QuestCheerAudio.ts` synthesizes the crowd through
  the game effects bus.
- `generation/regional/BigJumpQuest.ts` checks the start car, sky profile and
  spectators. `MotocrossQuests.ts` streams the plan and giver by chunk, and
  `OverviewVenues.ts` lists the same plan. `QuestGateDriving.ts` follows the
  flight using the solved chassis state. `FirstPersonQuestPaint.ts` raises the
  arch, `QuestJumpArt.ts` draws the chip and star flag pictures, and `questPlay.ts` plays the apex and landing feedback.
- `generation/regional/SchoolBusQuest.ts` selects the gate and clear
  sidewalk stops. `TownQuests.ts` supplies the offer to the shared Map and
  discovery path. `QuestPassengers.ts` defines the stop and actor plans.
  `QuestDeliveries.ts` validates stops and provides Recall.
  `QuestPassengerActors.ts` streams the waiting and arriving children.
  `QuestDeliveryArt.ts` draws the marks, and `QuestSchoolArt.ts`
  draws the bus, child and clocktower for the chip and prompts.
- `server/RealmQuests.ts`: discovery near players, accepting and doing steps,
  each pet's part, a list's parts, completion, reward and save.
  `server/RealmQuestView.ts` builds the replicated views.
  `server/QuestFriends.ts`: a called friend following, lost, arrived and staying.
  `server/PlaceActions.ts` routes quest requests.
- `wildlife/PetLead.ts`: following, waiting, the calm sought pet and going home.
  `wildlife/TreedPet.ts`: waiting in the crown and climbing down.
- `ui/QuestMarkers.ts` (what to mark, pure: `collectWorldQuestMarks` for the
  world, `collectQuestMarkers` for a screen through any `MarkerScreen`),
  `ui/QuestMarkerArt.ts` (drawing) and `ui/QuestItemArt.ts` (each item's picture);
  `rendering/firstperson/FirstPersonQuestMarkers.ts` stands world marks in the
  3D scene, and `projectFromEye` places edge marks for first and third person;
  `scenes/questPlay.ts` (sounds, speech, per-view overlays). `FarmControl.ts` and the guest prompt renderer in
  `scenes/playViews.ts` can draw the quest's item beside its action and input hint.
- `quests/QuestHeld.ts` and `quests/QuestWorldItems.ts` place carried, handed,
  standing and ground-placed quest items and picnic blankets in world space;
  `FirstPersonQuestHeld.ts` and `FirstPersonQuestWorld.ts` render them in the
  unified 3D scene using a shared `QuestItemArtCache.ts` with sun shadows for
  non-glowing items.
- `quests/QuestTargets.ts` finds the nearest unfinished thing for prompts,
  authority and guidance. `quests/QuestTrail.ts` selects the route and spaces
  the trail marks. `FirstPersonQuestTrails.ts`
  batches them in the world scene, caching tile geometry until the trail or its
  rendered terrain changes.
- `scripts/quests/capture.mjs`: plays a quest through the ordinary controls in an isolated
  browser and photographs each step (`--quest=pet`, `deliver`, `fetch`, `tree`,
  `greet`, `collect`, `tend`, `clear`, `picnic`, `plant-tree`, `light-lanterns`,
  `teddy-clinic`, `mail-round`, `suitcase`, `campfire`, `buried-treasure` or
  `lake-ball`, `right-flower`, `hens-out`, `sort-pallet`, `smoke`, `tow-home`,
  `fill-hole`, `one-lap`, `big-jump` or `school-bus`). When it stops early it saves
  `stopped.png` and prints the quest as the page knew it.

## Validation

- `quests/QuestHeld.test.ts`, `quests/QuestWorldItems.test.ts`,
  `rendering/firstperson/FirstPersonQuestHeld.test.ts`,
  `rendering/firstperson/FirstPersonQuestWorld.test.ts` and
  `scenes/firstPersonPlay.test.ts` cover world-space held/ground/blanket
  anchors, head/roof clearance, flat ground ordering, depth-tested 3D
  billboards, sun-shadow vs emissive lighting, animation caching and
  first-person own-body exclusion.
- `rendering/firstperson/FirstPersonQuestMarkers.test.ts` covers world mark
  placement and sizing, occlusion with its ghost, self-lit materials and
  repainting a pet's bubble once its sheet loads. `ui/QuestMarkers.test.ts`
  covers which marks stand in the world and edge marks through an eye, and
  `FirstPersonCamera.test.ts` checks `projectFromEye` against Three's camera.
  `scripts/quests/world-marks.mjs` photographs a giver's marks top-down, in
  first person facing it and away, and in third person.
- `rendering/firstperson/FirstPersonQuestTrails.test.ts` covers tile heights,
  chunk eviction, progress and geometry reuse. A Chromium pixel check confirmed
  that the trail sits beneath an actor and roof, with one extra draw call while
  the trail is visible.
- `server/RealmQuests.test.ts`: a real server and regional world, from where a
  new world starts. The pet (two cat towns and a dog town): the offer in range,
  Map travel, reach check, accept, the calm pet, find, the walk home, reward,
  and the saved result after reopening the world. The delivery and the fetch
  (two seeds each): every step refused out of turn or at the wrong person, then
  the steps in order, one reward, and the saved result. The cat in a tree (seeds
  7 and 4): the cat up in the crown before anyone helps and after the whole
  errand, the tree refusing without the ladder and from too far, the climb down,
  one reward, and no cat put back up after reopening.
  The easy quests (seeds 1 and 42, all four in one world): the high five
  rewarded once; nothing picked up before accepting, each thing picked up by
  walking over it, then handed in; a flower refused from too far and never
  watered twice; the mess refused with the wrong tool in hand, then cleared by
  the prompt and by the use button; and after reopening, the finished ones
  finished and two flowers still watered.
  The picnic (seed 1 as apples, cake, friend; seed 42 as friend, cake,
  apples): nothing ticked before accepting, the keeper asked twice, the friend
  left behind and called again, the friend walking to the blanket at an
  ordinary pace, one reward, and after reopening the quest done and the friend
  still beside the blanket.
  For Plant a tree on seed 4, authority refuses steps before accepting and
  actions out of reach. The sapling and ring survive reopening mid-quest, a
  second player plants it, a repeated request produces no extra gems, and the
  saved result draws the young tree after reopening.
  For Light the lanterns on seed 1, the server refuses premature, distant
  and repeat actions. Two players light the lanterns out of order, the first
  flame and taper survive reopening mid-quest, the finish pays once at the
  last lantern, and all three flames draw after reopening again.
  For Teddy clinic on seed 4, the server refuses premature, misplaced
  and repeat actions. A guest can give and take at the doctor while the
  host stays home. Replication switches the held picture to the bandaged
  teddy, which returns after reopening mid-quest. The final handoff pays
  once and the saved teddy draws with the child after reopening.
  For Mail round on seed 23, the server refuses premature, distant and repeat
  posts. A guest posts out of order, the first flag and letter bundle survive
  reopening mid-quest, and the final post pays five gems once. All flags draw
  after reopening again. A newly added blue box keeps its identity on reopening
  and accepts an ordinary parcel after its letter, paying one gem without
  advancing the round.
- `wildlife/PetLead.test.ts`, `wildlife/TreedPet.test.ts`,
  `generation/regional/TownQuests.test.ts` (every town in two regions, every
  quest: clear ground, sidewalk-only trails, nobody standing on anybody else, at
  least one fetch, the tree rescue's oak, cat, owner and ladder door, the easy
  quests' people and things inside a park, in sight, on clear ground and clear
  of every other quest, the picnic's blanket, people and apples each in a place
  of their own, the nursery quest's clear grass and trail in 38 of 54 towns,
  the clear gate and lanterns in all 26 memorial gardens with omission when
  the gate is missing or the path blocked, children and doctors at all 32
  medical sites with clear fronts and omission when an entrance or a free
  spot is missing, and the mail round at all 29 postal sites, each on three
  distinct streamed boxes with a bounded walk in all six orders. The mail
  tests also cover the Map, existing prop IDs and respawning a new box across
  a chunk seam),
  `quests/Quest.test.ts`,
  `ui/QuestMarkers.test.ts`, and a prompt case
  in `client/PlaceControls.test.ts`.

- Browser (`scripts/quests/capture.mjs`, 2026-11-28): each easy quest played
  from the Map to its reward by keyboard with no page errors (seed 1; the high
  five and the pick-up also on seed 42), including a chop with the use button.

- Browser, the picnic (2026-11-28, seed 1): played from the Map to its reward
  by keyboard with no page errors: friend first, apples, back to the blanket,
  the cake, then the hand-in. On seed 42 the friend was called at a door and
  followed about 700 world pixels across town to the apples; the capture's
  straight-line walking then stopped at park furniture, so that run did not
  reach the reward in the browser (the headless test does, on both seeds).
- Plant a tree was played by keyboard from the Map to the reward in Brookhaven
  in bundled Chromium (2026-11-28, seed 4). The capture shows the drawn prompt,
  held sapling, dotted trail, ring and young tree after the thanks, with no
  page errors or missing responses. Physical controller and touch, and audible
  speech and chimes, await hands-on review.
- Light the lanterns was played by keyboard from the Map to the reward in
  Willowbridge in bundled Chromium (2026-11-28, seed 1). The capture shows the
  taper, Light prompt, changing chip and glowing lanterns with no page errors
  or missing responses. The 748 focused quest and input tests, typecheck and
  changed-file Biome checks passed. Physical controller and touch, audible
  speech and note balance await hands-on review.
- Teddy clinic was played by keyboard from the Map to the reward in Brookhaven
  in bundled Chromium (2026-11-28, seed 4). The capture shows the drawn prompts,
  the clinic chip, the change of teddy at the doctor and the mended teddy staying
  with the child, with zero page errors or missing responses. All 757 focused
  quest, trail and input tests passed. Audible speech and chimes, physical
  controller and touch, and owner play review remain open.
- Mail round was played from the Map to the reward by keyboard in Willowfield
  in bundled Chromium (2026-12-18, seed 23). The capture shows the Post prompt, gold
  questions, changing trail and envelopes, and the raised flags. It reported
  zero page errors or missing responses. The marker test checks that different
  viewers can be guided to different unfinished boxes. All 759 focused quest
  and input tests, typecheck and changed-file Biome passed. A wider renderer
  run passed 796 tests and reproduced the same tree-house cutaway assertion
  failure on the parent commit.
- The shorter post-office round was played by keyboard from the Map to the
  reward in Fernbridge (seed 8) in bundled Chromium. The route crossed to
  the new residential boxes and the capture reported no page errors or
  missing responses. All 776 focused tests, typecheck, changed-file Biome
  and both inventory generators passed.
- Forgotten suitcase was played by keyboard from Mapleford to Fernstead
  (seed 2026) in bundled Chromium, using the Map for the trip. The captures
  show the spawn offer, boarding dots, train arrow, Give prompt and returned
  suitcase. No page errors or missing responses. Generator tests check the
  24 sampled links and the Map around the spawn platform. The real server
  tests check two fresh spawns, refused premature and distant actions,
  reopening between towns, a guest handoff with the giver unloaded, and
  one reward and a lasting suitcase after reopening again. All 764 focused
  tests, typecheck, changed-file Biome and both inventory generators passed.

- Campfire was played from the Map through the reward in Willowbridge
  (seed 1) by keyboard in bundled Chromium. The capture shows the drawn
  offer and Light prompts, gold pickup rings, changing chip and lasting
  flame. The completed offer disappeared from the Map. There were no page
  errors or missing responses. The generator tests cover all 26 camps across
  54 towns, signed chunk seams, a Map centered outside the settlement bounds,
  and omission when a tent or a clear circle is missing. The real server test
  checks discovery from Map arrival, refused premature and distant requests,
  a partly gathered set of sticks after reopening, co-op pickup and lighting,
  the one-time reward, the saved flame and suppression of an old fire actor.
  All 765 focused tests, typecheck, source Biome and both inventory generators
  passed.
- Buried treasure was played from the Map through the reward at a lakeside
  camping beach in bundled Chromium (seed 2026). The capture shows the X
  marks, Dig prompt, two finds and chest, and the completed offer leaves
  the Map. No page errors or missing responses. Generator tests cover the
  ten sampled beaches, Map listing outside the settlement bounds and omission
  without open sand. A real server test checks out-of-turn and wrong-tool
  refusals, both action routes, a guest taking over after reopening, a single
  ten-gem reward at the third X and the lasting pictures after reopening again.
  All 769 focused tests, typecheck, changed-file Biome and both inventory
  generators passed.
- Ball on the water was played by keyboard from the Map to the handoff at a
  seed 2026 lake landing in bundled Chromium. The offer disappeared from the
  Map and the captures show the ball in the surf and on the sand after the
  handoff. No page errors or missing responses. Generator tests cover six of
  six lakes across the standard two seven-by-seven owner samples, including
  realized water, dry terrain, child ownership, prop clearance and a local
  Map listing. The real server test covers out-of-turn and distant refusals,
  a guest pickup from dry land, reopening while carrying, another player's
  handoff, one reward and the lasting ball after a second reopening. All 756
  focused tests, typecheck, changed-file Biome and both inventory generators
  passed.
- The right flower was played from the Map in Fernstead (seed 2026) in
  bundled Chromium. The capture shows the three silhouettes, both Pick
  outcomes, the carried tulip and the lasting pot. It recorded the retry
  line reaching speech synthesis and the finished offer leaving the Map,
  with zero page errors or missing responses. Generator tests cover all
  20 sampled gardens, all three requested colours, signed chunk ownership,
  a garden-only Map and omission when a bed or walking space is missing.
  A real server covers premature and distant requests, repeated different
  picks, shared pickup and handoff, one reward, and reopening both while
  carrying and after planting. All 943 focused quest, replication, trail
  and input tests passed, along with typecheck, changed-file Biome and both
  inventory generators. The code-health ratchet still reports four
  pre-existing diagnostics in files outside this change.
- Hens are out was played by keyboard from the Map to the pen at Fernstead
  (seed 2026) in bundled Chromium. The captures show the three gold marks,
  canvas Call prompt, pen gate, filled chip and gems. All four lines reached
  speech synthesis, the completed offer left the Map, and the run had no page
  errors or missing responses. Generator tests cover 69 of 69 sampled farmsteads,
  clear positions, unchanged hen placements and a farm-only Map. Real server
  tests cover out-of-turn and distant requests, a second seat calling, waiting
  when left behind, a single reward, reopening during and after the quest,
  and a durable replacement for a deleted original. All 775 focused tests,
  typecheck, changed-file Biome and both inventory generators passed.

- Sort the pallet was played by keyboard from the Map at Oakgrove (seed
  2026) in bundled Chromium. Captures show the marked pallet and square, the
  load raised on the forks, and the pallet and five gems on the apron. All
  three lines reached speech synthesis, the completed offer left the Map,
  and there were no page errors or missing responses. Generator tests cover
  all 28 sampled salvage yards and skip layouts missing the forklift or pallet.
  Real server tests cover out-of-turn requests, a guest driving through the
  physical lift and deposit, one reward and the saved pallet pose after
  reopening. They also check the moving forklift's edge arrow, the spare
  pallet, Recall and delivery with replacement equipment. Local keyboard
  and simulated controller tests cover the guest's own fork hints and
  equipment commands in its shared input packet. All 884 focused tests,
  typecheck, changed-file Biome and both inventory generators passed. The
  code-health ratchet reports its three existing files outside this change.

- Smoke! was played by keyboard in bundled Chromium from the Map at
  Oakgrove (seed 2026). The captures show the offer, smoke, Spray prompt,
  water arc, steam, bystander hearts, five gems and the cooled bin. Four
  lines reached speech synthesis, the offer left the Map, and the capture
  reported zero page errors and missing responses. Generator tests cover
  25 of 25 fire stations across 54 towns, clear approaches, distinct
  people, and the Map offer. The server test checks that an unattended
  engine cannot advance the quest, Recall supplies a saved engine,
  out-of-turn, distant and on-foot attempts are refused, a second seat
  can park and spray, the reward pays once, and the bin stays cooled upon
  reopening. The guest input test checks simulated controller Y and its
  pictured hint in the seat. All 828 focused quest, replication and input
  tests passed. Typecheck, changed-file Biome, both inventory generators and
  `git diff --check` passed. The code-health ratchet reports its three
  pre-existing files.

- Tow it home was played by keyboard from the Map at Oakgrove (seed 2026)
  in bundled Chromium. The captures show the Hook prompt and bonnet steam,
  the coupe lifted on the cradle, and the released coupe and gems at the
  square. All three lines reached speech synthesis, the completed offer left
  the Map, and there were no page errors or missing responses. The generator
  tests cover all 19 speedway depots, off-lane car placement, a depot-only
  Map and the missing-truck layout. The real server test checks Recall after
  both bodies are deleted, refuses out-of-turn actions and loose delivery,
  lets a guest drive the replacement pair, pays once and reopens with the
  repaired coupe driveable. A simulated guest controller routes Y to Hook.
  The 815 focused quest, vehicle and input tests passed, and all five
  quest-specific tests passed again after moving the bay. Typecheck,
  changed-file Biome and both inventories passed. The ratchet reported
  the same three pre-existing findings.

- Fill the hole was played from the Map at Oakgrove (seed 2026) in
  bundled Chromium. Keyboard boarding, driving and Load led to the
  pictured Tip prompt, where a touch tap raised the bed. The captures
  show dirt in the bed, discharge, flat ground and the five gems. All
  five lines reached speech synthesis and the finished offer left the
  Map. The generator checks all 13 sampled yards, actor backfill, clear
  ground and a yard-only Map. The real server test refuses actions out
  of turn, from on foot and away from the fixture, restores the load
  after Recall and reopening, lets a second seat finish, pays once and
  reopens with the filled patch. A simulated controller routes Y to Tip.
  All 881 focused tests passed, along with typecheck, changed-file Biome,
  both inventory generators and `git diff --check`. The code-health ratchet
  reported its three pre-existing findings.

- One lap was played from the Map at Oakgrove (seed 2026) in bundled
  Chromium. A touchscreen tap accepted Help, and keyboard boarding and
  steering took the pit car through all four gates. Captures show the gold
  finish gate, the waving flag and the trackside spectators' hearts, then
  the remaining flag. All three lines reached speech synthesis, and the
  completed offer left the Map without page errors or missing responses.
  Node tests cover all 19 sampled speedways, a track-only Map and swept
  crossing geometry, including the airborne option. A real server test
  checks on-foot, wrong-order, wrong-way and manual-action refusals,
  shares the mid-lap save with a second driver in a different car, pays
  five gems once and reopens with the flag. All 819 focused tests passed,
  with typecheck, changed-file Biome, both inventory generators and
  `git diff --check`. The code-health ratchet reported its three
  pre-existing findings.

- Big jump was played from the Map at Oakgrove (seed 2026) in bundled
  Chromium. A touch tap accepted Help, and holding keyboard forward in the
  rally hatchback cleared the arch without Boost. The frames show the apex
  stars, a waving spectator, the five gems and the star flag. The three
  successful-run lines reached speech synthesis, and the offer left the Map
  with no page errors or missing responses. Node tests cover the 13 parks,
  a park-only Map, omitted incomplete layouts, on-foot and manual-action
  refusals, a low crossing, and a second seat finishing after reopening.
  A repeat jump pays no more gems. The completed flag survives a second
  reopen. All 885 focused quest, replication, input and motocross tests
  passed. Typecheck, changed-file Biome, both inventories and
  `git diff --check` passed. The code-health ratchet reported its three
  pre-existing findings.

- School bus run was played from the Map at Brookhaven (seed 4) in
  bundled Chromium. A touch tap accepted Help, and keyboard boarding and
  driving picked up all three riders out of order. The captures show the
  chip fill, the clocktower on return, and the children walking to the
  schoolyard. All four lines reached speech synthesis. The offer left the
  Map with no page errors or missing responses. Generation tests cover all
  25 equipped schools, six coexisting book fetches and omitted incomplete
  layouts. The real server test refuses out-of-turn requests, requires a
  driver, recalls a moved bus, restores a partial run, lets a guest finish
  and reopens with the children and one five-gem reward. A simulated
  controller routes Y to Help and Recall. All 843 focused tests passed,
  along with typecheck, changed-file Biome and both inventory generators.
  The code-health ratchet reported its three pre-existing findings.

## Gaps and next work

- **Nobody sits at the picnic.** People have no sitting pose: the giver and
  the friend stand beside the blanket, and the player is not placed at all.
- **The friend walks straight toward the player**, as befriended characters
  do, with no path around a building. Left behind, they go home and must be
  called again. A child who cuts between houses may lose them.
- **People can be pushed.** A player walking into a waiting neighbour moves
  them, and they walk back only after their wait (up to 30 seconds). A pushed
  neighbour's prompt can be the nearest one. This is true of every quest.
- **The blanket is drawn over the scene**, like the other marks: it covers a
  player who walks across it, and first person and headset views do not show it.
- **The picnic gives the same five gems** as a high five.

- **Helping someone who fell down** was asked for and is not built: people have
  no lying or sitting pose, so a fallen neighbour cannot be shown. The high
  five is the one-press quest in its place.
- **Things on the ground are drawn over the scene**, like the other marks: not
  in first person or a headset, and a tree or a player does not hide them.
- **Things can lie on a park's paved path or court**; nothing checks the ground
  under them beyond prop walls.
- **Easy quests give the same five gems** as the long errands.
- **Picking the tool is the hard part of the clearing quest.** The hint names
  the tool but nothing points at the hotbar.
- **The pops and notes were seen in screenshots only**; sound was not heard.
- **A village with one small or furnished park** has fewer than four easy quests.

- **Owner and child play review** of the whole loop, including the spoken lines
  on the child's device. Speech is English only.
- **World marks and mailbox flags** appear in top-down views through the fixed
  camera's projection. First-person and headset views draw the chip and prompts.
- **Campfire** uses the same top-down projection for its sticks and fire circle.
  Physical controller, touch and audible speech, chimes and crackle await
  hands-on review.
- **Buried treasure** uses the top-down quest overlay for its X marks, holes
  and chest. First-person and headset views show the chip and prompt. Physical
  controller, touch and audible feedback await hands-on review.
- **Ball on the water** uses the top-down overlay for the ball and edge mark.
  Physical controller, touch and audible feedback await hands-on review.
- **The right flower** uses the top-down overlay for flowers, rings, wobble
  and pot. First-person and headset views show the chip and prompt. Physical
  controller, touch, audible feedback and child play review remain open.
- **Hens are out** draws the hen and gate marks in top-down play. Physical
  controller, touch, audible feedback and child play review remain open.
- **Sort the pallet** draws the square and world marks in top-down play.
  The chip remains visible in first person and headsets. Physical controller,
  touch and audible feedback still await hands-on play.
- **Smoke!** draws the bin, smoke, spray and bystander hearts in top-down
  play. The chip and action prompt also use the existing first-person UI.
  Physical controller, touch, audible feedback and owner play review remain
  open.
- **Tow it home** uses top-down world marks and steam. The chip and driving
  prompt also use the existing first-person UI. Physical controller, touch,
  audible feedback and child play review remain open.
- **Fill the hole** draws its pile, load and patch in top-down play. First
  person and headsets have the chip and prompts. Physical controller, audible
  feedback and child play review remain open.
- **One lap** draws its crossings, edge arrow and finish flag in top-down
  play. First person and headsets have the chip and prompts. Physical
  controller and touch play, audible feedback and child play review remain open.
- **Big jump** draws its arch, apex stars and saved flag in the top-down
  view. First person and headsets have the chip and prompts. Physical
  controller and touch driving, audible feedback and child play review
  remain open.
- **School bus run** shows the children's faces on the chip and uses
  the top-down world marks. Physical controller and touch driving,
  first-person and headset play, audible feedback and family play review
  remain open.
- **Mailbox flags stay at their planned locations.** Editing a mailbox out of
  the world leaves its quest stop usable and the flag can still be raised there.
  Earlier development saves apply their posted bits to the new list of stops.
  A fresh world starts the revised round at its offer.
  Audible speech and chimes, physical controller and touch, and family play
  review of the round remain open.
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
  station, beside the suitcase offer when there is a generated rail link.
  The fresh-start test covers two seeds.
- **Suitcase play review.** A full roof ride with the suitcase, physical
  controller and touch, and audible speech and chimes await hands-on review.
- **More quests.** With the step list, a new quest is a new list of steps.
  Candidates that reuse `take` and `use`: a wrench on a broken-down car.
  The hen and bus quests now supply grouped followers and passenger pickups
  for other places to reuse. More one-press spots (feed
  the ducks, ring a bell) fit `use` with one thing. A rescue
  that ends with a walk home (`take, use, home`) is already expressible and is
  not planned by the generator.
- **A town finale.** Proposed: finishing a town's quests unlocks one gathering
  in the park with everyone who was helped. Not designed.
- **A sticker book** as quest log and keepsake was proposed and is not built;
  gems still have nothing to buy ([gem progression](gem-progression.md)).
- **Indoors the tracker chip is hidden:** a building is its own realm, and quest
  progress belongs to the outdoor one.
- **The Map opened indoors** still lists finished quests, for the same reason.
