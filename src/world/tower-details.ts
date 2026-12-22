import type { Point, WorldFrame } from '../types.ts';
import { eave } from './architecture.ts';
import { ACCENTS, M, P } from './palette.ts';
import { brush, cached, disc, glow, stamp, type Context } from './paint.ts';
import { HEART_PREVIEW_SECONDS } from './world-motion.ts';
// Signs that belong to the game rather than to the place: floor, lives and one shy creature.
const heart = ['11011', '11111', '01110', '00100'];
const heartPickup = 1.1;
const heartArrival = 1.45;

export function drawLabel(
  ctx: Context,
  value: string | number,
  x: number,
  y: number,
  color: string,
  size = 8,
) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(value), Math.round(x), Math.round(y));
}

const GAUGE = { x: 465, top: 34, storey: 38, width: 34, height: 220 };
// The whole tower in small: one window for every floor, five districts of twenty.
export function drawFloorGauge(ctx: Context, s: WorldFrame) {
  if (s.practice) return;
  const r = brush(ctx),
    cleared = Math.max(0, Math.min(100, s.progress || 0)),
    floor = Math.min(100, (s.floor ?? cleared) + 1);
  const wideOf = (tier: number) => 17 + tier * 2;
  const tower = cached('floor-gauge', GAUGE.width, GAUGE.height, (layer) => {
    const paint = brush(layer);
    const cx = GAUGE.width / 2;
    paint(cx - 1, 8, 2, 14, M.gold);
    disc(paint, cx, 10, 2, 2, M.goldLight);
    for (let tier = 4; tier >= 0; tier--) {
      const wide = wideOf(tier),
        top = GAUGE.top - 6 + tier * GAUGE.storey;
      paint(cx - wide / 2 - 1, top, wide + 2, 33, M.ink);
      paint(cx - wide / 2, top, wide, 32, '#4a3350');
      for (const post of [cx - wide / 2, cx + wide / 2 - 1]) paint(post, top, 1, 32, M.red);
      eave(paint, cx, top + 2, wide + 7, 6);
    }
    paint(2, GAUGE.height - 5, GAUGE.width - 4, 4, M.ink);
    paint(3, GAUGE.height - 5, GAUGE.width - 6, 3, M.stone);
    paint(3, GAUGE.height - 5, GAUGE.width - 6, 1, M.stoneLight);
  });
  stamp(ctx, tower, GAUGE.x - GAUGE.width / 2, 6);
  for (let tier = 0; tier < 5; tier++)
    for (let row = 0; row < 4; row++)
      for (let column = 0; column < 5; column++) {
        const index = (4 - tier) * 20 + (3 - row) * 5 + column,
          x = GAUGE.x - 7 + column * 3,
          y = GAUGE.top + 6 + tier * GAUGE.storey + row * 6;
        if (index === floor - 1 && cleared < 100) {
          glow(ctx, x + 1, y + 1, 9, M.flame, 0.7);
          r(x - 1, y - 1, 4, 5, '#ffffff');
        }
        r(x, y, 2, 3, index < cleared ? ACCENTS[4 - tier][1] : P.shade);
      }
  r(3, 1, 86, 16, P.dark);
  r(3, 1, 86, 1, P.stone);
  r(3, 16, 86, 1, P.shade);
  drawLabel(ctx, 'FLOOR ' + String(floor).padStart(2, '0') + ' / 100', 46, 12, P.cream, 9);
}

