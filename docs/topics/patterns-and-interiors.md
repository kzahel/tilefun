# Shared pattern drawing and interiors

Topic: patterns-and-interiors
Status: Workshop/game pattern drawing and persistent gameplay room editing
implemented; tree-kit review/promotion and Workshop-to-game prefab import remain.
Updated: 2026-10-24.

Owns the shared semantic editing contract and current interior direction.
[Tactical 011](../tactical/011-shared-pattern-brushes-and-room-drawing.md) records
implementation details and validation; [Workshop](../tilefun-workshop.md) and
[Indoor Workbench](../interior-workbench.md) document usage.

## Current state and invariants

- `src/patterns/` owns versioned semantic documents, grid strokes, atomic edits,
  undo/redo and compiler adapters. Rule code has no DOM/React dependency.
  Workshop and gameplay share the terrain/road solvers and apartment compiler.
- Pattern studio draws rooms, fenced-tree strips, terrain and city surfaces on
  actual art. The legacy Indoor Workbench remains for tile-level experiments.
- Gameplay room plans persist with the interior realm and replicate on revision
  changes. Host validation and expected revisions reject stale/conflicting edits
  atomically. Old saves retain their original boundaries until edited.
- The street door/arrival landing stays reserved. Existing occupants need usable
  ground and a route out. Furniture footprint/access/doorway validation uses the
  compiled floor; invalid edits reject without silently removing furniture.
- Browser drafts and gameplay worlds are separate stores. Editing a room does
  not promote a kit or change a frozen generated-world revision.

## Player location, reload and building connections

The runtime retains one shared realm per parent world/building/floor (`0` for
existing interiors). Rooms in an edited floor share that realm. Door IDs name
connections into the realm; they do not create separate instances.
`BuildingDoors.ts` defines outdoor endpoints and indoor activation/arrival anchors.
Legacy identities resolve to the existing `street` connection. Explicit saved
connections can share one interior; leaving uses the selected door's endpoint,
not the player's entry history. The original street connection stays required.
Newly visited city buildings (`prop-city-*`) use saved `home-v3`,
`restaurant-v3` or `market-v3` layouts. Homes have a bedroom, kitchen, reading
corner and shared entrance hall. Bakeries use a restaurant with dining tables,
service area and working kitchen; other shops use stocked food-market shelves,
produce and a checkout. Each purpose has source-art wall and floor colors,
additional whole-sprite furniture, entrance mats and shorter street thresholds.
Street entrances now use the full 32px cutaway opening, with no isolated jamb
cap over the threshold. The shared gameplay compiler corrects new, previously
saved and edited rooms, while keeping internal divider jambs, saved anchors,
furniture and edits. Frozen wall and v2 building review compositions explicitly
retain their historical trim; the three current lived-in candidates show the fix.
Older `shop-v2` and `apartment-v2` identities retain their original recipes. Audited facade
thresholds expose both butcher doors and the bay/arched apartment entrances.
Their left-to-right order matches the indoor south-wall openings. Both players
and empty arrival landings must retain a route to every exit after room edits.

The primary connection keeps the ID `street`; secondary IDs come from the pinned
facade facts (`butcher-right`, `bay`). Controls select the nearest doorway and
the server validates its ID and proximity. Outdoor endpoints follow a moved
building when its prop is available. No outdoor generator, facade art, promotion
bank or existing approved review image changes.

Previously visited rooms retain their saved identity, furniture, edits and
connections. Legacy rooms with one street exit still use their original landing
from either visible exterior entrance; adding a second physical opening requires
an explicit room migration.
Shopping-center storefronts now use the same door controls, walk-through travel,
saved interiors and room editing (2026-10-18). All seven bakery/ice-cream facades
retain their existing `prop-shopping-v1-*` types and procedural IDs. Their audited
source doors have clear sidewalk landings, and each storefront gets its own
`restaurant-v3` room, with its entrance on the clear central aisle rather than
behind a seated customer. Server resolution checks the actual owner's shopping-center
plan as well as ordinary block lots; roofs and accessories remain scenery.
Existing current-generator malls gain doors on reload without regenerating terrain.
The normal sprite/collider factory and road-cell parking surfaces are preserved.
This fixes player entry; reliable road visitor scheduling remains separate work.
Regression coverage includes all seven shops, distinct realm identities, collision
and prop reconstruction, server exit/restart, and real-input browser traversal of
both facade types with indoor reload and return to the same storefront.
Validation: 2,775 unit tests, typechecks, lint (existing warnings), build and
streaming readiness passed. All 22 focused browser checks passed across mall and
city doors, lived-in/legacy interiors, parking visits and the train rerun. The
initial full browser attempt was stopped after a train-count assertion; that
exact test passed on the focused rerun. All 848 Workshop raster identities were
verified; pinned exterior art and reviewed static compositions are unchanged.

