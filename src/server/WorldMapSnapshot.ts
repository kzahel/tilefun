import { TILE_SIZE } from "../config/constants.js";
import { descriptorFromMetadata } from "../generation/GenerationDescriptor.js";
import { createGenerator } from "../generation/Generator.js";
import type { IWorldRegistry } from "../persistence/IWorldRegistry.js";
import type { PersistenceStore } from "../persistence/PersistenceStore.js";
import type { SavedMeta } from "../persistence/SaveManager.js";
import { questDone } from "../quests/Quest.js";
import type { WorldMapMessage } from "../shared/protocol.js";
import type { PlayerSession } from "./PlayerSession.js";
import type { RealmDirectory } from "./RealmDirectory.js";
import { savedQuestPlans } from "./RealmQuestView.js";
import type { SessionRegistry } from "./SessionRegistry.js";

interface MapHost {
  realms: RealmDirectory;
  sessions: SessionRegistry;
  registry: IWorldRegistry;
  createStore(worldId: string): PersistenceStore;
}

/** The Map covers the outdoor world, including its visitors in shared interiors. */
export async function worldMapSnapshot(
  host: MapHost,
  session: PlayerSession,
): Promise<Omit<WorldMapMessage, "type" | "requestId">> {
  const current = host.realms.get(session.realmId ?? "");
  const worldId = current?.interior?.parentWorldId ?? session.realmId;
  if (!current || !worldId) throw new Error("Join a world before opening the map.");
  if (session.transitioning) throw new Error("Wait for travel to finish before opening the map.");
  const meta = await host.registry.getWorld(worldId);
  if (!meta) throw new Error("World unavailable.");
  const generation = descriptorFromMetadata(meta);
  const quests = current.interior ? await outdoorQuests(host, worldId, generation) : undefined;
  if (session.realmId !== current.currentWorldId)
    throw new Error("The world changed. Reopen the map.");
  const players: WorldMapMessage["players"] = [];
  for (const other of host.sessions.values()) {
    if (host.sessions.isDormant(other.clientId) || !other.realmId || other.transitioning) continue;
    const realm = host.realms.get(other.realmId);
    const indoors = realm?.interior?.parentWorldId === worldId;
    if (other.realmId !== worldId && !indoors) continue;
    const position = indoors ? other.returnLocation : null;
    if (indoors && !position) continue;
    players.push({
      playerNumber: other.playerNumber,
      entityId: other.player.id,
      name: other.displayName,
      color: other.cursorColor,
      x: position ? position.x : other.player.position.wx / TILE_SIZE,
      y: position ? position.y : other.player.position.wy / TILE_SIZE,
      self: other === session,
      indoors,
    });
  }
  return { worldId, name: meta.name, generation, players, ...(quests ? { quests } : {}) };
}

/** When indoors the replica has only its room's quest stream. The parent realm
 * can be idle and unloaded, so look up its saved progress in that case. */
async function outdoorQuests(
  host: MapHost,
  worldId: string,
  generation: WorldMapMessage["generation"],
): Promise<NonNullable<WorldMapMessage["quests"]>> {
  const realm = host.realms.get(worldId);
  if (realm)
    return Object.fromEntries(
      realm.quests
        .views()
        .filter(({ progress }) => progress > 0)
        .map((quest) => [quest.id, questDone(quest) ? "done" : "active"]),
    );

  const store = host.createStore(worldId);
  await store.open();
  try {
    const meta = (await store.get("meta", "state")) as SavedMeta | undefined;
    const status: NonNullable<WorldMapMessage["quests"]> = {};
    if (!meta?.quests) return status;
    const { quests } = createGenerator(generation);
    if (!quests) return status;
    for (const { plan, quest } of savedQuestPlans(meta.quests, quests))
      status[plan.id] = quest.progress > plan.steps.length ? "done" : "active";
    return status;
  } finally {
    await store.close();
  }
}
