# 276 A quest for every special place

Status: delivered, all 17 quests · 2026-11-28. Owner request: "Each special area like school
or junkyard or garden or racetrack etc needs to have a quest. Aim for variety
and unique and interesting." The owner approved the concepts below and asked
for them to be built one at a time, each committed as it lands.
Owner: [quests](../topics/quests.md).

## Principles

- **One quest per place, built on its own toy.** The forklift, the bus, the
  boat and the track each get a quest no town errand could have.
- **Each leaves something behind.** A planted tree, lit lanterns or a filled
  hole stays in the world, so the place looks different after the help.
- **Same rules as every quest.** No timer, no failing, pictures first, one
  short spoken line, any co-op player can do any step, and the action is
  reachable by keyboard, controller and touch.
- **A place without its quest's needs simply has none.** As with the cat in a
  tree, the generator plans a quest only where the place and its pieces exist.

## Concepts

Built in this order. The first eight use the verbs the quests already have;
the rest add one verb each where noted. Verb names are working names; the
picnic's `bring` part (a friend who walks along) already owns that word.

| # | Place | Quest | What the player does | Steps |
| --- | --- | --- | --- | --- |
| 1 | Plant nursery | **Plant a tree** | Takes a sapling, carries it to a gold ring on the town green and plants it. A tree grows there and stays. | `take, use` |
| 2 | Memorial garden | **Light the lanterns** | The caretaker hands over a light; three lanterns along the path are lit and stay lit. A quiet quest: soft notes instead of stars. | `use` with three things |
| 3 | Hospital or clinic | **Teddy clinic** | A child's teddy has a torn arm. Take it to the doctor, get it back bandaged, bring it home. The picture changes mid-quest. | `give, take, give` (the child hands the teddy over on accepting) |
| 4 | Parcel depot or post office | **Mail round** | Three letters for three mailboxes, in any order. | `use` with three things |
| 5 | Railway station | **Forgotten suitcase** | A suitcase was left on the platform. Ride the train to the next town and hand it to the traveller waiting there. The first quest that crosses towns. | `take, give` |
| 6 | Woodland camp | **Campfire** | Gather three sticks around the tents and lay them on the fire circle. The fire lights and stays lit. | `collect, use` |
| 7 | Beach | **Buried treasure** | The kiosk keeper or a beachgoer has a map. Dig with the stick at three X marks in the sand; the last holds a chest with extra gems. | `use` with three things and a tool |
| 8 | Lake | **Ball on the water** | A beach ball has drifted out. Take the boat from the landing, glide over the ball and bring it back to the child on the beach. | `collect, give`, reachable only by boat |
| 9 | Garden park | **The right flower** | The gardener asks for "a red one" with a picture. Three beds hold three colours; a wrong pick gets a friendly head shake, not a failure. | new: one of several things is right |
| 10 | Farmstead | **Hens are out** | Three hens escaped the pen. Call each, open the gate and walk them back inside. | `call, home` with several followers |
| 11 | Salvage yard | **Sort the pallet** | Carry one pallet on the forklift to the gold square on the sorting apron. | new: a named vehicle or load at a spot |
| 12 | Fire station | **Smoke!** | A bin is smoking down the street. Drive the ladder engine there and press once to spray; steam, cheers. | the vehicle verb, then `use` |
| 13 | Vehicle depot | **Tow it home** | A race car has stopped on the track. Hook it with the tow truck and bring it to the depot bay. | the vehicle verb, towed |
| 14 | Construction yard | **Fill the hole** | Load the dump truck at the dirt pile and tip it into the hole; the hole becomes flat ground for good. | the vehicle verb, then `use` |
| 15 | Racetrack | **One lap** | Drive a sports car through four chequered gates in order. Crowd and flag at the line; no clock. | new: gates passed in order, in a vehicle |
| 16 | Motocross park | **Big jump** | Ride the dirt bike over the marked jump and land it. One feat, one cheer. | the gate verb, airborne |
| 17 | School | **School bus run** | Drive the bus to three stops; a waiting child hops in at each, then back to the school gate. | new: passengers picked up and dropped |

