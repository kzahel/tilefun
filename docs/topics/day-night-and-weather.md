# Day, night and weather

Topic: day-night-and-weather
Status: first version delivered 2026-11-22
([268](../tactical/268-day-night-and-weather.md)); top-down rain and the rain's
sound remade 2026-11-28 after owner review; snow, hail, lying snow and weather
that falls in the world for first person added 2026-11-29
([279](../tactical/279-snow-hail-and-first-person-weather.md)); owner play
review and device runs pending.
Updated: 2026-11-29.

Owns the world's clock, the sky it produces (daylight, cloud, rain, storms,
snow, hail and lightning), how replicas show and sound it, and the player's phone.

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
- **Weather.** Clear, cloudy, rain, snow, a thunderstorm or hail, chosen for
  every three game hours and turning gradually into the next. Nearly half of
  the periods are clear and about one in eight snows. A storm or hail follows
  cloud, rain or snow, never a clear sky. A new world stays clear until noon of
  its first day.
- **Rain and storms.** In the top-down view rain falls in the world: each drop
  comes down to a spot on the ground and splashes there, throwing up droplets
  and leaving a ripple. Paving splashes most, soil least, and water carries
  wide double ripples. Walls, trees, vehicles and bodies hide the rain behind
  them, and a drop ends where it meets a roof. Rain comes over the ground in
  drifting sheets, leans and thickens in gusts of wind, and is dimmed by night
  and lit by lanterns like everything else. First person sees the same rain in
  the world around it: streaks at every distance that things in front of them
  hide, and ripples and droplets where they land. Its sky turns grey with
  cloud and its fog draws nearer in heavy weather. Storms rain harder, dim the
  day and strike lightning every several seconds: a soft double flash, then
  thunder that comes later and quieter the farther the strike is; a near
  strike cracks before it rolls.
- **Snow.** Flakes wander down on the wind, slowly, in both views. Snow then
  lies: it gathers in ragged patches over open ground (grass, sand, soil) until
  it is a blanket, and stays off roads, paving and water. Trees, hedges, posts
  and signs gather it along their upper edges, the lit clumps of a tree's
  leaves turn white while its shaded ones stay green, and grass frosts over. A
  blanket has settled about a minute into a snowy period, lies as long as it
  keeps snowing and is gone two and a half minutes after it stops.
- **Hail.** White stones come down fast through a little rain, under a storm's
  cloud with some of its thunder. They bounce twice off paving, less off soil,
  and lie a moment before they are gone; water swallows them.
- **The sound of rain.** Light rain is separate drops over a soft wash; a storm
  adds a low roar and a hiss. It is wide in stereo, swells with the same gusts
  that lean the rain, and never holds still. Hail rattles over its rain. Snow
  falls without a sound.
- **Indoors.** Rooms are lit and dry: a light share of the outdoor tint, nothing
  falling, and muffled rain, hail and thunder.
- **The phone.** The phone button beside the gear, **P** on the keyboard or
  **R3** (right stick click) on a controller brings up a phone showing the
  time, the day, the weather now and the forecast for the next four periods.
  The same button, key or stick click puts it away. Tap **Night** to skip
  forward to 8 PM, or **Morning** after dark to skip to 8 AM. **N** and **L3**
  (left stick click) activate that button while the phone is open. Tap **Skip
  weather**, press **J**, or press **D-pad Down** with the phone open to move to
  the next different kind of weather. The day, time and gameplay schedules
  keep running normally. The forecast updates to show when the new weather
  periods will arrive. Touches outside the buttons pass through to the game.
  Phone skips affect the shared world for co-op players.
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
  `rain`, `snow`, `hail`) holds one kind until `weather auto` or **Skip weather**.
  Held weather is not saved. Held snow lies at once, and a view lays it over
  five seconds.

## Contracts

- **The sky is a pure function.** [`sky/Sky.ts`](../../src/sky/Sky.ts) gives the
  sky for a world seed and a clock time: daylight, tint, cloud, rain, snow, hail,
  the snow that lies, the wind's gusts, the flash of lightning and the list of
  strikes. Authority, every replica and the forecast evaluate the same function,
  so the forecast is the weather that happens and every player sees a strike at
  the same moment. Changing a constant there changes every world's weather.
  **Skip weather** advances a weather offset to land just past the blend into
  the next different period. Daylight and game schedules read the world clock.
  Weather levels, snow cover, gusts and lightning read that clock plus the
  offset. Forecast start times are converted back to the world clock.
