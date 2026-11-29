import type { Entity, PositionComponent } from "../entities/Entity.js";
import type { QuestView } from "../quests/Quest.js";
import type { Camera } from "../rendering/Camera.js";
import { gap } from "../shared/gap.js";
import type { AudioManager } from "./AudioManager.js";

const CRACKLE_KEYS = ["crackle_00", "crackle_01", "crackle_02"] as const;

/** How often (in seconds) each campfire plays a crackle pop. */
const CRACKLE_INTERVAL_MIN = 0.3;
const CRACKLE_INTERVAL_MAX = 1.2;
/** Max distance (world px) at which a campfire is audible. */
const MAX_AUDIBLE_DISTANCE = 200;
const MAX_VOLUME = 0.12;
const MAX_PAN = 0.5;

interface CampfireState {
  timer: number;
  lastVariant: number;
}

/**
 * Plays spatial crackle pops at campfires, including lit quest fire circles.
 */
export class AmbientSystem {
  private campfires = new Map<number | string, CampfireState>();

  constructor(
    private audio: AudioManager,
    private getCamera: () => Camera,
    private getPlayerEntity: () => Entity,
  ) {}

  update(dt: number, entities: readonly Entity[], quests: readonly QuestView[]): void {
    if (!this.audio.ready) return;

    const liveIds = new Set<number | string>();
    const tick = (id: number | string, at: PositionComponent) => {
      liveIds.add(id);
      this.tickFire(id, at, dt);
    };

    for (const entity of entities) if (entity.type === "campfire") tick(entity.id, entity.position);
    const listener = this.getPlayerEntity().position;
    for (const quest of quests)
      for (const [index, step] of quest.steps.entries()) {
        if (index + 1 >= quest.progress) break;
        if (
          (step.result?.item === "lit-fire-circle" ||
            step.result?.item === "lit-midnight-fire-circle") &&
          gap(listener, step.at) < MAX_AUDIBLE_DISTANCE
        )
          tick(`${quest.id}:${index}`, step.at);
      }

    for (const id of this.campfires.keys()) {
      if (!liveIds.has(id)) this.campfires.delete(id);
    }
  }

  private tickFire(id: number | string, at: PositionComponent, dt: number): void {
    let state = this.campfires.get(id);
    if (!state) {
      state = { timer: randomInterval(), lastVariant: -1 };
      this.campfires.set(id, state);
    }
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = randomInterval();
      this.playCrackle(at, state);
    }
  }

  private playCrackle(at: PositionComponent, state: CampfireState): void {
    const spatial = this.computeSpatial(at);
    if (!spatial) return;

    const idx = pickVariant(CRACKLE_KEYS.length, state.lastVariant);
    state.lastVariant = idx;

    const key = CRACKLE_KEYS[idx];
    if (!key) return;
    const buffer = this.audio.getBuffer(key);
    if (!buffer) return;

    this.audio.playOneShot({
      buffer,
      volume: spatial.volume,
      pitch: 0.6 + Math.random() * 0.5,
      pan: spatial.pan,
    });
  }

  private computeSpatial(at: PositionComponent): { volume: number; pan: number } | null {
    const player = this.getPlayerEntity();
    const dx = at.wx - player.position.wx;
    const dy = at.wy - player.position.wy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > MAX_AUDIBLE_DISTANCE) return null;

    const distFactor = 1 - dist / MAX_AUDIBLE_DISTANCE;
    const volume = MAX_VOLUME * distFactor;

    const camera = this.getCamera();
    const screen = camera.worldToScreen(at.wx, at.wy);
    const centerX = camera.viewportWidth / 2;
    const normalizedX = camera.viewportWidth > 0 ? (screen.sx - centerX) / (centerX || 1) : 0;
    const pan = Math.max(-MAX_PAN, Math.min(MAX_PAN, normalizedX * MAX_PAN));

    return { volume, pan };
  }
}

function randomInterval(): number {
  return CRACKLE_INTERVAL_MIN + Math.random() * (CRACKLE_INTERVAL_MAX - CRACKLE_INTERVAL_MIN);
}

function pickVariant(count: number, lastIdx: number): number {
  if (count <= 1) return 0;
  let idx: number;
  do {
    idx = Math.floor(Math.random() * count);
  } while (idx === lastIdx);
  return idx;
}
