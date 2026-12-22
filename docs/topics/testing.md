# Testing

## Local validation

The mail-round test checks raised flags at their mailbox coordinates. Scene
culling keeps nearby fixtures in range, so a view centered on one mailbox can
also include flags from neighboring stops. Split-screen menu tests release
mocked controller taps after one input frame to keep slow frames from turning a
tap into a held direction.

The tree-house view test supplies a source sheet and checks that all three
camera representations contain geometry before it checks which one is visible.
The held-body test places the dogs using the fitted collider width so the nudge
still produces contact. The two collector digests account for the fox's fitted
shadow width and Y anchor, the only changes in the serialized scenes.
The midnight renderer fixture includes the replica's quest list, and the
natural-hunter test selects the generated animal by its procedural identity so
an owl staged for a quest cannot take its place. The reload notification test
injects Vite watcher events and checks the real SSE stream. This keeps the test
independent of filesystem event delivery on local and hosted runners.
Night quest sweeps check up to 78 towns per seed. They share generated plans
and read-only chunk queries across quest cases. The regional sweeps for
night quests, salvage, fire stations, rail links, mail and nurseries have a
90-second per-case limit for slower CI runners. The coverage still includes
every sampled town and every plan digest.

The crane registration and pose checks expect the active rig's 272-pixel image
radius. The chicken pen case checks its flat seed and staged rooster, hen, chick
and egg. `DeviceSession` applies shared-screen idle steering. A separate function
selects the nearest leader to keep the steering code within the code-health limits.

The construction, farming, shared-screen and shadow changes refresh the measured
code-health caps for their affected files under the existing 600-line and
25-complexity thresholds. Vehicle checks cover the working crane and forklift
rigs alongside the frozen v1 mesh and sprite receipts. The frameless collector
digest records the bus's solved orientation, and the HUD draws the held-item
icon through game composition. The seed-2026 gazelle arrival follows its
current generated herd at (920, 1636), with fresh Workshop identities for all
four landscape profiles. The mobile placement test counts the editor roster
and waits for the authority to confirm dismount before measuring parked drift.

[253](../tactical/253-retire-fixed-world-renderer.md) retires fixed GPU world
passes and moves ordinary software-WebGL tests to unified drawing. The existing
smoke pixel check now waits for an actual 3D world frame. Fixed-pass probes are
removed with their renderer; gameplay checks observe the unified presented-sprite
hook, shared page resources and actual view diagnostics. The immutable review
raster and its exact pixel checks stay. 253 owns the current qualification record.

The 2026-11-16 seven-failure browser repair updates stale gorilla, seahorse and
shark inspection coordinates to existing natural homes, and makes two controller
cases navigate to Host P2P after the local split-screen controls. The kangaroo
browser check had treated physical lift from a hopping back as an automatic
bounce. `SharedPhysics.test.ts` now checks its initial landing and every contact/
airborne tick against support velocity and previous vertical velocity, while the
browser keeps the actual hop, alarm, recovery and reload assertions. The existing
40px/s bound remains for stationary backs. Focused validation: all 31 browser
cases in the five affected files, 10 selected wildlife cases and all 14 shared
physics cases pass; typechecks, generated inventories and the build pass under
the pinned Node 24. Two earlier formatting errors in the capture runner and
vehicle geometry spec are also corrected for the CI gate.

The code-health baseline is refreshed for the already committed renderer
unification, terrain/lake composition and local multiplayer changes being pushed
with this repair. Its 600-line/25-complexity thresholds stay fixed and future
growth remains gated; this accepts the current implementation rather than
mixing a broad renderer refactor into test repair. New split candidates include
`FirstPersonView.ts` (901 lines), `FirstPersonProps.ts` (630) and
`RendererParityProbe.ts` (621); the terrain blend study's complexity is 75.
Knip also recognizes the optional film runner's external `ffmpeg` binary,
alongside `wsl`; neither is an npm package dependency.

The full run also exposed a train-lab race after paused reload: the recall prompt
is visible while resume/teleport commands still lock interaction. Its keyboard
check now waits for the prompt to become enabled before pressing E.
An apartment check similarly held Up long enough under load to leave the exit's
interaction radius; it now walks back until Return to street is visible before
using that action. The train passes four parallel repeats and the apartment/shop
pair passes two repeats each. The first full rerun passed the original seven
cases and finished with 556 passed, two retry flakes (garden and second pad),
and these two additional failures, now repaired.

