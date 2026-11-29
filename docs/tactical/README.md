# Implementation tacticals

Bounded implementation plans and execution records live here. Use the next
unused zero-padded number (`NNN-short-name.md`), one
delivery slice per doc, and add it to this index. Parent sequencing plans are
allowed when labeled. Record scope, validation, delivered evidence and remaining
work; preserve history rather than repeatedly rewriting completed plans.

[Topics](../topics/README.md) own continuing status and direction. The summaries
below route records as of 2026-10-03; they do not certify fresh human approvals.
Several early plans contain original unchecked lists superseded by later work.

| Plan | Recorded state / continuing owner |
| --- | --- |
| [279 Snow, hail and first-person weather](279-snow-hail-and-first-person-weather.md) | Delivered: snow and hail as weather kinds, rain, snow and hail falling in the world for first person as well as top-down, and snow that lies on open ground, trees and grass. Owner play review and device runs pending. [Day, night and weather](../topics/day-night-and-weather.md) owns the contracts. |
| [278 Night Quests](278-night-quests.md) | Slice 1 delivers night-only offers with no deadline after acceptance, lasting quest lights and the Phone's time skip. Slices 2–10 are open for night quest content. |
| [277 Day and night bird activity](277-day-night-bird-activity.md) | Robins and chickens settle at dusk, and tawny owls fly and hoot after dark. [Day, night and weather](../topics/day-night-and-weather.md) owns the schedules. |
| [276 A quest for every special place](276-special-place-quests.md) | In progress: seventeen approved concepts, one per special place (nursery, memorial garden, hospital, post, railway station, camp, beach, lake, garden park, farmstead, salvage yard, fire station, vehicle depot, construction yard, racetrack, motocross, school), built one at a time with a progress table. [Quests](../topics/quests.md) owns the contracts. |
| [275 The picnic: a list gathered in any order](275-picnic-list-quest.md) | A `gather` step holds parts done in any order, each its own way: apples walked over under an oak, a cake handed over at a door, a friend called who walks back along. Everything back at the blanket lays the picnic out, and the blanket and the friend stay. In over four sampled towns in five. Owner and child play review pending. [Quests](../topics/quests.md) owns the contracts. |
| [274 Easy quests in the park](274-easy-park-quests.md) | Training quests on park plots with everything in sight: a high five (one press), dropped things to walk over and hand back, flowers to water one press each, and branches or litter to clear with the axe or stick. Steps gained several `things` and a `collect` verb. Owner and child play review pending. [Quests](../topics/quests.md) owns the contracts. |
| [273 Quest steps and the cat in a tree](273-quest-steps-and-tree-rescue.md) | Quests are lists of steps (`take`, `call`, `give`, `use`, `home`), and most towns gain a cat in a tree: fetch a ladder, carry it back, use it at the oak and the cat climbs down. Owner and child play review pending. [Quests](../topics/quests.md) owns the contracts. |
| [272 Quest variety](272-quest-variety.md) | Four or five quests per town: the lost pet is a dog or a cat, deliveries carry what the shop has, and one or two fetches bring something back from a keeper. Nine drawn items. Owner and child play review pending. [Quests](../topics/quests.md) owns the contracts. |
| [271 Present delivery quest](271-present-delivery-quest.md) | The second quest in every town: a neighbour's present carried to a friend along a dotted sidewalk trail, for gems. Owner and child play review pending. [Quests](../topics/quests.md) owns the contracts. |
| [270 Lost-dog quest](270-lost-dog-quest.md) | The first quest: a neighbour in every town with a `!` overhead and a Map entry, paw prints to the park dog, a walk home and a burst of gems. Pictures and one spoken line carry it. Owner and child play review pending. [Quests](../topics/quests.md) owns the contracts. |
| [269 Held-item actions](269-held-item-actions.md) | X uses the held item: infinite ball, a stick that bats balls, an axe that chops woodlot trees, corn scatter and an empty-hand wave. Eight-slot hotbar with hold-to-step, picker strip and last-item swap. Owner play review pending. [Steam Deck and menus](../topics/steam-deck-and-menus.md) owns the scheme. |
| [268 Day, night and weather](268-day-night-and-weather.md) | A saved world clock, deterministic weather with rain, storms and lightning, a night tint with player lanterns, and a phone showing the time and forecast. [Day, night and weather](../topics/day-night-and-weather.md) owns the contracts. |
| [267 Farm chicken life cycle](267-farm-chicken-life-cycle.md) | Generated roosters, breakable eggs, bounded hatching and chicks that grow into hens. [Farming](../topics/farming.md) owns the controls. |
| [266 Dynamic shadows](266-dynamic-shadows.md) | Enabled by default. Vehicles, cargo, animals and actors cast onto the world, each other and themselves. Device measurements and owner review pending. |
| [265 Construction playground](265-construction-playground.md) | A crane-fed marble run, forklift-movable exit chute, and a seesaw that tips under a vehicle. |
| [264 Forklift](264-forklift.md) | Physical sliding and tilting forks lift the existing pallets and crates in the construction yard. |
| [263 Construction crate run](263-construction-crate-run.md) | A drive-through stack of freely rotating wooden crates in generated construction yards. |
| [262 Leashed shared screen](262-leashed-shared-screen.md) | One top-down view for up to four local seats, with hard limits for walking and driving and fixed split screen still available. Owner play review pending. |
| [261 Mobile crane](261-mobile-crane.md) | Working telescopic boom, pallet loading and a swinging wrecking ball in generated construction yards. |
| [260 Hotbar and hen handling](260-hotbar-and-hen-handling.md) | Saved slots, visible held items, corn luring and operable farm gates. |
| [259 Town farming](259-town-farming.md) | Garden, chicken feeding and woodlot in Play, with named Map destinations near settlements. |
| [258 Construction yards](258-construction-yards.md) | Generated city-edge construction yards and a working tracked excavator. Owner play review pending. |
| [257 Bulldozer yard](257-bulldozer-yard.md) | Playable Workshop prototype with a retained tracked model and a heavy shared-physics chassis that pushes a parked car at low speed. Owner gameplay and appearance review pending. |
| [256 Wildlife 3D game rollout](256-wildlife-3d-game-rollout.md) | Queued for a new session. Ship all 219 identities in normal play with distinct animation for every gameplay state. The ledger pins the draft inputs and current bindings. |
| [255 Wildlife 3D model campaign](255-wildlife-3d-model-campaign.md) | 219 comparison packets and shared game/lab preview delivered. Review and disposition tracked in the [progress log](255-wildlife-3d-model-campaign/progress.md) |
| [254 Remove renderer scaffolding](254-remove-renderer-scaffolding.md) | Remove fixed-pass helpers, no-op host hooks, inactive sampling/depth adapters and mode gates; retain immutable native review pixels and shared resources |
| [253 Retire fixed world rendering](253-retire-fixed-world-renderer.md) | In progress, owner-authorized 2026-11-17: migrate the remaining interactive consumers and browser contracts, preserve shared raster resources and immutable review output, then remove fixed world drawing |
| [252 XR on the shared scene](252-xr-on-the-shared-scene.md) | 248 slice 4, delivered 2026-11-14 for owner play: the world menu's Headset buttons start a WebXR session as a floating screen, immersive first person or a tabletop miniature on the shared renderer, with the headset's controllers as seat 0's pad. All three hold 72 Hz on a Quest 3. Found and fixed: the page atlas lost pages when it grew inside a session. Comfort and the mapping await a wearer |
| [251 Top-down camera, parity probe and merged meshes](251-top-down-camera-parity-and-merged-meshes.md) | 248 slice 3, delivered 2026-11-14 for owner play: `?view=topdown3d` / `r_topdown3d` draws top-down play through the 3D scene with the fixed view's camera, controls and markers; a parity probe (`canvas.__parity`, `scripts/first-person/parity.mjs`) measures where the two renderers' pixels differ by kind of content (ground identical at 1×; buildings 54% overlap because 3D volumes are taller than their artwork; no grass; different shadows); the 3D scene's ground, cliff walls and prop faces are merged into 4–25 draws. Measured before and after on the M4 Pro, Pixel 7a and Steam Deck: the top-down 3D view holds cadence in city, woods and driving and costs no more main-thread time than the fixed view; go on draw-call cost. Not measured on the Quest |
| [250 Ground artwork and shared pages](250-ground-artwork-and-shared-pages.md) | 248 slice 2, delivered 2026-11-14 for owner play: the 3D ground wears the fixed view's terrain pages from the shared page atlas, with flat colours until a chunk's page arrives and four samples per pixel against distant shimmer; 3D views take part in terrain preparation; actor, prop and furniture cards read sheet pages from the same atlas, so first person no longer uploads whole sheets (99.6 MiB → 4.6 MiB of card artwork in the city) and draws every card kind in one call. M4 Pro: main-thread time unchanged standing still, GPU +0.12–0.20 ms, driving p95 1.4 → 2.3 ms from page-at-a-time uploads; not measured on phone, Deck or headset |
| [249 One renderer host](249-one-renderer-host.md) | 248 slice 1, delivered 2026-11-14 for owner play: first person draws through the game's own WebGL renderer into a region of its canvas (no second canvas or context), recovers from context loss, draws the fixed view's loaded vehicle meshes and paints, and is a per-seat view kind, so split screen mixes top-down and first-person views (guests switch from the world menu; pad right stick or keyboard turn keys look). A 3D view streams a square of its view distance instead of flooring the fixed camera's zoom. M4 Pro main-thread time unchanged, GPU time lower; not measured on phone, Deck or headset |
| [248 Renderer unification](248-renderer-unification.md) | Parent plan, owner decision 2026-11-14: the first-person 3D scene becomes the one world renderer and top-down becomes a camera on it; the fixed 2D view stays the default until an owner gate. Spike: the 3D scene through the fixed view's oblique camera matches its framing and costs no more main-thread time on the M4 Pro, with 4–60× the draw calls (not measured on phone or Deck). Slices: one renderer host, ground artwork, top-down camera with parity probe and device scorecard, XR, parity, retirement. Status lives in the [renderer unification topic](../topics/renderer-unification.md) |
| [247 First-person shadows, walls and forest cards](247-first-person-shadows-and-walls.md) | Delivered for owner play 2026-11-13: cached sun shadow map (static world, world-pixel texels, redrawn only on content change or a 128 px step), contact shadows from the shared collector's shapes, south-face artwork on every building wall, forest rows as upright cards, static prop cards with no per-frame work. M4 Pro first-person main-thread time unchanged in city, woods and driving; GPU +0.15 ms; a 1,000-rabbit crowd costs 0.4 ms more of each. Not measured on phone or Deck. Ground artwork and one shared renderer next |
| [246 Stable fast landing contacts](246-stable-fast-landing-contacts.md) | Repaired and locally qualified 2026-11-11: one-pixel chassis bevel and bounded second CCD pass reduce the F1 sky-jump replay error from 13.56px / 6.55° to 0.047px / 0.009°; ordinary Worker repeats stay below 0.61px. Native regression, production browser checks and streaming readiness pass; owner phone check next |
| [245 Steep-jump prediction reproduction](245-steep-jump-prediction-reproduction.md) | Reproduced 2026-11-11: open-wheel racer sky-jump landing diverges 13.56 px / 6.55° at a matching physics tick with two-tick frame delay; real Worker control also disagrees. Native repro needs no display or Worker; codec bypass retains error. Runtime unchanged; first divergent contact operation next |
| [244 Direct prediction body capture](244-direct-prediction-body-capture.md) | Delivered 2026-11-11: reconciliation borrows the replica ID index and transfers one owned body map directly to replay; request-array/re-index layer removed. Exact active-driving parity; recorded crowd reconciliation time ~24% lower, whole client update essentially unchanged. Phone cases qualify but unequal work prevents a speedup claim |
| [243 Client prediction work counters](243-client-prediction-work-counters.md) | Delivered 2026-11-11: opt-in cadence-only client work counts and v3 gates. All 12 phone cells qualify, but all three full pairs pass the old gate and fail the new one: up to 47% more client physics work at equal authority progress. Only one jam heap pair is comparable; no reliable whole-game allocation gain established |
| [242 Startup prediction and restore churn](242-startup-prediction-and-restore-churn.md) | Delivered 2026-11-11: startup capture identifies first predictor physics/geometry cost, with no overlapping GC. Compact position history and per-scene setter/readback scratch preserve exact native replay; isolated restore allocation ~29% lower at unchanged CPU. Phone allocation samples vary and cadence/startup improvement is not established; client replay-work counters next |
| [241 Budget terrain raster completion](241-budget-terrain-raster-completion.md) | Delivered 2026-11-11: full-row completion before deadline/publication; exact desktop/phone pixels. Pixel 7a normal-policy worst render 23.5–23.8 → 11.2–11.8 ms, ~0.1–0.2 ms median overhead; p95 rises and occasional startup/late intervals remain. Eight ordinary runs plus separate probes qualify; no whole-run missed-frame win established |
| [240 Phone pause attribution](240-phone-pause-attribution.md) | Diagnostic delivered 2026-11-11: CPU/trace captures identify deferred terrain raster work in page copies. Local budget-boundary flush cuts worst render callbacks from 22.6–23.2 to 11.9–13.1 ms with median overhead; not shipped. Captured misses have no overlapping GC; one Chromium memory-instrumentation IPC and a startup callback remain separate. Production fix and qualification delivered in [241](241-budget-terrain-raster-completion.md) |
| [239 Repeatable driving workloads](239-repeatable-driving-workloads.md) | Delivered 2026-11-11: clear straight road and fixed 37-car backed-up traffic on shared Worker/prediction/rendering; qualification and compatible comparisons. Ten ordinary Mac/Pixel cells and two allocation cells qualify; phone repeated clear distance differs <0.1%. Occasional phone intervals remain; these prepared flat roads exclude regional generation/city art |
| [238 Allocation churn and regional planning](238-allocation-churn-and-regional-planning.md) | Delivered 2026-11-11: receiver geometry cache, chassis scratch, bounded wheel-grid and regional plan reuse. Pixel sampled allocations about 25% lower by moving-run means; median unseen generation 33–51% faster. Content/impulse parity, 728 native tests, four browser checks and streaming gate pass. Snapshot churn, isolated frame pauses and repeatable traffic workloads remain |
| [237 Dropped frames while driving on the phone](237-phone-driving-hitches.md) | Delivered 2026-11-10: paired Pixel 7a runs drop 0 frames instead of 12–15 per 30 s after plain GL copies, CPU canvases and 512-texel pages. Follow-up 2026-11-11: unseen-chunk generation/publication benchmarks, allocation sampling and physical-phone results. Fresh planner spikes remain; receiver/physics stacks produce substantial main-thread allocation. New ordinary drive misses 1/1,798 frames; cause unknown |
| [236 Render scorecard and GPU depth shadows](236-render-scorecard-and-gpu-shadows.md) | Delivered 2026-11-10: `npm run render:bench` (city, crowd and woods scenes at three zooms; CPU, submit, GPU timer and finish-inclusive timings) on the M4 Pro, Pixel 7a and Steam Deck. Rendering is CPU-bound everywhere. Body shadows now draw only in one GPU pass from world depth (the projected path is deleted): crowd scene preparation 8.3–9.5 → 1.6 ms. Resting entities are presented without copies (0.73 → 0.31 ms per frame). The Mac holds 120 Hz in every cell; phone and Deck crowd cells are authority-bound |
| [235 Crowd bench and unnecessary work](235-crowd-bench-and-unnecessary-work.md) | Bench delivered 2026-11-10: `npm run crowd:bench` (1,000 rabbits and 50 parked cars in one view; seeded, simulated clock, exact work counts) and the `crowd` lab fixture. Baseline 6.5 ms tick with only 64 of 1,051 actors in motion; lab ~2.3 fps from rabbit shadow projection. Authority slices delivered: resting bodies are no longer read back or motored (tick 6.6–6.7 → 4.0–4.1 ms); waiting actors nap out of the per-tick passes, the AI planner serves a first-come line, and static geometry rebuilds no longer wake the scene (tick 4.0 → 2.6–2.9 ms; Pixel 7a crowd tick 25–34 → 11–18 ms); naps go straight on, hops nap while standing and stopped actors sleep at once (awake actors 274 → about 120, tick 2.6–2.9 → 2.3 ms, no measurable change on the Pixel 7a). Goal still open: tick ≤ 2 ms and lab at 120 Hz |
| [234 Sweep-based actor persistence](234-sweep-based-actor-persistence.md) | Implemented 2026-11-09: save-tracking Proxies removed; 10 s round-robin record sweep, per-tick chunk membership, full sweeps at explicit save barriers. Authority tick at 500 rabbits 14.5 → ~7 ms; Pixel 7a at 300 rabbits 27 → 11 ms. A crash may lose ~10 s of continuous actor state |
| [233 Fast CI and local full suite](233-fast-ci-and-local-full-suite.md) | Implemented 2026-11-09: CI keeps check/unit/raster plus a three-file browser smoke, no scheduled full run; local 4-worker `npm run test:all`; animal-browser exhaustive checks move to Node; throw/streaming/ratchet repairs |
| [232 WebGL2-only renderer](232-webgl2-only-renderer.md) | Parent plan, authorized 2026-11-09: game/labs require WebGL2 (no Canvas fallback), move direct Canvas users to GPU, delete the Canvas renderer, then a GPU-native sprite path for 120 Hz at 0.1×; local software-WebGL test lane before CI |
| [231 Vehicle surfaces, tires and drivetrains](231-vehicle-surfaces-tires-and-drivetrains.md) | Delivered for owner play review: per-wheel surface grip and sand/water drag, slick/road/off-road tires, front/rear/all-wheel drive, coloured wheel spray, Workshop car-surfaces course; tracks and prop materials deferred |
| [230 3D cameras, stereo output and WebXR](230-3d-cameras-stereo-and-webxr.md) | Slices 1–2 delivered for owner play (first-person view distance in Options; rooms drawn in first person); orbit camera (overhead stereo hybrid, tabletop), SBS output and XR screen/immersive/tabletop wait for 226 views; menus by exiting to the browser panel |
| [229 First-person view](229-first-person-view.md) | Experiment delivered for owner play (Options → First-person view, V, or `?view=fps`; gameplay keys now bind physical positions): flat-coloured terrain, collision-volume props wearing projected artwork, billboard actors, authored vehicle meshes, chase camera when driving; glue folds into 226 |
| [228 Rail network, loops and junctions](228-rail-network-loops-and-junctions.md) | Parent plan; phase 1 delivered for owner play review: every east-neighbour town pair linked, hub platforms, S-bend fitter, road bridges over track in both orientations, far-train streaming fix; city loops, switches and variety next |
| [227 Tree house and ladders](227-tree-house-and-ladders.md) | Labs delivered for owner/child play review: shared-physics ladder climbing, climbable/enterable tree house with roof cutaway, sprite depth planes for raised decks, and an outskirts park (campground, fishing dock, fenced wildlife meadow, trails); generated parks next |
| [226 Player views and local split screen](226-player-views-and-local-split-screen.md) | Slices 0–5 delivered: local split screen for up to four players (keyboard `/` or a second pad joins), seats on one device session including online, party travel, labs on the game's view; Deck/Chromebook runs and a keyboard rollover check are owner checkpoints; shared-screen leash and dynamic split are the long-term goal |
| [225 Speedway racers and shopping visits](225-speedway-racers-and-shopping-visits.md) | Delivered for owner play review: durable racer grid on both speedway rings and one shopping visit per center through ordinary traffic; native/build/lab capture pass |
| [224 Shared-physics towing and transporter](224-shared-physics-towing-and-transporter.md) | Delivered for owner play review: tow joints, transporter deck/ramp body, secured carry, durable couplings and one equipment control; native/browser/build pass |
| [224 Generated motocross parks](224-generated-motocross-parks.md) | Delivered for play review: city-outskirts dirt loop opposite the speedway with shared jump-slab props, pit and start-line race cars, map travel and Workshop case |
| [223 Jump park and race tunes](223-jump-park-and-race-tunes.md) | Lab delivered for play review: five-lane car jump park (curved kicker, sky lip, double, tabletop, rollers) and per-model boosts for six race-tuned original cars; generated venue next |
| [222 Shared-physics dump bed](222-shared-physics-dump-bed.md) | Delivered for owner play review: hollow compound body, scene-owned tilt clock with drive lock and obstruction, replicated/saved angles, rider carry through turns and kept cargo; native/browser/build pass |
| [221 Code health and refactoring sequence](221-code-health-refactoring-sequence.md) | Approved parent sequence: audit findings, green gates/bugs, dead-path deletion, guardrails, registries and hot-region splits; storage policy deferred; [code health](../topics/code-health.md) |
| [220 Anchors, shadows and jump transitions](220-world-anchors-shadows-and-jump-transitions.md) | Qualified: anchored resources, finite crest shadows, train collision context/display handoffs and one-use queued jumps; owner feel review next |
| [219 Vehicle contact and train continuity](219-vehicle-contact-and-train-continuity.md) | Qualified contact/train repairs and racetrack attribution; phone stutter open, equipment migration deferred |
| [218 Traffic and rail recovery](218-traffic-and-rail-gameplay-recovery.md) | Delivered for review: wide-turn jam fix, train/nearby-jump recovery and bounded GPU target reuse; phone FPS confirmation open |
| [217 Surface shadows and effects](217-surface-projected-shadows-and-effects.md) | Ready for owner feel review: shared finite receivers, conforming cartoon footprints and contact effects; native/Chromium/device and bounded performance evidence recorded |
| [216 Dynamic 3D vehicles](216-dynamic-3d-vehicles.md) | Ready for owner feel review: shared depth, dynamic chassis/suspension, replay/save and recovery; device frame-budget limits recorded |
| [215 Coherent world raster](215-coherent-world-raster.md) | Delivered: coherent scenery and fractional actors; 125 native/25 browser checks, Canvas/GPU/Chromebook pixel gates, build and streaming readiness; headless-shell limits recorded |
| [214 World registration](214-world-registration.md) | Reproduced: 1px prop/terrain and stopped-player displacement on Canvas/GPU; independent raster placement and 213 coverage gap identified; shared-composition proof is provisional, runtime unchanged |
| [213 Continuous camera projection](213-continuous-camera-projection.md) | Delivered: measured sprite/car wobble removed; 39 native/eight browser checks, pixel seam probes, build and streaming readiness pass; owner playtest next |
| [212 Matched physics tick prediction](212-matched-physics-tick-prediction.md) | Delivered: steady walk/run/car pacing in two production sessions; 56 native/five Worker/P2P browser checks, build and streaming readiness pass; pixel-grid wobble separate |
| [211 Movement pacing investigation](211-movement-pacing-investigation.md) | Reproduced: replay compares different input ticks; isolated walk/run/car control removes false corrections; runtime repair pending, pixel-grid wobble separate |
| [210 First-contact display anchor](210-first-contact-display-anchor.md) | Delivered: stationary NPCs anchor first-contact corrections; 49 native/five Worker/P2P browser checks, build and streaming readiness pass; owner device playtest next |
| [209 Car driving and autonomous traffic](209-car-driving-and-autonomous-traffic.md) | Delivered: shared rolling motor, bounded road traffic and persistence; 116 native/five Worker/P2P browser checks, build and streaming readiness pass; owner playtest next |
| [208 Ground seams and movement pacing](208-ground-seams-and-movement-pacing.md) | Delivered: welded static seams, monotonic camera time, retained previous poses and committed replay presentation; 107 native/four browser checks, build and throttled streaming pass; physical-phone confirmation remains |
| [207 Nearby actor display corrections](207-nearby-actor-display-corrections.md) | Delivered: proximity no longer transfers player correction; solved contacts survive restore; 93 native/four browser checks, build and streaming readiness pass; subpixel terrain seam bob remains separate |
| [206 Realm phases and physical edits](206-realm-phases-and-physical-edits.md) | Delivered: named Realm phases, explicit physical edits/coherent snapshots; 280 native/four browser checks and execution readiness pass |
| [205 Physics reset](205-physics-reset.md) | Delivered: shared 60Hz default/prediction, gravity-only tuning, legacy deletion; 4,545 native/seven browser checks, Chromebook evidence and Sol review; crowd headroom remains |
| [204 Unified physics architecture audit](204-unified-physics-architecture-audit.md) | Audit complete; owner prefers one default configuration and simplification/removal of old permutations; shared time/body/prediction first, full equipment compatibility no longer a baseline requirement; implementation not started |
| [203 Physics churn and simplified models](203-physics-copy-and-model-comparison.md) | Native comparison delivered: descriptor caching alone does not help; per-actor refresh/neighborhood costs remain; naive batching fails contacts; production unchanged |
| [202 Persistent realm collision proof](202-persistent-realm-collision-proof.md) | Early decision reached: persistent Realm interaction proof delivered, Chromebook CPU gate failed; default cutover paused before compatibility; [physics engine](../topics/physics-engine.md) |
| [201 Rapier cutover sequence](201-rapier-cutover-sequence.md) | Approved parent sequence: persistent shared world, representative loop and early device/gameplay decision; then compatibility, default/deletion and dynamic car; [physics engine](../topics/physics-engine.md) |
| [200 NPC support contact ownership](200-npc-support-contact-ownership.md) | Delivered: ordinary NPC landing uses the selected character solver without duplicate legacy ejection; real Realm and Worker game checks pass; [physics engine](../topics/physics-engine.md) |
| [199 Idle player head support](199-idle-player-head-support.md) | Delivered: idle capsule supports stay still through landing/rest, with a shared visual landing script; [physics engine](../topics/physics-engine.md) |
| [198 Character support and jumping](198-character-support-and-jumping.md) | Delivered: separate support from horizontal pushing, preserve jumps, and validate relative cap/terrain clearance; [physics engine](../topics/physics-engine.md) |
| [197 Opt-in game character physics](197-opt-in-game-character-physics.md) | Delivered opt-in on-foot Rapier contacts through normal Worker/prediction, fixed box/capsule comparison and game CVars; [physics engine](../topics/physics-engine.md) |
| [196 Restore player pushing](196-restore-controlled-player-pushing.md) | Restores bounded pushing from current motor proposals; positive idle-recipient travel, release and wall checks; [physics engine](../topics/physics-engine.md) |
| [195 Player contact feedback](195-player-contact-feedback.md) | Shared motor relative sweeps remove runaway gliding/speed bursts; raw release/follow/jump/wall and replay checks; [physics engine](../topics/physics-engine.md) |
| [194 Coherent contact presentation](194-coherent-contact-presentation.md) | Delivered for observer inspection: whole-component timelines/rigid transforms fix early cube motion in idle observers; both-active corrections remain a blocker; [physics engine](../topics/physics-engine.md) |
| [193 Physics reversal catch-up](193-physics-reversal-catch-up.md) | Delivered and validated: bounded whole-group correction speed, both-seat reversal checks and shared quick left/right script; [physics engine](../topics/physics-engine.md) |
| [192 Physics correction presentation](192-physics-correction-presentation.md) | Delivered and validated: current-pose rebase metrics, whole-group smoothing and buffered remote display with contact handoffs; [physics engine](../topics/physics-engine.md) |
| [191 Cooperative physics laboratory](191-cooperative-physics-laboratory.md) | Delivered and validated: two real Realm players, full dynamic replay, seeded shared scenarios and host/guest views; [physics engine](../topics/physics-engine.md) |
| [190 Rapier prediction and Realm proof](190-rapier-prediction-and-realm-proof.md) | Delivered for inspection: temporary Realm, nearby replay, delay/stall controls; loose-contact corrections remain a migration blocker; [physics engine](../topics/physics-engine.md) |
| [189 Rapier physics prototype](189-rapier-physics-prototype.md) | Delivered for inspection: shared WASM backend, Worker playground, kilometre bridge and focused checks; prediction/Realm migration pending; [physics engine](../topics/physics-engine.md) |
| [188 P2P Worker authority](188-p2p-worker-authority.md) | Delivered: shared Worker authority, independent guest links, hidden-host delivery, saved guest edits and focused native lifecycle/performance evidence; [multiplayer](../topics/multiplayer-networking.md) |
| [187 Shared wildlife finishing](187-shared-wildlife-finishing.md) | Implemented: 206 paint policies, 137 immutable corrections, isolated replays and browser/CI verification; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [186 CI reliability and deployment gate](186-ci-reliability-and-deployment-gate.md) | Locally qualified: dependency patches, browser race repairs, 27-case push gate and full nightly/manual coverage; hosted run pending push; [testing](../topics/testing.md) |
| [184 Ground rendering and moving racetrack](184-ground-rendering-and-moving-racetrack.md) | Delivered: explicit ground ownership, local bridge images and ordered scene runs; native moving track/depot about 19→53–54 FPS, normal zoom/walking about 59 FPS; 836 browser checks pass; wide-view pacing/thermal limits retained; [rendering](../topics/rendering-architecture.md), [performance](../topics/performance.md) |
| [185 Overnight animal voices](185-overnight-animal-voices.md) | Delivered 36 planned + 28 extra animals in eleven sound batches; targeted checks passed, listening review pending; [animal sounds](../topics/wildlife-audio.md) |
| [183 Small-animal sound parity](183-small-animal-sound-parity.md) | Robin/frog/duck shared playback, bounded action/alarm cues and synthesized auditions; automation verified, listening review pending |
| [182 Dove and insect sounds](182-dove-and-insect-sounds.md) | Three CC0 recordings/six excerpts; flight-only bee buzz, bounded cricket groups and separate dove coos; automation verified, listening review pending |
| [181 Depot and driving acceptance](181-depot-and-driving-acceptance.md) | Measured: moving Pixel 7a normal/overview 59.7/56.8 FPS; raster/GC attribution; terrain raster/upload admission next; exact depot location open; [performance](../topics/performance.md) |
| [180 Ordered texture batches](180-ordered-texture-batches.md) | Delivered: Pixel 7a wide track/fleet about 40–41→60 FPS; native/desktop exact pixels; 829 browser cases pass; [rendering](../topics/rendering-architecture.md), [performance](../topics/performance.md) |
| [179 Cached car images](179-cached-car-images.md) | Implemented: exact-pixel bounded reuse; Pixel 7a fleet +30–33% FPS / −51% render CPU; wide-view submission remains; intermittent Canvas deer test caveat; [rendering](../topics/rendering-architecture.md), [performance](../topics/performance.md) |
| [178 Garden bird voices](178-garden-bird-voices.md) | Three distinct CC0 voices/seven takes for crow, raven and pigeon; shared resting calls and carrying silence; automation verified, listening review pending |
| [177 Farm animal voices](177-farm-animal-voices.md) | Goat/donkey resting calls and piglet alarm squeal, three CC0 sources/five takes; automation verified, listening review pending |
| [176 Familiar animal voices](176-familiar-animal-voices.md) | Implemented and automation verified: six recorded voices, ten entries including coats, shared playback and lab audition; listening review pending; [animal sounds](../topics/wildlife-audio.md) |
| [175 Vehicle depot and walkable ramps](175-vehicle-depot-and-walkable-ramps.md) | Implemented and validated locally; owner playtest pending: mapped infield depot, saved vehicles, practice bridge and shared pedestrian transporter support; [vehicles](../topics/vehicles.md) |
| [174 Curling, quills and fox pounces](174-curling-quills-and-fox-pounces.md) | Implemented and automation verified: hedgehog, porcupine and fox; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [173 Single-car transporter](173-single-car-transporter.md) | Implemented and validated locally; owner playtest pending; real ramp loading, secured cars, shared controls and saved identity; [vehicles](../topics/vehicles.md) |
| [172 Browsing, courtship and collecting](172-browsing-courtship-and-collecting.md) | Implemented and automation verified: deer, peacock and raven; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [171 Contextual controller actions](171-contextual-controller-actions.md) | Implemented and validated: B/Q/touch equipment menu and controller-first primary actions; [Steam Deck](../topics/steam-deck-and-menus.md) |
| [170 Rumination, flocks and dust baths](170-rumination-flocks-and-dust-baths.md) | Implemented and automation verified; cow, sheep and donkey; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [169 Wheel-lift towing](169-wheel-lift-towing.md) | Implemented and validated; appearance awaits owner inspection: real coupled cars, retained lift rig, controls, saves and matching fallbacks; [vehicles](../topics/vehicles.md) |
| [168 Grazing, browsing and building](168-grazing-browsing-and-building.md) | Implemented and automation verified; horse, giraffe and beaver; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [167 Tipping dump bed](167-tipping-dump-bed.md) | Implemented and validated; appearance awaits owner inspection: articulated retained truck revision, shared inclined contacts and actual discharge; [vehicles](../topics/vehicles.md) |
| [166 Scratching and pollination](166-scratching-and-pollination.md) | Implemented, automation verified; exact review pending: chicken, bee and hummingbird; [animal behaviors](../topics/wildlife-behaviors.md) |
| [165 Truck bed gameplay](165-truck-bed-gameplay.md) | Normal dump-bed activation, safe game controls, independent riders and persistent loose toys/food; [vehicles](../topics/vehicles.md) |
| [164 Playable truck bed](164-playable-truck-bed.md) | Opt-in recessed support, moving sprite occupant, local depth and debug geometry through the real Worker/shared renderer; [vehicles](../topics/vehicles.md) |
| [163 Browsing, rooting and trunks](163-browsing-rooting-and-trunks.md) | Implemented and automation verified: goat browsing/rock hops, pig rooting and elephant fruit work; [animal behaviors](../topics/wildlife-behaviors.md) |
| [162 Shared world depth comparison](162-shared-world-depth-comparison.md) | Actual vehicles and authority snapshots: five matching poses, one whole-group clipping limit; production host integration open; [rendering](../topics/rendering-architecture.md) |
| [161 Climbing, cache raids and play](161-climbing-raids-and-play.md) | Three new signatures and two inherited cat coats; renewable food and persistent toys; [animal behaviors](../topics/wildlife-behaviors.md) |
| [160 Live 3D and shared depth](160-live-3d-and-shared-depth-investigation.md) | Four-source export audit and schematic GPU depth comparison complete; shared-world integration and live-character appearance remain open; [rendering](../topics/rendering-architecture.md), [characters](../topics/characters.md) |
| [159 Foraging and lookouts](159-foraging-and-lookouts.md) | Implemented and automation verified: rabbit plant feeding, robin ground forage/perch return and meerkat sentinels; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [158 Browser-test migration](158-browser-test-migration.md) | Implemented and locally green: all 403 decisions resolved, 1,724 → 808 browser cases, eight CI shards and preserved browser boundaries; [testing](../topics/testing.md) |
| [157 Browser-test audit](157-browser-test-audit.md) | Complete audit of 1,724 cases / 403 templates: portable semantics, existing coverage, browser boundaries and staged migration; [testing](../topics/testing.md) |
| [156 Vehicle paint gameplay](156-vehicle-paint-gameplay.md) | Fourteen shared editor/traffic paints, persistent replicated identity, lazy GPU atlases and matching sprite fallbacks; [original vehicles](../topics/original-vehicles.md) |
| [155 Fetch, nests and caches](155-fetch-nests-and-caches.md) | Implemented and automation verified: dog fetch, crow nests and squirrel food caches; human review pending; [animal behaviors](../topics/wildlife-behaviors.md) |
| [154 Car controls and contact](154-car-controls-and-contact.md) | Configurable steering, automatic reverse and model-covering contact bounds |
| [154 Vehicle paint study](154-vehicle-paint-study.md) | Fourteen Beetle/pickup/coupe schemes for review; reusable palette/mask pipeline, source and mesh preservation; [original vehicles](../topics/original-vehicles.md) |
| [153 Autonomous vehicle production](153-autonomous-vehicle-production.md) | Active: eight-hour YA authoring, independent QA and incremental game integrations; [original vehicles](../topics/original-vehicles.md) |
| [152 Explorer boat and lakes](152-explorer-boat-and-lakes.md) | Implemented and validated: drivable boat, shore moorings, large lakes and varied water wildlife; appearance pending review |
| [151 Pickup pipeline review](151-pickup-pipeline-review.md) | Delivered for review: 2,984-triangle teal pickup, real open bed and own-family semantic UV paint; [original vehicles](../topics/original-vehicles.md) |
| [150 School bus gameplay](150-school-bus-gameplay.md) | Delivered: owner-approved bus spawning, suitable road traffic and exact model/fallback; [original vehicles](../topics/original-vehicles.md) |
| [149 School bus pipeline review](149-school-bus-pipeline-review.md) | Delivered for review: 2,564-triangle school bus, side-owned paint and fixed-pixel larger-viewport review; [original vehicles](../topics/original-vehicles.md) |
| [148 Beetle gameplay](148-beetle-gameplay.md) | Delivered: accepted Beetle spawning, normal traffic, measured bounds and shared game/lab fallback; [original vehicles](../topics/original-vehicles.md) |
| [147 Wildlife continuation](147-wildlife-continuation.md) | Complete: all 74 remaining animals implemented; 196/196 roster, animated lab and game checks; new art pending human review |
| [146 Beetle pipeline review](146-beetle-pipeline-review.md) | Delivered for review: 2,554-triangle rounded compact, reusable family preview and independent wheel/fender qualification; [original vehicles](../topics/original-vehicles.md) |
| [145 — Original coupe gameplay](145-original-coupe-gameplay.md) | Delivered: original catalog, editor spawning, matching fallback, rolling driving and automatic road traffic; [original vehicles](../topics/original-vehicles.md) |
| [144 Rolling car steering](144-rolling-car-steering.md) | Complete: shared signed rolling turns, persistent/replicated heading, Deck acceptance and prediction/render parity |
| [143 Small-animal roadkill](143-small-animal-roadkill.md) | Delivered: driven car/train contact, inert fading remains and durable deaths; full unit/browser and streaming checks pass |
| [142 Red car low-poly pipeline](142-red-car-low-poly-pipeline.md) | In progress: YA texture/geometry experiments, actual-GLB review and reusable original-vehicle queue; other cars await owner agreement |
| [141 Sports-car style experiments](141-sports-car-style-experiments.md) | Delivered for inspection: four YA Codex routes, retained scenes/sprites, native comparison and standalone interactive viewer |
| [140 Shared input UX and reverse](140-shared-input-ux-and-reverse.md) | Shared cursor/tool selection, native map gestures, named action paddles and reverse driving |
| [139 Steam Deck package and controller menus](139-steam-deck-package-and-controller-menus.md) | Delivered: Linux game package, shared submenus, controller UI and P2P host/join |
| [140 Autonomous wildlife completion](140-autonomous-wildlife-completion.md) | Owner-authorized full-roster completion, eight-hour window; tracked batches and incremental commits |
| [139 Horse and giraffe motion](139-horse-motion-study.md) | Accepted horse prototype; both completed motion banks active in game/lab, new final pixels pending review |
| [138 City outskirts racetracks](138-city-outskirts-racetracks.md) | Large oval speedways, eight durable racing cars, spectator seating and a native game/lab inspection |
| [137 Fierce creatures and food web](137-fierce-creatures-and-food-web.md) | In progress: five authorized fantasy/prehistoric creatures, cross-predator diets and natural-only meal replacement |
| [132 Predator hunting and replacement](132-predator-hunting-and-replacement.md) | In progress: tiger hunting and nearby prey replacement, then panther/lion/bear art, shared behavior and world spawning |
| [131 Predators and prehistoric creatures](131-predators-and-prehistoric-creatures.md) | Tiger Blender/pixel pilot delivered for pending review; panther/lion/bear and optional T. rex remain proposed |
| [136 Lived-in interiors](136-lived-in-interiors.md) | Implemented: furnished home, restaurant and market; indoor residents, cats and durable door travel |
| [135 Vehicle horns, speeds and pushing](135-vehicle-horns-speeds-and-pushing.md) | Driver horns/whistles, per-model speeds and gentle bounded contact in shared car/train authority and prediction |
| [134 Parking as city terrain](134-parking-as-city-terrain.md) | Ordinary saved road cells and native terrain chunks; special sprite cache removed; playable lab uses production city planning |
| [133 Generated shopping centers](133-generated-shopping-centers.md) | One/two connected centers per city, native parked cars, road visitors and durable shoppers; [city generation](../topics/city-generation.md) |
| [132 Parking and shopping visits](132-parking-shopping-visits.md) | Shared Realm shopping cycle, native collision, saved visits and two-car maneuver cap; [vehicles](../topics/vehicles.md) |
| [131 Parking lot patterns](131-parking-lot-patterns.md) | Three static source-backed parking studies; exact reviews and shared traffic follow-up; [city generation](../topics/city-generation.md) |
| [130 Vehicle game-camera fit](130-vehicle-game-camera-fit.md) | All 45 native side heights, diagonal contacts, contact shadows and correction-resistant travel heading; 629 browsers pass |
| [129 Runtime vehicle geometry batching](129-vehicle-geometry-batching.md) | All road models compile compatible siblings with exact native pixel qualification; phone mesh calls 81.9% lower, render mean 12.3% lower; 50ms p95 remains |
| [128 Editor vehicle placement](128-editor-vehicle-placement.md) | All 45 parked vehicles in a dedicated picker; shared driving, lights, durable placement/reload and deletion |
| [127 Authored blue train](127-authored-blue-train.md) | Reviewed blue v3 active in shared game/lab mesh mode: three own carriages, 24 wheels, retained v1/v3 sources and exact motion reviews |
| [127 Wide-view investigation](127-wide-view-investigation.md) | Phone mesh draws, exact-size target churn and moving-camera raster pressure; vehicle geometry batching proposed; production policy unchanged |
| [126 Driving collision neighborhoods](126-driving-collision-neighborhoods.md) | Local prop searches retain snapshot/roof/ground dependencies; cool-phone wide driving phase 71.5% lower, whole tick 5.4% lower; frame p95 still 50ms |
| [125 Traffic lookahead terrain reuse](125-traffic-lookahead-terrain-reuse.md) | Per-car flat-road reuse: 26.6% less phone traffic work, noisy 4.1% whole-tick mean saving; exact parity and live contacts retained |
| [124 Native city workload](124-city-workload-profile.md) | Traffic terrain-read duplication, wide-view driving/replication and renderer attribution; thermal-limited phone scope; no runtime change |
| [123 NPC movement profile and fauna lookup](123-npc-movement-profile.md) | Type registry removes repeated scans; 8.7% aggregate dense moving phone mean saving, mixed tails; slower box prototype reverted |
| [122 Complete vehicle port](122-complete-vehicle-port.md) | Complete: 45 own models/integrations, 49 exact retained revisions, 184 rolling wheels; batch commits/pushes and tracked-only verification |
| [121 Vehicle source families](121-vehicle-source-families.md) | Audited all 45 sets: 13 exact four-view silhouette families, pure/one-way recolors and explicit near-match/paint exceptions for batch planning |
| [120 Firetruck gameplay](120-firetruck-gameplay.md) | Own corrected v2 GLB in shared game/lab mesh mode; persistent siren/light state, driving buttons and boost |
| [119 Six-wheel garbage truck](119-six-wheel-garbage-truck.md) | Retained green truck with six independent wheels, recessed loader hinge and single warning beacon; generalized wheel/light checks; owner inspection pending |
| [118 Fire truck wheel alignment](118-fire-truck-wheel-alignment.md) | Retained v2 with fitted axles, floor openings and wheel-local UVs; actual GLB placement/intersection regression checks; owner inspection pending |
| [117 Police and fire truck models](117-police-and-fire-truck-models.md) | Retained police/stowed fire GLBs and exact 4×2/flash reviews; separate wheel rigs and ladder hinge; integration/clearance pending |
| [119 Dense ground support](119-dense-ground-support.md) | Delivered shared fine support candidates; 16–18% moving crowd phone tick improvement, wire/durable parity, ordinary native ranges overlap |
| [118 Phone physics headroom](118-phone-physics-headroom.md) | Profile complete: crowded ground/support hotspot and read-only candidate census; dense support proposal, ordinary Canvas timeline limits |
| [117 Ambulance driving controls](117-ambulance-driving-controls.md) | Own v2 model in shared game/lab mesh mode, persistent driving buttons, boost and authoritative lights/synthesized siren styles |
| [115 Collision broad phase](115-collision-broad-phase.md) | Adaptive 32px collision grid and fused blocker; dense desktop/Pixel scaling gain, ordinary native ranges overlap; 384-phone stress still near/above tick budget |
| [116 Ambulance beacons and light tags](116-ambulance-beacons-and-light-tags.md) | Retained v2 with tapered beacons, thin bars, six tagged lenses and actual GLB pulse proof; game control/integration pending |
| [115 Authored ambulance](115-authored-ambulance.md) | Retained v1 for owner inspection: ambulance-specific Blender/UV geometry, rigid wheels and exact sprite/render 4×2; engine integration pending |
| [114 Remaining authority work](114-authority-work-profile.md) | Complete desktop profile: dense collision candidate scaling, effective ground reuse and recurring record/snapshot work; narrow footprint queries recommended |
| [113 Shared AI planning](113-shared-ai-planning.md) | Shared cadence and bounded search work across all wildlife and ambient wander, with starvation prevention; desktop burst reduction validated, pre-existing GPU upload-test flake recorded |
| [112 Coherent car presentation and test override](112-coherent-car-presentation-and-test-override.md) | Fixed world projection, immediate motion heading/rest hold and opt-in all-road-vehicle blue appearance; physics unchanged |
| [111 Snapshot reuse and deer scheduling](111-server-snapshot-and-deer-scheduling.md) | Desktop first-slice implementation: immutable snapshot/dirty reuse and staggered budgeted deer goals; [performance](../topics/performance.md) |
| [110 Server headroom proposal](110-server-headroom-proposal.md) | Complete investigation: current desktop CPU/timeline and AI search census; proposed bookkeeping and separate cadences; phone unavailable |
| [109 Blue car camera registration](109-blue-car-camera-registration.md) | Authored directional lens metrics correct tall/thin model proportions; world projection and physics unchanged |
| [108 Authored blue car gameplay](108-authored-blue-car-gameplay.md) | Shared GLB rendering, native silhouette ink and cosmetic wheel roll in game/Traffic; physics unchanged |
| [107 Ground query reuse](107-ground-query-reuse.md) | Complete: shared per-pass candidate reuse, native phone controls and integration; [performance](../topics/performance.md) |
| [106 Retained vehicle model bundles](106-retained-vehicle-model-bundles.md) | Exact final GLBs, Blender/texture sources and tracked replay dependencies; fresh-checkout validation |
| [105 Red car and authoring skill](105-red-car-and-authoring-skill.md) | Source-checked compact-4 transfer, one-command Blender replay and reusable skill; ambulance remains the next new family |
| [104 Visible top windshield ink](104-visible-top-windshield-ink.md) | Widened top stroke survives native sampling in all four cameras on both colours; geometry/other paint fixed, diagnostic review open |
| [103 Dark windshield frame](103-dark-windshield-frame.md) | Continuous original-palette navy border around front glass on both compacts; glass/geometry/rig fixed, diagnostic review open |
| [102 Windshield boundary](102-windshield-boundary.md) | Connected glass aperture/frame and cabin paint guard on two variants; silhouette/wheel rig retained, diagnostic fidelity review open |
| [101 Fitted body and rigid wheels](101-fitted-body-and-rigid-wheels.md) | Closer compact side silhouette, four centered steer/roll tire+hub assemblies and actual motion proof; diagnostic, steering/fidelity remain open |
| [100 Pixel outline and silhouette](100-pixel-outline-and-silhouette.md) | Smaller compact arches, native-pixel GPU ink and explicit silhouette before/after; diagnostic revision, family fitting remains open |
| [099 Compact windows and fenders](099-compact-windows-and-fenders.md) | Continuous source-owned window panels and raised tapered arch geometry, repeated on two palette variants; diagnostic revision, fidelity remains open |
| [098 Reusable sprite authoring](098-reusable-sprite-authoring.md) | Shared source extraction, landmark cameras, visibility-tested UV projection and Blender fidelity loop; family-template fidelity remains open |
| [097 Authored car and Blender UV](097-authored-car-blender-uv.md) | Single authored compact-car draft, clean UV atlas, editable Blender source and all-angle evidence; [3D assets](../topics/3d-assets.md) |
| [096 Rotated vehicle collision benchmark](096-rotated-vehicle-collision-benchmark.md) | Diagnostic AABB/OBB comparison, deterministic oracle/index tests and matched desktop/phone timing; gameplay integration remains next |
| [095 Game fault reports](095-game-fault-reports.md) | Complete: automatic uploads, bounded outbox, visible Worker watchdog, owner inbox and tested lock handoff; [game diagnostics](../topics/game-diagnostics.md) |
| [090 Incremental simulation membership](090-incremental-simulation-membership.md) | Complete: cached demanded groups and sleep-first readiness; native phone comparison |
| [091 Static prop admission](091-static-prop-admission.md) | Complete: cache stable scenery activity/readiness, measured native game/phone controls; [performance](../topics/performance.md) |
| [092 Authority physics profile](092-authority-physics-profile.md) | Complete: native Worker phase/query/CPU attribution and next collision target; [performance](../topics/performance.md) |
| [093 Identical NPC collision probes](093-identical-collision-probes.md) | Complete: per-call stable geometry reuse and native phone comparison; [performance](../topics/performance.md) |
| [094 Reuse stable interest demand](094-interest-demand-cache.md) | Complete: ticket-value/expiry cache and native phone comparison; [performance](../topics/performance.md) |
| [089 Prediction backlog recovery](089-prediction-backlog-recovery.md) | Complete: bounded input/replay work, explicit history gaps and native stall controls |
| [088 Wildlife work budgets](088-wildlife-work-budgets.md) | Complete: wildlife sleep, bounded robin planning, predicted animation and clip-clock fences; native phone follow-up |
| [087 Player-driven cars and trains](087-player-driven-cars-and-trains.md) | Delivered: inside driving, persistent parked cars, track-bound trains and tap-to-move controls |
| [086 Tap to move and Options](086-tap-to-move-and-options.md) | Complete: straight-line touch walking, visible Options and local profile preference; validation recorded, child device trial next |
| [085 Robin search cost](085-robin-search-cost.md) | Complete: identical decision traces, approximately 42% lower desktop decision CPU, shared gameplay/readiness validation; phone A/B follow-up |
| [084 Common pets and variations](084-common-pets-and-variations.md) | Complete: ginger/black cats and golden/shepherd dogs, corrected motion, exact pending review and shared gameplay |
| [083 Farms, town pets and larger cities](083-farms-town-pets-and-larger-cities.md) | Complete: connected rural farmsteads, durable settlement pets, larger cities and final validation |
| [082 Complete provisional wildlife](082-complete-provisional-wildlife.md) | Complete: all 17 remaining drafts integrated; 22 durable provisional species |
| [081 Durable woodland deer](081-durable-woodland-deer.md) | Complete: existing doe draft, wider glades, durable small groups and grounded escape |
| [080 Durable woodland robins](080-durable-woodland-robins.md) | Complete: existing draft, durable tree-edge birds, physical flight and real tree perches |
| [079 Durable meadow rabbits](079-durable-meadow-rabbits.md) | Complete: seeded glades, physical native hops, cover escapes, durable contact and game/lab inspection |
| [078 Durable pond frogs](078-durable-pond-frogs.md) | Complete: seeded frogs, physical hops/swims, contact/croaks and durable game/lab inspection |
| [077 Duck contact and startle flight](077-duck-contact-and-startle-flight.md) | Complete: solid bodies, predicted landing bounce, ball startle and durable bounded flight |
| [076 Durable pond wildlife](076-durable-pond-wildlife.md) | Provisional mallard gameplay: varied clips, seeded pond flocks, open banks and durable individuals |
| [075 Alpha guard/tree framing](075-alpha-guard-tree-framing.md) | Complete: 23 runs; guard transfer is mixed, fixed framing improves harder tree masks, two colored tree probes; [3D assets](../topics/3d-assets.md) |
| [074 Controlled alpha/geometry](074-alpha-geometry-controlled-experiments.md) | Complete: 23 runs; crop-preserving low-alpha guard fixes tested car failures, SAM points restore trunk, foliage still unresolved; [3D assets](../topics/3d-assets.md) |
| [073 Spatial pipeline alternatives](073-spatial-pipeline-alternatives.md) | Complete first four-route trial: FLUX/Qwen, TripoSG, fitted car; tree shape-first route and car mask sensitivity; [3D assets](../topics/3d-assets.md) |
| [072 Conditioning fidelity](072-conditioning-fidelity-investigation.md) | Complete bounded trial: twelve RGB/mask cases, four matched direct meshes; lower strength preserves more design but shape/masks remain unresolved; [3D assets](../topics/3d-assets.md) |
| [071 Current sprite spatial workflow](071-current-sprite-spatial-workflow.md) | Complete offline trial: ten current assets, sixteen-stage sheets and audited artifacts; conditioning/mask/geometry failures retained; [3D assets](../topics/3d-assets.md) |
| [070 Spatial asset investigation](070-model-assisted-spatial-assets-investigation.md) | Local SDXL/MV-Adapter/U2Net/TRELLIS.2 pipeline produces volumetric oak hypotheses; controlled conditioning failures retained; registration/ground roles precede useful clipping and more shapes; [3D assets](../topics/3d-assets.md) |
| [069 Interactive authority scheduling](069-interactive-authority-scheduling.md) | Delivered shared authority clock/transport and lifecycle/streaming regressions; [embedded labs](../topics/embedded-engine-labs.md) |
| [001 Modern interiors](001-modern-interiors-plan.md) | Original parent plan; later deliveries continue in 002/003/011 and [interiors topic](../topics/patterns-and-interiors.md) |
| [002 Wall solver](002-interior-wall-solver-plan.md) | Wall checkpoint stable, 233 approved cases; retain as execution history |
| [003 Furniture](003-interior-furniture-plan.md) | Catalog/motion/depth delivered; final record reopens two reviews; consult live inbox |
| [004 World explorer](004-world-explorer-and-regional-generation-plan.md) | Milestones 1–5 implemented; [explorer guide](../world-explorer.md) |
| [005 Generator profiles](005-generator-profiles-and-shared-tile-preview-plan.md) | Slices A–E implemented; phone evidence later recorded in 012 |
| [006 Art workbench](006-art-workbench-and-city-variety-plan.md) | Delivered; city progression continues in 007 and [city topic](../topics/city-generation.md) |
| [007 Dense cities](007-dense-city-districts-and-street-life-plan.md) | Parent city sequence; approved early checkpoints, later milestones still open |
| [008 Workshop](008-tilefun-workshop-plan.md) | Delivered; [art review topic](../topics/art-review.md) and [Workshop guide](../tilefun-workshop.md) |
| [009 City places](009-city-places-and-indoor-performance.md) | v7–v10 staged for human review; indoor caching delivered |
| [010 Outdoor assets](010-outdoor-asset-catalog-and-scene-review.md) | Catalog/metadata/scene feedback delivered for review; [art review topic](../topics/art-review.md) |
| [011 Patterns and rooms](011-shared-pattern-brushes-and-room-drawing.md) | Shared drawing and saved gameplay room edits delivered; review/import/promotion remain |
| [012 Streaming and Worker](012-streaming-performance-and-local-server-worker.md) | Delivered with desktop/Android evidence; raster scheduling follow-up in [performance topic](../topics/performance.md) |
| [013 Renderer and allocation audit](013-renderer-boundary-and-allocation-audit.md) | Audit and allocation slices complete through elevation descriptors; terrain resources/handles extracted; full frame/backend interface next; [performance topic](../topics/performance.md) |
| [014 WebRTC delivery validation](014-webrtc-delivery-validation.md) | Pre-fix audit; bounded fix delivered in 015; [networking topic](../topics/multiplayer-networking.md) |
| [015 WebRTC ordered delivery](015-webrtc-ordered-delivery.md) | Reliable routing fixes audited defects; broader investigation deferred; [networking topic](../topics/multiplayer-networking.md) |
| [016 Play ideas](016-play-ideas.md) | Delivered: hold-to-speak ideas, spoken proofreading, screenshots and private Workshop management; [play ideas topic](../topics/play-ideas.md) |
| [017 Generated traffic and roof riding](017-generated-road-traffic-and-roof-riding.md) | Delivered selectable v11 traffic, approved sprite bank and roof riding; [vehicles topic](../topics/vehicles.md) |
| [018 Tick-aware NPC separation](018-tick-aware-npc-separation.md) | Sleeping-crowd exclusion and reduced-rate separation; broader unloading remains in the [entity activation topic](../topics/entity-activation.md) |
| [019 Entity streaming and persistence](019-entity-streaming-and-persistence.md) | Complete A–F: incremental records, SQLite/IndexedDB, shared tickets/readiness, lazy eviction, activity and pressure budgets; [entity activation topic](../topics/entity-activation.md) |
| [020 Shared record persistence](020-shared-record-persistence.md) | Phase A contract and deterministic fault tests complete; production adapters follow |
| [021 Incremental world records](021-incremental-world-records.md) | Delivered: shared coordinator, IndexedDB/SQLite, stable actor records and injected host composition; lazy residency follows |
| [022 Renderer backend decoupling](022-renderer-backend-decoupling.md) | Complete: all five milestones, seven delivery slices and desktop/Android evidence; [rendering architecture](../topics/rendering-architecture.md) |
| [023 Generated regional railways](023-generated-railways.md) | Proposed parent plan: town stations, paired tracks, structures, branching and high-speed service; [trains topic](../topics/trains.md) |
| [024 Interest and residency](024-interest-and-residency.md) | Delivered core shared tickets/readiness, lazy indexed hydration, acknowledged eviction and active scheduling; completion gates in 026 |
| [025 Railway Workshop previews](025-railway-workshop-previews.md) | Delivered: 32 isolated source/motion/layout previews awaiting human review; [trains topic](../topics/trains.md) |
| [026 Persistence completion](026-persistence-completion.md) | Complete: shared world containers, traffic records, pressure admission, recovery and sustained lifecycle validation |

