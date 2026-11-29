import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { SpriteItem } from "../SceneItem.js";
import type { WildlifeMeshDefinition } from "../WildlifeMeshCatalog.js";

interface Instance {
  readonly pivot: THREE.Group;
  readonly carrier: THREE.Group;
  readonly mixer: THREE.AnimationMixer;
  readonly skeletons: Set<THREE.Skeleton>;
}

interface ClipSample {
  readonly clip: THREE.AnimationClip;
  readonly start: number;
  readonly count: number;
  readonly frameDuration: number;
  readonly loop: boolean;
}

const HEADING = [0, Math.PI, Math.PI / 2, -Math.PI / 2] as const;

/** Gameplay playback scales each action to its sprite clip's duration. */
function sameMotion(first: THREE.AnimationClip, second: THREE.AnimationClip): boolean {
  if (first === second) return true;
  if (first.tracks.length !== second.tracks.length) return false;
  const byName = new Map(second.tracks.map((track) => [track.name, track]));
  return first.tracks.every((track) => {
    const other = byName.get(track.name);
    return (
      !!other &&
      track.getInterpolation() === other.getInterpolation() &&
      track.times.length === other.times.length &&
      track.values.length === other.values.length &&
      track.values.every((value, i) => value === other.values[i]) &&
      track.times.every((time, i) => {
        const otherTime = other.times[i];
        return (
          otherTime !== undefined &&
          Math.abs(time / first.duration - otherTime / second.duration) < 1e-6
        );
      })
    );
  });
}

function spritePhase(sample: ClipSample, item: SpriteItem): number {
  const pose = item.characterPose ?? item.wildlifePose;
  if (sample.count === 1 && sample.loop)
    return ((pose?.idleTime ?? 0) % sample.clip.duration) / sample.clip.duration;
  const elapsed = pose?.elapsedMs;
  if (elapsed !== undefined) {
    const duration = sample.frameDuration * sample.count;
    return sample.loop ? (elapsed % duration) / duration : Math.min(1, elapsed / duration);
  }
  const frame = Math.max(0, item.frameCol - sample.start);
  if (!sample.loop && frame >= sample.count - 1) return 1;
  return Math.min(1, (frame + (pose?.frameTimeMs ?? 0) / sample.frameDuration) / sample.count);
}

/** Pose the same source GLB independently for each visible animal. Copies share
 * mesh buffers and paint, and only the skeleton and animation player vary. */
export class SkinnedWildlifeBatch {
  private readonly group = new THREE.Group();
  private readonly instances: Instance[] = [];
  private readonly samples: ClipSample[];
  private count = 0;

  constructor(
    root: THREE.Group,
    private readonly source: THREE.Group,
    animations: readonly THREE.AnimationClip[],
    private readonly definition: WildlifeMeshDefinition,
    private readonly scale: number,
    /** Marks each copy's meshes as casters of dynamic shadows (266). */
    private readonly cast: (mesh: THREE.Object3D) => void = () => {},
  ) {
    const bank = new Map(animations.map((animation) => [animation.name, animation]));
    const bound: THREE.AnimationClip[] = [];
    this.samples = (definition.animation?.clips ?? []).map(
      ({ name, start, count, frameDuration, loop }) => {
        const clip = bank.get(definition.animation?.names?.[name] ?? name);
        if (!clip || !(clip.duration > 0) || !clip.tracks.length)
          throw new Error(`Missing wildlife animation: ${name}`);
        if (bound.some((previous) => sameMotion(previous, clip)))
          throw new Error(`Reused wildlife animation: ${name}`);
        bound.push(clip);
        return { clip, start, count, frameDuration, loop };
      },
    );
    if (!this.samples.length) throw new Error("Missing wildlife animation mapping");
    root.add(this.group);
  }

  begin(): void {
    this.count = 0;
  }

  push(item: SpriteItem, topDown: boolean): void {
    const instance = this.instances[this.count] ?? this.createInstance();
    this.count++;
    const fit = topDown ? this.definition.topDown : undefined;
    instance.pivot.scale.set(this.scale, this.scale * (fit?.worldY ?? 1), this.scale);
    instance.carrier.scale.set(fit?.width ?? 1, fit?.height ?? 1, fit?.depth ?? 1);
    instance.pivot.position.set(item.wx, item.wy, item.zOffset);
    const pose = item.characterPose ?? item.wildlifePose;
    instance.carrier.rotation.z =
      (HEADING[pose?.direction ?? item.facing ?? item.frameRow] ?? 0) +
      (this.definition.forwardYaw ?? 0);
    instance.pivot.visible = true;

    const indexed = this.samples[pose?.clip ?? -1];
    const chosen =
      indexed ??
      this.samples.find(
        ({ start, count }) => item.frameCol >= start && item.frameCol < start + count,
      ) ??
      this.samples[0];
    if (!chosen) return;
    const walkPhase = indexed && pose?.clip === 1 ? item.characterPose?.walkPhase : undefined;
    const phase = walkPhase ?? spritePhase(chosen, item);
    const mixer = instance.mixer;
    mixer.stopAllAction();
    const action = mixer.clipAction(chosen.clip).reset();
    action.setLoop(THREE.LoopOnce, 1).play();
    action.clampWhenFinished = true;
    mixer.setTime(phase * chosen.clip.duration);
  }

  end(): void {
    for (let i = this.count; i < this.instances.length; i++) {
      const instance = this.instances[i];
      if (instance) instance.pivot.visible = false;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const { mixer, skeletons } of this.instances) {
      mixer.stopAllAction();
      mixer.uncacheRoot(mixer.getRoot());
      for (const skeleton of skeletons) skeleton.dispose();
    }
    this.instances.length = 0;
  }

  private createInstance(): Instance {
    const model = clone(this.source);
    const pivot = new THREE.Group();
    const carrier = new THREE.Group();
    // Convert glTF Y-up to game Z-up before turning around the game Z axis.
    carrier.rotation.set(Math.PI / 2, 0, 0, "ZYX");
    carrier.add(model);
    pivot.add(carrier);
    this.group.add(pivot);
    const skeletons = new Set<THREE.Skeleton>();
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) this.cast(object);
      if (object instanceof THREE.SkinnedMesh) {
        object.frustumCulled = false;
        skeletons.add(object.skeleton);
      }
    });
    const result = { pivot, carrier, mixer: new THREE.AnimationMixer(model), skeletons };
    this.instances.push(result);
    return result;
  }
}
