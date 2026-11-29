# 279 Snow, hail and first-person weather

Status: delivered · 2026-11-29. Owner request: snow and hail weather that also
shows in first person, first person's rain brought up to the top-down rain's
standard, snow that blankets the ground (grass, not roads) and decks the
trees, all of it cheap to draw.
Owner: [day, night and weather](../topics/day-night-and-weather.md), which holds
the player-facing behaviour, contracts, gaps and next work.

## What changed

- **Two more kinds of weather.** `sky/Sky.ts` gains `snow` and `hail`, their
  levels in the sky, and `snowCover`: how much snow lies. The phone names and
  draws both, `weather snow` and `weather hail` hold them, and hail has a
  rattle in `WeatherAudio`.
- **One way of falling for every flat camera.** The top-down rain's mesh became
  `FallingWeather`: rain, snow and hail are a mesh each over the same ground
  squares, with their shaders in `FirstPersonFallShaders.ts`. Quads face the
  viewer along the view's right and up, and screen-pixel sizes follow the
  camera's distance, so an eye draws the same drops the top-down camera does.
- **First person's rain is in the world.** The streaks over the screen are
  gone. An eye has drops on the ground its field of view takes in, out to 448
  pixels, thinning with distance; a grey sky and fog under cloud; and fog that
  starts nearer in heavy weather.
- **Snow that lies.** `FirstPersonSnow.ts` adds it to three materials through
  one shared uniform: the ground's tile tops, the static world's standing
  cards and the grass blades. Ground chunks carry a `groundSnow` vertex
  attribute and card quads a `cardTop` one.
- **A capture runner.** `scripts/first-person/weather-capture.mjs` photographs
  held weather through both cameras and reports frame times.

## Decisions

- **Lying snow is a closed form, not an integral.** It settles within a snowy
  period and melts within the next one without snow, so two period lookups
  give it. The sky stays a pure function with no history, and nothing new is
  saved or replicated.
- **Held snow lies at once; the view eases.** A replica does not know when a
  hold began. Each view moves the cover it shows at most a fifth a second, so
  held weather, a phone's time skip and a bed fade in and out.
- **Snow is shading, not a pass or geometry.** The scene's batching, cached
  terrain pages, shadow maps and draw count are untouched, and the sun's
  shadows fall on snow for free. With no snow lying the shaders return early.
- **Roads stay clear by tile, and edges are ragged by vertex.** A tile takes
  snow or not by its kind (no road, paving or water). Each corner also carries
  the share of the four tiles round it that take snow, and the shader thins
  snow toward corners shared with tiles that do not. A blanket therefore ends
  in a dithered fringe instead of along the tile grid, without a texture.
- **Trees keep their shape.** Whitening every leaf made crowns into white
  blobs. Snow now takes a card's upper edges and the lit shades of green
  artwork, sooner high in the picture, and leaves the shaded greens.
- **An eye gets more drops a square, and finer splashes.** Five drops a square
  read as a storm from above and as a drizzle from within it, and a splash
  drawn in the ground's own pixels is a block a hand wide at arm's length.
- **The snow splice wraps the shaded material** (`snowMaterial`, as
  `bladeDepth` does) instead of growing `shadeMaterial`, which was at its
  complexity baseline.
- **The weather mix changed for every world.** Clear 44%, cloudy 15%, rain 13%,
  snow 13%, storm 8%, hail 7% of rolls, with a storm or hail after a clear
  period becoming rain. Existing development worlds get a different forecast.

## Validation

- Native: every kind occurs, storms and hail never follow a clear period, the
  forecast matches the levels that follow, lying snow settles, holds, melts and
  never jumps, held snow and hail (`Sky.test.ts`); the phone's rows
  (`phoneScreen.test.ts`); how each kind falls, the eye's ground and its
  bounded squares (`FirstPersonRain.test.ts`); which tiles take snow, the
  corner attribute across a chunk's edge and the view's easing
  (`FirstPersonSnow.test.ts`); card rows across a page cut and the snow splice
  into three.js's card shader (`FirstPersonBillboards.test.ts`); the ground's
  attribute and splice (`FirstPersonGround.test.ts`); which meshes fall for
  each kind through each camera, the eye's sky and fog and the shared cover
  (`FirstPersonView.test.ts`); rooms and headsets (`playAtmosphere.test.ts`).
- Seen in bundled Chromium against an isolated Vite server (1,280 × 800, a new
  regional world, `weather-capture.mjs`): clear, rain, a storm, snow and hail
  at a city crossing and in open woodland, through an eye and top-down; a
  half-settled blanket; snow at night under a lantern. The top-down storm
  looked as it did before the change. No shader or page errors.
- The Workshop manifest's 2,411 candidate fingerprints are unchanged.
- Frame times: see the topic's known gaps.
- Not seen or measured: a headset, split screen, a touch device, a Steam Deck,
  a P2P guest, hail's sound, raised ground under snow, a zoomed-out top-down
  view of snow or hail, and the weather turning on its own from one kind to
  the next.