Spares, if a concept proves wrong for its place: **hide and seek** at the camp
or school (three giggling children, louder when near, like the lost pet's
call); **a wrench on a broken-down car** at the salvage office; **start the
marble run** at the construction playground in place of the dump truck;
**score a goal** at the school or **a basket** at the play yard.

## Open questions, answered as each quest is built

- **Vehicles.** Whether each venue's vehicle (forklift, ladder engine, tow
  truck, dump truck, bus, boat) is reliably present and can be named by a
  quest; a moved or deleted one needs a recall rule or a quest that accepts
  any vehicle of the kind. The shared physics reset deferred
  [boat boarding and natural spawns](../topics/boats.md). Ball on the water
  uses a dry pickup on the landing's shallow edge. Sort the pallet points to the
  resident forklift's current position and accepts any forklift and pallet.
  If either kind has left the work area or been deleted, the keeper's Recall
  supplies a saved replacement on a clear pad. Smoke! uses the station's
  stowed ladder engine, accepts another of the same model and retains Recall
  at the firefighter through both steps. Tow it home accepts any tow truck
  and gives the mechanic Recall for a missing truck or marked coupe. Fill the
  hole uses the resident dump truck or any other dump truck. Recall replaces
  a missing truck, and the load is shared quest progress.
  One lap parks a sports car on the infield verge beside the start line.
  Any road vehicle qualifies, including the depot's cars if the coupe moves.
  Big jump uses the park's rally hatchback while normal dirt-bike riding is
  [deferred](../topics/vehicle-riders.md#gate-and-next-work). Any driven vehicle
  that can make the jump qualifies. School bus run uses the resident school
  bus, accepts any bus of that model and offers Recall at the teacher when
  the school pad has lost its bus.
- **Steps from a seat.** Ordinary place prompts use on-foot reach. The vehicle, gate
  and lake quests need steps that work while driving or boating. Forgotten
  suitcase uses station platforms for both actions and accepts any way of
  getting between them, so it needs no request from a seat or named train.
  The lake fallback uses existing on-foot reach. Hens are out uses the ordinary
  on-foot gate action. Sort the pallet introduces `deliver`, which checks a
  driven vehicle, grounded load or coupled tow at a marked square. A nearby
  player must be driving the matching rig, and the step advances on the server
  when the subject settles. There is no press at the square. Smoke! delivers
  the truck itself, then uses the same Interact prompt for **Spray** from
  the driver's seat. The firefighter waits beside the apron so the ladder
  keeper can still use the station door. Tow it home offers a one-press Hook
  from the stopped driver's seat and uses the existing shared towing joint.
  The load settles on its rear wheels at the square and releases automatically.
  Fill the hole uses one Load press in the stopped cab by the pile, the existing
  delivery square for parking, and a Tip press that raises the real bed. The
  saved result appears when its tailgate opens.
  One lap uses `gates`. Authority sweeps the active driver's solved chassis
  centre through the next directional line, with no press from the seat.
  A gate can require an airborne chassis, and a run can specify a model.
  Big jump uses the airborne gate and checks height at the crossing. The
  same driver lands the same vehicle for credit. A slow crossing gets
  “Faster!” and leaves the gate waiting. School bus run adds `board` for
  any-order stops and reuses `deliver` at the gate. Both advance when the
  appropriate vehicle stops with a driver aboard. The chip shows riders’
  faces while they board. Ordinary standing and walking actors return in
  the schoolyard, and the book keeper keeps their school door.
- **Animals.** The hens quest uses the pen's own Buff hens. The generator
  preserves their identities, positions and RNG, and authority sets their
  temporary search yard. A saved deletion gets a separately owned replacement
  using the same Buff hen art. Wildlife art production stays within scope.
- **Rewards.** Plans default to five gems. Buried treasure sets ten and pays
  them at the last X, where the chest stays open with the saved dig order.
  A sticker per place waits for the sticker book. Plant a tree gives its five at the
  planting ring. Light the lanterns gives its five at whichever lantern is
  lit last. Teddy clinic gives its five beside the child on the final handoff.
  Mail round gives its five beside the last mailbox. Forgotten suitcase gives
  its five beside the traveller. Campfire gives its five beside the circle.
  Ball on the water gives its five beside the child and leaves the ball on
  the sand using the saved handoff. The right flower gives its five beside
  the gardener and saves the potted match there.
  Hens are out gives its five outside the gate when the third hen enters.
  Sort the pallet gives its five at the square and saves the parked pallet.
  Smoke! gives its five beside the bin when the smoke stops for good.
  Tow it home gives its five at the marked bay and saves the repaired coupe there.
  Fill the hole gives its five beside the filled patch. The patch is drawn
  from the saved quest state on the existing flat apron.
  One lap gives its five at the painted finish and keeps the flag
  beside the line from the saved completion.
  Big jump gives its five in the grass by the jump and keeps a star flag
  at the ramp lip with the saved completion.
  School bus run pays five at the school gate and saves the children in
  the schoolyard. Ordinary inventory parcel deliveries still pay one gem
  apiece.

## Progress

| # | Quest | State |
| --- | --- | --- |
| 1 | Plant a tree | **delivered**. 38 of 54 towns, including all 38 nurseries. The keeper hands over the sapling on acceptance, then one Plant action leaves a young tree. |
| 2 | Light the lanterns | **delivered**. 26 of 54 towns, including all 26 memorial gardens. The caretaker hands over a taper at the stone gate and each lantern stays lit. |
| 3 | Teddy clinic | **delivered**. 32 of 54 towns, including all 19 hospitals and 13 clinics. Fourteen children wait at home and eighteen wait near the medical entrance. Teddy stays with the child after an immediate repair and a second press at the doctor. |
| 4 | Mail round | **delivered**. 29 of 54 towns and all 29 postal sites (19 depots, 10 post offices). Added blue boxes shorten the round and also accept ordinary parcels. Sampled walks span 778–2,042 world pixels across all orders. |
| 5 | Forgotten suitcase | **delivered**. 24 of 54 towns (24 of 38 rail-connected towns), one west-to-east offer per link. Help hands over the suitcase, which stays with the traveller after Give. |
| 6 | Campfire | **delivered**. 26 of 54 towns, covering all 26 woodland camps. The outing's cold stone circle gains a lasting top-down flame after the three sticks and one Light action. |
| 7 | Buried treasure | **delivered**. All 4 town beaches in the 54-town sample and all 6 sampled lake beaches. A beachgoer gives the map on each layout. Any dig order leaves two finds and the open chest, with ten gems at the last X. |
| 8 | Ball on the water | **delivered**. All 6 sampled large lakes. With boats deferred by the physics reset, the ball bobs within reach of dry sand at the northern landing and stays beside the child after Give. |
| 9 | The right flower | **delivered**. All 20 garden parks in the 54-town sample. The flower wobbles with a soft boing and repeated clue on a different pick, and the matching flower stays potted after Give. |
| 10 | Hens are out | **delivered**. All 69 sampled farmsteads (34 outskirts, 35 inter-town). The pen's own hens follow through the existing gate and live inside after the round-up. |
| 11 | Sort the pallet | **delivered**. All 28 salvage yards in the 54-town sample. Drive, lift and set down the physical pallet, with Recall for missing equipment. |
| 12 | Smoke! | **delivered**. All 25 fire stations in the 54-town sample. Stop the ladder engine by the smoking bin and Spray from the seat. The cooled bin stays and the ladder keeper keeps their door. |
| 13 | Tow it home | **delivered**. All 19 speedway depots in the 54-town sample. One Hook press uses the real lift, and the coupe is released and saved at the bay. |
| 14 | Fill the hole | **delivered**. All 13 construction yards in the 54-town sample. One press loads the truck, and the real bed tips into a hole whose flat patch stays with the quest save. |
| 15 | One lap | **delivered**. All 19 sampled racetracks. Four clockwise crossings with any road vehicle, ending at the painted line with a crowd cheer and a saved flag. |
| 16 | Big jump | **delivered**. All 13 sampled motocross parks. The parked rally hatchback substitutes for the deferred dirt bike and clears the sky lip without Boost. The star flag stays after landing. |
| 17 | School bus run | **delivered**. All 25 equipped schools in the 54-town sample (14 in seed 2026 and 11 in seed 42). Automatic pickups fill the pictured chip, and the children walk into the schoolyard and stay. |
