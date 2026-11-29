# Night Quests

2026-11-29. The ten-slice series adds reasons to play after dark. [Quests](../topics/quests.md)
owns offer and progress rules. [Day, night and weather](../topics/day-night-and-weather.md)
owns the clock, phone and atmospheric lighting.

| Slice | Scope | Status |
| --- | --- | --- |
| 1 | Night-only quest infrastructure, lasting quest lights and the Phone time skip | Implemented |
| 2 | Light the park lamps | Implemented |
| 3 | Catch fireflies | Implemented |
| 4 | Fallen shooting stars | Implemented |
| 5 | Midnight campfire | Implemented |
| 6 | Walk me home in the dark | Implemented |
| 7 | Bedtime fetch | Implemented |
| 8 | Find the hooting owl | Implemented |
| 9 | Midnight snacks for night critters | Implemented |
| 10 | Firefly-chasing pet | Implemented |

## Slice 1

- `timeWindow: "night"` limits offers to 20:00–04:30, the same schedule used by
  tawny owls. Dawn leaves accepted quests playable and saved. Clockless worlds
  hide night offers. Completed quests retain their progress and fixtures.
- The realm syncs the set of visible quests on the first tick across a window
  boundary. The Map filters its generated destinations against the live clock
  and quest progress, including outdoor progress when opened from an interior.
  A moon accompanies the exclamation mark for night quests.
- Outdoor top-down and first-person views have a budget of 24 warm lights, with
  player lanterns first and visible fixture lights ordered by distance. The
  lit results in **Light the lanterns** and **Campfire** restore their lights
  from saved progress each night. Individual memorial lanterns light as soon
  as they are lit, and both existing quests keep their all-day schedules.
- The Phone's **Night** or **Morning** button, **N** or **L3**, moves the
  world's clock to the next 20:00 or 08:00. It uses the same authority and save
  path as beds and console time changes. A duplicate co-op request for the
  same period leaves the clock alone. The rest of the Phone stays passive.

### Slice 1 validation

- 52 focused Node checks passed across ten files. They cover the shared night
  boundaries, clockless defaults, offer sync after natural and manual time
  changes, progress and completion across dawn and reload, co-op time skips,
  Map filtering, player-first lighting and Phone input dispatch.
- Two real quest integration cases passed. Saved memorial lanterns and the
  woodland fire circle restore their night lights. Another 18 quest and realm
  Map regression cases passed.
- Two bundled Chromium cases passed on the production build. The Phone button
  used keyboard, standard gamepad snapshots, mouse and native touch through
  the single-player Worker. The existing controller cursor still selected Map
  and editor controls.
- All four TypeScript configurations and `git diff --check` passed. Biome
  reported the existing non-null assertion in `serverCommands.ts` and skipped
  the two generated inventories at their configured size limits.
- The art catalog, Workshop manifest and production build passed. The
  Workshop manifest verified 2,411 candidate identities. The code-health
  ratchet still reports the pre-existing `SkinnedWildlifeBatch.ts` complexity
  and `Realm.ts` line-count limits.

## Slice 2

- **Light the park lamps** uses one shared `use` step with three targets. The
  lamplighter asks for help between 20:00 and 04:30, with a moon on the Map
  listing and offer marker. Accepting hands over a lit taper that rides
  overhead, and the quest stays playable after dawn and through reloads.
- The park planner places the lamplighter and three lamps along open edges after
  the town's other quests, with a sidewalk approach to each spot. The giver
  uses the town's regular actor and actor additions paths. The memorial
  garden's all-day lantern quest has its own caretaker, fixtures and progress.
- On foot, **Light** uses Interact (E, controller Y, or tap). Any co-op player
  can light any lamp. Each light swaps a dark cast-iron post and gold ring
  for a warm globe, pops stars, sounds a chime and fills its tracker icon.
  The final light triggers the thanks, hearts and five gems.
- Every lit post adds one warm world light with a 72-world-pixel radius and
  0.95 strength. The night view projects lights from the same saved progress
  that restores the lamp art. Dark fixtures are absent before an offer
  opens. Accepted fixtures stay visible through the day.

### Slice 2 validation

