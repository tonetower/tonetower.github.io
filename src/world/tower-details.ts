import type { Point, WorldFrame } from '../types.ts';
import { eave } from './architecture.ts';
import { ACCENTS, M, P, materialsOf } from './palette.ts';
import { brush, cached, disc, glow, snap, stamp, type Context } from './paint.ts';
import { HEART_PREVIEW_SECONDS } from './world-motion.ts';
// Signs that belong to the game rather than to the place: floor and lives.
const heartPickup = 1.1;
const heartArrival = 1.45;

// A heart in a box five units wide and four high, times its size.
function heartShape(ctx: Context, x: number, y: number, size: number, grow = 0) {
  const [cx, w, h] = [x + size * 2.5, size * 2.5 + grow, size * 4 + grow * 2];
  const top = y - grow;
  ctx.beginPath();
  ctx.moveTo(cx, top + h * 0.24);
  ctx.bezierCurveTo(cx - w * 0.34, top - h * 0.12, cx - w, top - h * 0.02, cx - w, top + h * 0.34);
  ctx.bezierCurveTo(cx - w, top + h * 0.64, cx - w * 0.4, top + h * 0.8, cx, top + h);
  ctx.bezierCurveTo(cx + w * 0.4, top + h * 0.8, cx + w, top + h * 0.64, cx + w, top + h * 0.34);
  ctx.bezierCurveTo(cx + w, top - h * 0.02, cx + w * 0.34, top - h * 0.12, cx, top + h * 0.24);
  ctx.closePath();
}

export function drawHeart(
  ctx: Context,
  { x, y, size, color, empty = false }: Point & { size: number; color: string; empty?: boolean },
) {
  heartShape(ctx, x, y, size, 0.9);
  ctx.fillStyle = empty ? P.stone : '#ffd3c6';
  ctx.fill();
  heartShape(ctx, x, y, size);
  ctx.fillStyle = empty ? P.dark : color;
  ctx.fill();
  if (!empty)
    disc(brush(ctx), x + size * 1.2, y + size * 0.95 - 0.5, size * 0.55, size * 0.3, '#fff3ea');
}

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
  ctx.fillText(String(value), snap(x), snap(y));
}

// Where the run stands, in the top corner of both games. The hearts follow beside it.
export const HEARTS_BESIDE_SIGN = 73;
export function drawStepSign(ctx: Context, text: string, top = 0) {
  const r = brush(ctx);
  const width = text.length * 5.45 + 4.5;
  r(3, top + 1, width, 16, P.dark);
  r(3, top + 1, width, 1, P.stone);
  r(3, top + 16, width, 1, P.shade);
  drawLabel(ctx, text, 3 + width / 2, top + 12, P.cream, 9);
}

const GAUGE = { x: 465, top: 34, storey: 38, width: 34, height: 220 };
const floorNumber = (s: WorldFrame) => Math.min(100, (s.floor ?? s.progress) + 1);
// The whole tower in small: one window for every floor, five districts of twenty.
export function drawFloorGauge(ctx: Context, s: WorldFrame) {
  if (s.practice) return;
  const r = brush(ctx),
    cleared = Math.max(0, Math.min(100, s.progress || 0)),
    floor = floorNumber(s);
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
      eave(paint, cx, top + 2, wide + 7, 6, { materials: materialsOf(4 - tier) });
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
          { x, y } = gaugeWindow(index + 1);
        if (index === floor - 1 && cleared < 100) {
          glow(ctx, x + 1, y + 1, 9, M.flame, 0.7);
          r(x - 1, y - 1, 4, 5, '#ffffff');
        }
        r(x, y, 2, 3, index < cleared ? ACCENTS[4 - tier][1] : P.shade);
      }
}
// The window of a floor in the small tower, in units of the 480 by 240 scene
export function gaugeWindow(floor: number): Point {
  const index = Math.max(1, Math.min(100, floor)) - 1,
    tier = 4 - Math.floor(index / 20),
    row = 3 - Math.floor((index % 20) / 5);
  return {
    x: GAUGE.x - 7 + (index % 5) * 3,
    y: GAUGE.top + 6 + tier * GAUGE.storey + row * 6,
  };
}
export function drawFloorSign(ctx: Context, s: WorldFrame) {
  if (!s.practice) drawStepSign(ctx, 'FLOOR ' + String(floorNumber(s)).padStart(2, '0'));
}

export function drawTowerHearts(
  ctx: Context,
  s: WorldFrame,
  {
    x = HEARTS_BESIDE_SIGN,
    y = 5,
    dropSource,
  }: { x?: number; y?: number; dropSource?: Point } = {},
) {
  if (s.lives === undefined) return;
  const r = brush(ctx),
    max = s.maxLives || 4,
    scale = 2;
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
  const life = (hx: number, hy: number, color: string, empty = false, size = scale) =>
    drawHeart(ctx, { x: hx, y: hy, size, color, empty });
  for (let i = 0; i < max; i++) {
    const hx = x + i * (scale * 5 + 3),
      fresh = i >= previous && i < s.lives && recovered > 0;
    const age =
      rest !== undefined ? rest - (i - previous) * 0.25 : elapsed - 0.25 - (i - previous) * 0.14;
    const arrived =
      !fresh || s.reduced || (drop ? elapsed >= heartArrival || !dropSource : age > 0.5);
    const filled = i < visible && arrived;
    const pulse = !s.reduced && (drop ? elapsed < heartArrival + 0.15 : age < 0.8);
    life(hx, y, fresh && pulse ? P.cream : P.red, !filled);
    if (!drop && fresh && !s.reduced && age >= 0 && age < 0.8) {
      const p = Math.min(1, age / 0.5),
        ease = 1 - (1 - p) * (1 - p);
      life(hx + (1 - ease) * 34, y + (1 - ease) * 38 - Math.sin(p * Math.PI) * 12, P.cream);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const distance = Math.max(0, age - 0.25) * 24;
        const [px, py] = [hx + 6 + Math.cos(a) * distance, y + 5 + Math.sin(a) * distance];
        disc(r, px, py, 1.1, 0.9, k % 2 ? P.gold : P.teal);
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
    const size = 4 + (scale - 4) * progress;
    glow(ctx, cx, cy, 24, M.flame, 0.6);
    life(cx - (size * 5) / 2, cy - size * 2, P.red, false, size);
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
    if (p < 0.55) life(hx, hy, P.red);
    else
      for (let k = 0; k < 4; k++)
        disc(
          r,
          hx + 6 + (k % 2 ? 1 : -1) * (p - 0.5) * 22,
          hy + 4 + (k < 2 ? -1 : 1) * (p - 0.5) * 15,
          1.6,
          1.3,
          k % 2 ? P.cream : P.red,
        );
  }
}
