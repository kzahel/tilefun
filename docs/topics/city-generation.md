# City generation and promotion

## Civic buildings and neighborhood streets

In a fresh regional world with seed **2026**, open the map over **Ferngrove**
and choose a named destination. The houses, institutions, interiors, vehicles
and equipment are part of the ordinary streamed world. The World geometry
tool also opens each of the seven addresses at its street entrance.

| Map destination | What to try | Arrival in tiles |
| --- | --- | --- |
| Memorial garden | Walk under the stone gate, past marble markers and flowers, and visit the Victorian caretaker’s house | 238.5, 434 |
| Plant nursery | Walk inside the framed greenhouse and browse the plant displays and shop | 322.5, 434 |
| Fire station | Back the ladder engine into the open bay or enter the crew room through the side office | 277.5, 474 |
| Salvage yard | Drive the forklift between wreck stacks and carry a pallet to the sorting apron | 365.5, 474 |
| City hospital | Drive beneath the covered drop-off, then enter the waiting room and treatment area | 277.5, 513 |
| Parcel depot | Interact with the parcels by the van, carry one to a blue neighborhood or village mailbox, and interact again for one gem | 322.5, 513 |
| Clocktower school | Visit the classroom, play with the ball by the goal and drive the [School bus run](quests.md#school-bus-run) | 365.5, 513 |

Cities reserve existing blocks for these institutions. The selection keeps a
downtown shopping block and core housing. Village main streets get a post office,
clinic, school or fire station, with a salvage yard, cemetery or nursery on a
second block. Other residential blocks can have detached porch houses with
driveway sales, pairs of terraced homes, or a Victorian corner house. Addresses
and equipment use stable settlement and block identities across chunk visits.
Postal parcels travel in the player's saved inventory and use the same contextual
interaction on keyboard, controller and touch. [Mail round](quests.md#mail-round)
uses nearby blue boxes and can add ordinary ones at clear residential
sidewalks to shorten the walk. Added boxes also accept ordinary parcels.

The school facade joins the atlas between windows and roof details, with one
complete entrance and its stairs aligned to the existing classroom doorway.
The perspective side walls use plaster from the same atlas.

## Parks, camps and beaches

On a fresh regional world, open the map, select a named outing and choose
**Travel to selected point**. Each settlement’s first green has a play fort,
climbing arch or paved basketball half-court. Seats, shade and nearby pets
give the green a second use. Play-yard equipment varies with the seed.

The regional planner also looks for one larger outing within walking distance
of the town street grid. A dry route to the coast takes priority. Inland sites
alternate between woodland camps and garden parks with a seeded variation.
The planner leaves the outskirts open when water, a road, a railway, a farm or
a race venue blocks the site. Lakes have separate south-bank beaches and keep
their northern boat landing. Some remote beaches have an overnight pitch.

| Place | What to look for | Map example |
| --- | --- | --- |
| Play yard | A fort or climbing arch with a seesaw, or a basketball half-court with a loose ball | Seed 42, Ferngrove · Play yard (basketball) |
| Woodland camp | Pitched tents, a fire circle and a climbable tree house, pond dock or picnic clearing | Seed 2026, Ferngrove · Woodland camp |
| Garden park | Two approaches to a walking loop, a hedge arch, fountain, flower beds and picnic lawn | Seed 2026, Oakwick · Garden park |
| Beach | A parasol, towels and sandcastle, with a volleyball court and ball, boat-shaped kiosk or picnic table | Seed 2026, Birchwick · Town beach, or the lakeside kiosk at tile (1234, −259) |

The woodland outing reserves a cold fire circle near its two pitched tents.
Where the camper, sticks and circle have clear ground, the Map lists
**Town · Campfire**. The player lights the circle and it stays lit with the
quest save. [Campfire](quests.md#campfire)

Garden parks with clear space by their flower beds list **Town · The right
flower**. Travel arrives beside the gardener on the walking loop. The
matching flower stays in a pot beside the gardener after the handoff.
[The right flower](quests.md#the-right-flower)

Town and lake beaches with three clear sand patches list **Buried treasure**.
Travel arrives by a beachgoer at the south path. The two holes and the open
chest stay at the dig sites with the quest save. [Buried treasure](quests.md#buried-treasure)

Large lake landings with a clear sand approach and shallow water list
**Lake landing · Ball on the water**. Travel arrives by the child on the
northern beach. [Ball on the water](quests.md#ball-on-the-water)

Across seeds 7, 42, 2026 and 9001 and settlement-owner coordinates −5 through
5 on each axis, 246 settlements produced 107 woodland camps, 100 gardens and
22 town beaches. The other 17 had their neighborhood green only. This count
excludes lake beaches. Workshop’s World geometry tool has four **outing**
views that open the actual generated locations in both cameras.

## Construction and race venues

[258](../tactical/258-construction-yards.md) adds a construction yard to the
dry east infield of each admitted motocross park. The yard uses the normal
terrain, prop, actor and parked-vehicle paths. Map travel lands beside the
working excavator. Use a fresh regional world for the complete layout.
[261](../tactical/261-mobile-crane.md) adds the mobile crane, flatbed, two
pallets and a block stack inside the same yard. Each uses a stable yard identity.
[263](../tactical/263-construction-crate-run.md) puts a racing coupe and a
nine-crate stack on the yard’s south apron.
[264](../tactical/264-forklift.md) parks a working forklift and two pallets
near the yard’s north fence.
[265](../tactical/265-construction-playground.md) adds the marble run and
staged crane on the north apron, with a vehicle seesaw on the west apron.

Topic: city-generation
Status: one evolving regional generator; same-seed recreation for retired saves.
Updated: 2026-11-17.

## Current generation policy

[224](../tactical/224-generated-motocross-parks.md) adds a motocross park beside
each admitting city, opposite its speedway: dirt loop, shared jump-slab props,
pit/start-line race cars and spectators. Nature and farm planning reserve it like
the speedway. Use a fresh world; saved terrain is not repainted.

[175](../tactical/175-vehicle-depot-and-walkable-ramps.md) composes a vehicle depot
inside each admitted speedway's existing dry reserved infield. The racing loop,
spectators, upstream reservations and wildlife owner pools retain their identity.
Normal terrain paint, full-footprint bridge props, saved parked vehicles and
bounded overview/map markers consume that same plan. Use fresh/same-seed
recreated regional terrain for the complete layout; saved terrain is not repainted.

[174](../tactical/174-curling-quills-and-fox-pounces.md) adds at most one actual
mouse per occupied natural fox cell. Its stable ID derives from the existing fox
owner; placement checks dry supported ground and stays within the owning cell,
including negative-coordinate seams. Existing animal IDs, groups and RNG remain
unchanged. Manual fox placement creates no prey. Only actual natural prey meals
use the shared delayed/distant replacement policy.

[172](../tactical/172-browsing-courtship-and-collecting.md) adds one bounded browse
shrub per occupied deer cell and three finite shiny pebbles per raven cell. Stable
resource IDs derive from existing owners, independent of input query order; old
animal identities, groups and RNG remain unchanged. Natural peacock groups already
contain real partners. Manual animal placement creates no supplies or companions.

[170](../tactical/170-rumination-flocks-and-dust-baths.md) adds at most one shared
grass patch per occupied cow cell and one reusable dust patch per donkey cell,
including authored farm residents. New IDs derive from existing owners and stay
inside their actual cells. Existing animals, IDs, RNG and ownership pools remain
unchanged. Manual animal placement creates no supplies or extra flock mates.

Behavior batch [155](../tactical/155-fetch-nests-and-caches.md) adds finite loose
twigs/nuts/fruit at existing crow/squirrel homes and ordinary oak nest trees at
crow clearings. Resource/tree identities derive from existing animal feature IDs;
ownership pools, animal RNG and existing animal placements retain their ordering.
Consumed procedural resources use ordinary deletion tombstones. Tree canopies
are included across chunk boundaries and remain ordinary editable props. Existing
saved regions can retain their old realization; inspect a fresh world for these
new natural supplies. No migration or regeneration of promoted art is involved.

[157](../tactical/159-foraging-and-lookouts.md) adds finite rabbit plants and
meerkat fruit, plus one shared seed patch per occupied robin chunk. Existing
animal identities, positions, ordering and ownership pools remain unchanged.
Sharing seeds bounds per-chunk resources; actor, persistence and planning caps
are unchanged. The 2026-11-04 CI fixtures contain 154/158 actors across their
full forest bounds, so wide preview queries reject at the existing 128-actor
cap. Per-chunk queries retain the robin-density and one-seed-patch-per-chunk
checks without raising that cap.
Manually placed animals create no food. Ordinary resource tombstones preserve
consumption, including shared seed patches, through reloads.

[161](../tactical/161-climbing-raids-and-play.md) evolves rabbit/robin food into
bounded growing plants, adds ordinary trees and supported crops at capuchin and
squirrel homes, and one actual cache-building squirrel per natural raccoon group.
All additions derive stable feature IDs from existing owners and preserve original
roster slots, animal identities/positions, RNG ordering and query-order independence.
The bounded neighbour and associated forage belong to their actual destination
cells, including boundary crossings; overlapping tree crowns are included on both
sides. New crops begin inside their owning cell, then bind to their actual tree
only when the full support scope is ready; edge and negative-cell cases are tested.
Manually placing an animal creates no automatic food or neighbours. Existing
saved regions keep their realization; new sources are also ordinary editor items.
The [behavior topic](wildlife-behaviors.md) owns saved stock and renewal timing.

[163](../tactical/163-browsing-rooting-and-trunks.md) adds bounded shrub/root
supplies at existing goat/pig homes and farm residents, low rock supports for goats,
and ordinary oaks/fruit crops beside elephant homes. Source/support points derive
from existing owner IDs and stay on the owning side of cell boundaries. Animal
positions, IDs, RNG and roster ownership remain unchanged. Older saved regions
retain their realization; ordinary editor items expose the same behaviors.

[166](../tactical/166-scratching-and-pollination.md) adds shared soil patches at
natural chicken homes and at most two flowers/one growing plant per occupied
bee/hummingbird species and cell. Viable sites are dry, clear and cell-owned.
Additions preserve original animals, RNG and ownership pools. Manual animals
create no supplies; existing regions retain their realization and can use editor
resources. The behavior topic owns finite stock and pollen timing.

The user approved dropping historical playable generator compatibility during active
development. `CURRENT_REGIONAL_VERSION` in `GenerationDescriptor.ts` is the single
regional creation/runtime version, currently **regional-v13**. It composes connected dense neighborhoods, gentle road
traffic and [rideable railways linking neighbouring towns](trains.md) (tactical 228): eligible broad curves, shared
pixel tracks, hub platforms and road bridges over the track. Natural cover now adds
spatially varied trees, solid patterned forests and ponds on eligible land.
It does not automatically promote the v7–v10 review candidates. Classic, Island and
Flat remain distinct simple presets, not historical regional revisions.

Build new features by composing the current planners, terrain, placements and actors.
During the current greenfield phase, the user explicitly allows output changes
without version bumps (2026-10-04); development worlds are disposable. Keep the
current behavior tests, deterministic replay, query-order independence, seam/geometry
checks and stable IDs for the current implementation. Old same-version terrain/edits
are not migrated: use a fresh world or explicit recreation to inspect new output.
The exhaustive district/city-place route tests check terrain once per sampled
actor pose and batch prop collision assertions per pose. This removes repeated
work that exceeded CI's five-second timeout while retaining all route samples,
prop obstruction checks and the default timeout (2026-10-18).
This change does not automatically erase any saved worlds. Do not retain runtime
branches or old world-output hashes to reproduce retired versions. The version
in a save detects retired descriptors, not output drift within the active
greenfield version; it is not a promise that the old algorithm remains available.

The current dense district strategy builds directly on regional geography. Its
bounded district source serves terrain, overview and building lookup. The retired
district terrain, placement and planning implementations have been removed.
The generation benchmark matched the previous terrain, rail, prop and actor hashes
across 196 district, farm, woodland and negative-coast chunks.

Old worlds remain listed with a compatibility reason. **Recreate with same seed**
creates a new save ID using the current generator; it copies no edits, characters,
interiors or player positions. The original stays available for explicit deletion.
The server rejects entering incompatible worlds and skips them during automatic
resume. Both browser and dedicated-server paths use the shared compatibility policy.
The same seed identifies the input, not an identical landscape across revisions.

See [Tactical 035](../tactical/035-current-world-generation.md) for implementation
and validation; [world explorer](../world-explorer.md) for navigation and handoff.

Shopping-center stores retain their original generated scenery identities while
participating in the ordinary building/interior lookup. Player enter/exit behavior
and persistence are owned by [patterns and interiors](patterns-and-interiors.md).
No terrain regeneration or parking-specific renderer is required for this door fix.

[Wildlife completion 140](../tactical/140-autonomous-wildlife-completion.md) and
[continuation 147](../tactical/147-wildlife-continuation.md) keep fixed natural
ownership pools: 17 original species, 169 land expansion slots and 42 aquatic
expansion slots. Activating a profile never resizes or reorders these pools.
Original dry owners reserve upstream of pond admission; expansion and companion
homes fit around already admitted water, so new land profiles never veto an
existing pond or lagoon. All caches remain bounded and query-order independent.
Profile-activation regressions preserve prior refuges and actor records.

Aquatic expansion checks complete water footprints and occupies downstream
arcs of existing refuges. Original fish schools and other water actors retain
their identities, positions and RNG. Shore species now have compatible southern
arc admission; sea lions and walruses require lagoons. New natural hunters fill
reserved expansion slots. Their local prey use the
profile's explicit prey species, or the existing rabbit default, plus legal
grazers selected through the food web. These additional natural owners retain
procedural lineage and natural-only delayed distant meal replacement.

The upright elephant and giraffe use an independent two-species companion bank.
Rare existing open sites exclude original/expansion homes, rabbit/deer glades,
water, infrastructure, thickets and nearby placed scenery. They never remove
trees or their robin owners. Their ownership and RNG salts are separate;
they never participate in upstream water reservations. They use ordinary shared
Fauna authority and persistence, and the food web protects them as friendly
companions. Existing quadruped banks and all three fixed pools remain unchanged.

Racetrack lab diagnostics select sports cars inside the shared planner's oval,
excluding nearby road traffic that uses the same model. Motion checks follow
runtime actor IDs so two racers with the same appearance cannot stand in for
each other; paused reload checks retain model and position matching.

## Bounded planner working memory

[238](../tactical/238-allocation-churn-and-regional-planning.md) caches settlements
and corridor admission per `RegionalWorld` identity in weak working memory, with
128 entries for settlements and 128 for each connection axis. Missing owners are
cached too; seed changes invalidate that world's entries. Terrain's repeated
owner lookup has a last-owner fast path. Internal cached plans never escape:
public settlement/connection/query results remain independent mutable copies.
Eviction/query order does not change generation. Hash verification, existing
border/query-order tests and explicit public-mutation tests preserve output.
The generator version, promoted banks and exact review snapshots are unchanged.

## Exact review scenes and asset banks

[Large wildlife lakes](boats.md) add an independent 512-tile ownership bank to
the current natural generator. Admission preserves infrastructure and existing
ponds/lagoons; realization, map sampling, wildlife and mooring placement use the same
coordinate-addressable plan. Lakes include broad deep interiors, shallow shores,
a clear boarding beach and varied aquatic actors. The natural mooring remains
in the planner while boat spawning is deferred.
The fixed 17/169/42 animal ownership arrays remain unchanged. New terrain can
relocate land clearings; the zebra lab inspection now selects another valid
natural owner. This follows the existing fresh/same-seed recreation policy.

Review approval remains tied to exact candidate identities. The twenty existing city
views (3 dense, 4 commercial, 3 parking, 4 parks, 3 architecture, 3 pedestrians) are
finite snapshots in `src/art/city-review-snapshots-v1.json`: plans, props, initial actor
poses and bounded terrain with a neighbor halo. `CityReviewArchive.ts` reads them
without invoking historical generators. The old descriptors are provenance labels.
The lab uses the normal renderer; the explorer can inspect the archived area, but
its handoff explicitly creates a **current world with this seed**, without carrying
an archived arrival. Outside the finite area, it asks for Current regional.
The coarse geographic background uses current geography, not a historical emulator.

Never regenerate these snapshots during builds or silently replace their pixels.
New review output needs a new candidate identity and human review. Commercial and
city-place composition experiments live in `src/art/studies/`; their geometry tests
support future authoring, without preserving historical saved-world output.

The promoted `dense-city-assets-v1.json` and `commercial-city-assets-v1.json` banks
remain immutable, with bank hash checks. The architecture bank is a candidate bank,
not an approval promotion. Builds consume committed assets. Candidate approval,
asset promotion and inclusion in the current generator are separate decisions.

A building's collision box is read from its artwork in code (`buildingBody`), not
from a bank: the roof deck's rows are its depth and the wall's rows its height.
A recipe's `groundDepth` only sets the lot's street margin. See
[building bodies](renderer-unification.md#building-bodies).

## Recorded review checkpoints

- Street starter: six furniture scenes, `run=streets`; road foundations: nine approved
  source-backed scenes, `run=surfaces`. The divider is reviewed art for future use.
- Road geometry: four approved scenes, `run=road-geometry`; their commercial surface
  bank pins source cells and road IDs. Commercial streets: four approved scenes,
  `run=commercial`, originally regional-v6 seed 2026 near tile 300,519.
- Dense neighborhood: three approved views, `run=districts`, originally regional-v5
  seed 2026 near tile 300,519. Door thresholds, including secondary entrances, connect
  to the sidewalk. [Tactical 007](../tactical/007-dense-city-districts-and-street-life-plan.md)
  records the checkpoint.
- Thirteen city-place views await recorded human review: parking (v7), parks (v8),
  varied architecture (v9), people and destinations (v10). Preview people are initial
  poses; historical prompts about live movement are provenance, not a promise of
  playable old revisions. [Tactical 009](../tactical/009-city-places-and-indoor-performance.md)
  preserves their delivery history. Consult the live Workshop inbox for later decisions.

## Connected countryside and larger settlements

[Farming](farming.md) owns the playable gardens, chicken pens and Map destinations
at rural farmsteads and the additional farms on town outskirts.

On 2026-10-09 the owner requested farmhouses and smaller dirt roads branching
from inter-town roads, larger denser cities, and cats/dogs in towns and cities,
then authorized proceeding. [083](../tactical/083-farms-town-pets-and-larger-cities.md)
tracks delivery and whole-world validation. Current composition now includes
connected farmsteads and durable settlement pets. Cities use a seeded 4×4 or 6×4
grid (184×168 or 272×168 tiles), connected outer boulevards, shopping bands, taller central homes, lower
residential edges and two greens; villages retain compact 2×2 grids. Additional
city rows grow northward, retaining the established +44-tile southern street
edge and keeping native southern stations and rail approaches clear. Native
promoted facades retain their threshold-to-sidewalk connections. Each block has
a pedestrian route and each green has one cat and one dog with a saved safe home
boundary. Frozen authoring layouts, promoted asset banks and archived review
records remain unchanged. Existing development worlds are disposable; inspect
new generation in a fresh world or an in-memory lab.

The [city center](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=nature-city-center&landscape=thicket#/tool/world-geometry),
[village pets](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=nature-village-pets&landscape=thicket#/tool/world-geometry)
and [farmstead](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=nature-farmstead&landscape=thicket#/tool/world-geometry)
use the same production generator, shared Worker authority and persistence.
Their local traffic is suppressed to focus inspection; ordinary game traffic
remains enabled. Use the regional planning link for settlement-scale geometry.

## City outskirts speedways

[138](../tactical/138-city-outskirts-racetracks.md) adds large oval racetracks beside
eligible cities, with a paved approach, checkered start line, red/white kerbs,
eight circulating sports cars, 48 durable spectators around all four sides and
furnished seating/picnic areas. East/west placement avoids trunk roads and railways; the venue and access
reserve dry ground before rural/natural scenery. Existing outer-boulevard driving
width remains intact. Villages retain their compact footprint. The current
regional-v13 descriptor remains unchanged; inspect fresh terrain.
[One lap](quests.md#one-lap) adds a marshal, a parked sports car and
two spectators on the infield verge by the finish at each track.

The World Geometry **City outskirts · oval speedway** scene uses production
generation, traffic and shared Worker presentation/save semantics. Its four
landscape-profile compositions are registered for review; existing promoted banks
and human decisions remain unchanged. Seed 2026 has its first track at 462,455,
with a safe spectator arrival at 462,492. The shared world map/explorer draws the
production oval and approach with a checkered flag and speedway name; the world
map offers a button to center it. Queries remain bounded and cancellable without
loading chunks or returning crowd/prop payloads. Previously visited chunks can
receive missing track spectators; durable origin records preserve moved/deleted
people and other generated populations still seed once. See 138 for validation
and next work.

## Next work

[Parking lot patterns](../tactical/131-parking-lot-patterns.md) adds a new
[Parking lot lab](https://tilefun.graehlarts.com/tilefun/workshop.html#/tool/parking-lab)
for the owner's shopping-center request (2026-10-18): 64-space shopping center,
16-space town lot and long side-facing bays, with native source tiles and parked
car scale references. Three new exact candidates await review under
`parking-patterns`. These are static compositions, separate from the old v7
archive. [132](../tactical/132-parking-shopping-visits.md) adds a separate
[playable shopping-trip view](https://tilefun.graehlarts.com/tilefun/workshop.html#/tool/parking-lab?play=1):
occupants walking into shops and back, with bounded car maneuvers. Shared Realm
authority owns routes, collision, crossing admission and saved phases. [133](../tactical/133-generated-shopping-centers.md) integrates one road-connected
center in every current city, or two in larger cities, along the northern boulevard.
Centers extend the reserved area 60 tiles north of the street grid (184×228 or
272×228 tiles overall). Native parked cars use durable traffic ownership; one existing compact road car
visits each center at a time, then merges back from its actual exit pose.
The [generated city preview](https://tilefun.graehlarts.com/tilefun/workshop.html#/tool/parking-lab?play=1&city=1)
uses the real generator and offers a main-game new-world handoff. Inspect fresh
generation; existing saved terrain is not migrated. Nature/farm reservations now
protect the new center footprints without altering distant habitat reservations.

[134](../tactical/134-parking-as-city-terrain.md) makes pavement, bay markings,
crossings and islands ordinary saved road-grid cells (79–162), rendered through
native terrain chunks. Production regional planning owns the layout; only buildings,
trees, carts and pay stations are props. Both playable lab URLs now use this same
city generator and native parked population. Three static pattern reviews keep
identical pixels. Retired saved pavement prop IDs become inert; existing saved
terrain is not rewritten, so inspect the new pavement in a fresh city/world.

[Natural landscapes](natural-landscapes.md) now supplies the default regional
composition, including patterned forests, scattered trees and ponds. The owner
explicitly requested default integration on 2026-10-07. The explorer/lab retains
profile comparisons; [Tactical 068](../tactical/068-natural-landscape-preview.md)
records the initial preview delivery. Next: ordinary-world composition feedback.

[Generated railways](trains.md) now admit one isolated road bridge per eligible
line. [Tactical 062](../tactical/062-generated-road-rail-crossing.md) records the
current greenfield integration and three seeded previews. Regional-v13 remains
the descriptor by explicit user direction. No promoted art bank changed.

Continue reviewing the thirteen city-place views before promotion. Later city work
includes farmers markets, frontage variety and richer schedules.
Performance evidence lives under [performance](performance.md); feedback rules live
under [art review](art-review.md).


The [083 completion](../tactical/083-farms-town-pets-and-larger-cities.md#completion)
records 2,048 passing units and 485/487 browser checks; the remaining two are
recorded immutable wildlife-preview failures. Native farms/pets/cities, exact
actor tombstones, both complete train journeys and streaming readiness pass.
Next: playtest farm spacing, lane approaches and city density in a fresh world.


[168](../tactical/168-grazing-browsing-and-building.md) enriches existing horse,
giraffe and beaver homes with bounded cell-owned resources. One shared set per
occupied species/cell serves original owners; farm and natural resources use one
combined placement pass. Giraffe leaves bind to a real ordinary palm. Stable IDs,
original animal placements, pools and random ordering remain unchanged. Source
birth points stay in their owning cells at negative and positive seams; manual
animal placement creates no resources. Beaver shelters do not edit water/terrain.