- The standard sample fits a lamplighter and three lamps in all 54 towns
  (38 on seed 2026 and 16 on seed 42), including all 26 towns with memorial
  lanterns. The generator tests cover clear ground, separation from other
  quests, actor additions for visited chunks, and the moon-badged Map entry.
- All 787 Node tests in the six selected generation, realm, Map, marker
  and atmosphere files passed. The server test checks daytime refusals,
  co-op lighting in any order, a dawn finish, the one-time five-gem reward,
  and restored art and lights after reopening both mid-quest and completed.
- Bundled Chromium played **Mapleford · Light the park lamps** on seed 2026.
  The capture runner used the Phone's Night button, traveled from the Map,
  lit all three lamps with the keyboard, recorded the spoken lines, and
  checked that the completed quest left the Map. Run it with
  `node scripts/quests/capture.mjs --quest=light-park-lamps`.
- All four TypeScript configurations, changed-file Biome and
  `git diff --check` passed. The art catalog and Workshop manifest were
  regenerated, and Chromium verified 2,411 candidate identities. The
  code-health ratchet still reports the two existing Slice 1 findings.

## Slice 3

- **Catch fireflies** uses `collect, give`. The moon-badged Map offer
  opens from 20:00 to 04:30. The town planner picks a clear grass pocket
  with a sidewalk approach after the other quests, including the park
  lamps and the nursery's tree clearance. Visited chunks receive the
  neighbour through actor additions.
- Walking over each firefly pops stars, chimes and fills one tracker
  picture. The three pickups bob and blink independently and cast
  32-world-pixel night lights at 0.75 strength during collection.
  After the third catch, the player carries the glowing jar overhead
  and a gold question mark directs them back to the neighbour.
- Any co-op player can give the jar back with **Give** (E, controller Y,
  or tap). The handoff pays five gems, shows hearts, removes the offer
  from the Map and leaves the jar beside the neighbour. Its 56-world-pixel
  light at 0.85 strength returns each night from saved progress. The quest
  stays playable past dawn, including after reopening mid-collection.

### Slice 3 validation

- The standard generator tests fit the quest in all 54 towns (38 on
  seed 2026 and 16 on seed 42). They check park grass, the Map arrival,
  clearance from other quests and props, actor additions and the moon badge.
  A wider sweep over seeds 7, 42, 2026 and 9001 found clear placements in
  all 246 sampled towns and matched the earlier town quest plans.
- The seven focused Node files passed 808 tests. The server case checks the
  daylight refusal, co-op automatic pickups, partial reopen, dawn handoff,
  single five-gem reward and the jar's restored night light after reopening.
- Bundled Chromium played **Mapleford · Catch fireflies** on seed 2026.
  The run showed the three fireflies, the carried jar and the light around the
  placed jar after the thank-you. It checked the spoken lines and Map removal.
  Run it with `node scripts/quests/capture.mjs --quest=fireflies`.
- All four TypeScript checks, changed-file Biome and `git diff --check` passed.
  The art catalog and Workshop manifest were regenerated and verified, including
  2,411 candidate identities in Chromium. The code-health ratchet still reports
  the two existing Slice 1 findings.

## Slice 4

- **Fallen shooting stars** uses `collect, give`. The moon-badged Map offer
  opens from 20:00 to 04:30. The shared grass planner places a stargazer,
  three shards and a starlight stand after the park lamps and fireflies.
  It looks closer to the sidewalk in crowded parks while keeping clearance
  from earlier quest sites, furniture and the nursery's future tree.
- The stationary pixel stars twinkle as they wait on the grass. During
  collection, each remaining shard casts a soft 36-world-pixel light at
  0.8 strength. Walking over one pops gold stars, plays the next note
  and fills a tracker picture. The final pickup puts a cluster of glowing
  stars over the player's head and a gold question mark leads back.
- Any co-op player can use **Give** (E, controller Y, or tap). A shower
  of starlight rises over the stargazer with hearts, five gems and
  "Make a wish! Thank you!" The offer leaves the Map. The starlight
  stand stays beside the stargazer and casts a 64-world-pixel light at
  0.9 strength each night, restored from saved progress. Partial
  collection and the handoff stay playable through dawn and reopening.

