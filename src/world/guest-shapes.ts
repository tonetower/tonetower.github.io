import { INK } from './palette.ts';
import type { Context } from './paint.ts';
// How every guest of the New Year is drawn: an ink line around each part, light from the upper left
// and shade at the lower right, exactly as on the sprout.

export type Tones = readonly [light: string, base: string, shade: string];
type Trace = (ctx: Context) => void;
type Place = readonly [x: number, y: number];

export function solid(ctx: Context, trace: Trace, [, base, shade]: Tones, shift = 1.3) {
  ctx.beginPath();
  trace(ctx);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.translate(-shift, -shift);
  ctx.beginPath();
  trace(ctx);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.restore();
}
export function flat(ctx: Context, trace: Trace, color: string) {
  ctx.beginPath();
  trace(ctx);
  ctx.fillStyle = color;
  ctx.fill();
}
const ellipse =
  (x: number, y: number, rx: number, ry: number, turn = 0): Trace =>
  (ctx) =>
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);

export function ball(
  ctx: Context,
  [x, y]: Place,
  [rx, ry]: Place,
  tones: Tones,
  { turn = 0, shine = 0.5 } = {},
) {
  solid(ctx, ellipse(x, y, rx, ry, turn), tones, Math.min(rx, ry) * 0.2);
  if (shine)
    spot(ctx, [x - rx * 0.3, y - ry * 0.38], [rx * shine, ry * shine * 0.8], tones[0], turn);
}
export const spot = (ctx: Context, [x, y]: Place, [rx, ry]: Place, color: string, turn = 0) =>
  flat(ctx, ellipse(x, y, rx, ry, turn), color);

// A line of ink, or a tail, a sleeve or a horn when it is thick and has an ink line of its own.
export function stroke(ctx: Context, points: readonly Place[], width: number, color: string) {
  ctx.beginPath();
  points.forEach(([x, y], k) => {
    if (!k) ctx.moveTo(x, y);
    else if (k === points.length - 1) ctx.lineTo(x, y);
    else {
      const [nx, ny] = points[k + 1];
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
  });
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
}
export function tube(
  ctx: Context,
  points: readonly Place[],
  width: number,
  [light, base, shade]: Tones,
) {
  stroke(ctx, points, width + 2, INK);
  stroke(ctx, points, width, shade);
  const move = (by: number) => points.map(([x, y]) => [x - by, y - by] as const);
  ctx.save();
  stroke(ctx, move(width * 0.14), width * 0.72, base);
  stroke(ctx, move(width * 0.24), width * 0.24, light);
  ctx.restore();
}
export const polygon =
  (points: readonly Place[]): Trace =>
  (ctx) => {
    points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
// A closed shape without corners through a row of points.
export const pebble =
  (points: readonly Place[]): Trace =>
  (ctx) => {
    const middle = (k: number) => {
      const [ax, ay] = points[k % points.length],
        [bx, by] = points[(k + 1) % points.length];
      return [(ax + bx) / 2, (ay + by) / 2] as const;
    };
    ctx.moveTo(...middle(0));
    for (let k = 1; k <= points.length; k++) {
      const [x, y] = points[k % points.length];
      ctx.quadraticCurveTo(x, y, ...middle(k));
    }
    ctx.closePath();
  };
export const mirrored = (side: number, points: readonly Place[]): Place[] =>
  points.map(([x, y]) => [x * side, y]);

// One curl of fire, with its foot at a point and its tip in the direction it blows
export function flame(
  ctx: Context,
  [x, y]: readonly [number, number],
  turn: number,
  long: number,
  tones: Tones,
  // A negative width curls to the other side.
  width = 0.42,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const wide = long * width;
  solid(
    ctx,
    pebble([
      [-wide, 0.6],
      [-wide * 1.15, -long * 0.42],
      [-wide * 0.3, -long * 0.75],
      [wide * 0.5, -long * 1.12],
      [wide * 0.72, -long * 0.6],
      [wide * 1.1, -long * 0.3],
      [wide * 0.8, 0.8],
    ]),
    tones,
    0.9,
  );
  spot(ctx, [-wide * 0.35, -long * 0.32], [Math.abs(wide) * 0.3, long * 0.2], tones[0]);
  ctx.restore();
}
