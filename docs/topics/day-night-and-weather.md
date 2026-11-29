# Day, night and weather

Topic: day-night-and-weather
Status: first version delivered 2026-11-22
([268](../tactical/268-day-night-and-weather.md)); top-down rain and the rain's
sound remade 2026-11-28 after owner review; owner play review of the remake and
device runs pending.
Updated: 2026-11-28.

Owns the world's clock, the sky it produces (daylight, cloud, rain, storms and
lightning), how replicas show and sound it, and the player's phone.

## What players get

- **Days.** A game hour passes in a real minute, so a day is 24 minutes. A new
  world starts at 8 AM on day 1. Night runs from 8 PM to 4:30 AM, with a pink
  dawn until 7 AM and an orange sunset from 5:30 PM.
- **Night.** The world is tinted blue and darker. Each player carries a lantern:
  a warm circle of normal light around them, so play stays readable. In first
  person the lantern lights the middle of the view. Lit park lamps, lit memorial
  lanterns, completed Campfire circles and porch lights from Walk me home
  cast warm light from 8 PM to 4:30 AM.
  Night quests offer help in the same window and can be finished at any hour
  after acceptance. [Night Quests](../tactical/278-night-quests.md).
- **Birds.** Robins and chickens settle from 7 PM to 5:30 AM. Robins use a
  reachable free tree crown or rest where they are, then call at staggered
  intervals around dawn. Chickens in their pens settle in place, and birds
  led elsewhere rest there. Corn and quest interactions still work.
  Tawny owls sleep by day and fly, hunt and hoot between 8 PM and 4:30 AM.
  [Bird activity](../tactical/277-day-night-bird-activity.md).
- **Weather.** Clear, cloudy, rain or a thunderstorm, chosen for every three
  game hours and turning gradually into the next. About half of the periods are
  clear. A storm follows cloud or rain, never a clear sky. A new world stays
  clear until noon of its first day.
- **Rain and storms.** In the top-down view rain falls in the world: each drop
  comes down to a spot on the ground and splashes there, throwing up droplets
  and leaving a ripple. Paving splashes most, soil least, and water carries
  wide double ripples. Walls, trees, vehicles and bodies hide the rain behind
  them, and a drop ends where it meets a roof. Rain comes over the ground in
  drifting sheets, leans and thickens in gusts of wind, and is dimmed by night
  and lit by lanterns like everything else. First person has streaks over the
  screen. Storms rain harder, dim the day and strike lightning every several
  seconds: a soft double flash, then thunder that comes later and quieter the
  farther the strike is; a near strike cracks before it rolls.
- **The sound of rain.** Light rain is separate drops over a soft wash; a storm
  adds a low roar and a hiss. It is wide in stereo, swells with the same gusts
  that lean the rain, and never holds still.
- **Indoors.** Rooms are lit and dry: a light share of the outdoor tint, no rain,
  and muffled rain and thunder.
- **The phone.** The phone button beside the gear, **P** on the keyboard or
  **R3** (right stick click) on a controller brings up a phone showing the
  time, the day, the weather now and the forecast for the next four periods.
  The same button, key or stick click puts it away. Tap **Night** to skip
  forward to 8 PM, or **Morning** after dark to skip to 8 AM. **N** and **L3**
  (left stick click) activate the same button while the phone is open. The
  display passes touches through to the game outside the time-skip button.
  Any co-op player can use their phone to change their world's shared clock.
- **Sleeping in beds.** Standing beside or on any bed (indoor single beds, bunk
  beds, hospital stretchers or outdoor sleeping bags) offers **Sleep until
  morning** via the normal Interact prompt (keyboard, controller, touch and
  split-screen guests). Sleeping smoothly fades the screen out to night indigo
  with a moon-to-sun transition and plays a synthesized lullaby-to-morning
  melody (`src/audio/SleepAudio.ts`), advancing the world's shared clock to
  8:00 AM at peak darkness and saving `skyTime` before fading back into daylight.
- **Building.** Build mode shows the world in plain daylight so painted colours
  read true. The clock, the phone and the sounds carry on.
- **Commands.** `time` shows the clock; `time night` or `time 14` moves it forward
  to the next such hour (words: dawn, morning, noon, evening, night, midnight).
  `weather` shows the weather and forecast; `weather storm` (or `clear`, `cloudy`,
  `rain`) holds one kind until `weather auto`. Held weather is not saved.

## Contracts

- **The sky is a pure function.** [`sky/Sky.ts`](../../src/sky/Sky.ts) gives the
  sky for a world seed and a clock time: daylight, tint, cloud, rain, the wind's
  gusts, the flash of lightning and the list of strikes. Authority, every replica and the
  forecast evaluate the same function, so the forecast is the weather that
  happens and every player sees a strike at the same moment. Changing a
  constant there changes every world's weather.
- **One clock per world, on authority.** [`SkyClocks`](../../src/server/SkyClocks.ts)
  keeps one clock per world id. A building interior uses its parent world's.
  The clock advances once per server tick while a player is in any of the
  world's realms, and only forward. The console, Phone and beds move it to the
  next occurrence of the requested hour.
