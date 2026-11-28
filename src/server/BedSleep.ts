import {
  bedBaseZ,
  canReachBed,
  MORNING_HOUR,
  SLEEP_FADE_IN_MS,
  SLEEP_FADE_OUT_MS,
  SLEEP_HOLD_MS,
} from "../sky/BedSleep.js";
import { nextHour } from "../sky/Sky.js";
import type { IServerTransport } from "../transport/Transport.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { Realm } from "./Realm.js";
import type { RealmDirectory } from "./RealmDirectory.js";
import type { SessionRegistry } from "./SessionRegistry.js";

export interface BedSleepDeps {
  readonly realms: RealmDirectory;
  readonly sessions: SessionRegistry;
  readonly transport: IServerTransport;
}

function parentWorldId(realm: Realm): string | null {
  return realm.interior?.parentWorldId ?? realm.currentWorldId;
}

/** Coordinates authoritative bed sleeping across all realms sharing a world clock. */
export class BedSleepController {
  private readonly activeWorlds = new Set<string>();
  private readonly cooldownUntil = new Map<string, number>();

  constructor(private readonly deps: BedSleepDeps) {}

  forget(worldId: string): void {
    this.cooldownUntil.delete(worldId);
  }

  async sleep(session: PlayerSession, propId: number): Promise<void> {
    if (!Number.isSafeInteger(propId)) throw new Error("Move closer to the bed.");
    const realm = session.realmId ? this.deps.realms.get(session.realmId) : undefined;
    if (!this.canSleep(realm, session)) throw new Error("Sleeping is unavailable right now.");

    const bed = realm.propManager.props.find((p) => p.id === propId);
    if (!bed || !canReachBed(session.player, bed, bedBaseZ(bed, realm.world, !!realm.interior)))
      throw new Error("Move closer to the bed.");

    const worldId = parentWorldId(realm);
    if (!worldId) throw new Error("Sleeping is unavailable right now.");
    if (this.activeWorlds.has(worldId) || Date.now() < (this.cooldownUntil.get(worldId) ?? 0))
      return;

    const clock = realm.sky.clock;
    if (!clock) throw new Error("Sleeping is unavailable right now.");
    this.activeWorlds.add(worldId);
    try {
      this.broadcastNight(worldId);
      // Advance the world's clock to morning while every player's screen is dark.
      await new Promise((resolve) => setTimeout(resolve, SLEEP_FADE_OUT_MS));
      clock.time = nextHour(clock.time, MORNING_HOUR);
      this.markWorldDirty(worldId);
      this.cooldownUntil.set(worldId, Date.now() + SLEEP_HOLD_MS + SLEEP_FADE_IN_MS);
    } finally {
      this.activeWorlds.delete(worldId);
    }
  }

  private canSleep(realm: Realm | undefined, session: PlayerSession): realm is Realm {
    return Boolean(
      realm?.sky.clock &&
        !session.transitioning &&
        Date.now() >= session.doorArrivalUntil &&
        !realm.saveManager?.pressured &&
        !session.editorEnabled &&
        !session.debugPaused &&
        session.gameplaySession.mountId === null &&
        session.player.parentId === undefined,
    );
  }

  private broadcastNight(worldId: string): void {
    for (const other of this.deps.sessions.values()) {
      if (other.retired || !other.realmId) continue;
      const otherRealm = this.deps.realms.get(other.realmId);
      if (!otherRealm || parentWorldId(otherRealm) !== worldId) continue;
      other.inputQueue = [];
      other.player.velocity = { vx: 0, vy: 0 };
      this.deps.transport.send(other.clientId, {
        type: "sleep-night",
        fadeOutMs: SLEEP_FADE_OUT_MS,
        holdMs: SLEEP_HOLD_MS,
        fadeInMs: SLEEP_FADE_IN_MS,
      });
    }
  }

  private markWorldDirty(worldId: string): void {
    for (const loaded of this.deps.realms.values()) {
      if (parentWorldId(loaded) === worldId) loaded.saveManager?.markMetaDirty();
    }
  }
}