| [027 Composable gameplay scenarios](027-composable-gameplay-scenarios.md) | Complete: shared recipes, memory-backed authority and interactive lab migrations |

| [028 Sprite metadata](028-sprite-metadata.md) | R3 prerequisite: neutral sprite descriptions and gameplay asset catalog; [renderer parent](022-renderer-backend-decoupling.md) |

| [029 Outdoor frame contract](029-outdoor-frame-contract.md) | Delivered: resource placements, explicit shadow ordering and production backend submission; editor overlays follow |

| [030 Editor overlay data](030-editor-overlay-data.md) | Delivered: pooled geometry and Canvas-free editor submission; R1 complete |

| [031 Interior frame data](031-interior-frame-data.md) | Delivered: shared room ordering, neutral actors and backend-owned room resources; 81 unchanged pixel cases |

| [032 Renderer host lifecycle](032-renderer-host-lifecycle.md) | Delivered: injected platform host, neutral gameplay context and resource lifecycle; remaining consumers follow |

| [033 Shared terrain and consumers](033-shared-terrain-and-consumers.md) | Delivered: neutral terrain placement, explorer/native composition and additive assets |

| [034 Renderer completion](034-renderer-completion.md) | Complete: dependency guards, recording backend and integrated/device validation |

| [035 Current world generation](035-current-world-generation.md) | One evolving regional generator, explicit same-seed recreation and finite archived city reviews |

