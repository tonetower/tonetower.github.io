import { pebble, solid, spot, stroke, type Tones } from './guest-shapes.ts';
import { M } from './palette.ts';
import { between, brush, cached, during, glow, scatter, stamp, type Context } from './paint.ts';
// Once a year all the magpies fly up and make a bridge across the Heavenly River, so that the
// weaver girl and the cowherd can meet. This year they also carry a tram.

const COAT: Tones = ['#4a5c9c', '#27305f', '#161b3c'];
const WING: Tones = ['#8fd0ff', '#3f83cf', '#275090'];
const BELLY: Tones = ['#ffffff', '#f1f4ff', '#bfc9ea'];
const SHEET = { width: 36, height: 32, x: 20, y: 17 };
const POSES = 3;
// The wing goes from -1, all the way up, to 1, all the way down.
function paintMagpie(ctx: Context, wing: number) {
  // A tail as long as the bird
  solid(
    ctx,
    pebble([
      [-3, -1],
      [-9, -1.8],
      [-16, -0.6],
      [-9, 0.9],
      [-3, 1.4],
    ]),
    WING,
    0.6,
  );
  solid(
    ctx,
    pebble([
      [-5, -1.6],
      [0, -3.4],
      [5, -3],
      [6, 0.4],
      [1, 2.8],
      [-4, 1.4],
    ]),
    COAT,
    0.8,
  );
  spot(ctx, [0.6, 1.1], [3.4, 1.3], BELLY[1]);
  solid(
    ctx,
    pebble([
      [3.4, -4.4],
      [6.6, -5],
      [8.4, -2.6],
      [6.6, -0.6],
      [3.8, -1],
    ]),
    COAT,
    0.6,
  );
  stroke(
    ctx,
    [
      [8.2, -2.8],
      [10.4, -2.2],
    ],
    1.3,
    '#161b3c',
  );
  spot(ctx, [6.8, -3.3], [0.55, 0.6], '#ffffff');
  const tip = wing * 7.5;
  solid(
    ctx,
    pebble([
      [3, -2],
      [0, -2.2 + tip * 0.45],
      [-6.4, -1.4 + tip],
      [-5.6, 0.2 + tip * 0.8],
      [-1.6, 0.4 + tip * 0.2],
    ]),
    WING,
    0.7,
  );
  spot(ctx, [1, -1.6 + tip * 0.12], [2, 1.1], '#ffffff');
}
function drawMagpie(ctx: Context, x: number, y: number, side: number, wing: number) {
  const pose = Math.round(wing * POSES) / POSES;
  const sprite = cached(['magpie', side, pose].join(), SHEET.width, SHEET.height, (layer) => {
    layer.translate(side < 0 ? SHEET.width - SHEET.x : SHEET.x, SHEET.y);
    layer.scale(side, 1);
    paintMagpie(layer, pose);
  });
  stamp(ctx, sprite, x - (side < 0 ? SHEET.width - SHEET.x : SHEET.x), y - SHEET.y);
}

const UPPER = 5;
const LOWER = 4;
const FLOCK = Array.from({ length: UPPER + LOWER }, (_, k) => {
  const upper = k < UPPER;
  const share = upper ? (k + 0.62) / UPPER : (k - UPPER + 0.8) / LOWER;
  return { seed: k, upper, share };
  // Each one lies on the tail of the bird in front, so every head stays in sight.
}).sort((a, b) => Number(a.upper) - Number(b.upper) || b.share - a.share);
// They come from all sides, the near end first, and settle in an arch under the rail.
export function drawMagpieBridge(
  ctx: Context,
  { x, y, width, age, time }: { x: number; y: number; width: number; age: number; time: number },
) {
  for (const { seed, upper, share } of FLOCK) {
    const come = during(age, 0.02 + share * 0.2, 0.3);
    if (come <= 0) continue;
    const arch = Math.sin(share * Math.PI) * 4;
    const home = { x: x + share * width, y: y + (upper ? 9 : 17) - arch };
    const from = {
      x: home.x + (scatter(seed + 3) - 0.35) * 190,
      y: home.y + (seed % 3 ? -70 - scatter(seed) * 50 : 60),
    };
    const settled = come >= 1;
    drawMagpie(
      ctx,
      between(from.x, home.x, come),
      between(from.y, home.y, come) + (settled ? Math.sin(time * 1.7 + seed * 1.3) * 0.4 : 0),
      settled || home.x > from.x ? 1 : -1,
      settled ? 0.35 + Math.sin(time * 2.3 + seed) * 0.35 : Math.sin(age * 38 + seed * 2),
    );
  }
  // The line of light that called them is the rail they carry.
  const laid = during(age, 0.16, 0.34);
  if (laid <= 0) return;
  const r = brush(ctx);
  r(x, y - 1, width * laid, 4, M.ink);
  r(x, y - 1, width * laid, 2.6, M.gold);
  r(x, y - 1, width * laid, 1.2, M.goldLight);
  glow(ctx, x + (width * laid) / 2, y - 1, width * 0.6 * laid, '#ffe3a0', 0.35);
}
