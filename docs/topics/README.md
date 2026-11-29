# Topics

Focused, living records of continuing concerns live here, following the same
division as mclone: topics own current truth, architecture/reference docs own
durable system shape, and [tacticals](../tactical/README.md) own bounded delivery
slices and execution history.

Read the relevant topic before changing its behavior. Update status, contracts,
evidence and next work when they change. Create a sibling topic when concerns
can evolve independently; don't grow a nearby topic into a miscellaneous log.
Small standalone changes do not need a topic.

Start new topics with a clear scope, `Topic: <filename-slug>`, an honest status
and update date. Add only useful sections: current state, decisions/invariants,
code and doc pointers, validation, gaps or next work. Link detailed implementation
evidence instead of duplicating tactical histories. When a commit series uses
`Topic:` trailers, normally reuse the topic slug.

| Topic | Scope and next direction |
| --- | --- |
| [Farming](farming.md) | Town farm discovery, garden and chicken feeding, woodlot and private baskets |
| [Day, night and weather](day-night-and-weather.md) | World clock, deterministic rain, storms, snow and hail that fall in the world for the top-down camera and first person, snow that lies on ground and trees, night tint and lanterns, the phone's forecast; lights, gameplay effects and seasons next |
| [Quests](quests.md) | Neighbours with a `!` overhead, picture-first prompts and five to eleven step-list quests in every town (a lost dog or cat, a delivery, fetches, a cat in a tree rescued with a ladder, easy park quests: a high five, things to pick up, flowers to water, a mess to clear with a tool, and a picnic gathered in any order), listed on the Map; several followers at once, a town finale and a sticker book next |
| [Gem progression](gem-progression.md) | Exploration gems, saved balances and future shop/unlock decisions |
| [Startup loading](startup-loading.md) | First-paint loading shell, actual asset counts and startup readiness/error stages |
| [Code health](code-health.md) | Module boundaries, god-file decomposition, lint/typecheck coverage and refactoring sequence |
| [Testing](testing.md) | Narrowest effective test level, browser-suite audit and staged migration to existing native coverage |
| [Development reloads](development-reloads.md) | Passive source-change notices, agent readiness marker and player-controlled save/reload |
| [Steam Deck and menus](steam-deck-and-menus.md) | Linux Electron package, shared submenus, controller input and multiplayer acceptance |
| [Touch movement](touch-movement.md) | Joystick, tap and hold modes, local Options preference and contact cancellation |
| [Pinch zoom](pinch-zoom.md) | Optional two-finger gameplay zoom, saved checkbox and joystick/button arbitration |
| [Play ideas](play-ideas.md) | Hold-to-speak gameplay suggestions, text readback, public submission and private Workshop inbox |
| [Voice agents](voice-agents.md) | Proposed companion NPC and child-directed builder sessions; live development and reload experience |
| [Gameplay scenarios](gameplay-scenarios.md) | Shared runtime recipes for interactive labs and integration tests |
| [Embedded engine labs](embedded-engine-labs.md) | Game/lab architectural alignment, shared presentation hosting and drift prevention |
| [Vehicles](vehicles.md) | Approved vehicle bank, generated traffic, roof riding and Workshop playground |
| [Boats](boats.md) | Drivable explorer motorboat, shore moorings, large lakes and water wildlife |
| [Vehicle model porting](vehicle-model-porting.md) | All 45 sprite sets, Blender model delivery, per-vehicle engine integration and next actions |
| [Original vehicles](original-vehicles.md) | Red coupe low-poly style/budget pilot, reusable authoring pipeline and gated expansion queue |
| [Vehicle riders](vehicle-riders.md) | Seated avatar/depth/fallback and automatic-occupant prerequisites for motorcycles and exposed seats |
| [Trains](trains.md) | Proposed generated town railways, paired local/express tracks, stations, forks, bridges and tunnels |
| [World geometry](world-geometry.md) | First ramp/deck/passage engine lab; direction and open terrain/indoor decisions for connected stacked spaces |
| [General 3D physics](physics-engine.md) | Rapier replacement direction, early gameplay/Chromebook decision, shared-world ownership and legacy deletion |
| [Characters](characters.md) | Shared character definitions, Workshop motion/geometry validation, and future NPC/player integration |
| [Wildlife](wildlife.md) | Completed 196-entry art roster, shared ecology and hunting, pending exact-art review |
| [Distinct animal behaviors](wildlife-behaviors.md) | 206-entry behavior audit ledger and generated progress report; land/air first, observable mechanics and game/lab verification |
| [Animal sounds](wildlife-audio.md) | Current 206-entry SFX audit, synthesized call routing, source candidates and phased coverage plan |
| [Art review](art-review.md) | Exact-source feedback, human approvals, Workshop authentication and outdoor metadata |
| [Semantic tileset map](semantic-tileset-map.md) | Whole-sheet thematic mapping, autonomous asset hypotheses and independent review for Modern Exteriors and Interiors |
| [City generation](city-generation.md) | Frozen revisions/banks, approved checkpoints and staged v7–v10 city reviews |
| [Natural landscapes](natural-landscapes.md) | Overworld forest/tree/pond preview; shared explorer/lab composition review and future landforms |
| [Terrain blending](terrain-blending.md) | Current material/alpha/bridge rules, shoreline topology lab and proposed blend-quality criteria |
| [Multiplayer networking](multiplayer-networking.md) | Replication, channel routing, last-sent baselines and remaining loss/reconnect validation |
| [Player prediction](player-prediction.md) | Reproduction-first investigation of moving NPC contact and car/train support timelines |
| [Renderer unification](renderer-unification.md) | One world renderer: the 3D scene with top-down, first-person and XR cameras; slice tracker, top-down parity checklist, device scorecard and the gate for retiring the fixed 2D view |
| [Rendering architecture](rendering-architecture.md) | Backend separation, resource ownership, frame lifetime and incremental renderer replacement |
| [3D assets](3d-assets.md) | Sprite reconstruction, physical/visual proxies, car investigation and model-assisted asset experiments |
| [Game diagnostics](game-diagnostics.md) | Automatic fault reports, local authority watchdog, bounded delivery and owner inbox |
| [Performance](performance.md) | Worker authority, traversal readiness, phone evidence and bounded terrain preparation |
| [Entity activation](entity-activation.md) | AI tick tiers, NPC/placed-entity unloading, inactive simulation costs and technical-debt backlog |
| [Patterns and interiors](patterns-and-interiors.md) | Shared semantic drawing, saved room edits, furniture and pending kit/import work |

For proposed work without an active implementation, start with
[ideas](../ideas.md). The [docs map](../README.md) routes the existing guides;
they do not need to move here merely to match the directory convention.