| [036 First generated railway](036-first-generated-railway.md) | Horizontal two-town service, platforms, native blue train and bounded saved simulation |

| [037 Car projection experiment](037-car-projection-experiment.md) | Delivered: source artwork on an orbitable 3D proxy; [rendering topic](../topics/rendering-architecture.md) |

| [038 Car proxy orthographic checks](038-car-proxy-orthographic-checks.md) | Delivered: side/top presets, grounded tires and closed top texture seams |

| [039 Fixed-view GPU parent](039-fixed-view-gpu-parent.md) | Completed autonomous six-slice delivery; optional GPU gameplay and mesh bodies |

| [040 GPU compatibility baseline](040-gpu-compatibility-baseline.md) | Shared projection and reference validation |

| [041 GPU sprite backend](041-gpu-sprite-backend.md) | Delivered shared drawing and optional GPU host |

| [042 Optional mesh bodies](042-optional-mesh-bodies.md) | Delivered neutral instances, fallback and isolated GPU depth |

| [043 Shared mesh pose](043-shared-mesh-pose.md) | Delivered continuous cosmetic heading in shared presentation |

| [044 GPU integration/lifecycle](044-gpu-integration-lifecycle.md) | Delivered all-pass and recovery validation |

| [045 GPU measurement/decision](045-gpu-measurement-decision.md) | Complete matched renderer measurements; Canvas remains default |