- **Lying snow needs no history.** It settles over the first 40% of a snowy
  period, stays through snowy periods that follow and melts within the first
  period without snow, so it is a function of the current period's weather and
  the one before. Nothing is stored or replicated for it.
- **One clock per world, on authority.** [`SkyClocks`](../../src/server/SkyClocks.ts)
  keeps one clock per world id. A building interior uses its parent world's.
  The clock advances once per server tick while a player is in any of the
  world's realms, and only forward. The console, Phone and beds move it to the
  next occurrence of the requested hour.
- **Saving.** Each realm writes the clock into its own saved meta (`skyTime`)
  every 20 seconds while it has players. On load a clock takes the latest time
  any of the world's realms saved. A reload can lose up to 20 seconds. Worlds
  saved before this start at 8 AM on day 1. Clock jumps mark the world's loaded
  realms for saving immediately. Weather skips save the separate
  `weatherOffset` the same way. Older saves start with a zero offset. The
  world takes the greatest offset saved by any of its realms.
- **Replication.** One `sync-sky` message per stream gives the seed, the clock
  time at a realm tick, weather offset and any held weather. Frames already
  carry the realm's tick, which keeps the replica's clock current
  ([`SkyReplica`](../../src/sky/SkyReplica.ts)). It is sent again when a command
  moves the clock or holds weather, a phone skip moves the clock or weather
  offset, a bed moves the clock, or the clocks drift by a quarter second.
  Night-window changes trigger quest sync on the next realm tick.
- **Presentation.** The 3D scene draws the sky last
  ([`FirstPersonAtmosphere`](../../src/rendering/firstperson/FirstPersonAtmosphere.ts)):
  what falls in the world, one full-view multiply by the tint, lifted around
  lanterns, then lightning, all in one render after the view's. A clear day
  draws none of it. Before a view is drawn the same class sets the snow that
  lies in it, greys an eye's sky and fog by the cloud, and starts its fog up
  to 55% nearer in the heaviest weather. The frame's `atmosphere`
  ([`sky/Atmosphere.ts`](../../src/sky/Atmosphere.ts)) is built per view by
  [`playAtmosphere`](../../src/scenes/playAtmosphere.ts). Materials, the sun's
  shadow maps and cached terrain are unchanged: the sun does not move. The
  tint pass supports 24 lights per view. Player lanterns get the first slots,
  followed by the nearest fixtures whose projected glow reaches the view.
  Quest lights derive from the same saved step progress as their fixtures.
- **What falls is in the world, for every flat camera.**
  [`FallingWeather`](../../src/rendering/firstperson/FirstPersonRain.ts) divides
  the ground into 16-pixel squares with a few drops in turn on each. A drop's
  landing spot, timing and landing are a hash of its square and the
  presentation clock, placed by the vertex shader
  ([`FirstPersonFallShaders`](../../src/rendering/firstperson/FirstPersonFallShaders.ts)):
  nothing is simulated or stored. Rain, snow and hail are one mesh each over
  the same squares, drawn through the view's camera against its depth, without
  writing depth, so the scene hides them. The CPU gives each square its
  ground's height and kind (soil, paving, water) and looks again every 30
  frames. Quads that face the viewer are spread along the view's right and up,
  and sizes in screen pixels follow the camera's distance, so the top-down
  camera and an eye draw the same drops.
- **Top-down.** Squares cover the ground on screen and what leans into it,
  with five drops each. Squares and drops double in size whenever the view
  would need more than 96 × 64 squares, so the count is bounded at any zoom.
  Splashes, flakes and stones are drawn in whole world pixels; streaks are
  thin lines at screen resolution. A full-view pass under the tint adds fine
  rain in sheets, one-pixel flecks and a few drops near the eye. The camera
  has no perspective, so flecks placed by ground position also keep their
  place on roofs and vehicles.
- **An eye.** Squares cover the part of a circle of 448 pixels around the eye
  that its field of view takes in, at most about 1,900 of them. Drops thin
  out over the outer half and nothing is drawn within a few pixels of the eye.
  Rain has ten drops a square and snow eight, since an eye stands among them
  and sees few at a time. Splashes are drawn with a pixel of 0.4 world pixels:
  the ground's own pixel is too coarse that close. There are no streaks over
  the screen; a faint veil stands for what falls beyond the circle.