- **Saving.** Each realm writes the clock into its own saved meta (`skyTime`)
  every 20 seconds while it has players. On load a clock takes the latest time
  any of the world's realms saved. A reload can lose up to 20 seconds. Worlds
  saved before this start at 8 AM on day 1. Clock jumps mark the world's loaded
  realms for saving immediately.
- **Replication.** One `sync-sky` message per stream gives the seed, the clock
  time at a realm tick and any held weather. Frames already carry the realm's
  tick, which keeps the replica's clock current
  ([`SkyReplica`](../../src/sky/SkyReplica.ts)). It is sent again when a command
  moves the clock or holds weather, a phone skip or bed moves the clock, or the
  two drift by a quarter second. Night-window changes trigger quest sync on the
  next realm tick.
- **Presentation.** The 3D scene draws the sky last
  ([`FirstPersonAtmosphere`](../../src/rendering/firstperson/FirstPersonAtmosphere.ts)):
  top-down rain, one full-view multiply by the tint, lifted around lanterns,
  then lightning (and first person's rain streaks), all in one render after the
  view's. A clear day draws none of it. The frame's `atmosphere`
  ([`sky/Atmosphere.ts`](../../src/sky/Atmosphere.ts)) is built per view by
  [`playAtmosphere`](../../src/scenes/playAtmosphere.ts). Materials, the sun's
  shadow maps and cached terrain are unchanged: the sun does not move. The
  tint pass supports 24 lights per view. Player lanterns get the first slots,
  followed by the nearest fixtures whose projected glow reaches the view.
  Quest lights derive from the same saved step progress as their fixtures.
- **Top-down rain is in the world.**
  [`RainField`](../../src/rendering/firstperson/FirstPersonRain.ts) divides the
  ground into 16-pixel squares with five drops in turn on each. A drop's
  landing spot, timing and splash are a hash of its square and the
  presentation clock, placed by the vertex shader: nothing is simulated or
  stored. The mesh is drawn through the view's camera against its depth,
  without writing depth, so the scene hides it. The CPU gives each square its
  ground's height and kind (soil, paving, water) and looks again every 30
  frames. Squares and drops double in size whenever the view would need more
  than 96 × 64 squares, so the drop count is bounded at any zoom. Splashes are
  drawn in whole world pixels; streaks are thin lines at screen resolution. A
  full-view pass under the tint adds fine rain in sheets, one-pixel flecks and
  a few drops near the eye. The camera has no perspective, so flecks placed by
  ground position also keep their place on roofs and vehicles.
- **Flashes are soft.** A strike is two slow pulses, at most 42% white over the
  view, at most one strike per five seconds. Do not turn it into a strobe.
- **Sound.** [`WeatherAudio`](../../src/audio/WeatherAudio.ts) makes rain and
  thunder from noise; there are no recordings. Rain is three bands of stereo
  pink noise (roar, body, hiss) and a loop of separate synthesized drops, mixed
  by rainfall and gust; a roof is one low-pass filter over all of it. It
  follows the game's master volume and stops while the page is hidden.
- **Labs and tests.** A realm has a sky only where a server's `RealmDirectory`
  gives it clocks. Workshop labs, recipe worlds and scenario sessions have none
  and show plain daylight, so review captures and their animal AI do not
  change with time.

## Known gaps

- The sun's shadows do not move or fade with the hour, and they stay at night.
- Street lamps, windows and vehicle lights do not yet cast light on the world.
- A headset gets the tint and the flash, but no rain and no lanterns: both are
  placed on a flat screen. Not seen in a headset.
- Split screen and the shared screen show one phone, seat 0's. Only seat 0's
  key, pad or the button opens it.
- Rain and storms have no effect on crops, animals or traffic.
- Roofs, decks and vehicles get flecks but no ripples: a drop's splash is placed
  at its square's ground height, and the scene hides it under whatever stands
  there. Rain also falls on the ground under a bridge.
- First person and a headset do not have rain in the world: first person keeps
  streaks over the screen, a headset has none.
- Ripples on raised ground were not seen: the generated worlds captured had
  none. The height is covered by a native test only.
- The rain's sound was measured, not listened to: levels by band, stereo width
  and movement from offline renders.
- Not measured on the Steam Deck, a phone or a Chromebook. Rain adds one mesh of
  at most 92,160 quads (about 16,000 at 1,280 × 800) and one full-view pass;
  night adds the tint's. A storm held 60 frames a second at 2,560 × 1,440 in
  bundled Chromium on an M4 Pro.

## Next

- Owner play review of the look and pacing: day length, how dark night is, how
  often it rains, thunder loudness, and the remade rain and its sound.
- Rain in the world for first person and a headset, from the same squares.
- Ripples on roofs and decks, which needs their heights per square.
- Phone weather controls for a creative world.
- Lights at night: street lamps, windows and headlights as more lanterns.
- Expand the bird schedules to pigeons, crows and bats after play review.
- Rain watering crops and animals sheltering during storms.
- Seasons, as [ideas](../ideas.md) suggests.
