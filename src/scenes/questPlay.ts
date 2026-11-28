import type { GameContext } from "../core/GameScene.js";
import { Direction } from "../entities/Entity.js";
import { type QuestStage, type QuestView, questChoice, questLines } from "../quests/Quest.js";
import { presentedSeatBody } from "../session/SeatFocus.js";
import type { View } from "../session/View.js";
import {
  type DrawPet,
  drawQuestMarkers,
  drawQuestTracker,
  PET_ASPECT,
  TRACKER_WIDTH,
} from "../ui/QuestMarkerArt.js";
import { collectQuestMarkers, collectQuestPaws, questTrackers } from "../ui/QuestMarkers.js";
import { faunaProfile } from "../wildlife/Fauna.js";

const THANKS_SECONDS = 5;
const OFFER_REPEAT_SECONDS = 8;
/** The standing animal within a fauna frame, as fractions of it: the side view
 * reads as the animal, and it stands low between wide margins. */
const PET_CROP = { x: 0.19, y: 0.4, width: 0.62, height: 0.62 * PET_ASPECT };

/** The pet's own sprite on the UI canvas. A sheet that has not loaded yet is asked
 * for and draws nothing this frame. */
function petPicture(gc: GameContext, petType: string, to: Parameters<DrawPet>[1]): void {
  const size = faunaProfile(petType)?.size;
  if (!size) return;
  gc.drawUiOverlay?.([
    {
      kind: "sprite",
      ...to,
      fill: "",
      stroke: "",
      lineWidth: 1,
      text: "",
      font: "",
      centered: false,
      sheetKey: petType,
      srcX: size * PET_CROP.x,
      srcY: size * (Direction.Right + PET_CROP.y),
      srcWidth: size * PET_CROP.width,
      srcHeight: size * PET_CROP.height,
      alpha: 1,
    },
  ]);
}
/** Rising notes on the pickup chime: one to accept a search, two for a find or a
 * present in hand, a run for the reward. */
const CHIMES: Record<Exclude<QuestStage, "offer">, readonly number[]> = {
  search: [0.84],
  return: [1.12, 1.5],
  done: [1, 1.26, 1.5, 2],
};

function chime(gc: GameContext, pitches: readonly number[]): void {
  const buffer = gc.audioManager.getBuffer("gem_pickup");
  if (!buffer) return;
  for (const [i, pitch] of pitches.entries())
    setTimeout(() => gc.audioManager.playOneShot({ buffer, volume: 0.45, pitch }), i * 120);
}

/** The one short line is also read aloud, for players who are still learning to read. */
function speak(text: string): void {
  if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined")
    return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  speechSynthesis.speak(utterance);
}

/**
 * Play's quest presentation: sounds and a spoken line when a quest moves on, the
 * lost pet's calls, and each view's markers, paw prints and tracker chip.
 */
class QuestPlay {
  private readonly stages = new Map<string, QuestStage>();
  private thanks: { quest: QuestView; until: number } | undefined;
  /** The offer already read aloud on this approach. */
  private heard: string | undefined;
  private quietUntil = 0;

  update(gc: GameContext): void {
    const { quests } = gc.stateView;
    // Walking up to an offer reads its one line aloud, once per approach.
    const prompt = questChoice(gc.stateView.playerEntity, gc.stateView.entities, quests);
    const offered = prompt?.request?.action === "quest-accept" ? prompt.status : undefined;
    if (
      offered &&
      offered !== this.heard &&
      !gc.stateView.editorEnabled &&
      gc.time.elapsed >= this.quietUntil
    ) {
      speak(offered);
      // Stepping in and out of reach does not repeat it straight away.
      this.quietUntil = gc.time.elapsed + OFFER_REPEAT_SECONDS;
    }
    this.heard = offered;
    // A new realm's quests are met without fanfare.
    if (!quests.length) this.stages.clear();
    for (const quest of quests) {
      const before = this.stages.get(quest.id);
      this.stages.set(quest.id, quest.stage);
      if (before === undefined || before === quest.stage || quest.stage === "offer") continue;
      chime(gc, CHIMES[quest.stage]);
      // A found pet has just been called; every other step says its line.
      if (quest.kind !== "lost-pet" || quest.stage !== "return")
        speak(questLines(quest)[quest.stage]);
      if (quest.stage === "done") this.thanks = { quest, until: gc.time.elapsed + THANKS_SECONDS };
    }
    if (this.thanks && gc.time.elapsed >= this.thanks.until) this.thanks = undefined;
    // A pet that is still lost barks as often as its voice allows.
    const lost = quests.find((quest) => quest.kind === "lost-pet" && quest.stage === "search");
    if (lost?.kind === "lost-pet" && lost.petId !== undefined)
      gc.audioManager.hurryAnimalCall(lost.petId);
  }

  /** One view's quest overlays, drawn inside its region: world markers in a
   * top-down view, and the tracker chip in every view. */
  draw(gc: GameContext, view: View, alpha: number): void {
    const { ctx, session, stateView } = gc;
    const quests = stateView.quests;
    // A quest finished moments ago keeps its chip, with a heart, beside those under way.
    const tracked = [...(this.thanks ? [this.thanks.quest] : []), ...questTrackers(quests)];
    if (!tracked.length && quests.every((quest) => quest.stage === "done")) return;
    const drawPet: DrawPet = (petType, to) => petPicture(gc, petType, to);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Markers are placed through the fixed camera, as player markers are.
    if (!view.drawn3d) {
      const body =
        view.seat === 0 ? stateView.presentedPlayerEntity : presentedSeatBody(session, view.seat);
      const viewer =
        body && body.id !== -1 && !view.sharedScreen
          ? body.position
          : { wx: view.camera.x, wy: view.camera.y };
      drawQuestMarkers(
        ctx,
        collectQuestMarkers(
          view.camera,
          quests,
          stateView.entities,
          viewer,
          alpha,
          this.thanks?.quest.id,
        ),
        collectQuestPaws(view.camera, quests),
        drawPet,
        gc.time.elapsed,
        view.camera.zoom,
      );
    }
    // As many chips as the view has room for between its corner buttons.
    const pitch = TRACKER_WIDTH + 8;
    const shown = tracked.slice(0, Math.max(1, Math.floor((view.region.width - 420) / pitch)));
    for (const [i, quest] of shown.entries())
      drawQuestTracker(
        ctx,
        quest,
        drawPet,
        view.region.width / 2 + (i - (shown.length - 1) / 2) * pitch,
        12,
        quest === this.thanks?.quest,
      );
    ctx.restore();
  }
}

/** One presentation per game: its memory of each quest's stage outlives a scene change. */
const plays = new WeakMap<GameContext, QuestPlay>();
function playFor(gc: GameContext): QuestPlay {
  let play = plays.get(gc);
  if (!play) {
    play = new QuestPlay();
    plays.set(gc, play);
  }
  return play;
}

/** Once per play tick: quest sounds, the spoken line and the lost pet's calls. */
export function updateQuestPlay(gc: GameContext): void {
  playFor(gc).update(gc);
}

/** A view's quest overlays, inside `drawViewOverlays`' region for it. */
export function drawQuestOverlays(gc: GameContext, view: View, alpha: number): void {
  playFor(gc).draw(gc, view, alpha);
}
