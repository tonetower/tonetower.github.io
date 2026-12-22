import type { Point } from '../types.ts';
import { hangingLantern } from './architecture.ts';
import { between, brush, clamp, disc, during, glow, scatter, type Context } from './paint.ts';
import { drawSkyLantern } from './sky.ts';
// A correct answer is drawn at the pitch it was spoken, as a line of light.

const GUIDE = { width: 100, middle: 18 };
// Tone guides describe a contour with M, L and Q. A second M starts a new stroke after a break.
export function toneStrokes(path: string): Point[][] {
  const strokes: Point[][] = [];
  let at: Point = { x: 0, y: 0 };
  for (const [, command, values] of path.matchAll(/([MLQ])([^MLQ]*)/g)) {
    const numbers = (values.match(/-?[\d.]+/g) ?? []).map(Number);
    const end = { x: numbers.at(-2) ?? at.x, y: numbers.at(-1) ?? at.y };
    if (command === 'M') strokes.push([]);
    else {
      const bend =
        command === 'Q'
          ? { x: numbers[0], y: numbers[1] }
          : { x: (at.x + end.x) / 2, y: (at.y + end.y) / 2 };
      const steps = 24;
      for (let step = strokes.at(-1)?.length ? 1 : 0; step <= steps; step++) {
        const t = step / steps;
        strokes.at(-1)?.push({
          x: (1 - t) ** 2 * at.x + 2 * t * (1 - t) * bend.x + t ** 2 * end.x,
          y: (1 - t) ** 2 * at.y + 2 * t * (1 - t) * bend.y + t ** 2 * end.y,
        });
      }
    }
    at = end;
  }
  return strokes;
}

const known = new Map<string, Point[][]>();
function strokesOf(path: string) {
  const strokes = known.get(path) ?? toneStrokes(path);
  known.set(path, strokes);
  return strokes;
}

interface Contour {
  // One guide path for every syllable that was asked for.
  tones: readonly string[];
  x: number;
  y: number;
  width: number;
  height: number;
  // How much of the line has been drawn, and how far it has been pulled flat or together.
  drawn: number;
  alpha?: number;
  place?: (point: Point) => Point;
}
export function drawContour(
  ctx: Context,
  { tones, x, y, width, height, drawn, alpha = 1, place = (point) => point }: Contour,
) {
  if (!tones.length || drawn <= 0 || alpha <= 0) return;
  const r = brush(ctx);
  const share = width / tones.length;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  let head: Point | undefined;
  tones.forEach((path, syllable) => {
    for (const stroke of strokesOf(path))
      for (let k = 1; k < stroke.length; k++) {
        const [a, b] = [stroke[k - 1], stroke[k]].map((point) => ({
          along: (syllable + point.x / GUIDE.width) / tones.length,
          down: (point.y - GUIDE.middle) / GUIDE.middle,
        }));
        if (a.along > drawn) return;
        const steps = Math.max(1, Math.ceil(((b.along - a.along) * width) / 2));
        for (let step = 0; step < steps; step++) {
          const along = between(a.along, b.along, step / steps);
          if (along > drawn) return;
          const at = place({
            x: x + along * width,
            y: y + between(a.down, b.down, step / steps) * height,
          });
          const inner = ((along * width) % share) / share;
          const thick = 2 + Math.sin(inner * Math.PI) * 2;
          if ((k + step) % 3 === 0) glow(ctx, at.x, at.y, 16, '#ffb35c', 0.22);
          r(at.x, at.y - thick / 2 - 1, 3, thick + 2, '#ffb45f');
          r(at.x, at.y - thick / 2, 3, thick, '#fff6d8');
          head = at;
        }
      }
  });
  if (head && drawn < 1) {
    glow(ctx, head.x, head.y, 26, '#ffd79a', 0.8);
    disc(r, head.x, head.y, 3, 3, '#ffffff');
  }
  ctx.globalAlpha = before;
}

// The line gathers into a paper lantern, which then takes its place in the sky.
export function drawToneLantern(
  ctx: Context,
  {
    tones,
    elapsed,
    x,
    y,
    width,
    home,
    time,
  }: {
    tones: readonly string[];
    elapsed: number;
    x: number;
    y: number;
    width: number;
    home: Point & { size: number };
    time: number;
  },
) {
  const gather = during(elapsed, 0.72, 0.3),
    fly = during(elapsed, 0.98, 0.9);
  const middle = { x: x + width / 2, y };
  drawContour(ctx, {
    tones,
    x,
    y,
    width,
    height: 20,
    drawn: during(elapsed, 0, 0.55),
    alpha: 1 - gather,
    place: (point) => ({
      x: between(point.x, middle.x, gather),
      y: between(point.y, middle.y, gather),
    }),
  });
  if (gather < 0.5) return;
  const shown = clamp((gather - 0.5) * 2);
  const px = between(middle.x, home.x, fly) + Math.sin(fly * Math.PI) * 14,
    py = between(middle.y, home.y, fly);
  glow(ctx, px, py, 44 - fly * 20, '#ffb35c', 0.6 * shown);
  if (fly < 0.6)
    hangingLantern(brush(ctx), px, py, between(1.8, 0.9, fly / 0.6), [
      '#c9763f',
      '#ffb45f',
      '#fff0bd',
    ]);
  else drawSkyLantern(ctx, px, py, fly < 0.95 ? 3 : home.size);
  const r = brush(ctx);
  for (let k = 0; k < 10; k++) {
    const age = (time * 0.8 + scatter(k)) % 1;
    ctx.globalAlpha = (1 - age) * shown * (1 - fly);
    r(px + (scatter(k + 4) - 0.5) * 20, py + 6 + age * 24, 1, 2, '#ffe0a0');
  }
  ctx.globalAlpha = 1;
}
