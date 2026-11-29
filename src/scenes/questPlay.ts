import { playQuestCheer } from "../audio/QuestCheerAudio.js";
import { speakQuestLine } from "../audio/QuestSpeech.js";
import { playQuestSpray } from "../audio/QuestSprayAudio.js";
import { PIXEL_SCALE } from "../config/constants.js";
import type { GameContext } from "../core/GameScene.js";
import type { PositionComponent } from "../entities/Entity.js";
import {
  QUEST_THANKS,
  type QuestView,
  questBitCount,
  questBitSpots,
  questDone,
  questGot,
  questStepNow,
} from "../quests/Quest.js";
import { questChoice } from "../quests/QuestChoices.js";
import { projectFromEye } from "../rendering/firstperson/FirstPersonCamera.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { presentedSeatBody } from "../session/SeatFocus.js";
import type { View } from "../session/View.js";
import { gap } from "../shared/gap.js";
import { isNightTime } from "../sky/Sky.js";
import { drawQuestDeliverySquares } from "../ui/QuestDeliveryArt.js";
import { drawQuestDirtLoads } from "../ui/QuestDirtLoadArt.js";
import { drawQuestGates } from "../ui/QuestGateArt.js";
import { QuestGlowPetEffects } from "../ui/QuestGlowPetArt.js";
import {
  type DrawPet,
  drawQuestBursts,
  drawQuestEdgeMarkers,
  drawQuestTracker,
  petPictureSource,
  type QuestBurst,
  TRACKER_WIDTH,
} from "../ui/QuestMarkerArt.js";
import { collectQuestMarkers, type MarkerScreen, questTrackers } from "../ui/QuestMarkers.js";
import { drawOwlRipples } from "../ui/QuestOwlArt.js";
import { drawQuestTowSteam } from "../ui/QuestTowArt.js";

const THANKS_SECONDS = 5;
const TRACKER_CANCEL_SIZE = 44;
const OFFER_REPEAT_SECONDS = 8;
/** A pop of stars where something has just been done. */
const burstSeconds = (effect: QuestBurst["effect"]) => {
  if (effect === "starlight") return 1.35;
  return effect === "spray" ? 1.15 : 0.7;
};
const WOBBLE_SECONDS = 0.6;
const RETRY_HEARING_RANGE = 192;

/** The pet's own sprite on the UI canvas. A sheet that has not loaded yet is asked
 * for and draws nothing this frame. */
function petPicture(gc: GameContext, petType: string, to: Parameters<DrawPet>[1]): void {
  const source = petPictureSource(petType);
  if (!source) return;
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
      ...source,
      alpha: 1,
    },
  ]);
}
/** Rising notes on the pickup chime: one to set off looking, two for something
 * in hand or at heel, a run for the reward. */
const CHIMES = {
  look: [0.84],
  have: [1.12, 1.5],
  done: [1, 1.26, 1.5, 2],
  /** One of several things: a note higher for each one done. */
  one: [1.12, 1.26, 1.5, 1.68, 1.89, 2],
} as const;

function chime(gc: GameContext, pitches: readonly number[]): void {
  const buffer = gc.audioManager.getBuffer("gem_pickup");
  if (!buffer) return;
  for (const [i, pitch] of pitches.entries())
    setTimeout(() => gc.audioManager.playOneShot({ buffer, volume: 0.45, pitch }), i * 120);
}

/** A short, soft bend in pitch accompanies the flower's wobble. */
function boing(gc: GameContext): void {
  const output = gc.audioManager.output;
  if (!output) return;
  const { context } = output;
  const now = context.currentTime;
  const voice = context.createOscillator();
  const envelope = context.createGain();
  voice.type = "triangle";
  voice.frequency.setValueAtTime(230, now);
  voice.frequency.exponentialRampToValueAtTime(390, now + 0.045);
  voice.frequency.exponentialRampToValueAtTime(150, now + 0.24);
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(0.065, now + 0.035);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  voice.connect(envelope).connect(output);
  voice.onended = () => {
    voice.disconnect();
    envelope.disconnect();
  };
  voice.start(now);
  voice.stop(now + 0.25);
}

