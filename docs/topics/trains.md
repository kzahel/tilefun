# Generated railways and retained train assets

In Play, stand beside a stopped carriage and choose **Board train** with a tap,
your Interact key, or controller Y. Co-op players can board the same carriage.
Passengers ride inside while the service follows its route and normal station
stops. **Get out** finds a clear spot beside the carriage when possible. Saving
and reopening restores the inside seat when the saved carriage is available.
World Geometry uses the game's prompt and seat logic.

[228](../tactical/228-rail-network-loops-and-junctions.md) is the parent plan for
a wider network, city loops past the speedway, switchable junctions and track
variety. Phase 1 links every admissible east-neighbour town pair (previously only
even-column pairs). On the three measured seeds, 62–84 towns per 16×16 regions
now have a station, up from 10–16. Each link is still its own single-track
shuttle. Hub towns have a west-facing and an east-facing platform 32 tiles either
side of the shared access path. Routes are tangent S-bends of any vertical offset.
Road crossings become 96px road decks over the track in both orientations, drawn
as height-shaded asphalt (north/south decks cast a ground shadow). Fresh services
start at a platform the player can see. Services request no terrain of their own:
outside every player's area a train is frozen (saved and unloaded) where it stands,
and a station bench summons it. Seed 2026 starts
on Mapleford's east platform (**698,-555**), facing the Oakgrove train on the west
platform; the Fernstead train departs east. Review the
[east/west road bridge](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=generated-2026-ew#/tool/world-geometry)
and [north/south road bridge](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=generated-2026-ns#/tool/world-geometry);
the new presentation has no Workshop verdict.

[220](../tactical/220-world-anchors-shadows-and-jump-transitions.md) removes
matching-tick landing corrections that counted an extra interval, and smooths
the full consist's return from predicted time to the remote buffer on departure.
A held fresh airborne press also queues one landing jump, including on a moving
roof. The queue is consumed once and replicated in numerical frame 0x14.
Terrain replication covers the existing actor/prop collision buffer so a leading
carriage outside a narrow rear rider's render area does not encounter unknown
terrain in private replay. Prescribed group display corrections remain separate
from rider errors; the ordinary Worker draw trace covers jump/land/alight.


[219](../tactical/219-vehicle-contact-and-train-continuity.md) keeps a ridden
consist on one predicted presentation timeline/correction, including carriages
outside immediate player proximity. Shared character motors retain departure
support velocity through flight, with ordinary air steering; later train
acceleration is not inherited. Same-world side contacts consume blocked inherited
motion and explicit relocation clears it. Frame `0x13` carries this replay state;
reload co-op endpoints together.


Status: regional network (228 phase 1), station recall, roof riding and inside passenger boarding are available. Manual driving and whistles remain deferred.
Updated: 2026-11-29.

[218](../tactical/218-traffic-and-rail-gameplay-recovery.md) restores up to four
active generated services using approved native train banks. Each carriage is a
prescribed kinematic resident of the ordinary Rapier scene, using the existing
vehicle numerical snapshot/replay contract. One shared step integrates all bodies;
there is no restored railway collision or passenger-carry solver. Route intent,
eight-second station dwell/reversal, bounded local terrain demand, saved service
records and deletion tombstones belong to RailwayServices.

Beside a generated station bench, use **Call train / E / Interact**. Recall checks
current realm/proximity, passengers, destination clearance and readiness again
after asynchronous preparation. A jumping roof rider also prevents recall. The
train stops as one consist at blockers, unready terrain or edited-away rail under
its current/next centers. Character walking/jumping and support velocity use the
shared kernel. Nearby-train higher jumps return through the common jump assist.

[Try the station](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=train#/tool/world-geometry).
The new start is beside a bench. Inside driving, manual whistles and older
specialized rail lab controls have not been revived. Production qualification and
phone-performance limits are recorded in 218.

The delivery details and validation below describe the earlier implementation.


Topic: trains
Status: generated two-city trains, broad curves, cached pixel tracks, inside driving and saved roof riding delivered; loops remain authored lab fixtures.
Updated: 2026-10-18.

Owns generated railway networks, town stations, train services, railway structures
and art suitability. [Vehicles](vehicles.md) owns delivered road traffic;
[city generation](city-generation.md) owns regional revisions and promotion.

## Gentle pedestrian contact and manual whistle

[135](../tactical/135-vehicle-horns-speeds-and-pushing.md) gives inside drivers
**Whistle / H** alongside Fast; hold the key or screen button for a continuous
spatial whistle and release to stop. Nearby co-op listeners hear the same hold.
The existing autonomous journey sounds remain. Straight and curved services,
automatic or driven, gently push ground-level players and movable actors at a
capped contact speed. A wall, another body, unavailable terrain, water or unsafe
ground transition blocks the entire plan and stops the service. Roof passengers
keep normal support/carry rules; there is no damage or launch impulse. Shared
vehicle contact policy and tuning are owned by the [vehicle topic](vehicles.md).

## Train sounds

Play mode now synthesizes airy chugs, paired rail clacks and a warm two-part
whistle through the existing AudioManager master gain. Rolling cadence follows
the magnitude of replicated velocity, including curves and reverse travel.
The middle carriage owns one voice for the whole consist; legacy single-body
trains use their body. Moving trains whistle on becoming audible and every
18 seconds thereafter. Stopped trains are quiet. Sounds fade with distance up
to 750 world pixels and pan toward the train.

Browser autoplay unlock still requires a user gesture. Menu/input locks, debug
pause, editing, scene exit, focus loss and hidden tabs fade and stop both rolling
and whistle sources. The Idea dialog retains its existing master-gain ducking.
No rail authority, persisted state, artwork or sound downloads change; embedded
labs retain their existing silent browser composition, like their sirens.
`src/audio/TrainAudio.test.ts` covers synthesis, cadence, spatial attenuation,
voice reuse and cleanup; `tests/train-audio.spec.ts` exercises a generated service,
Chromium audio rendering and menu/focus/editor silence.
Train-audio validation: all 2,634 unit tests, typechecks, lint, build and the
focused browser audio check passed. The broad browser run was interrupted for
the live Chromebook investigation in [game diagnostics](game-diagnostics.md);
it is not recorded as a complete browser pass.

Next: listen together beside a station and while riding, then tune the whistle
and clatter balance from play feedback.

## Calling a train from a station bench

In Play mode, standing beside or on either generated station bench reveals the
bottom-screen **Call train · E** button. Tap it or press E to bring the existing
service instantly to that station, stopped with a fresh eight-second boarding
pause and its next destination pointing away from the station. A short
**Poof! Your train is here.** message confirms arrival. Bench proximity includes
the 12px seat; this does not introduce a separate seated animation/action.

The shared RailwaySystem owns recall for straight and curved generated services.
It waits for pending service restoration and destination terrain readiness,
then rechecks bench proximity, realm/session eligibility, service identity,
occupancy and destination clearance before committing all carriage poses.
Drivers, roof riders (including jumping passengers), blocked/edited-away track,
deleted services and moved/non-station benches prevent recall. A call neither
duplicates a train nor revives an explicitly deleted one. The recalled location,
direction and dwell persist in the existing service record. Normal retirement
still freezes a service at its saved location; lifetime changes in 066 stay deferred.

The game and embedded production city-train lab use the same prompt and authority
command. `src/railway/TrainCall.test.ts`, the straight-service railway regression
and `tests/train-call.spec.ts` cover recall, occupancy, cancellation, clearance,
touch/keyboard controls and reload. Validation on 2026-10-10: typechecks, all
2,176 unit tests, lint, regenerated inventories, build, all 525 browser tests
and streaming `--assert-ready` passed. Next: try calling and boarding with a child at both station benches,
including co-op with someone already aboard.

## Player driving

The shared-physics migration retired manual driving. [226](../tactical/226-player-views-and-local-split-screen.md)
slice 2 removed its client input. The record below describes the 087 delivery.

In **Hold to move**, hold the left/right screen half to travel and lift to stop.
The newest held world finger chooses the side; [touch movement](touch-movement.md)
owns contact handoff and cancellation. Tap mode retains its latched side taps.

[Tactical 087](../tactical/087-player-driven-cars-and-trains.md) delivers explicit
**Drive train · E** beside a stopped carriage. The player disappears inside;
one driver owns the whole service while other players can ride visibly on top.
W/Up and D/Right select the increasing path direction; S/Down and A/Left select
the decreasing direction, including on curves. Release brakes; an opposite
command brakes before reversing. In **Tap to move**, tap the right/left half of
the canvas to latch the corresponding path direction. Tap that same side again
to stop; the opposite side requests reversal. The mapping stays fixed on bends.
There is no destination pathfinding or derailment.

Driving suspends automatic dwell/reversal, keeps native carriage/roof clearance
and ready-track checks, and stops at open route ends. Authored closed loops keep
circulating until stopped. **Get out · E** stops first and requires clear ground
beside the selected carriage. Releasing the driver resumes service after an
eight-second pause toward the next station in its current direction. Saved
inside seats restore separately from passive roof support. Menu/focus changes,
stale input and disconnect brake; explicit travel clears occupancy. Production
and World geometry labs share this controller and presentation. NPC driver
exchange remains deferred; the native train art is unchanged.

City-train browser coverage releases boarding movement at the carriage center
instead of after a fixed wall-time hold. It still requires actual 44px roof
support, mid-bend reload, arrival and alighting; hosted software GPU contention
must not make the scripted input walk beyond the roof before asserting support.
The fixture waits for a ready canvas, a real player, exited editor mode and an
approach admitted by both predicted and authoritative poses before pressing Jump.
A GPU-mesh CI run stopped 12px short of the carriage center after the initial
held jump; staging the walking approach prevents spending that edge during startup.
All three complete game journeys and the phone saved-roof check pass locally,
plus three GPU-mesh boarding checks with fourfold CPU throttling (2026-10-12).

## Requested direction

The user clarified that railways should be generated infrastructure like roads:
connect town stations, carry trains in both directions, and eventually include
long predominantly horizontal routes and separate high-speed lines. Forks,
station operations, bridges and tunnels belong in the plan from the beginning.
Player-built railways are not the requested feature; the initial editor/shuttle
proposal has been replaced. The preview review was accepted in chat, followed by explicit authorization to
integrate and commit the first two-town service on 2026-10-04. This does not
authorize unreviewed new art/geometry.

## Earlier review gate (superseded for the 2026-10-05 integration)

The user explicitly requires reviewing tile patterns, plans and actual moving
trains before railway integration into the overworld. Build isolated Workshop
previews first; do not advance from a source inventory or agent inspection to
overworld implementation. The review must show each proposed train travelling
east, west, north and south, with the correct native composition, rail alignment,
scale, carriage joins and stop/reversal behavior. Static pictures alone do not
satisfy the movement review.

Also present repeated track patterns, paired tracks, junction/crossover motion,
station layouts and town/network plans, plus bridge/tunnel scenes for structures
intended for the first integration. Missing or visually unsuitable directions
remain explicit gaps. The user can approve a narrower scope; do not silently
substitute an unreviewed train, orientation, pattern or structure.

Register the proposed review batches/candidates in Workshop, including zero-event
items, and provide live review links. Record exact user decisions against source,
recipe, geometry and relevant motion-scenario revisions. Changed review content
returns to review; tests and agent replies never count as approval. Overworld
integration waits for explicit acceptance of its layouts and all art/motion it
will use. Existing art-review pause rules still apply.

## Proposed network

- Paired directional tracks for local town-to-town service; through stations
  stop trains without reversing them.
- Separate express corridors serving selected hubs, with passenger interchange
  to local platforms. Do not initially mix fast and stopping services on one pair.
- Real termini use a double-ended train and a reserved crossover/turnback throat
  to reach the outbound track. Avoid lane teleportation or mandatory turning loops.
- Branches have explicit turnouts and conflicting movements. Two parallel tracks
  do not require a bridge; terrain, roads/pedestrians and crossing rail movements
  determine where separated heights or reserved at-grade junctions are needed.
- Town streets, station entrances, platforms, structures and approaches are
  planned together before buildings occupy their space.
- Long corridors continue deterministically across region owners; bounded services
  and residency avoid keeping an entire world-spanning route active.

These are design recommendations awaiting layout/geometry evidence. Passenger
boarding at a stopped station is the proposed first interaction; roof riding is
optional and does not replace usable station access.

## Evidence and open constraints

Horizontal/vertical straight rails and four rounded 90-degree corner sprites
exist in the inspected Modern Exteriors pack. Trains have horizontal and vertical
end/body pieces; no intermediate turning poses were found. Tight rail corners
versus long carriage crops require a visual bend/crossover experiment. The named
index lists tunnel pieces, but a complete assembled railway bridge/tunnel/station
kit has not been audited.

Current regional roads reject water crossings; finite-height prop surfaces alone
do not establish stacked railway/road/tunnel support. Shared terrain/physics,
render ordering, portal occlusion and rider behavior need explicit prototypes.
High speeds also require longer braking and ready-terrain lookahead, bounded
replication and measured mobile traversal, not just faster movement.

[Tactical 023](../tactical/023-generated-railways.md) owns the parent sequence,
source coordinates, station/structure choices, generation and service contracts,
acceptance cases and remaining decisions. Major gates are layout study; art and
geometry feasibility; generated two-town local service; structures and branching;
then long trunks and express service. [Preview slice 025](../tactical/025-railway-workshop-previews.md) supplies the isolated review cases; [first integration 036](../tactical/036-first-generated-railway.md) records the delivered narrow slice.

## Boundaries and next work

Use shared server authority, replicated rendering and the current shared
persistence/residency contract. Existing vehicle approvals do not cover train
or structure geometry. New exact candidates follow [art review](art-review.md);
promoted banks and exact review snapshots remain immutable. Railway integration
composes the current generator. The active greenfield policy permits changes
without version bumps and treats development saves as disposable; see
[city generation](city-generation.md).

## Review entry points

Open [Railway previews](https://tilefun.graehlarts.com/tilefun/workshop.html#/tool/railways):
32 candidates across track patterns (4), directional trains (20), plans/motion
studies (6), and bridge/tunnel studies (2). Pause, slow, scrub or restart moving
scenes; direction links open independent train reviews. Geometry and cutaway
controls are view aids, not changes to the registered candidate.

Five families retain native source pixels. Orange uses two end cars in each axis
because no vertical middle piece was found; the other proposals use three source
sections. Turns and crossovers expose cardinal-pose gaps/popping rather than
claiming solved articulation. Station/network/bridge/access shapes are explicitly
schematic where a complete art/physics kit has not been verified. Tunnel cornice
art is native; surrounding terrain/collision remains a proposal.

Workshop verdict records remain unchecked: chat acceptance is recorded separately,
and no agent has manufactured review events. New structures, directions and changed
pixels still require review.


## Delivered first service (regional-v13)

Canonical east/west owner pairs can receive a straight single-track line, two
north-side platforms and paved paths to the towns' southern center streets.
Admission rejects wet approaches and unsupported road conflicts; the current
greenfield slice allows one isolated straight road bridge per line. No town buildings
are moved. Some seeds have no eligible line in the bounded starting search;
those retain the normal town start. Seed 2026 starts at tile **2543,-2662**,
beside a line to the second station at **3422,-2658**.

One native blue double-ended three-section train serves each admitted line. It
accelerates to 192 px/s, brakes at the ends, dwells eight seconds and reverses
without mirroring the horizontal artwork. The whole 456px body is represented
in collisions; props, edited-away rails and missing ready terrain stop it.
Ground-level players now receive the bounded gentle contact described in 135;
blocked pushes stop the whole service.
Stations have native platform edges and benches, a lamp and bin. They are basic
outdoor platforms. Roof boarding is delivered below; station buildings remain later work.

Shared Realm authority owns motion in Worker, P2P and dedicated-server hosts.
Each service saves its location, destination and dwell in one `railServices`
record. An explicit deletion persists. At most four nearby services are active;
only the train footprint and braking halo request extra ready chunks. Leaving a
line freezes and saves its service before removal; returning at either station
restores the same train with no wall-clock catch-up. Train state is not duplicated
in ordinary entity records. Existing saves require explicit same-seed recreation.

The 2026-10-05 slice below adds boarding/alighting and curved city links. Station
names/destination information, paired tracks and shared junctions remain next work;
high-speed/world-spanning trunks remain later work.

## World geometry prerequisite for expanded routes

In the 2026-10-04 follow-up, the user proposed a town loop with several stops and
grade-separated outgoing roads, then asked for broader terrain/structure design
before implementing tunnels. [World geometry](world-geometry.md) owns the use
cases, including mountain slopes and parking-garage ramps, and the open choice
of constrained surface/sector representation. General solid-volume authoring is
not a settled requirement. Resolve that shared model before selecting the next
bridge/tunnel implementation; railway-specific structure hacks are not the next
step. Station information and boarding remain independent railway follow-ons.

The subsequent [road-over-rail engine proof](../tactical/058-road-rail-crossing-proof.md)
uses the actual horizontal service below a walkable road deck. It validates
clearance and stacked actor ordering without changing regional generation or
claiming train grades, curved-carriage art or an approved bridge kit.


## Per-carriage grade proof

[Train grade lab](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=train-grades#/tool/world-geometry)
and [tactical 061](../tactical/061-train-grade-proof.md) add opt-in authored
horizontal routes with three replicated native sections, separate footprint
support/clearance and a single service record retaining all heights and speed.
The shared Realm/renderer handles each body; dependency terrain is readied before
restoration publishes the group. At this checkpoint generated services remained flat and single-body; the later
city integration uses three native sections on eligible curved routes. Older records remain readable. The user accepted this lab in chat;
carriages stay horizontal, so slope joins expose the remaining articulation/art
gap. Review before selecting one small generated structure crossing.


## Generated road-over-rail crossing

The user accepted the train grade proof and authorized a first generated crossing,
without a generator-version bump. [Tactical 062](../tactical/062-generated-road-rail-crossing.md)
owns admission, streaming/persistence evidence and review links. One eligible
north/south road originally received a 64px deck with two ramps above the flat railway.
The roof-riding integration raises generated decks to 96px with 384px ramps,
leaving 88px beneath the slab for a 44px train and its passenger.
Generated cars use the shared surface-following path; players can walk above
or underneath. The bridge retains schematic lab presentation; no new bridge
art bank is promoted. The user accepted these crossings in chat on 2026-10-04.


## Curved routes and town loops

The user next prioritized train corners and curved inter-town routes. [Tactical
063](../tactical/063-curved-train-routes.md) delivers an opt-in shared-engine path
model with straight sections and tangent circular arcs, separate bogie-following
carriages, closed loops, intermediate stops and persistent distance-based service
state. Both directions, complete loop circulation and mid-bend reload are covered.
This advances the machinery beyond the earlier cardinal-pose art studies.

Review [Town loop](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=train-loop#/tool/world-geometry)
and [Winding inter-town route](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=train-winding#/tool/world-geometry).
Both run real Realm/Worker services with the actual native blue train end and
middle sprites. Each carriage switches horizontal/vertical pose at cardinal
boundaries, like the existing cars. The user explicitly accepts abrupt sprite
turns as the available-art constraint and rejected replacing the sprites with
procedural boxes. Keep source pixels at their native scale; do not substitute
geometric rolling stock to hide missing diagonal poses. Tracks now use the shared cached pixel renderer; platform/town markers in the
authored loop/winding fixtures remain labelled schematic geometry. Straight-section spacing matches
the different native horizontal/vertical lengths; bends can expose gaps/overlap
as individual carriages switch pose.

This was initially a lab-only slice. The user subsequently authorized the
city integration below. Generated loops, curves plus grades, switches and shared
track traffic remain outside the delivered scope.

## City-to-city roof riding integration

On 2026-10-05 the user authorized autonomous end-to-end implementation and
incremental commits, explicitly superseding the earlier pre-integration review
gate for this scope. This is implementation authorization, not manufactured
Workshop verdicts or permission to rewrite frozen asset banks. Native train
sprites remain unchanged. [Tactical 065](../tactical/065-rideable-city-trains.md)
owns this delivery.

Train roofs now use shared moving-roof support, jump assistance, momentum and
support-aware drawing. Authority carries by each committed carriage pose; native
cardinal changes retain the passenger's relative roof position. Both curved and
straight services check passenger clearance before moving. Player records retain
the carriage identity and roof offset; restoration prepares the saved service
before reattaching. The World geometry train labs expose **Ride train roof**.

Eligible dry, road-free two-city services now use broad tangent arcs (512px
radius), straight station approaches and three native carriages. Terrain reserves
the same alignment used by authority. Analytic pixel rails, sleepers and ballast
are baked into the ordinary terrain cache on Canvas/GPU and replicated as bounded
chunk geometry. Saved terrain edits keep their road mask; geometry is derived from
the current generator. Rejected curves retain admitted straight services; accepted
road crossings stay straight. No new art pixels or asset banks are promoted.

Fresh regional seed **2026** starts on the platform at **Willowhaven**. Leave edit
mode with **Tab** if needed, then hold **Down + Space** to board the stopped train.
Ride through the bends to **Willowbridge**, then jump north onto its platform.
Each station dwell lasts eight seconds; the service reverses at the terminus.
Players can walk or jump off the roof, and exact automatic game resume preserves
saved support. Explicit travel still resets support to destination ground.
Use a fresh world or same-seed recreation to see this generation revision.

[Generated city train lab](https://tilefun.graehlarts.com/tilefun/workshop.html?geometry=city-trains#/tool/world-geometry)
uses production terrain, stations, train authority and rendering, with extra road
traffic disabled only in the temporary lab. It provides **Ride train roof** and
**Save / reload scene**. The game browser regression boards with ordinary keyboard
input, reopens mid-bend, reaches the second city and alights on both backends.

Next: playtest station boarding and native pose switches, then add visible city
names/destinations before expanding the network. The current service is an
exclusive two-city shuttle; generated loops and shared-track dispatch are later work.

## Finding trains on the map

The in-game map (**G** / **Map · G**) and standalone explorer now display the
production planner's straight and curved routes as purple dashed lines, with
named diamond station markers. In-game **Train stops** buttons center on a
station without travelling. The explorer's **Railways & stops** layer is enabled
by default. Map planning stays in the existing Worker, with bounded owner/feature
budgets and cancellation between owners; broad overview scales omit routes with
other detailed features. This is generated infrastructure, not live train dots
or a timetable, and follows the map's existing generator-overview policy for edits.

Validation on 2026-10-05: typecheck, 1,571 unit tests, lint, asset inventories,
build and streaming readiness passed. All 12 focused map/explorer browser checks
passed, including desktop and phone rail discovery. The full browser run passed
372 of 375 tests; the unrelated door test-clock failure passed on isolated retry.
The remaining two failures are the previously missing frozen fox review archive
files. Desktop and phone captures also confirmed route curves, named stops and
station-centering controls. Next: playtest finding and boarding trains from the
map before expanding the network.

## Deferred service lifetime and active markers

On 2026-10-05 the user requested a written plan, with implementation deferred.
[Tactical 066](../tactical/066-train-lifetime-and-map-markers.md) proposes retaining
a travelling train's own dependency ticket until its next station after player
interest disappears, then parking and unloading. A small world-scoped summary
would show active trains to remote map viewers without replicating their bodies
or loading remote terrain. Bounded admission, blocked trains and save/renewal
races are part of that plan. Current trains still freeze at their exact saved
position on retirement. The immediate task is investigating roof-rider jitter
reported even on straight track at constant speed.

## Roof prediction investigation

The 2026-10-05 investigation reproduced straight, constant-speed jitter in the
real Worker game on Canvas and GPU. Authoritative roof offsets stay constant;
post-replay corrections reach roughly 3.2px because train ticks and player command
ticks carry the rider on different clocks. Uneven input timing reproduces the
same error deterministically; ground walking/idle controls remain near exact.
[Evidence, repeatable probes and proposed support-relative prediction fix](../research/train-roof-prediction-jitter.md)
own the detailed results. No runtime fix has been implemented. The user's
subsequent reproduction-first request broadens this to NPC contact and car roofs;
[player prediction](player-prediction.md) now owns that investigation and its
repeatable baseline. Review a shared timeline design against all cases before
implementing a moving-support fix.

## Shared prediction checkpoint (2026-10-05)

[Player prediction](player-prediction.md) owns the shared timing correction and
[implementation evidence](../research/shared-prediction-fix.md). Cars/trains carry
roof passengers once per committed pose; prediction replays relative walking and
camera/body/lab overlays bind to the same support presentation. Native geometry,
clearance and saved support identities remain authoritative. Collision proxies and
bounded residual display correction share game/lab engine owners.

The user's next idle-roof playtest exposes periodic camera skips and lost momentum
during flight. [Camera/jump reproductions](../research/train-camera-and-jump-reproductions.md)
confirm both: timer drift produces ~9.4px screen skips at native 120Hz, while
default airborne friction erases inherited train velocity on the second command.
The shared authority clock is now corrected with monotonic deadlines; native
120Hz captures remove the periodic drift skips. Delayed-snapshot jumps were then
isolated in headless basic cases and corrected by the shared timestamped
presentation/camera owner. Both continuity CLIs and native GPU approximately-120Hz
straight-motion checks, including 60→30→60Hz transitions, now pass; see
[camera basics evidence](../research/camera-basics-reproductions.md#shared-presentation-fix).
Unknown braking/turns and extended authority debt remain further presentation work.
[Airborne support momentum](../research/airborne-support-momentum.md) now preserves
train departure velocity through flight with responsive platformer steering; native
GPU 60Hz / Canvas 30Hz authority at approximately 120Hz crosses the next carriage
and reverses direction midair. Jump height and native roof geometry are unchanged.
Roof-relative alignment alone is not the acceptance criterion. Service lifetime/map
tickets remain deferred.

## Current regression evidence

The completed 2026-10-09 wildlife roster in [082](../tactical/082-complete-provisional-wildlife.md)
passes both complete city journeys and phone roof riding in the A/B/C full runs
(411/413, 439/441, 459/461) and first D run (476/479). The final whole-roster full
run is 476/479: GPU journey and phone ride pass, but Canvas loses roof support on
the onward post-reopen leg (`city-train-riding:107`, expected 44px, received 0).
Its unchanged isolated complete journey passes in 1.5m, including mid-bend reopen
and alighting. The other two failures are known archived wildlife-art reviews;
all wildlife gameplay passes. No train physics or assertions changed. Retain this
intermittent support evidence without claiming a fix; investigate saved roofRide,
carriage residency and the first post-reopen authority steps if it recurs.
[Final full run](/tmp/tilefun-roster-browser-final.log),
[isolated journey](/tmp/tilefun-roster-train-rerun.log),
[failure context](/tmp/tilefun-roster-train-failure/error-context.md),
[failure capture](/tmp/tilefun-roster-train-failure/test-failed-1.png).


The 2026-10-09 [deer slice](../tactical/081-durable-woodland-deer.md) full run
passes the GPU complete journey and phone roof ride, but Canvas fails on the
onward leg after reopening (`city-train-riding.spec.ts:107`, expected 44px,
received 43.583168px). The isolated Canvas complete-journey rerun passes in 1.5m,
including mid-bend reopening and alighting. Full suite: 406/409, with the other
two failures in archived wildlife-art review. No train physics or assertion
changed. Retain this intermittent support evidence without claiming it fixed;
inspect saved roofRide, carriage residency and the first post-reopen authority
steps if it recurs. [Full log](/tmp/tilefun-deer-browser-full.log),
[isolated rerun](/tmp/tilefun-deer-train-rerun.log),
[failure context](/tmp/tilefun-deer-train-failure/error-context.md),
[failure capture](/tmp/tilefun-deer-train-failure/test-failed-1.png).

The 2026-10-09 robin integration full run passes both Canvas/GPU complete
city-train journeys, including mid-bend world reopening and alighting, plus the
phone roof ride. Full suite: 403/405, with only the known archived wildlife-art
failures. No train behavior/test changed in that slice. This adds successful
current evidence without claiming the earlier intermittent support loss fixed.
[Full robin browser log](/tmp/tilefun-robin-browser-full.log).

The 2026-10-09 [rabbit slice](../tactical/079-durable-meadow-rabbits.md) full browser
run passed the Canvas city journey but failed the GPU journey at the post-reopen
roof-height check (expected 44, received 0). The isolated GPU rerun passed the
complete journey, mid-bend reopen and alighting in 1.5 minutes. No train test or
roof behavior changed. This remains non-reproduced failure evidence, not a claimed
fix. If it recurs, inspect saved roofRide and carriage residency before the first
post-reopen authority step. See [full log](/tmp/tilefun-rabbit-browser-full.log) and
[isolated rerun](/tmp/tilefun-rabbit-train-rerun.log).

The subsequent wildlife-standing fix full run passed the GPU city journey but
lost Canvas roof support during the onward journey after a successful mid-bend
reopen (`city-train-riding.spec.ts:107`, expected 44, received 0). The isolated
Canvas rerun passed the full journey in 1.5 minutes. Wildlife-only landing impulses
were removed; train physics/tests remain unchanged. Retain this as intermittent
support-after-reopen evidence rather than attributing it to a backend or claiming
it fixed. [Full run](/tmp/tilefun-wildlife-standing-browser-full.log),
[isolated rerun](/tmp/tilefun-wildlife-standing-train-rerun.log),
[failure capture](/tmp/tilefun-wildlife-standing-train-failure/test-failed-1.png).


## Authored train model queue

The 45-set road-model bank excludes trains. The owner requested the live blue
train on 2026-10-12. [127](../tactical/127-authored-blue-train.md) authors and retains
three source-owned carriages and their matched 4×2 / real service motion evidence.
The owner reviewed the LAN curved-service v3 lab in chat ("seems fine") and
explicitly authorized game activation ("Good proceed. Commit and push when done").
The shared game/lab mesh selection now uses these exact rear/middle/front models
by default. Native sprite banks, rail authority, curve spacing, collision/support
surfaces and service behavior are unchanged. This records chat acceptance of the
blue v3 scope; it does not manufacture Workshop verdicts or approve other families.

| Source family | Model status | Engine status | Next action |
| --- | --- | --- | --- |
| Blue local | Three current v3 carriage bundles, six retained revisions, 24 independently rolling wheels | Active in the game and shared labs in GPU + meshes; native sprite fallback | Playtest boarding/roof riding and joins; audit Green next |
| Green | Queued | Preview source only | Audit geometry and palette correspondence after blue review |
| Orange | Queued | Preview source only | Vertical middle source missing; audit two-end consist independently |
| Grey | Queued | Preview source only | Audit geometry and palette correspondence |
| White express | Queued | Preview source only | Audit distinct cab/roof/end shapes before reuse |

The [blue comparison and motion review](../../public/assets/models/trains/review/blue-v3/index.html)
is retained with the [source catalog](../../art-source/train-models/catalog.json).
World Geometry offers authored blue loop, winding reversal and existing-city
fixtures as well as ordinary loop/city fixtures. Game and labs share reviewed
model selection. The game and labs draw GPU + meshes (the only renderer since 232). `nativeTrains` on World Geometry retains an explicit source-art comparison.
Mesh heading follows each replicated increasing track tangent, so reverse
travel changes signed wheel roll without flipping physical end cars. Missing,
loading or failed mesh presentation keeps native train crops.
The six supported curve/straight carriage types use the model bank; legacy
`train-local-v1` single-body services keep their native whole-train sprite.

Eight inferred wheels sit under each original opaque skirt; tires/hubs parent to
roll pivots, steering pivots parent to their named bogies, and body/couplers stay
fixed. Whole-body exported cylinder proofs cover all neutral roll angles.
Bogies/couplers stay at rest; arbitrary articulation requires a new clearance proof.
V3 matches the 44-unit native roof support and inferred wheel centers to straight
rails at ±10. V1 preserves the earlier 40-unit roof / ±16 inferred wheel prototype.
Curved bogie contact and animated coupling still need qualification.
Static coupler endpoints can separate by about 50 model pixels on native curved
spacing. Side/end source lengths differ (136/160/160 versus 109/112/143), so matched
source cameras are diagnostic fits, not fixed-camera gameplay parity. The owner
accepted the moving v3 joins for activation; this does not qualify articulated
connectors. Review new geometry before deciding on articulated connectors or a separate,
explicit train spacing/support redesign; never silently change live physics.
