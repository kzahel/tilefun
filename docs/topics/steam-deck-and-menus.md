# Steam Deck and controller menus

Topic: steam-deck-and-menus
Status: shared controller/touch UX and reverse driving delivered; hands-on tuning next.
Updated: 2026-11-22.

## Held-item actions

[269](../tactical/269-held-item-actions.md): **X uses what is in your hand; Y uses
what is in front of you.** X (Q/B on the left keys, `.` on the right, the touch
paddle) uses the held item: hold to charge, release to throw the ball, swing the
stick (bats balls, shoos animals), chop with the axe, scatter corn or wave with
empty hands. The touch paddle names the verb. Every player carries the ball,
stick and axe in an eight-slot hotbar. The ball stays in the hotbar display
when selected and appears in the world when thrown. D-pad ←/→ steps (hold to
keep stepping) and a picker strip names the item and its verb. D-pad ↑ swaps
back to the last item. The game is never paused to choose. Chop and Scatter
prompts show the Use button. Interact still performs those actions.

## Contextual gameplay actions

[171](../tactical/171-contextual-controller-actions.md) adds **B / Q / Actions**
for nearby vehicle equipment: attach/release, ride/climb out, cargo and tip/lower.
The focused menu uses D-pad/stick and A to select, B to return; keyboard uses
arrows, Enter and Escape. Y/E remains primary interaction (board/exit/talk).
Touch has separate right-side Interact and Actions paddles, above the existing
action cluster. The left-side status sits above the movement area.

The shared menu names one equipment target, preserves authority eligibility and
disabled actions, and closes on target/seat changes, editing, locks, blur and
page hiding. Gameplay input is neutral while open; closing requires a fresh pad
press. Normal game and embedded truck/towing hosts use the same VehicleControl
and ContextActions. Physical hints derive from the same semantic bindings the
input reader consumes. Primary actions require a standard-controller path;
secondary settings/views may remain in controller-accessible menus.

**Work forks** is available from the forklift's driver seat. The primary
seat uses the equipment panel with held keyboard, controller or touch input.
Local guest seats use their own equipment button to switch between driving
and fork controls. In that mode, hold the left stick up/down or the guest's
forward/reverse keys to raise/lower. Press the equipment button again to
return to driving.


## Direction and ownership

