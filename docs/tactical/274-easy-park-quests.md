# 274 Easy quests in the park

Status: delivered · 2026-11-28. Owner request: training quests that are really
easy for a six-year-old: collect nearby things and turn them in, "activation"
quests with a little animation that train pressing Y, helping somebody who fell
down, and quests that need a tool such as the axe ("clear the walkway from
garbage or something, maybe needs a different tool").
Owner: [quests](../topics/quests.md).

## What a town has now

Up to four more quests, each on its own plot of a park with everything in sight
of whoever asks: a **high five** (one press), **dropped things** to walk over
and hand back (apples, books or letters), **flowers to water** one press each,
and **branches to chop** with the axe or **litter to pick up** with the stick.
Every sampled town has the high five; over four in five have all four. The
topic has each one as the player sees it.

## Decisions

- **Steps gained several things.** A new verb `collect` (walked over, no
  button), and `use` may now have `things`, each done once; `got` is a bitmask
  of those done, saved with the quest. One mechanism gives picking up, watering
  and clearing.
- **A quest with no steps** is finished by accepting it: the high five needed
  no authority change.
- **Tool quests use the hotbar tools everyone already has.** The axe chops
  branches and the stick picks up litter, by the use button or the prompt. No
  new inventory item or attachment art was added.
- **Parks, not doors.** Door edges are used up by the errands, and a park is
  open ground with known furniture. Plots are a seeded grid inside each park,
  kept four tiles clear of furniture and of other quests' people.
- **Things are drawn quest state**, like the carried ladder: no entities, no
  save of their own, nothing to push or lose.
- **Not built: the fallen neighbour.** People have no lying or sitting pose.

## Evidence

Quest tests (model, markers, generator over 54 towns, a real server playing all
four on two seeds), typecheck and Biome pass. Each quest was played from the Map
to its reward in bundled Chromium with no page errors. The code-health ratchet
fails only on three files this work did not touch.

## Next

Owner and child play review. Then: a pose for a fallen neighbour, more
one-press spots, and the round-up (several followers) from the topic's list.
