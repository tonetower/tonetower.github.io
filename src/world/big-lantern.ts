import { ACCENTS, M } from './palette.ts';
import {
  along,
  brush,
  cached,
  clamp,
  disc,
  glow,
  mix,
  shade,
  stamp,
  thread,
  type Brush,
  type Context,
} from './paint.ts';
import { drawSprout, type SproutPose } from './sprout.ts';
// A sky lantern large enough to carry the sprout. It is an answer, a lift and a rescue.

const STRINGS = 9;
const LANTERN_ROOM = 34;
const LIGHT_STEPS = 10;
export interface BigLantern {
  x: number;
  y: number;
  width: number;
  height: number;
  light: number;
  strings: number;
  district: number;
  basket?: boolean;
}
function paintBigLantern(
  ctx: Context,
  { x, y, width, height, light, strings, district }: BigLantern,
) {
  const r = brush(ctx);
  const [base, bright] = ACCENTS[district];
  const cx = x + width / 2;
  glow(ctx, cx, y + height * 0.55, width * 1.05, '#ff9c4a', 0.62 * light, 'source-over');
  const half = (down: number) =>
    (width / 2) *
    (down < 0.2
      ? 0.8 + 0.2 * Math.sin((down / 0.2) * (Math.PI / 2))
      : 1 - ((down - 0.2) / 0.8) ** 1.7 * 0.24);
  const side = (share: number, grow = 0) =>
    along(24, (down) => [cx + half(down) * share + grow, y + down * height] as const);
  const body = (grow: number) => {
    ctx.beginPath();
    for (const [px, py] of [...side(-1, -grow), ...side(1, grow).reverse()]) ctx.lineTo(px, py);
    ctx.closePath();
  };
  body(1);
  ctx.fillStyle = M.ink;
  ctx.fill();
  body(0);
  ctx.fillStyle = shade(
    r,
    [0, y, 0, y + height],
    [0.25, 0.7, 1].map((warm) => mix(mix('#7d4a4c', '#e58b4c', light), '#ffc46c', warm * light)),
  );
  ctx.fill();
  // The flame shows most in the middle of the paper, and the sides turn away from it.
  const shadow = '#7a3a3c';
  ctx.fillStyle = shade(
    r,
    [x, 0, x + width, 0],
    [shadow + '8c', shadow + '30', shadow + '00', shadow + '00', shadow + '30', shadow + '8c'],
  );
  ctx.fill();
  ctx.save();
  ctx.clip();
  glow(ctx, cx, y + height * 0.66, width * 0.62, '#fff1c8', 0.16 + 0.44 * light, 'source-over');
  ctx.restore();
  for (const share of [-0.82, -0.44, 0.44, 0.82])
    thread(r, side(share), 0.7, shadow + (Math.abs(share) > 0.5 ? '70' : '50'));
  const top = width * 0.4,
    collar = width * 0.38,
    foot = y + height;
  r(cx - top - 1, y - 2, top * 2 + 2, 3, M.ink);
  r(cx - top, y - 1, top * 2, 1, bright);
  r(cx - collar - 1, foot - 1, collar * 2 + 2, 6, M.ink);
  r(cx - collar, foot, collar * 2, 4, base);
  r(cx - collar, foot, collar * 2, 1, bright);
  for (let at = -collar + 3; at < collar - 4; at += 8) r(cx + at, foot + 2, 4, 1, M.goldLight);
  if (light > 0.4) disc(r, cx, foot + 6, 2 + light * 2, 2 + light * 2, '#fff6d8');
  const drop = STRINGS + strings;
  for (const rope of [-1, 1])
    thread(
      r,
      [
        [cx + rope * (collar - 2), foot + 5],
        [cx + rope * 13, foot + 5 + drop],
      ],
      0.9,
      M.ink,
    );
}
function paintBasket(r: Brush, cx: number, y: number) {
  r(cx - 15, y, 30, 11, M.ink);
  r(cx - 14, y + 1, 28, 9, '#b97a4c');
  r(cx - 14, y + 1, 28, 2, '#f0c284');
  for (let at = -12; at < 14; at += 4) r(cx + at, y + 4, 2, 5, '#8c574e');
}
export const basketTop = ({ y, height, strings }: BigLantern) => y + height + 5 + STRINGS + strings;

// The passenger stands between the ropes: behind the basket and in front of the light.
export function drawBigLantern(ctx: Context, lantern: BigLantern, passenger?: SproutPose) {
  const { width, height, district } = lantern;
  const light = Math.round(clamp(lantern.light) * LIGHT_STEPS) / LIGHT_STEPS;
  const strings = Math.round(lantern.strings);
  const sprite = cached(
    ['lantern', width, height, light, strings, district].join(),
    Math.round(width) + LANTERN_ROOM * 2,
    Math.round(height) + LANTERN_ROOM * 2 + STRINGS + strings,
    (layer) =>
      paintBigLantern(layer, {
        ...lantern,
        x: LANTERN_ROOM,
        y: LANTERN_ROOM,
        light,
        strings,
      }),
  );
  const cx = lantern.x + width / 2;
  const floor = basketTop({ ...lantern, strings });
  stamp(ctx, sprite, lantern.x - LANTERN_ROOM, lantern.y - LANTERN_ROOM);
  if (passenger) drawSprout(ctx, cx, floor + 8, { ...passenger, seated: true });
  if (lantern.basket !== false) paintBasket(brush(ctx), cx, floor);
}
