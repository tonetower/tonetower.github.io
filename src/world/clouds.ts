import {
  HEIGHT,
  WIDTH,
  along,
  brush,
  cached,
  disc,
  mix,
  scatter,
  shade,
  stamp,
  thread,
  wrap,
  type Brush,
  type Context,
} from './paint.ts';
import { cloudTint } from './palette.ts';
import { SEA_TOP, viewOf } from './views.ts';
// Clouds with round heads and a curl, one by one and as a sea.

// Round heads, a flat foot and one quiet spiral, like the clouds on an old scroll.
function curledCloud(
  r: Brush,
  { x, y, width, seed }: { x: number; y: number; width: number; seed: number },
  { body, light, foot }: { body: string; light: string; foot: string },
) {
  const heads = Math.max(3, Math.round(width / 17));
  const head = (k: number) => {
    const at = (k + 0.5) / heads;
    const swell = 0.55 + Math.sin(at * Math.PI) * 0.75;
    return {
      cx: x + at * width,
      radius: (5.6 + scatter(seed + k) * 5) * swell * Math.min(1.25, 0.6 + width / 150),
    };
  };
  const fill = shade(r, [0, y - 20, 0, y + 7], [mix(body, light, 0.45), body, foot]);
  // A soft edge of light, and under it the body in one piece.
  for (let k = 0; k < heads; k++) {
    const { cx, radius } = head(k);
    disc(r, cx, y - radius * 0.55, radius * 1.25, radius, light);
    disc(r, cx + 0.5, y - radius * 0.55 + 1.3, radius * 1.22, radius * 0.95, fill);
  }
  const { ctx } = r;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y, width / 2 + 10, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  for (let k = 0; k < heads; k += 2) {
    const { cx, radius } = head(k);
    const curl = radius * 0.6;
    if (curl <= 4) continue;
    thread(
      r,
      along(36, (share) => {
        const turn = 2.6 + share * 6.6,
          reach = curl * (1 - share * 0.8);
        return [cx + Math.cos(turn) * reach * 1.15, y - radius * 0.8 + Math.sin(turn) * reach];
      }),
      1,
      mix(body, light, 0.8),
    );
  }
  // Nobody sees where a cloud ends: its foot dissolves into the haze.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = shade(r, [0, y - 8, 0, y + 5], ['#00000000', '#000000']);
  ctx.fillRect(x - 40, y - 8, width + 80, 24);
  ctx.globalCompositeOperation = 'source-over';
}

const CLOUD_ROOM = 24;
// The rows further down lie a little more in shadow.
const shadeOf = (row: number) => 0.18 + row * 0.13;
export function drawCloud(
  ctx: Context,
  {
    x,
    y,
    width,
    seed,
    district,
    row = 0,
    alpha = 1,
  }: {
    x: number;
    y: number;
    width: number;
    seed: number;
    district: number;
    row?: number;
    alpha?: number;
  },
) {
  const wide = Math.round(width);
  const sprite = cached(['cloud', wide, seed, district, row].join(), wide + 48, 48, (layer) => {
    const { mist, rim, ridges } = viewOf(district);
    const tint = cloudTint(district, seed);
    const plain = mix(mix(mist, '#ffffff', 0.1), ridges[2], shadeOf(row));
    const body = tint ? mix(plain, tint, 0.34) : plain;
    curledCloud(
      brush(layer),
      { x: CLOUD_ROOM, y: 34, width: wide, seed },
      { body, light: mix(body, rim, 0.44 - row * 0.05), foot: mix(body, ridges[2], 0.3) },
    );
  });
  stamp(ctx, sprite, x - CLOUD_ROOM, y - 34, alpha);
}

// Rows of clouds that drift at their own pace, the near ones faster.
export function drawCloudSea(
  ctx: Context,
  {
    district,
    time,
    camera = 0,
    top = SEA_TOP,
    rows = 3,
    height = HEIGHT,
    alpha = 1,
  }: {
    district: number;
    time: number;
    camera?: number;
    top?: number;
    rows?: number;
    height?: number;
    alpha?: number;
  },
) {
  const { mist, ridges } = viewOf(district);
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  for (let row = 0; row < rows; row++) {
    const body = mix(mix(mist, '#ffffff', 0.1), ridges[2], shadeOf(row));
    const y = Math.round(top) + row * 17;
    const haze = mix(body, ridges[2], 0.3);
    ctx.fillStyle = shade(brush(ctx), [0, y - 8, 0, y + 12], [haze + '00', haze]);
    ctx.fillRect(0, y - 8, WIDTH, 20);
    brush(ctx)(0, y + 12, WIDTH, row < rows - 1 ? 17 : height - y - 12, haze);
    for (let k = 0; k < 7; k++) {
      const drift = time * (1.2 + row * 1.3) - camera * (0.07 + row * 0.1);
      drawCloud(ctx, {
        x: wrap(k * 104 + scatter(k + row * 17) * 60 + drift, 720) - 140,
        y: y + 6 + scatter(k + row * 5) * 7,
        width: 76 + scatter(k + row * 31) * 64,
        seed: k + row * 9,
        district,
        row,
      });
    }
  }
  ctx.globalAlpha = before;
}
