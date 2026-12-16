import { drawGlow } from './pixel-art.js';
import { HEART_PREVIEW_SECONDS } from './world-motion.js';
const districtColors = (P) => [P.grass, P.water, P.gold, P.leaf, '#b4b2dc'];
const heart = ['11011', '11111', '01110', '00100'];
const heartPickup = 1.1;
const heartArrival = 1.45;
function pixels(ctx) {
  return (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(
      Math.round(x),
      Math.round(y),
      Math.max(0, Math.round(w)),
      Math.max(0, Math.round(h)),
    );
  };
}
function label(ctx, value, x, y, color, size = 8) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(value), Math.round(x), Math.round(y));
}

export function drawFloorGauge(ctx, s, P) {
  if (s.practice) return;
  const r = pixels(ctx),
    cleared = Math.max(0, Math.min(100, s.progress || 0)),
    floor = Math.min(100, (s.floor ?? cleared) + 1),
    colors = districtColors(P),
    limestone = '#dcb68d',
    masonry = '#9d746c',
    recess = '#493d50';
  // The complete silhouette stays visible: one window per floor, five districts of twenty.
  r(0, 16, 31, 208, P.dark);
  for (let tier = 0; tier < 5; tier++) {
    const width = 18 + tier * 2,
      x = 15 - width / 2,
      y = 31 + tier * 35;
    r(x, y, width, 33, masonry);
    r(x + 2, y + 2, width - 4, 29, recess);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 5; col++) {
        const index = (4 - tier) * 20 + (3 - row) * 5 + col,
          wx = x + 3 + (col * (width - 6)) / 5,
          wy = y + 5 + row * 6;
        r(wx, wy, 2, 3, index < cleared ? colors[4 - tier] : P.shade);
        if (index < cleared) r(wx, wy, 1, 1, P.cream);
        if (index === floor - 1 && cleared < 100) r(wx - 1, wy - 1, 4, 1, P.teal);
      }
    r(x - 2, y - 3, width + 4, 2, limestone);
    r(x - 4, y - 1, width + 8, 2, masonry);
  }
  r(11, 24, 8, 5, masonry);
  r(14, 18, 2, 6, P.gold);
  r(2, 207, 26, 4, limestone);
  r(10, 199, 10, 8, masonry);
  const currentY = 197 - ((floor - 1) / 99) * 166;
  r(28, currentY - 2, 3, 5, P.cream);
  r(25, currentY - 1, 3, 3, P.teal);
  r(2, 0, 109, 13, P.dark);
  label(ctx, 'FLOOR ' + String(floor).padStart(2, '0') + ' / 100', 56, 10, P.cream, 8);
}

export function drawTowerHearts(ctx, s, P, { x = 94, y = 20, scale = 3, dropSource } = {}) {
  if (s.lives === undefined) return;
  const r = pixels(ctx),
    max = s.maxLives || 4;
  const width = s.lives === null ? 24 : max * (scale * 5 + 3) - 3;
  // An opaque plaque separates the HUD from masonry, banners and moving scenery.
  r(x - 6, y - 4, width + 12, scale * 4 + 8, P.dark);
  r(x - 6, y - 4, width + 12, 1, P.stone);
  r(x - 6, y - 3, 1, scale * 4 + 6, P.shade);
  r(x + width + 5, y - 3, 1, scale * 4 + 6, P.shade);
  r(x - 6, y + scale * 4 + 3, width + 12, 1, P.shade);
  if (s.lives === null) {
    label(ctx, '∞', x + 12, y + 12, P.cream, 16);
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
  const drawHeart = (hx, hy, color, empty = false, size = scale) => {
    const shape = (dx, dy, ink) => {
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
    drawGlow(ctx, cx, cy, P, 1.25);
    drawHeart(cx - (size * 5) / 2, cy - size * 2, P.red, false, size);
  }
  if (drop && (s.reduced || !dropSource || elapsed >= heartPickup)) {
    const badge = x + width + 18;
    r(badge - 9, y - 3, 18, 13, P.dark);
    label(ctx, '+1', badge, y + scale * 2, P.cream, 11);
  }
  // A lost heart lifts out of its empty slot, then breaks into four soft sparks.
  if (
    s.phase === 'review' &&
    ['tone', 'timeout'].includes(s.reason) &&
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