| [046 GPU stutter investigation](046-gpu-stutter-investigation.md) | Complete: desktop/Pixel traces, GC/raster findings and bounded-work diagnostic |

| [047 Terrain pacing and zoom stress](047-terrain-pacing-and-zoom-stress.md) | Complete: explicit presentation debt, shared zoom workloads and desktop/Pixel evidence |

| [048 Embedded presentation host](048-embedded-presentation-host.md) | Shared game/lab camera, terrain, assets and lifecycle; Traffic migrated |

| [049 Renderer performance matrix](049-renderer-performance-matrix.md) | Complete: 80 Mac/Pixel renderer/pacing/zoom cases; four Canvas overview catch-up failures |
| [050 Outdoor Geometry presentation](050-outdoor-geometry-presentation.md) | Shared fixed-camera host and semantic overlays; [embedded labs topic](../topics/embedded-engine-labs.md) |

| [051 World geometry proof](051-world-geometry-proof.md) | First shared-engine ramp, raised deck, passage, vertical saves and diagnostic cutaways |

| [052 Overview draw and upload profile](052-overview-draw-and-upload-profile.md) | Complete: GPU dimension cache, 18 measured cases; extra Pixel repeat/long run blocked by cooldown |

| [053 Semantic tileset map](053-semantic-tileset-map.md) | Parent plan and dedicated investigation folder: thematic survey, bounded agent trials and final owner review; [semantic mapping topic](../topics/semantic-tileset-map.md) |

