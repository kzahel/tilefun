# 275 The picnic: a list gathered in any order

Status: delivered · 2026-11-28. Owner request: "She understands the mechanics.
Let's work on something more complex." The owner approved one recommendation: a
list quest, three things from around town in any order, ending in a gathering.
Owner: [quests](../topics/quests.md).

## What a town has now

One more quest in over four towns in five: **a picnic**. Somebody waits beside
a red and white blanket in a park and asks for apples, a cake and a friend.
The apples lie under a park's oak, somebody at a door has the cake, and the
friend waits at another door and walks back along once called. Any order
works. With everything back at the blanket, one press lays the picnic out. The
topic has it as the player sees it.

## Decisions

- **A step can be a list.** A new verb `gather` holds `parts`, each done its
  own way: `collect` (walked over), `take` (handed over) or `bring` (a friend
  called, who walks along until they reach the quest's `spread`). The step is
  done when every part is. Nothing else about steps changed.
- **The same bits.** `got` already recorded a step's things; a list's parts
  follow one another in it (a bit for each apple, one for the cake, one for the
  friend), so saving, replication and the pops needed no new state. A friend on
  the way is `led`, which is not saved: after a reload they wait to be called.
- **The friend uses the game's own follow.** Befriended characters already walk
  behind a player (`wanderAI.following`), so a called friend does the same, a
  little faster than a walk. Quests decide when they are lost (left more than
  320 world pixels behind) or have arrived (within 84 of the blanket), because
  far-away characters are not simulated.
- **Losing the friend is not failing.** A friend left behind walks home and has
  their `!` again; the rest of the list keeps its ticks.
- **The ending stays.** The blanket is on the ground from the offer on, bare,
  and laid with the cake, apples and plates for good once the quest is done.
  The friend stays beside it, including when the town is loaded again.
- **Villages run out of doors.** The errands use both edges of a village's
  three or four front paths, so half the sampled towns had no picnic at first.
  Whoever has no door waits at a free park plot, the farthest from the blanket.
- **The list's marks do not stack.** Each part still to do has its own picture
  on the screen edge; marks that would overlap step aside along the edge.

## Evidence

Quest tests (model, markers, generator over 54 towns, a real server playing the
picnic in two orders on two seeds with save and reload), typecheck and Biome
pass; the code-health ratchet reports only its three earlier files. The picnic
was played from the Map to its reward by keyboard in Chromium (seed 1) with no
page errors. On seed 42 the browser run got as far as the friend following
across town and the apples; the capture's straight-line walking stopped at
park furniture after that. The first browser runs found two things the headless test had
not: the friend stopped just short of the old arrival distance behind the
player, and the capture's straight walk pushed a bystander into the way.

Not verified: sound and speech, a real controller, touch, split screen, a
second player, first person and headset.

## Not built

- Nobody sits: people have no sitting pose, so the giver and the friend stand
  beside the blanket.
- The cake's keeper and the giver do not walk anywhere; only the friend moves.
- Nothing follows a road. The friend walks straight toward the player, as a
  befriended character does, and can be left behind a building.