Older regional/country-house recipes retain their original compact interiors.
Upper floors and per-building authored variants remain future work.

Generated farmhouses and their small `prop-shed` outbuildings now resolve through
the actual farm owner's plan for both roadside and town farms. The interior
identity validator accepts both ID prefixes. This fixes “Invalid building identity”
on town farmhouse and outbuilding entry in existing worlds.
The outbuilding has its own saved `outbuilding-v1` room: one narrow space with a
wooden seat and a clear doorway. Enter/return controls and location restoration
use the ordinary shared building connections. Its new, unapproved composition is
registered as `farm-outbuilding-v1` in **Farm outbuildings**; source art is reused.
Focused identity, room-access and server save/return regressions pass, as does one
real Worker/browser check of entering and leaving both farm buildings. Typechecks,
changed-file lint, the production build and 1,981-candidate raster parity pass.

The fire station uses a clear attendant position beside the crew-room dining
table. The previous spawn overlapped the table, so the first visit failed room
occupancy validation with “Saved interior geometry is invalid.” Reopening a
room whose first visit failed also repairs a saved attendant at the blocked spot.

The [world geometry direction](world-geometry.md#visibility-and-seamless-interiors)
also targets seamless connected indoor levels with cutaways and level/sector
visibility. Reconciliation with the current per-floor realm model remains a
design question; this does not change the existing door or persistence contracts.

The four **Playable building layouts** cases (`rooms-16`) remain pinned. Three
new compositions are registered, unchecked, in **Lived-in homes, restaurants and shops** (`rooms-17`):
`lived-in-v3-home`, `lived-in-v3-restaurant` and `lived-in-v3-market`. Gameplay
activation reuses source art; it does not imply human approval of the new
compositions or their provisional furniture shapes.

## Indoor residents and doorway trips

[Tactical 136](../tactical/136-lived-in-interiors.md) adds four source-derived indoor
people roles and the existing provisional cat to the new recipes. Homes include
a reader, cleaner, diner and roaming cat. Restaurants include diners, a cook and
a moving server; market staff and shoppers browse and restock. These are simple
visual routines, without dialogue, orders, inventories or a full daily schedule.
Role-specific stationary animation switches to directional walking between clear
interaction spots. Browsing and service stops use standing poses. A bounded
four-pixel route search uses compiled ground, furniture, wall rails and actor
footprints; blocked actors wait and retry. Room/furniture edits protect residents
as well as players.

Each new room seeds one visitor who completes an indoor activity, walks through
a real doorway, pauses on the sidewalk and returns. The stable persistent ID and
activity state survive saving. An acknowledged atomic write moves record ownership
between realm namespaces before publishing the destination entity. Occupied
arrivals and storage failures leave the source actor waiting; rejected write intents
are replaced with the original ownership before retry. Player locations and
sessions do not participate in NPC travel.

Simulation uses shared Realm physics/animation and normal replication on both
Canvas and GPU. Only occupied rooms, at most four nearby previously visited rooms
and visible/home-active visitors receive work. Temporary streaming dependency
leases cover doorway preparation and background visitors. Unvisited buildings
are not simulated. Broader purpose-specific shops, play activities, pet variants
and an opt-in refresh for old rooms remain follow-up work.

`PlayerLocationStore` owns one durable current-location record per profile
(falling back to connection ID for legacy callers), separate from each realm's
saved visit history. Only a device's own seat has one; its local split-screen
guests follow it and keep their per-realm records under its profile and seat
([226](../tactical/226-player-views-and-local-split-screen.md)). It includes the realm, parent world, generator identity and
player position/progress. Solo startup and multiplayer auto-resume restore it;
explicit world selection still travels normally. Old saves without a location
record retain the previous startup fallback until the first checkpoint.

Transfers save the destination before committing the location record. A failed
commit restores the original live entity and leaves the prior durable location
intact. Simulation/input and checkpoints exclude provisional transfers. Profile
takeover waits for the previous transfer before saving/detaching its player;
a takeover save failure keeps the original connection usable and rejects the
replacement. Retired connections cannot reconnect and overwrite their replacement.
Reconnect waits for travel to settle before publishing a fresh baseline. Separate
profiles have separate locations. This coordinates clients of one authority;
independent solo tabs are still independent servers sharing browser storage,
not a supported local multiplayer session.

Restore checks actual compiled room ground, including extensions beyond the
original room. Unavailable buildings and invalid saved interior geometry fall
back to the saved parent/doorway when possible. Storage failures abort restoration
rather than silently overwriting the location with an outdoor fallback.

Dev full reload uses Vite's awaited `vite:beforeFullReload` hook to settle and
save the local authority before navigation. HMR replacement also waits for
shutdown. The default [manual development update](development-reloads.md) awaits
the same save/shutdown before the player's explicit reload. Ordinary
navigation/crashes cannot await unload: realm transfers are
committed immediately, movement checkpoints run every five seconds, and hiding/
unloading makes a best-effort save. Camera restoration requires both the same
profile and realm; legacy unscoped coordinates are discarded.

The gameplay interior browser regression waits for the outdoor realm and doorway
after **Return to street**, then awaits local authority shutdown before navigating.
A click only starts the transfer; immediate navigation can legitimately restore
the previous indoor checkpoint. Indoor furniture reload uses the same save fence.

Evidence: `RealmBrowser.test.ts` covers restart/resume, fallback, location-write
failure, takeover during successful/failed commits and explicit exit selection;
`PlayerLocationStore.test.ts` checks filesystem reopening and ordered retries.
`player-dev-reload.spec.ts` sends the real Vite full-reload event; gameplay interior
and room-editing browser tests cover saved furniture and expanded-room restoration.
`BuildingLayouts.test.ts` checks every pinned city facade's door geometry and
furnished connectivity; `RealmBrowser.test.ts` additionally checks simultaneous
entry through different doors, selected exits, restart and legacy city saves.
`building-doors.spec.ts` walks across both new layouts with real input, exits at
the opposite outdoor door and reloads in the same interior. The renderer also
handles the interval between receiving the realm identity and its room baseline.

Validation (2026-10-03): typechecks, 1,319 unit tests, 282 browser tests, build,
lint (existing warnings) and streaming readiness passed. All 513 prior Workshop
candidate records remain unchanged; the four new cases have no compiler exclusions
and match their hashes in normal Chromium at retina scale.

## Earlier interior work

[001](../tactical/001-modern-interiors-plan.md) is the original broad plan;
[002](../tactical/002-interior-wall-solver-plan.md) records the wall solver and
233 human-approved wall cases. Preserve those exact images and reopen wall work
only for a concrete furnished-scene failure. [003](../tactical/003-interior-furniture-plan.md)
records curated furniture, motion reviews and the shared support-depth fix.
Its final recorded checkpoint reopened bedside/worktable reviews; read current
feedback before assuming they are still pending.

Use [counterexample search](../interior-counterexamples.md) for reproducible
wall failures and [art review](art-review.md) for exact approvals and pause rules.
Rendering evidence and runners are routed through [performance](performance.md).

## Shared motion lab runtime

Furniture motion now compiles its layouts to ordinary props and runs a memory-backed
Realm in a Worker through [Gameplay scenarios](gameplay-scenarios.md). The layout
model keeps placement validation and path targets; it has no private player simulation.
Interactive presentation uses the game's `LabView` (226 slice 4a-iv) and the same `presentInterior`
adapter as gameplay, including actor interpolation, room ordering and Canvas/GPU
lifecycle. Static approval rendering remains separate and unchanged. Live motion
review signatures include presentation version 1, reopening the eleven movement
cases while preserving historical reports. See [embedded engine labs](embedded-engine-labs.md)
and [Tactical 056](../tactical/056-furniture-presentation-host.md). The earlier physics
version 2 similarly reopened pre-Worker motion judgments. Gameplay collider
compilation lives in FurniturePhysics, independent of the lab model.

## Next work

Review the four playable building layouts and try both entrances in co-op, then add
explicit Workshop-to-game prefab promotion/import with reviewed doorway and
occupancy contracts. The five fenced-tree kit cases were delivered unchecked;
consult the inbox before promotion. Additional tree variants, playground tubes
and new furniture families remain separate candidates, not implicit approvals.

## Automatic doorway traversal

Walking toward a door enters or exits without pressing Interact. The trigger
uses a 24px-wide threshold and 100ms of forward intent, which can build on the
approach and includes diagonal movement toward the building. Standing still,
moving sideways or walking in Edit mode never starts a crossing. A player who
spawns, arrives or attempts a crossing on the threshold must step clear of the
threshold before walking through it again.

Nearby vehicle, quest, postal and farm actions take precedence over the door
prompt. Walking through the threshold still works while one of those prompts
is shown. If the door has the Interact prompt, the key, controller button and
on-screen prompt all work for explicit travel.

The existing building/door connection selects the shared interior and exact exit.
The server validates grounded, unmounted play-mode movement and proximity (allowing
one tile of prediction lead along the approach, never sideways; `DOOR_APPROACH_LEAD`).
The client requests a walk-through only when `doorwayReached` holds: the predicted
player is at the threshold and the latest authoritative pose is grounded within that
same lead. A starved or lagging authority (hosted CI Worker stalls) therefore keeps
the player walking until its own pose arrives instead of rejecting with "Walk toward
the doorway". Deferring server validation until queued inputs are acknowledged would
not help: queued controls replace held axes without adding stalled travel time, and
the client's neutral input follows the request. `DoorTransitions.test.ts` covers a
starved authority. The server then prepares the destination and saves the source,
then broadcasts a 400ms cosmetic walk and
waits 180ms for the local fade. Authority stays at the safe source throughout that
walk. Only the existing transactional realm transfer changes the saved location.
After commit, clients wait for the destination player/room baseline (or outdoor
terrain cache). Indoor arrival fades in during its one-tile walk. Outdoor arrival
starts at the exact facade pose where the entry walk ends, reveals that doorway
for 180ms, then walks out to the validated landing. The cosmetic exit origin
comes from the selected door, never an offset from a potentially relocated safe
landing. Other players see the exit walk immediately; only the traveller waits
for their local reveal.
Guided poses never modify collision, prediction or persistence. Source players are
excluded from peer-driven simulation while travelling; arrival briefly suppresses
movement and interactions. Failed requests, disconnects and a bounded presentation
timeout release the fade/input lock. Dev reload still awaits the transfer lifecycle.

The butcher's two doors use the exact matching Modern Exteriors opening/closing
sheet as independent overlays, without modifying frozen facade pixels or generator
identities. Peers see the door/walk, while only the traveller sees the fade; concurrent
users keep a shared door open. Both apartment entrances have automatic travel and
fades, but retain static facade panels: the available condo animation sheets do not
match those pinned panels. Matching apartment art is the next visual extension.

New unchecked Workshop `doorways-v1` candidates show all 14 frames against each
butcher entrance. Existing static review identities remain unchanged. The six character
motion identities refresh because their review contract includes the shared Realm
controller source; their source art is unchanged. Evidence includes
`DoorTraversal.test.ts`, `DoorPresentation.test.ts`, `RealmBrowser.test.ts`, real-input
`building-doors.spec.ts` and a real Vite reload during departure in
`player-dev-reload.spec.ts`.

Validation (2026-10-03): all 293 browser tests passed, followed by eight focused
building/reload checks after the final approach-tolerance and visual endpoint
refinement. The 1,387-test unit suite passed; a later concurrent run hit two
five-second timeouts in furniture/city generation, whose 20 tests passed when
rerun separately. Typechecks, build, lint (existing warnings), art inventory and
Workshop raster parity passed. Streaming v4/v10 walking, sprinting and reversal
had zero missing-data or unfinished-cache frames (`--assert-ready` passed).
Next: review the two butcher animation candidates, then source or author matching
apartment door panels under new review identities.

Exit presentation correction (2026-10-04): the old exit started one tile before
its landing and spent almost half its walk under the fade, so the player first
became visible already out on the sidewalk. Entry and exit now share the facade
anchor, with the exit walk delayed until the reveal finishes. The authoritative
safe landing and the entry timing are unchanged. Regression checks cover both
butcher and condo secondary doors and sample actual presented player positions
through fade-in, rather than only checking the final server position. Exit door
overlays are resolved after outdoor destination preparation, so evicting the
facade while the player is indoors cannot silently drop its opening animation.

Validation: 1,421 unit tests and all 285 browser tests passed, including the
rendered exit/reveal regression and dev reload during travel. Typechecks, build,
lint (existing warnings), inventory generation and all 551 Workshop raster
identities passed. Current-generator streaming readiness passed with no missing
or unfinished terrain frames. Existing Workshop candidate records are unchanged.
