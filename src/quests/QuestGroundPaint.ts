import type { PositionComponent } from "../entities/Entity.js";
import {
  type QuestStepView,
  type QuestView,
  questDone,
  questGot,
  questOffered,
  questStepNow,
} from "./Quest.js";
import { nextQuestGate } from "./QuestGates.js";
import { type CollectQuestWorldOptions, inBounds, snap, terrainZ } from "./QuestWorldItems.js";

/** A delivery's painted square on the ground: where to leave the load or pick up. */
export interface WorldQuestSquare {
  readonly wx: number;
  readonly wy: number;
  readonly z: number;
  /** Half the side, in world pixels. */
  readonly half: number;
  /** The square being worked toward is solid; ones already used fade. */
  readonly alpha: number;
}

/** A gate to drive through: a chequered crossing line on the road, or a gold
 * arch over a jump. Only the next gate is solid and points the way. */
export interface WorldQuestGate {
  readonly wx: number;
  readonly wy: number;
  /** The ground under the gate. */
  readonly z: number;
  /** Unit direction of travel. */
  readonly forward: readonly [x: number, y: number];
  readonly halfWidth: number;
  readonly airborne: boolean;
  /** How high a jump crosses, for its arrow. */
  readonly minHeight: number;
  readonly next: boolean;
}

/** What quests paint on the ground and stand over roads, in world space. */
export interface WorldQuestPaint {
  readonly squares: readonly WorldQuestSquare[];
  readonly gates: readonly WorldQuestGate[];
}

type Options = Pick<CollectQuestWorldOptions, "world" | "cull" | "pixelGrid">;

/** Delivery squares and the gates of the run under way. The flags beside the
 * gates and the finish flag are things in the world (`collectWorldQuestThings`). */
export function collectWorldQuestPaint(
  quests: readonly QuestView[],
  options: Options = {},
): WorldQuestPaint {
  const squares: WorldQuestSquare[] = [];
  const gates: WorldQuestGate[] = [];
  const { world, cull, pixelGrid } = options;
  const square = ({ wx, wy }: PositionComponent, half: number, alpha: number) => {
    const z = terrainZ(world, wx, wy);
    if (!inBounds(wx, wy, z, half * 2, cull)) return;
    squares.push({ wx: snap(wx, pixelGrid), wy: snap(wy, pixelGrid), z, half, alpha });
  };
  for (const quest of quests) {
    questSquares(quest, square);
    const run = questStepNow(quest)?.gateRun;
    if (!run) continue;
    const next = nextQuestGate(run, quest.got);
    for (const [i, gate] of run.gates.entries()) {
      if (i === next && quest.gateInFlight) continue;
      const { wx, wy } = gate.at;
      const z = terrainZ(world, wx, wy);
      if (!inBounds(wx, wy, z, gate.halfWidth * 2, cull)) continue;
      gates.push({
        wx,
        wy,
        z,
        forward: gate.forward,
        halfWidth: gate.halfWidth,
        airborne: !!gate.airborne,
        minHeight: gate.minHeight ?? 0,
        next: i === next,
      });
    }
  }
  return { squares, gates };
}

/** The squares still to use and those just used (a tipped load's stays solid). */
function questSquares(
  quest: QuestView,
  square: (at: PositionComponent, half: number, alpha: number) => void,
) {
  if (questOffered(quest)) return;
  if (
    questDone(quest) &&
    (quest.steps.at(-1)?.bedUse?.action === "tip" ||
      quest.steps.some(({ passengers }) => passengers))
  )
    return;
  for (const [index, step] of quest.steps.entries()) {
    const half = step.square;
    if (!half || quest.progress <= index) continue;
    const current = quest.progress === index + 1;
    if (step.passengers) {
      if (current) pickupSquares(quest, step.passengers, half, square);
      continue;
    }
    const tipping =
      quest.progress === index + 2 && quest.steps[index + 1]?.bedUse?.action === "tip";
    square(step.at, half, tipping || current ? 0.95 : 0.6);
  }
}

function pickupSquares(
  quest: QuestView,
  stops: NonNullable<QuestStepView["passengers"]>,
  half: number,
  square: (at: PositionComponent, half: number, alpha: number) => void,
) {
  for (const [i, { stop }] of stops.entries()) if (!questGot(quest, i)) square(stop, half, 0.95);
}
