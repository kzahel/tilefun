type Ctx = CanvasRenderingContext2D;

/** Pixel shapes on a 16-pixel grid, with a soft light around their edges. */
function pixel(ctx: Ctx, x: number, y: number, width: number, height: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect((x - 8) / 16, (y - 8) / 16, width / 16, height / 16);
}

function glow(ctx: Ctx, y: number, radius: number, strength: number) {
  const halo = ctx.createRadialGradient(0, y, 0, 0, y, radius);
  halo.addColorStop(0, `rgba(255, 200, 77, ${strength})`);
  halo.addColorStop(0.5, `rgba(255, 187, 62, ${strength * 0.4})`);
  halo.addColorStop(1, "#ffab3600");
  ctx.fillStyle = halo;
  ctx.fillRect(-radius, y - radius, radius * 2, radius * 2);
}

function firefly(ctx: Ctx, time: number) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  glow(ctx, 0.08, 0.7, 0.45 + 0.45 * pulse);
  pixel(ctx, 4, 5, 3, 3, "#c9cda6");
  pixel(ctx, 9, 5, 3, 3, "#c9cda6");
  pixel(ctx, 7, 5, 2, 2, "#4d4226");
  pixel(ctx, 6, 7, 4, 4, "#d68b28");
  pixel(ctx, 7, 8, 2, 2, pulse > 0.4 ? "#fff7ba" : "#ffd261");
}

function jar(ctx: Ctx, time: number) {
  glow(ctx, 0.13, 0.72, 0.62 + 0.08 * Math.sin(time * 3));
  const rim = "#263b41";
  pixel(ctx, 4, 3, 8, 12, rim);
  pixel(ctx, 3, 5, 10, 9, rim);
  pixel(ctx, 4, 6, 8, 7, "#71958a");
  pixel(ctx, 5, 5, 6, 9, "#a6b18d");
  pixel(ctx, 5, 6, 1, 5, "#e9f0bb");
  pixel(ctx, 6, 13, 5, 1, "#d2d9a4");
  pixel(ctx, 4, 1, 8, 4, rim);
  pixel(ctx, 5, 2, 6, 2, "#b7a57e");
  pixel(ctx, 5, 2, 6, 1, "#e4d5ac");

  for (const [i, [x, y]] of (
    [
      [7, 6],
      [9, 9],
      [6, 11],
    ] as const
  ).entries()) {
    const bright = Math.sin(time * (2.3 + i * 0.35) + i * 2) > -0.15;
    pixel(ctx, x, y, 2, 2, bright ? "#ffe571" : "#d4a33d");
    if (bright) pixel(ctx, x, y, 1, 1, "#fff8ce");
  }
}

export const FIREFLY_ART = {
  firefly: (ctx: Ctx, _shapes: unknown, time = 0) => firefly(ctx, time),
  "firefly-jar": (ctx: Ctx, _shapes: unknown, time = 0) => jar(ctx, time),
};
