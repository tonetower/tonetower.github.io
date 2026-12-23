import type { Moon } from './finale-parts.ts';
import { M } from './palette.ts';
import {
  between,
  brush,
  cached,
  clamp,
  disc,
  during,
  glow,
  scatter,
  shade,
  stamp,
  type Context,
} from './paint.ts';
import { drawSkyLantern } from './sky.ts';
// 春, spring: the lanterns of the whole climb write it on the moon, one stroke after the other.

type Place = readonly [x: number, y: number];
// The nine strokes in the order in which they are written, in a square of 100 units
const STROKES: readonly (readonly Place[])[] = [
  [
    [22, 17],
    [79, 15],
  ],
  [
    [26, 31],
    [75, 29],
  ],
  [
    [7, 46],
    [93, 43],
  ],
  [
    [52, 1],
    [46, 28],
    [31, 51],
    [7, 69],
  ],
  [
    [58, 45],
    [73, 59],
    [95, 69],
  ],
  [
    [34, 62],
    [34, 99],
  ],
  [
    [34, 62],
    [68, 62],
    [68, 99],
  ],
  [
    [34, 79],
    [68, 79],
  ],
  [
    [34, 96],
    [68, 96],
  ],
];
const PITCH = 6.1;
function alongStroke(points: readonly Place[]): Place[] {
  const legs = points.slice(1).map(([x, y], k) => {
    const [fromX, fromY] = points[k];
    return { fromX, fromY, x, y, length: Math.hypot(x - fromX, y - fromY) };
  });
  const total = legs.reduce((sum, { length }) => sum + length, 0);
  const count = Math.round(total / PITCH);
  return Array.from({ length: count + 1 }, (_, k) => {
    let rest = (k / count) * total;
    const leg = legs.find(({ length }) => rest <= length + 0.01 || ((rest -= length), false));
    const { fromX, fromY, x, y, length } = leg ?? legs[legs.length - 1];
    const share = clamp(rest / length);
    return [between(fromX, x, share), between(fromY, y, share)] as const;
  });
}
// Where two strokes meet, one lantern is enough.
const PLACES = STROKES.flatMap(alongStroke).filter(
  ([x, y], k, all) =>
    !all.slice(0, k).some(([px, py]) => Math.hypot(px - x, py - y) < PITCH * 0.55),
);

function drawRedLantern(ctx: Context, x: number, y: number, light: number) {
  const sprite = cached('spring-lantern', 12, 14, (layer) => {
    const r = brush(layer);
    disc(r, 6, 7, 3.5, 3.7, '#8f2c33');
    disc(
      r,
      6,
      7,
      3,
      3.2,
      shade(r, [3, 0, 9, 0], ['#d43f3c', '#ff7a55', '#ffb36a', '#ff7a55', '#c9383c']),
    );
    r(4.4, 3, 3.2, 1.1, M.goldLight);
    r(4.4, 9.9, 3.2, 1.1, M.goldLight);
    r(5.7, 11, 0.6, 2, M.red);
  });
  glow(ctx, x, y, 8, '#ff7a45', 0.22 + light * 0.3);
  stamp(ctx, sprite, x - 6, y - 7);
}

const WRITING = 2.8;
const FLIGHT = 1.3;
export const WRITTEN = WRITING + FLIGHT;
export function drawSpringSign(
  ctx: Context,
  t: number,
  { moon: [middleX, middleY, radius = 0], reduced }: { moon: Moon; reduced: boolean },
) {
  const scale = (radius * 1.48) / 100;
  if (reduced || t > 0)
    glow(
      ctx,
      middleX,
      middleY,
      radius * 2,
      '#ffb25e',
      0.35 * (reduced ? 1 : during(t, 0.4, WRITTEN)),
    );
  PLACES.forEach(([px, py], k) => {
    const x = middleX + (px - 50) * scale,
      y = middleY + (py - 51) * scale;
    const come = reduced ? 1 : during(t, (k / PLACES.length) * WRITING, FLIGHT);
    if (come <= 0) return;
    // A slow shimmer runs over the finished sign.
    const light = reduced ? 0.5 : 0.5 + Math.sin(t * 2.2 - (px + py) * 0.05) * 0.5;
    if (come >= 1) drawRedLantern(ctx, x, y, light);
    else
      drawSkyLantern(
        ctx,
        between(middleX + (scatter(k * 5) - 0.5) * 420, x, come),
        between(250, y, come) - Math.sin(come * Math.PI) * 16,
        2,
      );
  });
}