### Slice 4 validation

- All 246 sampled towns across seeds 7, 42, 2026 and 9001 fit the quest.
  Their earlier plans match the Slice 3 baseline. In the standard 54
  towns, tests check grass, terrain collision, prop and quest clearance,
  actor additions and the moon-badged Map entry. Terrain and prop checks
  also passed for the five sites that needed the closer-to-sidewalk search.
- The seven focused Node files passed 816 tests. The server case checks
  daylight refusal, automatic co-op pickups,
  partial reopening, a daylight handoff, the single five-gem reward and
  the stand's restored night light.
- Bundled Chromium played **Mapleford · Fallen shooting stars** on seed
  2026. Captures show the twinkling shards, the overhead cluster, the
  handoff shower and the stand still glowing. The runner checks the
  spoken lines, pickup and stand lights, and Map removal. Run it with
  `node scripts/quests/capture.mjs --quest=stars`. The firefly capture
  also passed through the shared journey.
- All four TypeScript configurations, changed-file Biome and
  `git diff --check` passed. The art catalog and Workshop manifest were
  regenerated and Chromium verified 2,411 candidate identities. The
  code-health ratchet reports the two existing Slice 1 findings.

## Slice 5

- **Midnight campfire** uses `gather, use`. The camper offers help
  between 20:00 and 04:30, with a moon on the Map and offer marker.
  Accepting keeps the quest open through dawn and reloads. The unaccepted
  circle and bundles disappear when the offer closes.
- Walk over three tied firewood bundles, **Take** a steaming cocoa mug,
  and use **Come** to bring a friend to the fire circle. Any order works.
  Each pickup pops stars, chimes and fills the tracker. The friend has a
  heart while following and keeps their place beside the fire when they
  arrive. The save retains gathered parts and a friend already on the way.
- The campfire planner runs after Shooting Stars and the other town quests.
  It checks grass, prop clearance, the friend’s seat, sidewalk access and
  space around earlier quest sites and Map arrivals. The keeper favors a
  bakery or shop, and the friend a home. Where paths are occupied, they wait
  in a park. All three people use the town actor and actor additions paths.
- Any co-op player can use **Light** (E, controller Y, or tap). The stone
  circle gains the woodland fire’s flicker and crackle, with two mugs beside
  it. Stars and hearts mark the finish with “Cozy and warm! Thank you!” and
  five gems. The offer leaves the Map. The friend and fire stay after
  reopening, and the fire casts a 104-world-pixel light at full strength
  each night. The all-day woodland quest keeps its own fire and progress.

### Slice 5 validation

- All 246 towns across seeds 7, 42, 2026 and 9001 fit the quest.
  The earlier plans match the Slice 4 baseline byte for byte. The
  generator checks park grass, terrain and prop clearance, actor additions
  and the moon-badged Map offer.
- Seven focused Node files passed 823 tests. Two real server cases
  finish the list in different orders and check the daylight refusal,
  co-op gathering and lighting, partial saves with a friend on the
  way, a daylight finish, one five-gem reward, and the restored friend
  and night light after reopening.
- Bundled Chromium completed **Mapleford · Midnight campfire** on
  seed 2026. The runner captured the firewood, cocoa, following heart,
  Light prompt, and the friend beside the glowing fire. It confirmed the
  crackle samples played, all spoken lines ran, and the offer left the
  Map. Run it with
  `node scripts/quests/capture.mjs --quest=midnight-campfire`.
- All four TypeScript configurations, changed-source Biome and
  `git diff --check` passed. Biome skipped the generated inventories at
  its size limits. The art catalog and Workshop manifest were regenerated,
  and Chromium verified 2,411 candidate identities.
  The code-health ratchet reports the two existing Slice 1 findings.

## Slice 6

- **Walk me home** has one automatic `escort` step. The moon-badged Map
  offer opens from 20:00 to 04:30. Use **Help** beside the neighbour and
  follow the gold sidewalk dots to the pictured door. Acceptance keeps
  the walk available through dawn and reopening.
- The planner runs after Midnight campfire and every other town quest.
  It checks the Map arrival, sidewalks, crossings and porch approach
  against props and earlier quest locations. It favors a park-edge
  sidewalk and a residential front door, with other sidewalks and
  building doors available when space is tight. The neighbour uses
  the normal town actor and actor additions paths.
