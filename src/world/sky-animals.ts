import type { Point } from '../types.ts';
import {
  along,
  brush,
  cached,
  disc,
  glow,
  outline,
  shade,
  slab,
  stamp,
  thread,
  wrap,
  type Context,
} from './paint.ts';
import { M } from './palette.ts';
// The cranes and the koi that cross the sky.

const CRANE = { width: 60, height: 44, x: 30, y: 22, poses: 16 };
export function drawCrane(ctx: Context, x: number, y: number, size: number, beat: number) {
  const pose = Math.floor(wrap(beat / (Math.PI * 2), 1) * CRANE.poses);
  const sprite = cached(['crane', size, pose].join(), CRANE.width, CRANE.height, (layer) => {
    const r = brush(layer);
    const flap = Math.sin((pose / CRANE.poses) * Math.PI * 2);
    // It flies to the left, so everything is mirrored around its body.
    const across = (at: number) => CRANE.x - at * size;
    const stroke = (from: number[], to: number[], wide: number, color: string) =>
      thread(
        r,
        [from, to].map(([at, down]) => [across(at), CRANE.y + down * size] as const),
        wide,
        color,
      );
    stroke([-8, 1], [-17, 3], 1, '#3a3f66');
    stroke([6, 0], [13, -3], Math.ceil(1.4 * size), '#ffffff');
    stroke([13, -3], [17, -2], 1, M.gold);
    r(across(12), CRANE.y - 4 * size, 2, 1, '#e0564f');
    disc(r, CRANE.x, CRANE.y, 8 * size, 2.6 * size, '#ffffff');
    disc(r, across(-1), CRANE.y + 1, 7 * size, 1.4 * size, '#cdd3ea');
    // The near wing: white at the shoulder, dark at the tips
    const lift = (out: number) => -flap * 13 * out * (1.2 - out * 0.35);
    for (const [reach, wide, color] of [
      [1, 5.6, '#2c3158'],
      [0.74, 6, '#ffffff'],
    ] as const) {
      const { ctx: sketch } = r;
      sketch.beginPath();
      for (let k = 0; k <= 10; k++) {
        const out = (k / 10) * reach;
        sketch.lineTo(across(2 - out * 6), CRANE.y + (lift(out) - 0.6) * size);
      }
      for (let k = 10; k >= 0; k--) {
        const out = (k / 10) * reach;
        sketch.lineTo(
          across(2 - out * 6 - wide * (1 - out * 0.45)),
          CRANE.y + (lift(out) + 1.8) * size,
        );
      }
      sketch.closePath();
      sketch.fillStyle = color;
      sketch.fill();
    }
  });
  stamp(ctx, sprite, x - CRANE.x, y - CRANE.y);
}

