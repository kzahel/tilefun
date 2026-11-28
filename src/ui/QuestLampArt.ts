import { FIREFLY_ART } from "./QuestFireflyArt.js";

/** A tall cast-iron post with a stepped glass globe, drawn on a 16-pixel grid. */
function parkLamp(ctx: CanvasRenderingContext2D, lit: boolean) {
  const pixel = (x: number, y: number, width: number, height: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect((x - 8) / 16, (y - 8) / 16, width / 16, height / 16);
  };
  const iron = "#202831";
  const edge = "#61717b";
  // Pole and flared foot.
  pixel(7, 6, 3, 8, iron);
  pixel(6, 13, 5, 2, iron);
  pixel(5, 15, 7, 1, iron);
  pixel(7, 7, 1, 7, edge);
  pixel(6, 14, 4, 1, edge);
  // The glass is cool and opaque until the taper lights it.
  pixel(7, 0, 3, 1, iron);
  pixel(5, 1, 7, 6, iron);
  pixel(4, 2, 9, 4, iron);
  pixel(6, 2, 5, 4, lit ? "#ffbb53" : "#586979");
  pixel(5, 3, 7, 2, lit ? "#ffdc7c" : "#718696");
  pixel(7, 3, 3, 2, lit ? "#fff4be" : "#4b5d6c");
  pixel(6, 6, 5, 1, lit ? "#d18f39" : edge);
}

export const PARK_LIGHT_ART = {
  ...FIREFLY_ART,
  "park-lamp": (ctx: CanvasRenderingContext2D) => parkLamp(ctx, false),
  "lit-park-lamp": (ctx: CanvasRenderingContext2D) => parkLamp(ctx, true),
};