First- and third-person controls are in **gear → Options → First/third-person
controls**, saved with the selected player profile; **Options → View** chooses
top-down, first person or third person
([third person](renderer-unification.md#third-person)). **Simple keyboard** uses the chosen side's
forward/back keys to walk and its left/right keys to turn. Hold forward and turn
to walk in a curve at full speed. Keyboard movement levels the camera, and world
clicks leave the mouse free. **Keyboard + mouse** retains strafing and click-to-capture
mouse look (Escape releases it). New profiles choose Simple; existing profiles
without a saved preset retain mouse controls. Controller sticks, vehicle
steering, headset input and local keyboard guests retain their own controls.
There is no speed setting.

**Options → 3D animals** uses a model where one is available. It defaults to on
and saves the choice on this browser for both play and the Wildlife lab.

**Options → Dynamic shadows** ([266](../tactical/266-dynamic-shadows.md)) lets
moving bodies cast the sun's shadow. It defaults to on and saves the choice on
this browser for play and the Workshop labs.

Ship the ordinary Tilefun web engine inside a Linux x64 Electron application.
The Chromium runtime, GPU renderer, committed assets and local authority Worker
are bundled; single-player does not depend on the hosted site. Online P2P uses
the existing PeerJS/WebRTC transport and room directory. This is a Devkit install,
not a Steam storefront release or Deck Verified claim.

The shared menu follows the owner's Minecraft/mclone reference: a short home/pause
screen, separate Worlds, Create, Multiplayer, Character and Options screens, and
secondary tools under More. The existing browser sidebar remains available.
Controller focus, back, directional repeat, on-screen text entry and confirmations
are shared with keyboard/touch DOM controls. No synthetic keyboard mapping is used.

`desktop/` owns the shell. `scripts/build-desktop.mjs` stages and packages it;
`scripts/steam-deck.mjs` calls machine-control's common CLI. Machine-control owns
Devkit transport, registration and launch; this repository owns the payload,
saving, UI, gameplay and acceptance. Never put concrete private device selectors
or credentials in this repository.

## Contracts

- Secure standard origin `tilefun://app/tilefun/` and Electron's stable user-data
  directory preserve IndexedDB independently of the uploaded executable directory.
  Optional `TILEFUN_USER_DATA` isolates smoke-test saves. Browser saves are separate;
  automatic transfer and Steam Cloud are not implemented.
- Renderer sandbox, context isolation and disabled Node integration stay enabled.
  The preload exposes only save/quit handshake operations. External HTTP(S) links
  open outside the game; arbitrary external content cannot load into the game window.
- Hosting, joining and normal desktop quit await authoritative persistence.
  A save failure leaves the game open. Offline play retains the local Worker.
- Standard gamepad snapshots feed semantic gameplay/menu commands. One active
  source, radial dead zone, press edges and bounded UI repeat; neutral input is
  required after blur, reconnect and context changes to prevent action leakage.
- In the main game, pressed buttons or stick input beyond the dead zone on any
  standard controller request a screen wake lock in supported browsers. It works
  in both windowed and fullscreen play. The game releases the lock after three
  minutes without controller input or as soon as the page loses focus, is hidden
  or is left. If the browser or desktop declines the request, play continues.
- A jump/confirm; B contextual actions/back; X use held item; Y interact; RT sprint; RB horn; LB build/play;
  View map; Menu pause; R3 (right stick click) or P brings up or puts away the
  [phone](day-night-and-weather.md), which takes no focus. With the phone open,
  L3 (left stick click) or N chooses its **Night** or **Morning** button, and
  D-pad Down or J chooses **Skip weather**. In editing, Y opens controller tools, left stick pans,
  right stick positions the cursor, RT places/paints and LT erases.
  The same screen cursor reaches DOM tools and map controls: A/RT selects, with
  UI holds consumed until release. Cars default to forward/reverse throttle and
  relative left/right steering. Options retains directional aim with automatic reverse.
  LT or the keyboard's reverse key (R on the left, Comma on the right) overrides it.
  D-pad Up toggles vehicle lights and D-pad Right changes siren style while driving;
  on foot D-pad ←/→ pick from the hotbar (held to repeat) and D-pad ↑ swaps to the last item.
  The keyboard uses Z/X on the left and L/K on the right.
  Named on-screen paddles and interaction prompts follow the last input source.
- Local players (226): split screen in the game.
  - **Keyboard side:** **Options → Keyboard side** saves the main player's side
    to their browser profile. Left is the default, including for existing
    profiles. The main player uses the same play keys in solo and co-op. A
    keyboard guest uses the opposite side, and changing the setting with a
    guest present swaps the two assignments. Key labels follow the physical
    keyboard layout. Arrow-key navigation in menus works with either side.

    | Action | Left | Right |
    | --- | --- | --- |
    | Move | WASD | Arrow keys |
    | Jump / horn | Space | `/` |
    | Interact | E | `'` |
    | Sprint | Left Shift | Right Shift |
    | Use held item | Q | `.` |
    | Pick item | `[` / `]` | `-` / `=` |
    | Last item | C | `\` |

  - **Layout:** select **Use shared screen** in **Multiplayer → Local multiplayer**
    for one top-down view. Players can spread out across the playable area,
    leaving a small border and room for the HUD. Wider windows give the party
    more room side to side. Walkers and drivers can move along the edge or
    back toward the group. Small moves and ordinary jumps leave the camera
    steady when both players fit comfortably. It pulls back to fit the party
    and eases in as players come together.
    **Use split screen** restores independent views. [Shared screen](../tactical/262-leashed-shared-screen.md).
    A shared-screen player who touches nothing for a minute follows the nearest
    active player like an NPC companion (`IdleFollow`), tagged
    "💤 following Player N": it walks or runs after its leader, stops nearby,
    hops or sidesteps when stuck, and hands control back on any press. Menus and
    travel do not count as idle time; a follower in a vehicle stays put.
  - **Joining:** **Multiplayer → Local multiplayer → Add Player 2 (keyboard)**
    joins a keyboard player on this device and resumes Play (leaving Build mode
    if needed). The menu explains each player's controls and also lists each
    guest's **Player N leaves** button. It offers one keyboard guest and restores
    the join button when that guest leaves. The slash key is the right side's
    jump. Use the menu to join when Player 1 is on a controller as well.
    A press on a pad that seat 0 does not use joins Player 2–4
    (`PadAssignment` by `Gamepad.index`). Seat 0 keeps the first pad it uses
    (a button or the stick), as single player does, so the Deck's own controls
    stay player 1's. A guest keeps its pad until it leaves or the pad
    disconnects, which leaves its seat.
  - **Menus:** while guests play, a menu, the map, catalogs, Options or lost
    focus pause the whole device. A guest's Menu button opens the world menu,
    and only that pad drives it until it closes. The home page has one
    "Player N leaves" button per guest, and one button that steps that
    guest's view through top-down, first person and third person
    ([249](../tactical/249-one-renderer-host.md)).
  - **Views:** layouts 1, 2 (side by side) and 2×2 for 3–4 players, zoomed to
    0.75 of the chosen zoom. Each view shows its player's badge (name and
    gems), and partners get location markers. With three players, the empty
    corner says how to join. Edit mode shows seat 0 alone. Each player's view
    can be top-down, first person or third person; in the last two a pad's
    right stick looks, and a keyboard guest's left and right keys turn.
  - **Places:** a guest's enter key (E, Quote or a pad's Y) gets in or
    out of the nearest car, calls a train or takes everyone through the nearest
    door, and its equipment key (F, Semicolon or a pad's D↓) runs the equipment
    action. Its prompts show in its own view with its own key or button, on the
    player's layout. Seat 0's on-screen controls, touch controls, taps and
    clicks stay inside seat 0's view; a click in a guest's view does nothing.
  - `KeyFocus`: the game page takes keys from the whole window (its DOM UI stops
    what it consumes); an embedded lab takes keys and pads only while focus is
    inside it and not on a form control. A real-keyboard rollover check for two
    schemes remains a device acceptance item (226 slice 5-iii).
- Public invitation links use the hosted game URL, while entering a code/link
  keeps the current installation's origin. P2P needs internet signaling and
  suitable peer connectivity; no new TURN relay is provided.
- Optional `peerServer=http(s)://host:port/path` selects self-hosted signaling.
  Deterministic browser integration uses a local broker and real WebRTC.

## Build and install

```sh
npm ci
npm run desktop:build:linux
npm run deck:doctor
npm run deck:install
npm run deck:launch
```

The resulting `dist/desktop/Tilefun-linux-x64/` contains the game, runtime,
`run.sh` and build receipt. The Linux launcher selects X11 within Gamescope and
clears Steam’s `LD_PRELOAD` overlay injection; the default injected launch hung
Chromium before renderer startup on the measured Deck. GPU acceleration and
the renderer sandbox remain enabled. TouchEvents are explicitly enabled because
Xwayland reports zero maximum contacts despite exposing a native touch device.
The shell watches Gamescope's focus/Steam policy notifications and requests native
touch passthrough only for its own process's focused app. It restores Steam's
current touch policy on focus loss and quit; no durable Steam settings change.
Ordinary Linux desktops without Gamescope keep their native input policy.
Development labs and external workshop
links remain in the browser’s More/sidebar, outside the packaged play menu.
`deck:install` registers `Devkit Game: tilefun` in Gaming Mode without launching it.
`deck:launch` is explicit. The initial payload
uses native SteamOS userspace (`runtime: null`); compatibility beyond measured
hardware remains a separate release gate. For a local platform package use
`npm run desktop:build`.

`MACHINE_CONTROL_CLI` and `TILEFUN_DECK_TARGET` override local tool/target selection.
`TILEFUN_CDP_PORT` is an opt-in loopback debug endpoint for scripted acceptance;
it is absent from the normal launch manifest.

## Acceptance and next work

The packaged baseline passed GPU startup, offline reload with external traffic
blocked, persistence through upgrades, save-failure recovery, normal quit and
real public-signaling multiplayer in both host/guest directions; see 139.

[140](../tactical/140-shared-input-ux-and-reverse.md) delivers the owner's
cursor/tool, native map touch and action-label corrections plus reverse driving.
The physical package passed scripted tool selection, reverse/braking and native
Linux multi-touch delivery through Gamescope/Xwayland/Chromium. Final typechecks,
all 2,876 unit tests, two shell policy tests, lint, production inventories/build
and streaming readiness passed. The full 714-browser run had 709 passes; its five
failures were resolved and passed in focused reruns. The final cursor/focus
scenario passed three consecutive runs. All 880 Workshop identities are retained.

[144](../tactical/144-rolling-car-steering.md) adds shared rolling car turns:
no stationary pivot, opposite steering yaw in reverse and persistent nose bearings.

The Chromebook map regression uses observed native TouchEvents to choose the
contact owner, replacing any provisional touch pointer contact on the first
`touchstart`. It no longer relies on the legacy `ontouchstart` property: hybrid
Chromebooks can emit both event streams without exposing that property, causing
one finger to become a pinch and cancel hold-to-travel. Pointer-only stacks keep
the pointer fallback. Browser regression coverage removes the property on a
desktop touch context and checks first-contact hold travel, pinch, cancellation
and subsequent travel alongside the ordinary mobile path.

The map fix and configurable car controls share the current validation record in
[154](../tactical/154-car-controls-and-contact.md): all 5,744 unit tests and 87
distinct focused browser checks pass, along with typechecks, lint, inventories,
production build and streaming readiness. Final validation on 2026-10-20 passes
all 1,477 browser cases, including the aquatic-hunter assertion that stopped the
earlier map-only run.
The [vehicle topic](vehicles.md#configurable-controls-and-automatic-reverse)
records the driving controls and contact behavior.

Continue hands-on editing, driving and map trials to tune the shared web UI.
Automated standard-gamepad snapshots and native contact injection establish the
input path, not physical button/finger feel or child usability.

[139](../tactical/139-steam-deck-package-and-controller-menus.md) owns execution and evidence.
