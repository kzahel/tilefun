# Touch movement and Options

Topic: touch-movement
Status: Joystick, tap and hold movement delivered; all validation passes, child device trial next.
Updated: 2026-11-16.

Options is available from the gear, hamburger and main menu. It offers Joystick
(default), Tap to move and Hold to move, remembered per local browser profile.
Missing/invalid preferences fall back to Joystick; failed persistence leaves the
chosen mode usable for the session with feedback in the dialog.
[086](../tactical/086-tap-to-move-and-options.md) records the original tap slice.

Touch controls in canvases that do not fill the window (226 slice 2):
`TouchJoystick` and `TouchButtons` lay out, hit-test and steer in CSS pixels
relative to the canvas and draw scaled into canvas pixels (`ViewRect`), so the
same controls work in a lab's 960×640 canvas shown at 100% width. Both accept a
`region` for split screen, and `viewAt` picks the view under a finger. A
full-window game canvas sized to its CSS box is unchanged. Labs now use these
controls; joystick taps still report client coordinates.

Shared Options now participates in controller focus/back navigation. The main
menu uses separate Worlds, Multiplayer and Character pages; the browser sidebar
and gear shortcut remain. [Steam Deck and menus](steam-deck-and-menus.md) owns
controller semantics and packaged acceptance.

## First-person joystick

While seat 0's view is drawn in first or third person, Joystick divides that view
at its horizontal midpoint: a finger starting on the left moves relative to the camera
on foot, and a finger starting on the right drags the camera's yaw and pitch.
Driving retains the chosen car controls.
Both work simultaneously, in either finger order and with either keyboard control
scheme. Each finger keeps its original role if it crosses the midpoint; lifting
one leaves the other active. Action-button touches retain priority, and extra
fingers cannot take over an occupied role. The split uses the view's CSS bounds,
including a scaled canvas or local split screen; guest views cannot claim it.

Look sensitivity matches mclone's default, 2.4 radians per drag across the shorter
view dimension. Right drags turn right, upward drags look up, and the existing
pitch clamp and vehicle camera follow delay apply. FPS disables gameplay pinch
zoom so two thumbs cannot start a pinch, and joystick releases do not interact
through the hidden top-down camera. The Options help describes the two sides.
Tap/hold destinations remain disabled in FPS. Top-down views and embedded labs
keep the ordinary full-view joystick unless they opt into split touch look.

Input resets, cancellation, disabling, scene detach and changing between FPS and
top-down discard movement/look contacts and require a fresh touch-down. The
shared input owner's existing menu, focus and travel resets clear both roles.

Validation: 142 focused native cases cover the joystick, button/pinch arbitration,
CSS regions, action composition and first-person movement/look. The FPS Chromium
boundary and all three existing pinch browser cases pass, as do typechecks,
focused lint, the code-health ratchet, regenerated inventories and the production
build. All 2,130 Workshop candidate identities remain unchanged. The FPS browser
case covers right-first look and simultaneous movement/look with pinch enabled;
its initial failure lifted the wrong finger in CDP, corrected before the passing
rerun. Physical phone/child usability remains a device trial.

## Tap and hold browser targeting

Browser targeting waits for the scene's rendered camera capture before projecting
touch coordinates. The slow first-tap/fullscreen regression controls the page clock
for exactly 600ms, keeping CDP scheduling delays outside the 800ms gesture limit;
wall time is fixed before pausing to prevent a past-time request race. The authority
retains its ordinary clock. Focus-loss cancellation remains exercised. The water
fixture clears ambient chickens before staging its one interaction subject, so an
unrelated nearby animal cannot claim the destination tap. Flat locomotion
fixtures also remove random initial chickens before destination taps, including
after reload in the slow-first-tap case. Staging a chicken at that case's
destination reproduces CI's null target: the normal befriend branch correctly
claims the tap. Native world
taps use `tests/helpers/worldTap.ts`, which queues CDP touch-down and touch-up
without a protocol round trip during the held contact. Touch duration remains
bounded by the ordinary 800ms recognizer; the explicit 600ms fullscreen and
rejected-gesture checks retain their own controlled clocks. Driving destination
taps share this helper (2026-10-12 CI follow-up).

## Hold contract

The owner's first child trial found that a two-year-old kept a finger down long
enough for completed-tap recognition to reject it. Hold to move starts on world
contact-down, continues toward that screen position without a tap timeout or
stall expiry, and stops when no movement contacts remain. Ordinary collision and
friction still apply. Within eight world pixels of the feet, steering is neutral;
the contact remains active so dragging farther away resumes movement.