- The neighbour follows the closest on-foot player within the 120-world-pixel
  lantern radius. Ordinary actor motion and collision handle the walk, with
  short detours around corners and parked cars. A neighbour outside every
  player's reach waits in place with a lantern marker and one gentle
  “Wait for me!” per pause, with a cooldown between cues. Any player can
  bring their lantern back and continue.
- Reaching the door finishes the walk automatically with hearts, “Home safe!
  Thank you!” and one fan of five gems. The neighbour stays beside the
  door and the quest leaves the Map. The lit porch lantern and its warm
  68-world-pixel light return each night, including after reopening.

### Slice 6 validation

- All 246 towns across seeds 7, 42, 2026 and 9001 fit the walk. Their
  earlier quest plans match the Slice 5 baseline byte for byte. The
  generator tests check the night Map entry, actor additions and clear
  ground and props along the entire trail, at the Map arrival and at
  the porch.
- All 856 Node tests across 13 focused files passed. The real server
  test checks daylight refusal, lantern following and waiting, a return
  by a second seat after dawn and reopening, automatic arrival, the
  one-time five-gem reward and the restored neighbour and night light.
  The movement test exercises a detour around a parked car.
- Bundled Chromium finished **Mapleford · Walk me home** on seed 2026.
  The capture shows the following heart, gold dots, the lantern warning,
  resumed following, the gem fan and the porch light after reopening.
  It verified all four spoken lines and removal from the Map. Run
  `node scripts/quests/capture.mjs --quest=walk-home`.
- All four TypeScript checks, changed-source Biome, `git diff --check`
  and streaming readiness assertions passed. Both inventories were
  regenerated and checked, with 2,411 candidate identities verified in
  Chromium. Biome skipped those two JSON files at its size limits.
  The code-health ratchet reports the existing `SkinnedWildlifeBatch.ts`
  complexity finding. The extracted decision pass brings `Realm.ts`
  under its recorded line limit.

## Slice 7

- **Bedtime fetch** opens between 20:00 and 04:30. The moon-badged Map
  listing names the item. The town seed chooses among schools with a
  bedtime book, bakeries with warm milk, and medical sites, nurseries
  or other buildings with a nightlight.
- The planner runs after Walk me home. It finds a free home front path or
  a clear fallback, a keeper beside the supplying building's front path,
  and a 250–2,000 world-pixel sidewalk route. Both actors use the usual
  actor additions path. The planner checks earlier quest sites, Map
  arrivals, and the streamed mailboxes along the sidewalk.
- **Help** starts the errand. **Take** hands over the pictured item and
  gold dots lead back to the neighbour. The book, steaming mug and
  glowing crescent lamp use custom canvas art overhead. Any co-op player
  can take or give the item with E, controller Y, or tap. Taking and giving
  remain available after dawn, including after reopening.
- **Give** triggers hearts, “Good night! Thank you!” and one five-gem
  reward. The listing leaves the Map. All three variants leave a crescent
  light beside the giver's door that casts a warm 60-world-pixel circle at
  0.9 strength each night after reopening.

### Slice 7 validation

- All 246 towns across seeds 7, 42, 2026 and 9001 fit the quest: 37
  bedtime books, 32 warm milks and 177 nightlights. Earlier quest plans
  match the Slice 6 baseline byte for byte. The generator tests check
  sidewalk clearance, door placement, both actor additions, and the
  moon-badged Map entry.
- All 829 tests across seven focused Node files passed. The affected town
  and realm tests passed again after increasing clearance at Map arrivals.
  The real server case checks daytime, out-of-order and distant refusals,
  co-op Take and Give after dawn, reopening before and after Take, the
  single five-gem reward, and the fixture and projected night light after
  completion and reopening.
- Bundled Chromium played the bedtime book in Mapleford (seed 2026), warm
  milk in Brookhaven (seed 4), and the nightlight in Willowbridge (seed 1).
  The captures follow the nighttime Map offer, gold trail, keeper handoff,
  carried item, hearts and gems, and restored porch light. The runner
  checks all spoken lines and the completed listing's removal. Run
  `node scripts/quests/capture.mjs --quest=bedtime` with the corresponding
  `--seed`.