/** Soft notes for quiet quests, including the final thing that ends a step. */
function quietNotes(gc: GameContext, quest: QuestView, before: number, had: number): void {
  const step = quest.steps[before - 1];
  const output = gc.audioManager.output;
  if (!step || !output) return;
  const { context } = output;
  const bits = questBitCount(step) || 1;
  const after = quest.progress > before ? (1 << bits) - 1 : (quest.got ?? 0);
  const added = after & ~had;
  if (!added) return;
  let start = context.currentTime;
  let count = 0;
  for (let i = 0; i < bits; i++) if (questGot({ got: had }, i)) count++;
  for (let i = 0; i < bits; i++) {
    if (!(added & (1 << i))) continue;
    const pitch = CHIMES.one[count++] ?? 2;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.frequency.value = 349.23 * pitch;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(0.075, start + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
    voice.connect(envelope).connect(output);
    voice.onended = () => {
      voice.disconnect();
      envelope.disconnect();
    };
    voice.start(start);
    voice.stop(start + 0.43);
    start += 0.16;
  }
}

function completionSpots(quest: QuestView, step: QuestView["steps"][number] | undefined) {
  if (!step || step.gateRun?.landing) return [];
  if (step.do === "home" && quest.followers) return quest.followers.map(({ at }) => at);
  return questBitSpots(step, quest.spread);
}

function chimePops(
  gc: GameContext,
  quest: QuestView,
  step: QuestView["steps"][number] | undefined,
  had: number,
  moved: boolean,
  count: number,
  added: number,
) {
  const next = questStepNow(quest)?.do;
  if (
    (step?.do === "collect" && (!moved || next === "give")) ||
    (step?.do === "gather" && (!moved || next === "use"))
  ) {
    const pitches = Array.from({ length: added }, (_, i) => CHIMES.one[count + i] ?? 2);
    chime(gc, pitches);
  } else if (!moved && (quest.got ?? 0) !== had) chime(gc, [CHIMES.one[count] ?? 1.5]);
}

/**
 * Play's quest presentation: sounds and a spoken line when a quest moves on, the
 * lost pet's calls, and each view's markers and tracker chip.
 */
class QuestPlay {
  private readonly glowPets = new QuestGlowPetEffects();
  private readonly progress = new Map<string, number>();
  private readonly got = new Map<string, number>();
  /** Each quest's friends walking along, to greet one who has just been called. */
  private readonly led = new Map<string, number>();
  private readonly escortWait = new Map<string, { heard: boolean; next: number }>();
  private readonly hitched = new Set<string>();
  private readonly followerCalls = new Map<string, number>();
  private readonly owlHoots = new Map<string, number>();
  private readonly misses = new Map<string, { revision: number; from: number }>();
  private readonly gateCues = new Map<string, number>();
  private bursts: {
    at: PositionComponent;
    from: number;
    effect?: QuestBurst["effect"];
    origin?: PositionComponent;
    height?: number;
  }[] = [];
  private thanks: { quest: QuestView; until: number } | undefined;
  /** The offer already read aloud on this approach. */
  private heard: string | undefined;
  private quietUntil = 0;

  update(gc: GameContext): void {
    const { quests } = gc.stateView;
    // Walking up to an offer reads its one line aloud, once per approach.
    const request = questChoice(gc.stateView.playerEntity, gc.stateView.entities, quests)?.request;
    const offered =
      request?.action === "quest-accept"
        ? quests.find(({ id }) => id === request.questId)
        : undefined;
    if (
      offered &&
      offered.id !== this.heard &&
      !gc.stateView.editorEnabled &&
      gc.time.elapsed >= this.quietUntil
    ) {
      speakQuestLine(offered.offer, offered.giverVoice);
      // Stepping in and out of reach does not repeat it straight away.
      this.quietUntil = gc.time.elapsed + OFFER_REPEAT_SECONDS;
    }
    this.heard = offered?.id;
    this.announce(gc, quests);
    if (this.thanks && gc.time.elapsed >= this.thanks.until) this.thanks = undefined;
    // A pet that is still lost, or stuck up a tree, calls as often as its voice allows.
    for (const quest of quests) {
      const waiting = questStepNow(quest)?.do === "call" || (quest.pet?.treed && !questDone(quest));
      if (waiting && quest.pet?.id !== undefined) gc.audioManager.cueAnimalCall(quest.pet.id);
      if (waiting)
        for (const follower of quest.followers ?? [])
          if (!follower.called && follower.id !== undefined)
            gc.audioManager.cueAnimalCall(follower.id);
    }
  }

  /** A chime and the new step's line for each quest that has moved on. */
  private announce(gc: GameContext, quests: readonly QuestView[]): void {
    // A new realm's quests are met without fanfare.
    if (!quests.length) {
      this.progress.clear();
      this.misses.clear();
      this.gateCues.clear();
      this.followerCalls.clear();
      this.owlHoots.clear();
      this.escortWait.clear();
      this.hitched.clear();
    }
    this.bursts = this.bursts.filter(
      ({ from, effect }) => gc.time.elapsed < from + burstSeconds(effect),
    );
    for (const quest of quests) {
      const before = this.progress.get(quest.id);
      const had = this.got.get(quest.id) ?? 0;
      const lastHoot = this.owlHoots.get(quest.id);
      if (quest.owlHoot === undefined) this.owlHoots.delete(quest.id);
      else if (quest.owlHoot !== lastHoot) {
        this.owlHoots.set(quest.id, quest.owlHoot);
        if (before !== undefined && quest.pet?.id !== undefined)
          gc.audioManager.cueAnimalCall(quest.pet.id, "call");
      }
      this.noticeCalls(gc, quest, before);
      this.noticeTow(gc, quest, before);
      this.noticeGate(gc, quest, before !== undefined);
      this.noticeEscort(gc, quest, before);
      this.progress.set(quest.id, quest.progress);
      this.got.set(quest.id, quest.got ?? 0);
      if (before === undefined) {
        this.retry(gc, quest, false);
        continue;
      }
      if (quest.progress < before) continue;
      const moved = quest.progress > before;
      if (quest.feedback?.quiet) quietNotes(gc, quest, before, had);
      else this.pop(gc, quest, before, had, moved);
      if (moved) this.stepStarted(gc, quest, before);
      this.retry(gc, quest, true);
    }
  }

  private noticeEscort(gc: GameContext, quest: QuestView, before: number | undefined): void {
    const escort = quest.escort;
    const cue = this.escortWait.get(quest.id);
    if (!escort?.waiting) {
      if (questDone(quest)) this.escortWait.delete(quest.id);
      else if (cue) cue.heard = false;
      return;
    }
    const now = gc.time.elapsed;
    if (cue?.heard || now < (cue?.next ?? 0) || before !== quest.progress) return;
    if (!this.nearSeat(gc, escort.at)) return;
    this.escortWait.set(quest.id, { heard: true, next: now + OFFER_REPEAT_SECONDS });
    speakQuestLine("Wait for me!", quest.giverVoice);
  }

  private noticeTow(gc: GameContext, quest: QuestView, before: number | undefined): void {
    const coupled = questStepNow(quest)?.delivery?.tow?.coupled;
    if (!coupled) this.hitched.delete(quest.id);
    else if (!this.hitched.has(quest.id)) {
      this.hitched.add(quest.id);
      if (before === quest.progress) chime(gc, CHIMES.have);
    }
  }

  private noticeGate(gc: GameContext, quest: QuestView, known: boolean): void {
    const cue = quest.gateCue;
    if (!cue) {
      this.gateCues.delete(quest.id);
      return;
    }
    if (cue.revision === this.gateCues.get(quest.id)) return;
    this.gateCues.set(quest.id, cue.revision);
    if (!known || !this.nearSeat(gc, cue.at)) return;
    if (cue.kind === "apex") {
      this.bursts.push({ at: cue.at, from: gc.time.elapsed, height: cue.height });
      chime(gc, CHIMES.have);
    } else {
      const line = questStepNow(quest)?.gateRun?.landing?.retryLine;
      if (line) speakQuestLine(line);
    }
  }

  private noticeCalls(gc: GameContext, quest: QuestView, before: number | undefined): void {
    const called = (quest.led ?? 0) & ~(this.led.get(quest.id) ?? 0);
    const calls = quest.followers?.filter((follower) => follower.called).length ?? 0;
    const previousCalls = this.followerCalls.get(quest.id) ?? 0;
    this.led.set(quest.id, quest.led ?? 0);
    if (quest.followers) this.followerCalls.set(quest.id, calls);
    if (before === undefined) return;
    if (calls > previousCalls && quest.progress === before)
      chime(gc, [CHIMES.one[calls - 1] ?? 1.5]);
    if (called) {
      if (!quest.feedback?.quiet) chime(gc, CHIMES.have);
      const friend = questStepNow(quest)?.parts?.find((_, i) => called & (1 << i));
      speakQuestLine("I'm coming!", friend?.voice);
    }
  }

  /** React once to each new miss, including a co-op partner's nearby pick. */
  private retry(gc: GameContext, quest: QuestView, known: boolean): void {
    const miss = quest.matchMiss;
    const match = questStepNow(quest)?.match;
    if (!miss || !match) {
      this.misses.delete(quest.id);
      return;
    }
    if (miss.revision === this.misses.get(quest.id)?.revision) return;
    this.misses.set(quest.id, {
      revision: miss.revision,
      from: known ? gc.time.elapsed : -Infinity,
    });
    const at = match.options[miss.option]?.at;
    if (!at || !known) return;
    if (this.nearSeat(gc, at)) {
      boing(gc);
      speakQuestLine(match.retry);
    }
  }

  private nearSeat(gc: GameContext, at: PositionComponent): boolean {
    const near = (p: PositionComponent | undefined) => !!p && gap(p, at) <= RETRY_HEARING_RANGE;
    return (
      near(gc.stateView.playerEntity.position) ||
      gc.session.views.some(
        ({ seat }) => seat !== 0 && near(presentedSeatBody(gc.session, seat)?.position),
      )
    );
  }

  private stepStarted(gc: GameContext, quest: QuestView, before: number): void {
    const step = questStepNow(quest);
    if (quest.kind === "firefly-pet" && step?.do === "home")
      this.glowPets.called(quest.id, gc.time.elapsed);
    const looking =
      step?.do === "take" ||
      step?.do === "call" ||
      step?.do === "collect" ||
      step?.do === "match" ||
      step?.do === "spot";
    const finishedGateRun = !step && quest.steps.at(-1)?.gateRun;
    const previous = quest.steps[before - 1];
    const finishedCollect =
      (previous?.do === "collect" && step?.do === "give") ||
      (previous?.parts && step?.do === "use");
    if (!quest.feedback?.quiet && !finishedGateRun && !finishedCollect && previous?.do !== "spot")
      chime(gc, CHIMES[step ? (looking ? "look" : "have") : "done"]);
    // A found pet has just been called; every other step says its line.
    if (step && (step.do !== "home" || quest.followers)) speakQuestLine(step.line, step.voice);
    if (!step) speakQuestLine(quest.feedback?.thanks ?? QUEST_THANKS, quest.thanksVoice);
    if (!step) this.thanks = { quest, until: gc.time.elapsed + THANKS_SECONDS };
  }

  /** A pop of stars for each thing just done: those of the step that was under
   * way, all of them once the quest has moved past it. */
  private pop(gc: GameContext, quest: QuestView, before: number, had: number, moved: boolean) {
    const step = quest.steps[before - 1];
    const things = completionSpots(quest, step);
    let count = 0;
    let added = 0;
    for (const [i, at] of things.entries()) {
      if ((had >> i) & 1) count++;
      else if (moved || questGot(quest, i)) {
        this.bursts.push({ at, from: gc.time.elapsed, effect: step?.effect });
        added++;
      }
    }
    if ((added || (moved && step?.result)) && step?.effect === "sand") {
      const buffer = gc.audioManager.getBuffer("sand_002");
      if (buffer) gc.audioManager.playOneShot({ buffer, volume: 0.5, pitch: 0.85 });
    }
    chimePops(gc, quest, step, had, moved, count, added);
    if (moved && step) this.popStepResult(gc, quest, step);
    const picked = moved && step?.match?.options.find(({ item }) => item === step.item);
    if (picked) this.bursts.push({ at: picked.at, from: gc.time.elapsed });
    // A picnic that has just been laid pops on its blanket.
    if (moved && questDone(quest) && quest.kind === "picnic" && quest.spread)
      this.bursts.push({ at: quest.spread, from: gc.time.elapsed });
    // A quest with no steps is done on the spot: the pop is beside its giver.
    if (moved && !quest.steps.length)
      this.bursts.push({
        at: { wx: quest.giver.wx, wy: quest.giver.wy - 20 },
        from: gc.time.elapsed,
      });
  }

  private popStepResult(gc: GameContext, quest: QuestView, step: QuestView["steps"][number]) {
    const from = gc.time.elapsed;
    if (step.do === "deliver") this.bursts.push({ at: step.at, from });
    if (step.do === "spot") {
      const owl = gc.stateView.entities.find(({ id }) => id === step.actorId);
      this.bursts.push({ at: step.at, from, height: (owl?.wz ?? 0) + 20 });
    }
    if (step.passengers) chime(gc, [CHIMES.one[step.passengers.length - 1] ?? 2]);
    if (step.effect === "starlight")
      this.bursts.push({ at: step.at, from, effect: step.effect, height: 28 });
    else if (step.result && !step.things && !step.gateRun?.landing)
      this.bursts.push({
        at: step.result.at ?? step.at,
        from,
        effect: step.effect,
        ...(quest.effectFrom ? { origin: quest.effectFrom } : {}),
      });
    if (step.effect === "spray" && gc.audioManager.output) playQuestSpray(gc.audioManager.output);
    if (step.gateRun) {
      chime(gc, [CHIMES.one[step.gateRun.gates.length - 1] ?? 2]);
      if (questDone(quest) && gc.audioManager.output) playQuestCheer(gc.audioManager.output);
    }
  }

  get thankedId(): string | undefined {
    return this.thanks?.quest.id;
  }

  wobbleAge(questId: string, now: number): number | undefined {
    const miss = this.misses.get(questId);
    if (!miss) return undefined;
    const age = (now - miss.from) / WOBBLE_SECONDS;
    return age < 1 ? age : undefined;
  }

  /** One view's quest overlays, drawn inside its region: edge marks toward
   * what is out of view, the effects the world does not draw yet, and the
   * tracker chip in every view. */
  draw(gc: GameContext, view: View, alpha: number): void {
    const { ctx, session, stateView } = gc;
    const quests = stateView.quests;
    if (!quests.length) return;
    const drawPet: DrawPet = (petType, to) => petPicture(gc, petType, to);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const thanked = this.thanks?.quest.id;
    // Marks in view are drawn in the world by every 3D camera; the edge marks
    // toward what is out of view are placed through the view's own camera.
    const screen = markerScreen(view);
    if (screen) {
      const body =
        view.seat === 0 ? stateView.presentedPlayerEntity : presentedSeatBody(session, view.seat);
      const viewer =
        body && body.id !== -1 && !view.sharedScreen
          ? body.position
          : { wx: view.camera.x, wy: view.camera.y };
      drawQuestEdgeMarkers(
        ctx,
        collectQuestMarkers(screen, quests, stateView.entities, viewer, alpha, thanked),
        drawPet,
      );
    }
    if (!view.drawn3d) {
      if (!stateView.editorEnabled && isNightTime(stateView.sky.now?.time))
        this.glowPets.draw(ctx, view.camera, quests, stateView.entities, gc.time.elapsed, alpha);
      drawQuestGates(ctx, view.camera, quests, gc.time.elapsed, thanked);
      drawQuestDeliverySquares(ctx, view.camera, quests);
      drawQuestTowSteam(ctx, view.camera, quests, stateView.entities, alpha, gc.time.elapsed);
      drawOwlRipples(ctx, view.camera, quests, stateView.entities, gc.time.elapsed, alpha);
      drawQuestDirtLoads(ctx, view.camera, quests, stateView.entities, alpha);
      drawQuestBursts(
        ctx,
        this.bursts.map(({ at, from, effect, origin, height }) => {
          const { sx: x, sy: y } = projectWorld(view.camera, at.wx, at.wy, height ?? 6);
          const age = (gc.time.elapsed - from) / burstSeconds(effect);
          const source = origin && projectWorld(view.camera, origin.wx, origin.wy, 32);
          return {
            x,
            y,
            age,
            effect,
            scale: PIXEL_SCALE * view.camera.zoom,
            origin: source && { x: source.sx, y: source.sy },
          };
        }),
      );
    }
    for (const { quest, center, top, cancelAt } of this.trackers(quests, view))
      drawQuestTracker(ctx, quest, drawPet, center, top, cancelAt === undefined);
    ctx.restore();
  }

  /** One layout for the canvas pictures and their adjacent DOM buttons. */
  trackers(quests: readonly QuestView[], { region }: View) {
    if (!quests.length) return [];
    const thanks = this.thanks?.quest;
    const active = questTrackers(quests);
    const pitch = TRACKER_WIDTH + TRACKER_CANCEL_SIZE + 8;
    const count = Math.max(1, Math.floor((region.width - 420) / pitch));
    const shown = active.slice(0, count - (thanks && count > 1 ? 1 : 0));
    if (thanks && shown.length < count) shown.unshift(thanks);
    const top = region.y === 0 && region.width < 480 ? 64 : 12;
    return shown.map((quest, index) => {
      const middle = region.width / 2 + (index - (shown.length - 1) / 2) * pitch;
      const narrow = region.width < pitch;
      const center = quest === thanks || narrow ? middle : middle - TRACKER_CANCEL_SIZE / 2;
      const right = center + TRACKER_WIDTH / 2;
      const cancelAt =
        quest === thanks
          ? undefined
          : narrow
            ? { x: Math.min(right, region.width) - TRACKER_CANCEL_SIZE, y: top + 60 }
            : { x: right, y: top + 8 };
      return { quest, center, top, cancelAt };
    });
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

/** Quest currently showing its post-completion celebration, if any. */
export function thankedQuestId(gc: GameContext): string | undefined {
  return plays.get(gc)?.thankedId;
}

/** Age (0..1) of a match quest's friendly retry wobble, or undefined once settled. */
export function questWobbleAge(gc: GameContext, questId: string): number | undefined {
  return plays.get(gc)?.wobbleAge(questId, gc.time.elapsed);
}

/** How a view's screen shows the world: through its eye in first or third
 * person, else through its top-down camera. A headset has no screen of its own. */
function markerScreen(view: View): MarkerScreen | RenderView | undefined {
  if (!view.drawn3d) return view.camera;
  const eye = view.presentedEye;
  if (!eye) return undefined;
  const { width, height } = view.region;
  return {
    viewportWidth: width,
    viewportHeight: height,
    project: (wx, wy, z) => projectFromEye(eye, width, height, wx, wy, z),
  };
}

/** A view's quest overlays, inside `drawViewOverlays`' region for it. */
export function drawQuestOverlays(gc: GameContext, view: View, alpha: number): void {
  playFor(gc).draw(gc, view, alpha);
}

export function questTrackerLayout(gc: GameContext, view: View) {
  return playFor(gc).trackers(gc.stateView.quests, view);
}