The first hosted push passed check, raster and both smoke shards, but native
tests found four more stale natural homes (sheep, impala, capybara and
frilled-neck lizard). Their inspection coordinates now point at current owners.
The complete fauna serialization snapshot is refreshed for the six changed
fauna destinations, retaining all art/gait data. The pond-arrival test now asserts
dry grass or sand through `TerrainId`, replacing an obsolete literal `1` that
currently means shallow water; shore subgrid/blend assertions remain.
All 929 cases across the thirteen affected fauna, residency, profile and recipe
files pass locally, as do focused lint, the regenerated inventory and build.

Match validation to the affected behavior and dependencies. Small code changes
should run focused tests and relevant lint/typechecks. Documentation-only edits
need diff review and `git diff --check`, without runtime tests. Report which
checks ran and any material limits in their coverage.

Use `npx vitest run <test-file>` for selected native tests and
`npx biome check <changed-files>` for supported source files. Run
`npm run typecheck` when TypeScript contracts are affected; it also typechecks
tests, specs, captures, TS scripts and configs (`tsconfig.tools.json`). Browser
specs reach the client through `canvas.__game`, typed as `GameTestHooks`
(`src/client/GameTestHooks.ts`); add members there rather than reading private
fields. For a browser-dependent
contract, select the relevant Playwright file and, where useful, `--grep` cases;
build first only when production output is required. Rendering or integration
changes do not automatically require the full browser suite.

`npm run test:render-aspect` uses an isolated Vite session and bundled Chromium
to measure sphere silhouettes on the game renderer. The fixture loads the
wrecking ball and generates a skinned character and authored car as spheres.
It checks dimensions, centering and which draw path ran in landscape and
portrait. Perspective expects all three spheres to be round. In top-down,
the ball has its roundness correction and the two unadjusted reference shapes
have the camera's expected vertical stretch. The car and ball also exercise
the native-pixel image path. `-- --software` selects SwiftShader, which runs
once in CI's browser smoke job. The full local suite includes the hardware run.

Reserve `npm test`, repository-wide `npm run check`, and the full Playwright suite
for broad changes, evidence of wider impact, explicit requests or before a push
that touches shared behavior. Broaden validation when focused checks expose
unresolved concerns; do not repeat passing checks without a relevant change or
unresolved concern.

`npm run test:all` is the wide local gate ([233](../tactical/233-fast-ci-and-local-full-suite.md)):
lint and code health, typechecks, native and Node integration, HTTP integration,
the build and the full hardware-GPU browser suite. Playwright runs four workers
with `fullyParallel`, the CI deadlines (60 s per test, 15 s per assertion) and
one retry, so load flakes are reported as flaky. On the M4 Pro the browser suite
takes about 15 min (556 cases) and vitest about 1.5 min. Eight workers
overloaded the machine; measure before raising the count. CI runs only a small
browser smoke, so run the affected browser files locally, or `test:all` before
pushing broad changes.

