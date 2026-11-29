import type * as THREE from "three";
import type { Spritesheet } from "../../assets/Spritesheet.js";
import type { WorldQuestPaint } from "../../quests/QuestGroundPaint.js";
import type { WorldQuestHeld } from "../../quests/QuestHeld.js";
import type { WorldQuestSpread, WorldQuestThing } from "../../quests/QuestWorldItems.js";
import type { WorldQuestMark } from "../../ui/QuestMarkers.js";
import type { FirstPersonEye } from "./FirstPersonCamera.js";
import { FirstPersonQuestMarkers } from "./FirstPersonQuestMarkers.js";
import { FirstPersonQuestPaint, TOP_DOWN_VIEWER } from "./FirstPersonQuestPaint.js";
import { FirstPersonQuestWorld } from "./FirstPersonQuestWorld.js";

/** What a 3D view frame shows of quests in the world (trails apart: they are
 * ground geometry kept with the chunks). */
export interface QuestSceneFrame {
  readonly eye: FirstPersonEye;
  readonly presentationTime?: number | undefined;
  readonly questHeld?: readonly WorldQuestHeld[] | undefined;
  readonly questThings?: readonly WorldQuestThing[] | undefined;
  readonly questSpreads?: readonly WorldQuestSpread[] | undefined;
  /** Delivery squares, crossing lines and jump arches. */
  readonly questPaint?: WorldQuestPaint | undefined;
  /** The `!`, `?`, hearts and offer bubbles over people, pets and places. */
  readonly questMarks?: readonly WorldQuestMark[] | undefined;
}

/**
 * Every quest presentation in a 3D view's world, for every camera: items carried,
 * placed and spread, squares and gates painted and raised (lit by the scene)
 * and the marks over people, pets and places
 * (self-lit, drawn after the scene's night tint). The screen overlay keeps only
 * what belongs to the screen: edge marks and the tracker chip.
 */
export class FirstPersonQuestScene {
  private readonly world: FirstPersonQuestWorld;
  private readonly marks: FirstPersonQuestMarkers;
  private readonly paint: FirstPersonQuestPaint;

  constructor(
    worldRoot: THREE.Object3D,
    shade: <T extends THREE.Material>(material: T) => T,
    sheets: ReadonlyMap<string, Spritesheet>,
  ) {
    this.world = new FirstPersonQuestWorld(worldRoot, shade);
    this.marks = new FirstPersonQuestMarkers(sheets);
    this.paint = new FirstPersonQuestPaint(worldRoot, shade);
  }

  /** Before the scene draws. `right` is the cards' horizontal axis; `viewHeight`
   * is the view's in pixels (none for a headset). */
  update(
    frame: QuestSceneFrame,
    right: { readonly x: number; readonly y: number },
    topDown: { readonly scale: number } | undefined,
    viewHeight: number | undefined,
  ): void {
    const time = frame.presentationTime ?? 0;
    this.world.update(
      frame.questThings,
      frame.questSpreads,
      right,
      time,
      !!topDown,
      frame.questHeld,
    );
    const { eye } = frame;
    this.paint.update(frame.questPaint, time, topDown ? TOP_DOWN_VIEWER : eye);
    this.marks.update(
      frame.questMarks,
      right,
      time,
      topDown ? { topDownScale: topDown.scale } : { eye, height: viewHeight },
    );
  }

  /** After the scene and its atmosphere, against the scene's depth. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    this.marks.draw(renderer, camera);
  }

  dispose(): void {
    this.world.dispose();
    this.marks.dispose();
    this.paint.dispose();
  }
}
