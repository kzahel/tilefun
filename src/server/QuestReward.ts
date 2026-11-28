import type { PositionComponent } from "../entities/Entity.js";

export interface QuestRewardHost {
  readonly worldAPI: {
    entities: {
      spawn(
        type: string,
        wx: number,
        wy: number,
      ): { setVelocity(vx: number, vy: number): void } | null;
    };
  };
}

/** A fan of gems toward the street, where the ground is open. */
export function rewardQuest(host: QuestRewardHost, at: PositionComponent, gems: number): void {
  for (let i = 0; i < gems; i++) {
    const angle = Math.PI * (0.15 + (0.7 * i) / Math.max(1, gems - 1));
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    host.worldAPI.entities
      .spawn("gem", at.wx + dx * 10, at.wy + 6 + dy * 10)
      ?.setVelocity(dx * 70, dy * 70);
  }
}
