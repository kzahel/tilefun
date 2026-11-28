# Day and night bird activity

2026-11-28. The first pass covers robins, farm fowl and tawny owls.
[Day, night and weather](../topics/day-night-and-weather.md) owns the clock
and schedules. [Farming](../topics/farming.md) owns the corn, gate and egg
interactions.

- The realm passes its current local hour to wildlife decisions. Robin
  roosting uses the shared planning budget and physical flight. A robin can
  startle and resume roosting afterward. The roost and dawn call state travel
  with its ordinary saved behavior.
- Fowl settle in place, including chickens from older worlds. A flock that
  has been led elsewhere rests there. Corn lures, scattered-corn feeding,
  quest following and egg timers still work after dusk.
- Tawny owls use their existing sleep clip by day. A flight already in progress
  finishes through shared physics. Night patrols can fly when no prey is
  available, and clocked worlds play the existing hoot as idle ambience.
- Robins and fowl use their existing idle poses while resting. Workshop and
  recipe worlds retain their clockless behavior.

Native tests cover real crown landings and ground fallback, the saved roost
pose, staggered dawn calls, owl flights and landings, recorded calls, corn and
eggs after dark, and the hen quest across a reload. The real-game streaming
readiness check and all TypeScript configurations pass.
