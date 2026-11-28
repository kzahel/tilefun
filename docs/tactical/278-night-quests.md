# Night Quests

2026-11-29. The ten-slice series adds reasons to play after dark. [Quests](../topics/quests.md)
owns offer and progress rules. [Day, night and weather](../topics/day-night-and-weather.md)
owns the clock, phone and atmospheric lighting.

| Slice | Scope | Status |
| --- | --- | --- |
| 1 | Night-only quest infrastructure, lasting quest lights and the Phone time skip | Implemented |
| 2 | Light the park lamps | Implemented |
| 3 | Catch fireflies | Implemented |
| 4 | Fallen shooting stars | Planned |
| 5 | Midnight campfire | Planned |
| 6 | Walk me home in the dark | Planned |
| 7 | Bedtime fetch | Planned |
| 8 | Find the hooting owl | Planned |
| 9 | Midnight snacks for night critters | Planned |
| 10 | Firefly-chasing pet | Planned |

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
