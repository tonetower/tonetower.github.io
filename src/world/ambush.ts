import type { Point } from '../types.ts';
import { drawNian } from './nian.ts';
import { M } from './palette.ts';
import { between, brush, clamp, disc, during, glow, scatter, type Context } from './paint.ts';
import { drawSprout, type SproutPose } from './sprout.ts';
// Behind every wrong answer sits the little Nian. It leaps out, roars and bowls the sprout over.

const LEAP = 0.3;
const HIT = 0.55;
const DOWN = 1.2;
const DIZZY = 2.6;

// First two eyes in the dark, then the leap, then a very pleased beast.
export function drawAmbush(
  ctx: Context,
  { x, y, toward, elapsed, reduced }: Point & { toward: Point; elapsed: number; reduced: boolean },
) {
  const direction = toward.x < x ? -1 : 1;
  if (reduced) {
    drawNian(ctx, x, y, { reduced, mood: 'smug', direction });
    return;
  }
  const r = brush(ctx);
  if (elapsed < LEAP) {
    if (elapsed > 0.12)
      for (const side of [-6, 4]) disc(r, x + side + 1, y - 22, 1.6, 2, M.goldLight);
    return;
  }
  const leap = during(elapsed, LEAP, 0.2),
    back = during(elapsed, 1.15, 0.35);
  const pleased = elapsed > 1.5 ? Math.max(0, Math.sin((elapsed - 1.5) * 5)) * 3 : 0;
  drawNian(ctx, x + direction * 12 * (leap - back), y, {
    time: elapsed,
    direction,
    mood: elapsed < 1.2 ? 'roar' : 'smug',
    lift: Math.sin(leap * Math.PI) * 11 + Math.sin(back * Math.PI) * 5 + pleased,
  });
  drawRoar(ctx, { x: x + direction * 22, y: y - 17 }, toward, elapsed - 0.4);
}

// Rings of noise that travel all the way to the sprout
function drawRoar(ctx: Context, mouth: Point, toward: Point, age: number) {
  if (age < 0 || age > 0.9) return;
  const turn = Math.atan2(toward.y - 16 - mouth.y, toward.x - mouth.x);
  const far = Math.min(90, Math.hypot(toward.x - mouth.x, toward.y - mouth.y));
  const before = ctx.globalAlpha;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const share = (age - k * 0.11) / 0.45;
    if (share <= 0 || share >= 1) continue;
    ctx.globalAlpha = before * (1 - share) * 0.9;
    ctx.beginPath();
    ctx.arc(mouth.x, mouth.y, 6 + share * far, turn - 0.5, turn + 0.5);
    ctx.lineWidth = 3.4 * (1 - share) + 0.8;
    ctx.strokeStyle = k % 2 ? '#ffc46c' : '#fff6dc';
    ctx.stroke();
  }
  ctx.globalAlpha = before;
}

// The sprout flies back to where it came from and sits there seeing stars.
export function drawBowledOver(
  ctx: Context,
  { from, to, elapsed, pose }: { from: Point; to: Point; elapsed: number; pose: SproutPose },
) {
  const flight = clamp((elapsed - HIT) / (DOWN - HIT));
  const direction = from.x < to.x ? -1 : 1;
  if (flight < 1) {
    const x = between(from.x, to.x, flight),
      y = between(from.y, to.y, flight) - Math.sin(flight * Math.PI) * 26;
    ctx.save();
    ctx.translate(x, y - 15);
    ctx.rotate(-direction * flight * Math.PI * 2);
    drawSprout(ctx, 0, 15, { ...pose, mood: 'sad', seated: true, direction });
    ctx.restore();
    return;
  }
  const dizzy = elapsed < DIZZY;
  drawSprout(ctx, to.x, to.y, { ...pose, mood: 'sad', seated: dizzy, direction });
  if (!dizzy) return;
  const r = brush(ctx);
  const dust = (elapsed - DOWN) / 0.5;
  if (dust < 1)
    for (let k = 0; k < 6; k++) {
      ctx.globalAlpha = 0.5 * (1 - dust);
      const out = (k < 3 ? -1 : 1) * (7 + dust * (9 + (k % 3) * 5));
      const size = 1.6 + dust * 2.6;
      disc(r, to.x + out, to.y - 2 - scatter(k) * 5 * dust, size, size * 0.8, '#d9c7d8');
    }
  for (let k = 0; k < 3; k++) {
    const turn = elapsed * 5 + (k / 3) * Math.PI * 2;
    const [x, y] = [to.x + Math.cos(turn) * 12, to.y - 33 + Math.sin(turn) * 3];
    ctx.globalAlpha = clamp((DIZZY - elapsed) / 0.4);
    glow(ctx, x, y, 7, M.flame, 0.6);
    drawStar(ctx, x, y, 2.6);
  }
  ctx.globalAlpha = 1;
}
function drawStar(ctx: Context, x: number, y: number, size: number) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const reach = k % 2 ? size * 0.45 : size;
    const turn = (k / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = M.goldLight;
  ctx.fill();
}
export const isBowledOver = (s: { result: string; elapsed: number; reduced: boolean }) =>
  s.result === 'wrong' && !s.reduced && s.elapsed >= HIT;
