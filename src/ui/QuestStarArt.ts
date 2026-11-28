type Ctx = CanvasRenderingContext2D;

/** Hard-edged shapes on a 16-pixel grid, centred on the item's anchor. */
function pixel(ctx: Ctx, x: number, y: number, width: number, height: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x / 16, y / 16, width / 16, height / 16);
}

function halo(ctx: Ctx, radius: number, strength: number) {
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, `rgba(255, 213, 105, ${strength})`);
  glow.addColorStop(1, "#ffbd5a00");
  ctx.fillStyle = glow;
  ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
}

function cross(ctx: Ctx, x: number, y: number, reach: number, color: string) {
  ctx.fillStyle = color;
  const width = 2 * reach + 1;
  ctx.fillRect(x - reach, y, width, 1);
  ctx.fillRect(x, y - reach, 1, width);
}

/** Draw a centred four-point star with a white core and stepped gold rays. */
function shard(ctx: Ctx, pulse: number) {
  pixel(ctx, -1, -7, 2, 14, pulse > 0.45 ? "#fff1b0" : "#df9e46");
  pixel(ctx, -7, -1, 14, 2, "#f7c45f");
  pixel(ctx, -4, -2, 8, 4, "#ffde87");
  pixel(ctx, -2, -4, 4, 8, "#ffedaa");
  pixel(ctx, -2, -2, 4, 4, "#fffbed");
  if (pulse > 0.58) {
    ctx.save();
    ctx.scale(1 / 16, 1 / 16);
    cross(ctx, 6, -5, pulse > 0.85 ? 2 : 1, "#fff4cd");
    ctx.restore();
  }
}

function gathered(ctx: Ctx, pulse: number) {
  for (const [x, y, size] of [
    [-0.31, 0.13, 0.48],
    [0.31, 0.19, 0.42],
    [0, -0.12, 0.84],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    shard(ctx, pulse);
    ctx.restore();
  }
}

function stand(ctx: Ctx, pulse: number) {
  pixel(ctx, -5, 6, 10, 2, "#4c3155");
  pixel(ctx, -4, 5, 8, 2, "#bb7f69");
  pixel(ctx, -2, 2, 4, 3, "#735176");
  pixel(ctx, -1, 2, 2, 3, "#e8b47b");
  ctx.translate(0, -0.13);
  ctx.scale(0.79, 0.79);
  shard(ctx, pulse);
}

function radiant(draw: (ctx: Ctx, pulse: number) => void, radius: number, speed: number) {
  return (ctx: Ctx, _shapes: unknown, time = 0) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * speed + 0.9);
    halo(ctx, radius, 0.34 + 0.19 * pulse);
    draw(ctx, pulse);
  };
}

export const STAR_ART = {
  "star-shard": radiant(shard, 0.68, 5),
  "gathered-stars": radiant(gathered, 0.76, 3),
  "starlight-stand": radiant(stand, 0.68, 2.5),
};

/** A fan of sparks rises from the stargazer, then falls and twinkles out. */
export function drawStarlightShower(ctx: Ctx, x: number, y: number, age: number, scale: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  for (let i = 0; i < 21; i++) {
    const flight = age - (i % 5) * 0.034;
    if (flight < 0 || flight >= 1) continue;
    const speed = 95 + ((i * 47) % 70);
    const dx = (((i * 29) % 73) - 36) * flight * 1.7;
    const dy = 128 * flight * flight - speed * flight;
    ctx.globalAlpha = (1 - flight) * (0.66 + 0.34 * Math.sin(flight * 38 + i));
    const reach = i % 3 === 0 ? 2 : 1;
    cross(ctx, Math.round(dx), Math.round(dy), reach, i % 2 ? "#fff6cd" : "#ffd273");
    if (reach === 2) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(dx), Math.round(dy), 1, 1);
    }
  }
  ctx.restore();
}