| [054 Character presentation host](054-character-presentation-host.md) | Shared interactive character host; immutable approval renderer preserved; [embedded labs](../topics/embedded-engine-labs.md) |
| [055 Overview frame reuse](055-overview-frame-reuse.md) | Complete: bounded overview grass pooling, indexed GPU quads and Mac/Pixel comparisons; [performance topic](../topics/performance.md) |

| [056 Furniture presentation host](056-furniture-presentation-host.md) | Shared indoor game/lab presentation; static approvals preserved, live motion reviews versioned; [embedded labs](../topics/embedded-engine-labs.md) |

| [057 Underground garage proof](057-underground-garage-proof.md) | Bounded terrain opening, descending ramp, covered floor and derived space identity; [world geometry](../topics/world-geometry.md) |

| [058 Road/rail crossing proof](058-road-rail-crossing-proof.md) | Walkable road approaches over a production train service; [world geometry](../topics/world-geometry.md) |

| [059 Grass overview LOD](059-grass-overview-lod.md) | Complete: shared grass fade/cutoff, Mac comparison and explicit optimization stopping point; [performance](../topics/performance.md) |

| [060 Fresh wildlife production](060-wildlife-fresh-production.md) | Fresh gpt-6.1-sol/high campaign; fixed-camera Blender guides and supervised animal pilots before background production; prior 027/028 preserved on backup branch |