export function drawTowerHearts(
  ctx: Context,
  s: WorldFrame,
  {
    x = 101,
    y = 5,
    scale = 2,
    dropSource,
  }: { x?: number; y?: number; scale?: number; dropSource?: Point } = {},
) {
  if (s.lives === undefined) return;
  const r = brush(ctx),
    max = s.maxLives || 4;
  const width = s.lives === null ? 24 : max * (scale * 5 + 3) - 3;
  // An opaque plaque separates the HUD from masonry, banners and moving scenery.
  r(x - 6, y - 4, width + 12, scale * 4 + 8, P.dark);
  r(x - 6, y - 4, width + 12, 1, P.stone);
  r(x - 6, y - 3, 1, scale * 4 + 6, P.shade);
  r(x + width + 5, y - 3, 1, scale * 4 + 6, P.shade);
  r(x - 6, y + scale * 4 + 3, width + 12, 1, P.shade);
  if (s.lives === null) {
    drawLabel(ctx, '∞', x + 12, y + scale * 2 + 6, P.cream, 16);
    return;
  }
  const elapsed = s.elapsed || 0,
    rest = s.restTime;
  const recovered = s.recovered || 0,
    previous = s.lives - recovered;
  const drop = s.heartDrop && s.phase === 'correct' && recovered === 1;
  const visible =
    rest !== undefined
      ? s.reduced
        ? s.lives
        : Math.min(s.lives, previous + Math.floor(Math.max(0, rest) / 0.25))
      : s.phase === 'landing'
        ? previous
        : s.lives;
  const drawHeart = (hx: number, hy: number, color: string, empty = false, size = scale) => {
    const shape = (dx: number, dy: number, ink: string) => {
      for (let yy = 0; yy < 4; yy++)
        for (let xx = 0; xx < 5; xx++)
          if (heart[yy][xx] === '1') r(hx + xx * size + dx, hy + yy * size + dy, size, size, ink);
    };
    const outline = empty ? P.stone : '#ffbeb0';
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      shape(dx, dy, outline);
    shape(0, 0, empty ? P.dark : color);
    if (!empty) r(hx + 1, hy + 1, Math.max(1, size - 1), 1, P.cream);
  };
  for (let i = 0; i < max; i++) {
    const hx = x + i * (scale * 5 + 3),
      fresh = i >= previous && i < s.lives && recovered > 0;
    const age =
      rest !== undefined ? rest - (i - previous) * 0.25 : elapsed - 0.25 - (i - previous) * 0.14;
    const arrived =
      !fresh || s.reduced || (drop ? elapsed >= heartArrival || !dropSource : age > 0.5);
    const filled = i < visible && arrived;
    const pulse = !s.reduced && (drop ? elapsed < heartArrival + 0.15 : age < 0.8);
    drawHeart(hx, y, fresh && pulse ? P.cream : P.red, !filled);
    if (!drop && fresh && !s.reduced && age >= 0 && age < 0.8) {
      const p = Math.min(1, age / 0.5),
        ease = 1 - (1 - p) * (1 - p);
      drawHeart(hx + (1 - ease) * 34, y + (1 - ease) * 38 - Math.sin(p * Math.PI) * 12, P.cream);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const distance = Math.max(0, age - 0.25) * 24;
        r(
          hx + 6 + Math.cos(a) * distance,
          y + 5 + Math.sin(a) * distance,
          2,
          2,
          k % 2 ? P.gold : P.teal,
        );
      }
    }
  }
  const revealTime = s.scene === 'rail' ? 0 : HEART_PREVIEW_SECONDS;
  if (
    dropSource &&
    (s.heartAhead || (drop && (s.reduced || (elapsed >= revealTime && elapsed < heartArrival))))
  ) {
    const progress =
      s.heartAhead || s.reduced
        ? 0
        : Math.max(0, (elapsed - heartPickup) / (heartArrival - heartPickup));
    const targetX = x + previous * (scale * 5 + 3) + (scale * 5) / 2;
    const cx = dropSource.x + (targetX - dropSource.x) * progress;
    const cy =
      dropSource.y + (y + scale * 2 - dropSource.y) * progress - 18 * Math.sin(Math.PI * progress);
    const size = Math.round(4 + (scale - 4) * progress);
    glow(ctx, cx, cy, 24, M.flame, 0.6);
    drawHeart(cx - (size * 5) / 2, cy - size * 2, P.red, false, size);
  }
  if (drop && (s.reduced || !dropSource || elapsed >= heartPickup)) {
    const badge = x + width + 18;
    r(badge - 9, y - 3, 18, 13, P.dark);
    drawLabel(ctx, '+1', badge, y + scale * 2, P.cream, 11);
  }
  // A lost heart lifts out of its empty slot, then breaks into four soft sparks.
  if (
    s.phase === 'review' &&
    (s.reason === 'tone' || s.reason === 'timeout') &&
    !s.reduced &&
    elapsed < 1.4
  ) {
    const p = Math.min(1, elapsed / 1.4),
      hx = x + s.lives * (scale * 5 + 3),
      hy = y - p * 15;
    if (p < 0.55) drawHeart(hx, hy, P.red);
    else
      for (let k = 0; k < 4; k++)
        r(
          hx + 6 + (k % 2 ? 1 : -1) * (p - 0.5) * 22,
          hy + 4 + (k < 2 ? -1 : 1) * (p - 0.5) * 15,
          3,
          3,
          k % 2 ? P.cream : P.red,
        );
  }
}

// A shy dust creature: stepped fur, a lit face and ears that perk up as it peeks.
export function drawDustCreature(
  ctx: Context,
  { x, y, time, reduced }: Point & { time: number; reduced: boolean },
) {
  const r = brush(ctx),
    peek = reduced ? 1 : Math.min(1, Math.max(0, (time - 0.2) / 0.35));
  const cy = y - 9 + (1 - peek) * 8,
    bob = reduced ? 0 : Math.round(Math.sin(time * 5));
  r(x - 11, cy + 8, 23, 2, M.ink);
  r(x - 10, cy - 8 + bob, 21, 13, M.ink);
  r(x - 7, cy - 13 + bob, 15, 21, M.ink);
  r(x - 9, cy - 7 + bob, 19, 11, '#706186');
  r(x - 6, cy - 12 + bob, 13, 18, '#9690b9');
  for (const [ear, top, tall] of [
    [-8, -17, 8],
    [5, -16, 8],
  ]) {
    r(x + ear, cy + top + bob, 4, tall, M.ink);
    r(x + ear + 1, cy + top + 1 + bob, 2, tall - 1, '#b4b2dc');
  }
  r(x - 5, cy - 11 + bob, 8, 2, '#b4b2dc');
  r(x - 6, cy - 7 + bob, 5, 5, P.cream);
  r(x + 3, cy - 7 + bob, 4, 5, P.cream);
  r(x - 4, cy - 5 + bob, 2, 3, M.ink);
  r(x + 3, cy - 5 + bob, 2, 3, M.ink);
  r(x - 8, cy - 1 + bob, 3, 2, P.red);
  r(x + 6, cy - 1 + bob, 3, 2, P.red);
  r(x - 1, cy + 1 + bob, 3, 2, M.ink);
  r(x - 7, cy + 6, 4, 3, '#706186');
  r(x + 4, cy + 6, 4, 3, '#706186');
}
