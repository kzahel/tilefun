# Night Quests

2026-11-29. The ten-slice series adds reasons to play after dark. [Quests](../topics/quests.md)
owns offer and progress rules. [Day, night and weather](../topics/day-night-and-weather.md)
owns the clock, phone and atmospheric lighting.

| Slice | Scope | Status |
| --- | --- | --- |
| 1 | Night-only quest infrastructure, lasting quest lights and the Phone time skip | Implemented |
| 2–10 | Night quest content using the shared offer window and fixture lighting | Pending quest concepts |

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

## Validation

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