// A koi that has mistaken the clouds for its pond.
export function drawKoi(
  ctx: Context,
  {
    x: headX,
    y: headY,
    time,
    size = 1,
    turn = 0,
    facing = 1,
  }: Point & {
    time: number;
    size?: number;
    turn?: number;
    // From 1, swimming right, to -1, swimming left
    facing?: number;
  },
) {
  const r = brush(ctx);
  const [x, y] = [0, 0];
  ctx.save();
  ctx.translate(headX, headY);
  ctx.scale(size * facing, size);
  ctx.rotate(turn);
  const [white, cream, orange, blush, rust] = [
    '#fff8ee',
    '#f6e6dc',
    '#ef6a48',
    '#ffc9b4',
    '#c7443c',
  ];
  const spine = (share: number): [number, number] => [
    x - share * 66,
    y + Math.sin(share * 4.2 - time * 1.6) * (1.5 + share * 9),
  ];
  // A fin is a fan of silk: pale at the hem, with a few fine rays.
  const fin = (
    [fx, fy]: readonly [number, number],
    { angle, length, spread, phase }: Record<'angle' | 'length' | 'spread' | 'phase', number>,
  ) => {
    const ray = (side: number) =>
      along(8, (out) => {
        const turn =
          angle +
          side * spread * (0.5 + out * 0.7) +
          Math.sin(time * 1.6 - out * 2.6 + phase) * 0.24 * out;
        const reach = out * length * (1 - Math.abs(side) * 0.16);
        return [fx + Math.cos(turn) * reach, fy + Math.sin(turn) * reach] as const;
      });
    const silk = ctx.createRadialGradient(fx, fy, 0, fx, fy, length);
    silk.addColorStop(0, orange);
    silk.addColorStop(0.45, blush);
    silk.addColorStop(1, white + 'd0');
    const hem = along(8, (k) => ray(k - 0.5)[8]);
    ctx.beginPath();
    for (const [px, py] of [...ray(-0.5), ...hem, ...ray(0.5).reverse()]) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = silk;
    ctx.fill();
    for (const side of [-0.3, -0.1, 0.1, 0.3]) thread(r, ray(side), 0.6, orange + '80');
  };
  glow(ctx, x - 28, y, 64, '#ffc9a0', 0.34);
  const tail = spine(0.97),
    before = spine(0.84);
  const trail = Math.atan2(tail[1] - before[1], tail[0] - before[0]);
  fin(tail, { angle: trail - 0.42, length: 30, spread: 0.7, phase: 0 });
  fin(tail, { angle: trail + 0.42, length: 27, spread: 0.7, phase: 1 });
  const [top, breast, hip] = [spine(0.36), spine(0.27), spine(0.62)];
  fin([top[0], top[1] - 7], {
    angle: Math.PI + 0.62,
    length: 15,
    spread: 0.9,
    phase: 2,
  });
  fin([breast[0], breast[1] + 5], {
    angle: Math.PI - 0.85,
    length: 19,
    spread: 0.7,
    phase: 3,
  });
  fin([hip[0], hip[1] + 3], {
    angle: Math.PI - 0.7,
    length: 11,
    spread: 0.7,
    phase: 4,
  });
  const shareAt = (at: number) => (x - at) / 66;
  const middle = (at: number) => spine(shareAt(at))[1];
  const half = (at: number) => {
    const share = shareAt(at);
    return share < 0.3
      ? 9.2 * Math.sqrt(Math.max(0, 1 - ((0.3 - share) / 0.3) ** 2)) + 0.05
      : 9.4 * (1 - (share - 0.3) / 0.74) ** 0.8 + 0.6;
  };
  const back = (at: number) => middle(at) - half(at),
    belly = (at: number) => middle(at) + half(at);
  slab(
    r,
    x - 66,
    x,
    back,
    belly,
    shade(r, [0, y - 9, 0, y + 10], [white, white, cream, '#e2c3c0']),
  );
  ctx.save();
  outline(ctx, x - 66, x, back, belly);
  ctx.clip();
  for (const [at, wide] of [
    [0.1, 0.09],
    [0.36, 0.13],
    [0.66, 0.12],
  ]) {
    const patch = (px: number) =>
      Math.sqrt(Math.max(0, 1 - ((shareAt(px) - at) / wide) ** 2)) * half(px);
    const [from, to] = [x - (at + wide) * 66, x - (at - wide) * 66];
    slab(
      r,
      from,
      to,
      (px) => back(px) - 1,
      (px) => back(px) + patch(px) * 1.45,
      orange,
    );
    slab(
      r,
      from,
      to,
      (px) => back(px) - 1,
      (px) => back(px) + patch(px) * 0.34,
      rust,
    );
  }
  ctx.restore();
  const [ex, ey] = spine(0.085);
  disc(r, ex, ey - 0.5, 2, 1.75, white);
  disc(r, ex + 0.3, ey - 0.4, 1.1, 0.95, M.ink);
  disc(r, ex + 0.7, ey - 1, 0.35, 0.1, white);
  // Two barbels feel the way ahead.
  for (const [down, long] of [
    [2.4, 6],
    [4, 4.6],
  ])
    thread(
      r,
      along(8, (out) => [
        x - 1 + Math.sin(out * 2.4) * long * 0.6,
        spine(0.01)[1] + down + out * long + Math.sin(time * 2 - out * 3) * out,
      ]),
      0.6,
      blush,
    );
  ctx.restore();
}
