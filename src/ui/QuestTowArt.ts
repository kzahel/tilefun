import { PIXEL_SCALE } from "../config/constants.js";
import type { Entity } from "../entities/Entity.js";
import { type QuestView, questDone } from "../quests/Quest.js";
import { interpolatePosition, interpolateWz } from "../rendering/EntityInterpolation.js";
import { projectWorld } from "../rendering/Projection.js";
import type { RenderView } from "../rendering/RenderFrame.js";
import { vehicleNoseHeading } from "../traffic/Vehicle.js";
import type { Shapes } from "./QuestItemArt.js";

type Context = CanvasRenderingContext2D;

export const TOW_ART = {
  "race-car"(_ctx: Context, to: Shapes) {
    to.rect(-0.5, -0.28, 0.08, 0.38, "#554852", 0.03);
    to.path(
      [
        [-0.47, 0.26],
        [-0.47, -0.04],
        [-0.15, -0.29],
        [0.11, -0.29],
        [0.29, -0.06],
        [0.49, 0.03],
        [0.49, 0.26],
      ],
      "#4c68cb",
    );
    to.path(
      [
        [-0.12, -0.21],
        [0.09, -0.21],
        [0.22, -0.05],
        [-0.22, -0.05],
      ],
      "#a5d3e3",
    );
    to.rect(-0.47, 0.09, 0.97, 0.07, "#fff4cd");
    for (const x of [-0.3, 0.29]) to.oval(x, 0.28, 0.11, 0.11, "#302d35");
  },
  "tow-truck"(_ctx: Context, to: Shapes) {
    to.rect(-0.49, 0.04, 0.98, 0.23, "#47759b", 0.04);
    to.rect(0.09, -0.29, 0.39, 0.47, "#f7dfaa", 0.04);
    to.rect(0.18, -0.21, 0.25, 0.17, "#a5d3e3", 0.03);
    to.path(
      [
        [-0.48, -0.16],
        [0.05, -0.06],
        [0.05, 0.14],
        [-0.48, -0.08],
      ],
      "#d38845",
    );
    to.rect(-0.49, -0.08, 0.06, 0.19, "#76605a");
    to.rect(-0.5, 0.06, 0.15, 0.07, "#76605a");
    for (const x of [-0.29, 0.28]) to.oval(x, 0.29, 0.11, 0.11, "#302d35");
  },
};

/** Steam follows the physical bonnet, including while the car is on the hook. */
export function drawQuestTowSteam(
  ctx: Context,
  view: RenderView,
  quests: readonly QuestView[],
  entities: readonly Entity[],
  alpha: number,
  time: number,
): void {
  for (const quest of quests) {
    if (questDone(quest)) continue;
    const delivery = quest.steps[Math.max(0, quest.progress - 1)]?.delivery;
    const id = delivery?.tow && delivery.load?.id;
    if (id === undefined) continue;
    const car = entities.find((e) => e.id === id);
    if (!car) continue;
    const { wx, wy } = interpolatePosition(car.position, car.prevPosition, alpha);
    const nose = vehicleNoseHeading(car);
    const { sx, sy } = projectWorld(
      view,
      wx + 22 * Math.cos(nose),
      wy + 22 * Math.sin(nose),
      (interpolateWz(car, alpha) ?? 0) + 15,
    );
    const scale = PIXEL_SCALE * view.zoom;
    ctx.save();
    ctx.fillStyle = "#fff9e9";
    for (let i = 0; i < 3; i++) {
      const age = (time * 0.8 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(age * Math.PI) * 0.68;
      ctx.beginPath();
      ctx.arc(
        sx + (i - 1) * age * 6 * scale,
        sy - age * 23 * scale,
        (2 + age * 5) * scale,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }
}