- **Lying snow is shading.**
  [`FirstPersonSnow`](../../src/rendering/firstperson/FirstPersonSnow.ts) adds
  it to the ground's, the standing cards' and the grass blades' materials; it
  is not geometry and not a pass, and with none lying the shaders skip it.
  One shared uniform holds how much lies; each view sets it before it draws.
  A chunk's tile tops carry a `groundSnow` vertex attribute: whether the tile
  takes snow, and how much of what is round each corner does, so a blanket
  thins raggedly beside a road. Snow comes in patches about a tile across
  with a grain of single world pixels, and far from an eye the grain gives
  way to the patches, which do not shimmer. A card caps its upper edges by
  looking a row or three up its own artwork (`cardTop` keeps the lookup inside
  its quad) and whitens green artwork by brightness. Actors, vehicles,
  buildings and decks do not take snow.
- **Flashes are soft.** A strike is two slow pulses, at most 42% white over the
  view, at most one strike per five seconds. Do not turn it into a strobe.
- **Sound.** [`WeatherAudio`](../../src/audio/WeatherAudio.ts) makes rain and
  thunder from noise; there are no recordings. Rain is three bands of stereo
  pink noise (roar, body, hiss) and a loop of separate synthesized drops, mixed
  by rainfall and gust; hail is a second loop of lower, longer knocks; a roof
  is one low-pass filter over all of it. It
  follows the game's master volume and stops while the page is hidden.
- **Labs and tests.** A realm has a sky only where a server's `RealmDirectory`
  gives it clocks. Workshop labs, recipe worlds and scenario sessions have none
  and show plain daylight without snow, so review captures and their animal AI
  do not change with time.
- **Captures.** `node scripts/first-person/weather-capture.mjs` photographs a
  fresh world through an eye and the top-down camera under held weather, and
  with `--frames --unthrottled` reports frame times for each.

## Known gaps

- The sun's shadows do not move or fade with the hour, and they stay at night.
- Street lamps, windows and vehicle lights do not yet cast light on the world.
- A headset gets the tint, the flash and lying snow, but nothing falling and no
  lanterns: drops are placed through one flat camera. Not seen in a headset.
- Split screen and the shared screen show one phone, seat 0's. Only seat 0's
  key, pad or the button opens it.
- Weather has no effect on crops, animals or traffic. Snow does not slow or
  slide anything and leaves no footprints.
- Snow lies on ground tiles, standing cards and grass only. Roofs, decks,
  vehicles, actors and first person's building models stay bare. Autumn trees
  get caps but no whitened leaves: leaves are told by their green.
- Snow lies on a tile or not by its kind, so a shore's grass inside a water
  tile stays green, and snow lies under a bridge.
- Top-down snow has no air of its own: no haze over the view as rain has.
- Roofs, decks and vehicles get flecks but no ripples: a drop's splash is placed
  at its square's ground height, and the scene hides it under whatever stands
  there. Rain also falls on the ground under a bridge.
- An eye sees drops out to 448 pixels; beyond that there is only the veil and
  the fog.
- Ripples on raised ground were not seen: the generated worlds captured had
  none. The height is covered by a native test only.
- The rain's sound was measured, not listened to: levels by band, stereo width
  and movement from offline renders. Hail's rattle was neither measured nor
  listened to.
- Not measured on the Steam Deck, a phone or a Chromebook. Top-down, rain is
  one mesh of at most 92,160 quads (about 16,000 at 1,280 × 800) and one
  full-view pass, snow at most 30,720 quads and hail 61,440; night adds the
  tint's pass. Through an eye rain is at most about 56,000 quads, snow 15,000
  and hail 19,000. Lying snow adds no draws: about fifteen integer hashes a
  ground pixel and one more texture lookup a card pixel while any lies.
  Weather adds two to five draw calls to a view. With the display's limit
  off, bundled Chromium on an M4 Pro took the same 1.6–2.5 ms from frame to
  frame in clear weather, a storm, snow and hail, through both cameras, at
  1,280 × 800 and 2,560 × 1,440; the largest difference was snow through an
  eye at the larger size, 0.4 ms. That figure bounds the CPU's share and does
  not wait for the GPU.

## Next

- Owner play review of the look and pacing: day length, how dark night is, how
  often it rains and snows, thunder loudness, the remade rain and its sound,
  first person's weather, and how snow lies and melts.
- Snow on roofs, decks and first person's building models, by which way a
  face points.
- Snow that changes play: footprints, snowballs, sliding, animals in the cold.
- What falls for a headset, from the same squares through each eye's camera.
- Ripples on roofs and decks, which needs their heights per square.
- Lights at night: street lamps, windows and headlights as more lanterns.
- Expand the bird schedules to pigeons, crows and bats after play review.
- Rain watering crops and animals sheltering during storms.
- Seasons, as [ideas](../ideas.md) suggests.
