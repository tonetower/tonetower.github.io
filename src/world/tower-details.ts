import type { Point, WorldFrame } from '../types.ts';
import { eave } from './architecture.ts';
import { ACCENTS, M, P } from './palette.ts';
import { brush, cached, disc, during, glow, stamp, type Context } from './paint.ts';
import { HEART_PREVIEW_SECONDS } from './world-motion.ts';
// Signs that belong to the game rather than to the place: floor, lives and one shy creature.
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

// A shy dust creature: soft fur, a lit face and ears that perk up as it peeks.
export function drawDustCreature(
  ctx: Context,
  { x, y, time, reduced }: Point & { time: number; reduced: boolean },
) {
  const peek = reduced ? 1 : during(time, 0.2, 0.35);
  const bob = reduced ? 0 : Math.sin(time * 5) * 0.8;
  const blink = !reduced && time % 3.1 > 2.95;
  const ground = y + (1 - peek) * 8,
    cy = ground - 10 + bob;
  disc(brush(ctx), x, y, 12, 1.4, 'rgba(10,17,34,.35)');
  const pill = (
    [px, py, w, h]: readonly [number, number, number, number],
    round: number,
    fill: string,
    rim = false,
  ) => {
    ctx.beginPath();
    ctx.roundRect(x + px, py, w, h, round);
    if (rim) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = M.ink;
      ctx.stroke();
    }
    ctx.fillStyle = fill;
    ctx.fill();
  };
  for (const foot of [-6.5, 2]) pill([foot, ground - 3.4, 4.5, 3.4], 1.5, '#706186', true);
  for (const [ear, tall] of [
    [-7.5, 9],
    [4, 8.2],
  ])
    pill([ear, cy - 6 - tall, 3.6, tall + 2], 1.7, '#b4b2dc', true);
  pill([-9.5, cy - 9.5, 19, 17.5], 7, '#9690b9', true);
  ctx.save();
  ctx.clip();
  // The lower half lies in its own shadow.
  ctx.beginPath();
  ctx.rect(x - 10, cy - 10, 20, 19);
  ctx.ellipse(x, cy - 2.5, 10.5, 7.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#706186';
  ctx.fill('evenodd');
  ctx.restore();
  pill([-9.5, cy - 9.5, 19, 9], 7, '#9690b9');
  pill([-5, cy - 8, 7, 1.3], 0.65, '#b4b2dc');
  for (const eye of [-6.5, 1.5]) {
    if (blink) pill([eye + 0.6, cy - 2.4, 3.8, 1], 0.5, M.ink);
    else {
      pill([eye, cy - 5, 5, 5.5], 1.8, P.cream);
      pill([eye + 1.5, cy - 3.8, 2, 3.3], 0.9, M.ink);
    }
  }
  for (const cheek of [-8.3, 5]) pill([cheek, cy + 0.8, 3.3, 1.9], 0.9, P.red);
  pill([-1.5, cy + 2.4, 3, 1.2], 0.6, M.ink);
}