- All four TypeScript checks, changed-source Biome and `git diff --check`
  passed. Both generated inventories were regenerated and checked, with
  2,411 Workshop candidate identities verified in Chromium. Biome skipped
  the inventory JSON files at its configured size limits. The code-health
  ratchet reports the existing `SkinnedWildlifeBatch.ts` complexity finding.

## Slice 8

- **Find the hooting owl** uses `spot, give`. The birdwatcher offers Help
  from 20:00 to 04:30, with an owl picture and a moon on the Map. The planner
  runs after Bedtime fetch, reserves a free park crown and gives the
  birdwatcher a clear Map arrival away from earlier quest prompts.
- The quest's tawny owl uses the ordinary wildlife asset and saved actor
  identity. It waits calmly in the crown through dawn and reopens. Removing
  the tree lets gravity set it down within reach of the search.
- On acceptance the owl gives its recorded hoot periodically, with the
  same distance falloff as the lost pet's calls. Ripples on the crown and
  an off-screen owl arrow guide the player with the sound off. Any co-op
  player within their lantern's 120-world-pixel reach can use **Spot**
  with E, controller Y or tap. A hoot, stars and a heart mark the find.
- The chip points from owl to birdwatcher and a gold question mark leads
  back. **Tell** awards five gems once, with hearts and “What a lovely owl!
  Thank you!” The owl resumes its wildlife behavior. The Map listing clears
  and the owl-watch lantern stays beside the birdwatcher, casting a
  64-world-pixel light at 0.9 strength each night after reopening.

### Slice 8 validation

- The four-seed sweep tested all 246 towns. All 172 eligible towns fit
  the quest, with 39 on seed 7, 40 on seed 42, 54 on seed 2026 and 39 on
  seed 9001. Every earlier plan matches Slice 7 byte for byte.
- All 924 Node tests across ten focused files pass. The native server
  tests cover daytime refusal, periodic call cues,
  perching, out-of-order and distant requests, co-op Spot and Tell through
  daylight and two progress reopens, tree removal, the single five-gem award,
  and the restored light and ordinary owl behavior after completion. The
  audio test checks the recorded sample and distance falloff by day.
- Bundled Chromium completed **Mapleford · Find the hooting owl** on seed
  2026. The run captured the offer, edge arrow, perched owl, ripple rings,
  Spot, stars and heart, Tell, and the glowing lantern after reopening.
  It verified both recorded hoots, all four lines and removal from the Map.
  Run it with `node scripts/quests/capture.mjs --quest=owl`.
- All four TypeScript checks, changed-file Biome and `git diff --check`
  pass. The art catalog and Workshop manifest were regenerated and checked.
  Chromium verified 2,411 candidate identities. Biome reports two existing
  optional-chain warnings in `AudioManager.ts` and skips the large inventory
  JSON files. The code-health ratchet reports the existing
  `SkinnedWildlifeBatch.ts` complexity finding.

## Slice 9

- **Midnight snacks** uses one `use` step with three places. The moon-badged
  Map offer opens from 20:00 to 04:30. **Help** hands over the pictured
  snack basket and asks the players to put down three bowls.
- The planner runs after Find the hooting owl. It reserves clear park
  grass for the giver, three spaced bowls and their visitors, checks the
  nursery's tree clearance and earlier Map arrivals, and uses the regular
  town actor additions path for the giver.
- Any co-op player can **Place** a bowl with Interact. Each finished spot
  replaces its gold ring with a wooden bowl of treats and a warm tealight,
  pops stars, chimes, and fills the tracker. The hedgehog, fox and raccoon
  visit in response to their own bowls. Each visitor has a stable identity
  tied to its quest and bowl and stays nearby to feed.
- The third bowl brings hearts, “They love the snacks! Thank you!” and
  five gems. The listing leaves the Map. Dawn leaves accepted quests
  playable, and each placed bowl and visitor returns after reopening.
  Each tealight casts a 44-world-pixel glow at 0.75 strength after dark.

### Slice 9 validation