| [061 Train grade proof](061-train-grade-proof.md) | Accepted in chat: per-carriage bridge/tunnel heights, clearance and persistence; [trains](../topics/trains.md) |

| [062 Generated road/rail crossing](062-generated-road-rail-crossing.md) | Implemented for review: three seeded regional crossings with shared road grades and persistence; [world geometry](../topics/world-geometry.md) |

| [063 Curved train routes](063-curved-train-routes.md) | Implemented for review: smooth carriage corners, four-stop town loop and winding station link; [trains](../topics/trains.md) |
| [064 Vehicle grade proof](064-vehicle-grade-proof.md) | Implemented for review: cars on bridge and garage ramps through production traffic; [world geometry](../topics/world-geometry.md) |

| [065 Rideable city trains](065-rideable-city-trains.md) | In progress: generated curved city links, shared train roof riding and saved passengers |

| [066 Train lifetime and map markers](066-train-lifetime-and-map-markers.md) | Planned, deferred: finish unattended legs at stations and replicate active services to world maps |
| [067 Shared prediction timeline](067-shared-prediction-timeline.md) | In progress: rate transitions, common moving support and time-aware NPC contact prediction |

| [068 Natural landscape preview](068-natural-landscape-preview.md) | Implemented for review: shared habitat planning, trees/ponds and seeded explorer/lab scenes; ordinary defaults unchanged |

## Earlier plans

These predate the numbered convention. Their original bodies are preserved in
[the archive](../archive/README.md); their established URLs now route current
architecture or implementation status.

- [SpriteDef split — implemented](../SPRITEDEF-SPLIT-PLAN.md)
- [Slow-field protocol deltas — implemented/evolved](../WIRE-PROTOCOL-DELTA-PLAN.md)
- [Current physics architecture](../3D-PHYSICS-DESIGN.md)
- [Current spatial indexing/tick scheduling](../SPATIAL-OPTIMIZATION.md)
- [Current client/server boundaries](../client-server-architecture.md)
- [Current trusted scripting API](../SCRIPTING-API-DESIGN.md)
- [Archived physics drift plan](../archive/physics-sim-drift-reduction-plan.md)