Hosted CI renders with software WebGL (SwiftShader). Since
[232](../tactical/232-webgl2-only-renderer.md) every spec runs the WebGL2
renderer; there is no Canvas renderer (only the native raster behind fingerprinted
review images, which their own specs cover). Playwright assertion waits are
15 s under CI. `npm run test:e2e:software-webgl -- <files>`
(`playwright.software-webgl.config.ts`) reproduces the hosted lane locally: the
bundled Chromium with `--use-angle=swiftshader --enable-unsafe-swiftshader
--disable-gpu`, CI test/assertion deadlines and a JSON report in
`test-results/software-webgl.json` (Playwright clears `test-results/` on the next
run; copy the numbers to the owning doc first). Build first; it serves `dist`.
Per-test deadline overrides scale from `test.info().timeout` rather than reading
`CI`, so this lane gets the hosted values. Check software-WebGL timing there
before changing CI deadlines or shards.
The [2026-11-17 renderer investigation](renderer-unification.md#software-webgl-investigation-2026-11-17)
compares fixed and unified drawing in this lane with explicit URL choices and
active-renderer assertions; its local smoke evidence does not qualify the full
suite or hosted Linux for fixed-renderer retirement.

Native tests share a 20 s deadline (`vitest.config.ts`) that only catches hangs:
many open production Realms and run 1–5 s under parallel load, 2–4× longer on
hosted runners. Don't depend on wall time in assertions; inject clocks (the
predictor's replay budget reads its injected clock) instead of raising deadlines.
Per-test overrides may only raise this deadline: the 2026-11-07 predator recipe
suite dropped its stale local 5 s override (aquatic cases take about 2 s alone
and timed out under full-suite load) and keeps its 30 s CI allowance.

## CI and deployment

[233](../tactical/233-fast-ci-and-local-full-suite.md) owns the current gate
(2026-11-09; [186](../tactical/186-ci-reliability-and-deployment-gate.md) holds
the earlier repair). Pushes and PRs run four parallel jobs, and deploy needs all
four:
- `check`: lint, code health, audits, typechecks, Node/Worker/HTTP integration
  and the build;
- `unit`: `vitest --shard=i/4` on four runners;
- `raster`: verification of registered art rasters;
- `smoke`: two browser shards running `smoke.spec.ts`, `worker-server.spec.ts`
  and `pwa.spec.ts` (launch and pixels, keyboard input, Worker lifecycle and
  saves, launcher assets). One worker on SwiftShader takes 6.2 min for all
  12 cases; the two shards split them per test.

On a main push, smoke shard 1 uploads its tested `dist` as the Pages artifact,
and deploy publishes it after every gate passes, with no second checkout or
build.

There is no scheduled or sharded full browser run. The remaining browser
contracts run locally through `npm run test:all`:
- controller, mobile editing and touch;
- multiplayer and vehicles;
- labs, review and unified GPU presentation.

Hosted validation takes about 6 min, and deploy about 2.6 min more (2026-11-09).
`workflow_dispatch` reruns the push gate without deploying. Each job spends
about 90 s checking out the 2 GB tree (mostly `art-source/wildlife-v2`
projection JSON), which unit tests partly read. Keep CI changes to stable,
browser-dependent boundaries; add coverage below the browser instead.

Code-health ratchet: the 2026-11-09 baseline accepts growth from reviewed
226/232-era work. The fixed `GpuRasterSurface.ts` was removed by 253. Remaining split
candidates include `PhysicsScene.ts` (over 1,000 lines) and `ParticleSystem.ts`.

The 2026-10-24 wildlife delivery follow-up patches Electron to 44.9.1 and
transitive body-parser to 1.20.9 after the existing dependency audit gate fails.
Worker Miniflare pins vulnerable Undici 7.29.1; a scoped `miniflare.undici`
override selects patched 7.30.1 until upstream updates that pin. Both audits
return zero vulnerabilities. Exact pre-upgrade package files remain registered
in the historical replay catalog; 48 replay/mesh checks and eleven Worker tests
plus its dry-run build pass. See [187](../tactical/187-shared-wildlife-finishing.md)
for delivery evidence. Keep the high-severity gate enabled.

The 2026-12-22 audit repair updates Vite, ws, cross-spawn, minimatch, glob, semver
and `@electron/asar` together. Worker Miniflare also pins a vulnerable ws, so the
scoped override selects 8.23.2. plist is fixed only from 5.0.1, which has no default
export, while `@electron/packager`, `osx-sign` and `universal` still import one; a
root override routes them through `scripts/plist-default-export` over patched
plist. knip cannot follow the override or the adapter's own manifest, so it ignores
`plist` and `plist-patched` by name. Remove the adapter and both exemptions once
those tools accept plist 5. Check overrides with `npm ls plist`: a `file:` override
written directly resolves relative to each dependent, leaving broken links that the
audit does not report.

Dependabot also opens PRs against `art-source/vehicle-bake/**/inputs` and
`replay-inputs` lockfiles. Those are hash-pinned replay evidence, outside the CI
audit and never installed by builds; do not merge such PRs.

The 2026-11-04 Dependabot consolidation in [PR 14](https://github.com/kzahel/tilefun/pull/14)
includes the root dependency group, Node 26 type definitions, Worker tooling and
pinned Actions updates from PRs 5, 7 and 10. Electron retains its own required
Node 24 types in the lockfile. Biome 2.6 adds Markdown support; Markdown stays
outside the existing check scope so frozen review/source records are not
reformatted. Seven benchmark JSON records receive formatting-only repairs.
The constructible Web Audio mock has a scoped React-rule exception, and the
furniture suite registers synchronously. Controller browser cases await game
readiness before menu assertions. The F3 pixel check uses seeded flat terrain
and the opaque actor-edge color, excluding terrain/UI blues from the layer
comparison, retaining the successful polled frame for each baseline. The gem HUD
viewport check exits touch-triggered native fullscreen before resizing. Keep
every existing assertion and the high-severity audit gates.
Local lint, all three typechecks, build, 71 focused native cases, eleven Worker
cases, the Worker dry-run and all eleven affected browser cases pass. Root audit
reports five moderate findings in
the Electron packaging chain and no high/critical findings; Worker audit is clean.
Hosted smoke completed twenty cases without assertion failures before exhausting
its ten-minute suite budget. The CI-only smoke budget is now twenty minutes;
individual test/assertion deadlines, serial execution and failure limits stay
unchanged. All 29 smoke cases pass locally with CI settings in 3.2 minutes.
The first hosted native run passed 6,900 cases and exposed three stale fixture
expectations. The spectator persistence test now selects spectator feature IDs
so two picnic gems do not enter its exact 48/47-person counts. Dense forest
fixtures assert rejection of oversized aggregate queries, then retain their
robin-density and seed-sharing checks through bounded per-chunk queries. No
generator output, runtime caps or gameplay behavior changes. The next hosted
smoke run passed 25 cases, including the repaired overlay/fullscreen cases, then
observed only two render frames during the 350 ms artificial Worker stall. That
existing isolation check now uses a two-second CI-only stall while retaining
the four-frame, authority-recovery and channel-cap assertions. This establishes
thread independence without treating software-GPU speed as a frame-rate target.
The final browser smoke run passes all 29 cases (10.0 minutes hosted), with
raster verification green. Its native run passes 6,897 cases but times out five
aquatic recipe reloads at the default five seconds and the complete art-bank
integrity audit at thirty seconds (53.5 seconds observed). These two existing
test owners now use CI-only allowances of thirty seconds per recipe and two
minutes for the full hash audit; local/global deadlines, the 1,800-step bound,
all saved-pose/population comparisons and every immutable-input hash stay intact.
Hosted CI on the consolidated PR remains the merge gate.

Only push validation on main deploys. New revisions cancel superseded runs for
the same event/ref. Run full browser validation locally with `npm run test:all`,
or `npm run build && npx playwright test`.

The old run spent 16.2 minutes in `src/wildlife/Fauna.test.ts` alone; its per-species
production Realm samples and habitat generation are the next native performance
target. Keep semantic coverage while measuring fixture reuse or distribution;
do not add more browser shards to address a native test bottleneck.

Vitest parallelizes and shards native tests by file, so long per-species matrices
are split into sibling `Name.partN.test.ts` files. Each part calls a suite module in
`tests-support/*.suite.ts` with its `import.meta.url`; `testPart` takes a
deterministic round-robin slice sized by the number of sibling part files, so every
case runs exactly once and a numbering gap fails collection. Non-matrix tests stay
in `Name.test.ts`. Fauna, Mallard residency, natural/aquatic hunters, predator
placement/recipes, original vehicles and the realm browser were split this way;
under full local load no native file now exceeds about 21 s (previously 110 s).
Add a part file, not a larger per-file timeout, when a matrix grows past that.

## Coverage and test scope

[169](../tactical/169-wheel-lift-towing.md) adds one distinct Worker/browser towing
boundary for shared controls, save/reload, coupled depth and backend/failed-model
fallback. Native tests own axle/contact qualification across 26 models, actor
ownership, blocked pair movement, chunk arrival order, prediction parity and
nullable uint32 links. The normal game capture also exercises editor entries,
actual GameServer requests, driving, reopening a world and phone release.

Topic: testing

[176](../tactical/176-familiar-animal-voices.md) adds two browser boundaries:
real recording decode/render, keyboard audition and shared lab action playback;
ordinary Worker placement/playback and menu/focus silence. Species/coat coverage,
source/export hashes, voice selection, cooldowns, spatial gain, late-load cleanup
and combined voice limits are covered natively. The current browser collection is
836 cases after [184](../tactical/184-ground-rendering-and-moving-racetrack.md),
with no per-species audio browser matrix or extra CI shards.

Status: browser-suite migration implemented and locally validated, 2026-10-20.

Choose test scope from the failure being prevented. Check existing assertions
before adding a test, including tests with different names or hosts. Prefer Node
unit tests or production simulation/integration tests. An existing browser test
is not a reason to create another one at that level or copy its variant matrix.
Headless Chromium still counts as a browser.

Use [ScenarioSession](gameplay-scenarios.md#headless-integration-usage) for portable
Realm behavior, input/replication codecs and memory-record reloads. Use GameServer
fixtures for world/profile/realm transitions and Node HTTP/WS integration for
server endpoints. These exercise production logic without requiring a page.
Memory persistence does not prove IndexedDB, and manually stepped simulation
does not prove real Worker/event-loop scheduling.

Browser tests should name their browser-dependent contract: actual pixels or GPU
resources, image decoding, DOM layout/focus/input routing, native Worker/RTC/audio
integration, browser persistence or page lifecycle. Keep exhaustive content and
rule variants below the browser where possible, retaining distinct browser
boundaries and required asset-load coverage. Screenshot artifacts without an
expectation are captures, not image regression tests.

Exact paused-scene samples await the host's `authority.clock.running === false`
acknowledgement. Saved-pose comparisons also await reload completion. Fence the
Worker around GPU pixel readbacks so slow screenshots retain the sampled pose;
compare distinct native animation columns and actual changed pixels.

[Audit 157](../tactical/157-browser-test-audit.md) accounts for all 1,724 registered
Playwright cases across 131 files and 403 templates at its source snapshot. It
identifies 162 fully portable cases, 1,105 mixed cases requiring a split, 451 browser
cases and six capture-only cases. These are audit dispositions, not approved
deletion counts; the ledger records partial overlap and outstanding parity work.
The Node baseline is 6,066 cases plus 11 separate Worker-package cases.

[Migration 158](../tactical/158-browser-test-migration.md) owns execution, current
counts and validation. The audit remains a frozen baseline. Reconcile assertions
in existing native owners, close genuine gaps and retain browser boundaries.
Avoid adding redundant native tests merely to replace a removed browser count.

Migration 158 resolves all 403 baseline templates. The default browser lane now
contains 808 cases (53.1% fewer); exhaustive semantic coverage uses existing native
owners with only demonstrated parity gaps added. The other lanes contain one
browser-free comparator, three real HTTP/WS integration cases, and six opt-in
captures. Full CI uses eight browser shards and verifies registered art rasters
once in a separate job. The deployment gate above selects a bounded browser
subset; keep the native/browser boundaries when extending coverage.

Wildlife [159](../tactical/159-foraging-and-lookouts.md) adds seven focused
browser cases, bringing the current browser lane to 815. Six check three new
behavior/animation boundaries in Canvas and GPU: native hopping/feeding,
height-aware tree-perch returns, and upright lookout/alarm presentation with
Worker save/reload. The seventh checks the canonical progress filter and demo
links. Fifteen production authority cases own the food, ownership, interruption,
residency and group-duty semantics below the browser. The 403-template audit
baseline stays unchanged; the migration inventory records the current collection.

[164](../tactical/164-playable-truck-bed.md) adds one focused Worker/GPU/host
lifecycle boundary for the opt-in bed occupant. Bed shapes, yaw, collision,
support, prediction and persistence are qualified in native tests; no per-car
browser matrix or extra CI shards are introduced. The inventory helper now
invokes the installed Playwright CLI with the current Node executable so the
same collection verification works on Windows without an `npx` shell shim.

[167](../tactical/167-tipping-dump-bed.md) extends the existing bed boundary with
articulation, mid-tip reload, disabled/failed meshes and discharge; it adds no
browser cases or CI shards. Native tests own diagonal chunk-seam bounds, inclined
contacts, loose actor identities, drive lock and both spatial indexes. The native
predator recipe save check now compares complete return-queue records by persistent
actor ID, preserving exact field coverage across record enumeration orders.

[233](../tactical/233-fast-ci-and-local-full-suite.md) moves the animal browser's
per-species checks below the browser:
- `AnimalBrowserPreviews.test.ts` checks every sheet's travel clip in all four
  facings, plus each watched species' action/display clip;
- `AnimalScenes.partN.test.ts` runs every species' Watch AI scene in
  `ScenarioSession`, with the `thicket` profile the browser opens.

`tests/animal-browser.spec.ts` keeps eight browser cases: search and layout, one
preview drawing test, and Watch AI for representative walker, hopper,
water-animal and hunter scenes.
Ball-throw tests must send unit directions; authority drops other throws
(`RealmCommands.isValidThrow`).