- All 246 sampled towns fit the quest, with 54 on seed 7, 52 on seed 42,
  78 on seed 2026 and 62 on seed 9001. Every earlier plan matches the Slice
  8 baseline byte for byte. The generator tests check park grass, terrain
  and prop clearance, nursery clearance, spacing, earlier prompts, actor
  additions and the moon-badged Map listing.
- All 870 Node tests across ten focused files passed. The real server test
  checks the daylight, out-of-turn and distant refusals, co-op
  placement out of order, a partial reopen across dawn, one five-gem
  reward, and exactly one calm visitor and one light per placed bowl.
- Bundled Chromium played **Mapleford · Midnight snacks** on seed 2026.
  The capture shows the basket, placed bowls, stars and hearts and all
  three visitors by their glowing bowls after an acknowledged save and
  reopen. The runner verified the three spoken lines, the night lights
  and Map removal. There were no page errors or missing responses. Run
  it with `node scripts/quests/capture.mjs --quest=snacks`.
- All four TypeScript checks, changed-source Biome, `git diff --check`
  and streaming readiness passed. Both generated inventories were checked,
  with 2,411 Workshop candidate identities verified in Chromium. Biome
  skipped the two inventory JSON files at its size limits. The code-health
  ratchet reports the existing `SkinnedWildlifeBatch.ts` complexity finding.

## Slice 10

- **Firefly-chasing dog** and **Firefly-chasing cat** complete the Night
  Quests series. The Map opens the moon-badged offer from 20:00 to 04:30.
  Choose **Help** beside the neighbour to hear “Find my dog!” or “Find my cat!”
- A seed-derived dog or cat gets its own stable generated actor. The
  planner runs after Midnight snacks and keeps every earlier plan intact.
  It finds space along a home’s front path, a clear front garden, and a
  park clearing joined by a sidewalk paw-print trail. A nearby Map
  landing keeps the player outside earlier quest prompt reaches.
- The pictured edge arrow, calls and three fluttering fireflies guide
  players to the pet. Any co-op player can use **Come**. The fireflies
  scatter and the pet follows with a heart overhead. It waits if left
  behind and rejoins a nearby player.
- Reaching the neighbour completes the quest automatically with five gems,
  hearts and “Back from the fireflies! Thank you!” The listing leaves the Map.
  Accepted progress and the pet’s position survive dawn and reopening.
  The pet lives in the front garden afterward. Its collar follows its
  displayed position with a warm 56-world-pixel light at 0.85 strength
  whenever it is night, from acceptance onward.

### Slice 10 validation

- 133 focused generation cases and 107 focused server, quest, wildlife and
  presentation cases passed.
- All 246 sampled towns fit the quest. Seed 7 has 30 dogs and 24 cats,
  seed 42 has 30 dogs and 22 cats, seed 2026 has 36 dogs and 42 cats, and
  seed 9001 has 33 dogs and 29 cats. The generator tests compare the serialized
  earlier plans with the Slice 9 baseline and check the dedicated actor,
  clear gardens and trails, prompt clearance and both moon-badged Map titles.
- The real server test covers daytime refusal, a calm pet with its own
  moving light, a co-op player calling it, a reopen while searching and
  another mid-walk, and a player rejoining it after dawn. It verifies
  automatic completion, exactly one five-gem reward, and the pet and light
  returning in the garden when the world is reopened and night returns.
- Bundled Chromium played **Mapleford · Firefly-chasing dog** on seed 2026
  and **Brookfield · Firefly-chasing cat** on seed 42. Both runs verified
  the offer and spoken lines, paw prints and edge arrow, moving collar
  and fluttering fireflies, hearts and gems, Map removal, and the garden
  collar after an acknowledged save and reopen. Run the capture with
  `node scripts/quests/capture.mjs --quest=firefly-pet`. Add `--seed=42`
  for the cat.
- All four TypeScript checks, changed-source Biome, `git diff --check`
  and streaming readiness passed. Both inventories were refreshed and
  checked, and Chromium verified 2,411 Workshop candidate identities.
  Biome skipped the two inventory JSON files at its size limits. The
  code-health ratchet reported the existing
  `SkinnedWildlifeBatch.ts` complexity finding.