Each sample resolves the newest held world finger using the latest copied
presentation camera and current support plane, including zoom and CSS scaling.
Camera following therefore keeps the direction moving rather than turning it
into a fixed destination. Dragging changes direction. Additional fingers replace
the direction deterministically; lifting the newest resumes the newest remaining
finger. Moving an older finger never changes priority. Contacts originating on
DOM UI or claimed canvas action buttons never enter the movement set.

Cars steer toward the finger, using the existing close-target throttle scaling.
The train half-screen hold and tap latch were removed in
[226](../tactical/226-player-views-and-local-split-screen.md) slice 2 (players
cannot occupy trains). Keyboard/gamepad movement cancels the hold;
Jump/Throw/Sprint can be used while steering on foot. A short completed tap
on a befriendable animal retains the existing interaction on release; ordinary
releases never create a destination. Mouse-down/drag/release also supports the
mode, with compatibility mouse input suppressed after touch.

Menus, editing, mode/profile/world changes, doors, boarding/exiting, respawn,
teleport, disconnect, storage/input locks, focus loss and page hiding clear held
contacts. Canceled touches clear all movement contacts. Returning requires a
fresh down; dragging an old finger cannot restart movement.

`TouchHold` supplies ordinary axes through PlayScene's existing quantization,
prediction/replay and authority submission. No physics, transport, generator or
embedded lab simulation contract changes. The optional game context input owner
keeps labs using their existing controls.

## Contextual actions

Vehicle equipment choices now open through **Actions / B / Q**, with controller
focus and explicit confirmation, rather than separate bottom-left buttons.
The primary Y/E interaction and Actions paddles sit above the right-side cluster;
status stays clear of the movement area. See [the shared control contract](steam-deck-and-menus.md#contextual-gameplay-actions).

## Driving buttons

[140](../tactical/140-shared-input-ux-and-reverse.md) replaces A/B/R circles with
named action paddles in the same shared game UI. Fast stays in a fixed position;
Jump/Throw retain their meanings, and driving offers Horn and applicable
Lights/Style actions. Hints reflect the most recently used keyboard/controller;
touch uses action names. Nearby interactions use the same Y/E prompt on web/Deck
and sit clear of the paddles. Lights use L/D-pad Up and style K/D-pad Right,
independently of Jump/Throw. Directional aiming behind the car automatically reverses at half base speed;
Manual controls default to forward/reverse and left/right steering; Options retains
directional aiming as an explicit choice.
Tap/hold destinations keep world-direction aiming with either manual preference.
The separate Reverse paddle is removed; R/LT remain compatible. See
[vehicles](vehicles.md#configurable-controls-and-automatic-reverse).
Button touches stay claimed so they do not steer the joystick, tap destination or
held world contact. Seat changes, menus and focus loss release held buttons.

World Map has its own native touch contact path: two fingers pan and zoom;
lifting one continues panning without starting a travel hold. Cancellation and
focus loss discard the gesture. This is independent of optional gameplay pinch.

## Evidence and next work

Typechecks, all 2,188 unit tests (231 files), lint (existing 118 warnings / 34
infos), regenerated inventories and the production build pass. All 761 Workshop
candidate identities remain unchanged. The 20 focused browser checks pass on
Canvas/GPU, including the four new held-walking/train checks, saved preference,
release/Options cancellation and existing tap/joystick/vehicle regressions.
Options was visually inspected at 390×844 and 844×390.

Unit coverage exercises long holds, live resolution, dragging, finger
priority/fallback, claimed/UI touches, train sides, mouse input and cancellation.
All 529 browser checks pass in the full run, including mobile editor, embedded
Canvas/GPU labs, both complete city-train journeys and all movement/vehicle tests.
[Unit log](/tmp/tilefun-hold-unit-final.log),
[focused browser log](/tmp/tilefun-hold-browser-final-focused.log),
[full browser log](/tmp/tilefun-hold-browser-full.log).

The first unit run overlapped inventory generation and hit manifest-digest
invalidation in seven Workshop checks; after generation, all unit tests pass.
The initial focused run missed the short-lived redirected tap destination on
both renderers while the unit suite ran; both unchanged checks pass in the final
focused run. New multi-touch test injection now lifts the intended contact; its
initial error and an invalid no-contact CDP cancellation were test-harness fixes.

Next: try Hold to move with the child on the actual device, especially extra
fingers, steering and train release. Automated checks do not establish child
usability or physical Safari behavior.
