import type { Entity } from "../entities/Entity.js";
import { collectWorldQuestPaint } from "../quests/QuestGroundPaint.js";
import { collectWorldQuestHeld } from "../quests/QuestHeld.js";
import { collectWorldQuestEffects } from "../quests/QuestWorldEffects.js";
import { collectWorldQuestSpreads, collectWorldQuestThings } from "../quests/QuestWorldItems.js";
import type { FirstPersonInterior } from "../rendering/firstperson/FirstPersonInterior.js";
import type { QuestSceneFrame } from "../rendering/firstperson/FirstPersonQuestScene.js";
import type { QuestTrailSource } from "../rendering/firstperson/FirstPersonQuestTrails.js";
import type { View } from "../session/View.js";
import { isNightTime } from "../sky/Sky.js";
import { collectWorldQuestMarks } from "../ui/QuestMarkers.js";
import type { Play3dSource } from "./firstPersonPlay.js";

/** How one 3D view frame collects. */
export interface QuestWorldOptions {
  /** Top-down's pixel grid scale, when bodies stand on it. */
  readonly pixelGrid: number | undefined;
  /** The ground the frame collects over, in world pixels. */
  readonly cull: { left: number; right: number; top: number; bottom: number };
  /** The viewer's own body, left out of its own first-person view. */
  readonly own: number | undefined;
  readonly interior: FirstPersonInterior | undefined;
}

/**
 * What a 3D view of play shows of quests in the world, for every camera: trails
 * on the ground outdoors, items carried, placed and spread, squares and gates,
 * effects, and the marks over people, pets and places. Building mode shows none.
 */
export function questWorldFrame(
  source: Play3dSource,
  view: View,
  entities: readonly Entity[],
  alpha: number,
  { pixelGrid, cull, own, interior }: QuestWorldOptions,
): Omit<QuestSceneFrame, "eye" | "presentationTime"> & { questTrails?: QuestTrailSource } {
  const { state, thankedQuestId: thanked, questWobbleAge: wobbleAge, questEffects: now } = source;
  if (state.editorEnabled || !state.quests?.length) return {};
  const viewer = questViewer(source, view);
  return {
    ...(interior ? {} : { questTrails: { quests: state.quests, viewer } }),
    questMarks: collectWorldQuestMarks(state.quests, entities, viewer, alpha, thanked),
    questHeld: collectWorldQuestHeld(state.quests, entities, alpha, {
      thanked,
      world: state.world,
      pixelGrid,
      excludeEntityId: own,
    }),
    questThings: collectWorldQuestThings(state.quests, {
      wobbleAge,
      world: state.world,
      cull,
      pixelGrid,
      celebrated: thanked,
    }),
    questPaint: collectWorldQuestPaint(state.quests, { world: state.world, cull, pixelGrid }),
    questSpreads: collectWorldQuestSpreads(state.quests, { world: state.world, cull, pixelGrid }),
    questEffects: collectWorldQuestEffects(state.quests, entities, alpha, {
      time: source.presentationTime,
      now,
      night: !!source.sky && isNightTime(source.sky.time),
      world: state.world,
    }),
  };
}

/** Where a view's player stands, for which way trails and marks lead; a shared
 * screen has none of its own, so its centre stands in. */
function questViewer({ observer }: Play3dSource, view: View) {
  return (
    (view.subject.kind === "seat" && observer?.position) || { wx: view.camera.x, wy: view.camera.y }
  );
}
