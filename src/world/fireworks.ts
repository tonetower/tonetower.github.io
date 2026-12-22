import { M } from './palette.ts';
import {
  along,
  between,
  brush,
  clamp,
  disc,
  glow,
  scatter,
  thread,
  type Context,
} from './paint.ts';
// Quiet fireworks: they open slowly, sag a little and go out.

type Kind = 'peony' | 'willow' | 'ring';
interface Firework {
  x: number;
  y: number;
  reach: number;
  colors: readonly [string, string];
  age: number;
  kind?: Kind;
}
const RAYS: Record<Kind, number> = { peony: 26, willow: 18, ring: 16 };
export function drawFirework(ctx: Context, { x, y, reach, colors, age, kind = 'peony' }: Firework) {
  const r = brush(ctx);
  const slow = kind === 'willow' ? 1.5 : 1;
  const open = 1 - (1 - clamp(age / (0.9 * slow))) ** 3;
  const fade = 1 - clamp((age - 0.7 * slow) / (1.5 * slow));
  if (fade <= 0) return;
  if (age < 0.6) glow(ctx, x, y, reach * 2.6, colors[0], 0.5 * (1 - age / 0.6));
  const sag = kind === 'willow' ? 9 : 3.4;
  const rays = RAYS[kind];
  for (let ray = 0; ray < rays; ray++) {
    const turn = (ray / rays) * Math.PI * 2 + (kind === 'willow' ? scatter(ray) * 0.3 : 0);
    const ring = kind === 'ring' ? 1 : ray % 2 ? 0.6 : 1;
    const far = reach * open * ring * (kind === 'willow' ? 0.75 + scatter(ray + 4) * 0.3 : 1);
    const at = (back: number) =>
      [
        x + Math.cos(turn) * far * back,
        y + Math.sin(turn) * far * back + age * age * sag * back ** 2,
      ] as const;
    const color = colors[ray % 2];
    const tail = kind === 'ring' ? 0.86 : kind === 'willow' ? 0.15 : 0.4;
    // A spark with a tail that thins out behind it
    ctx.globalAlpha = fade * 0.42;
    thread(
      r,
      along(5, (share) => at(between(tail, 1, share))),
      0.7,
      color,
    );
    ctx.globalAlpha = fade;
    thread(r, [at(between(tail, 1, 0.6)), at(1)], 1.1, color);
    disc(r, at(1)[0], at(1)[1] - 0.5, 1.1, 0.85, '#ffffff');
    if (kind === 'ring') disc(r, at(0.5)[0], at(0.5)[1], 0.9, 0.7, colors[1]);
  }
  ctx.globalAlpha = 1;
}

const COLORS = [
  [M.goldLight, '#ff9f8f'],
  ['#9fe0d0', M.goldLight],
  ['#ffb3a0', M.paperLight],
  ['#c9b8ff', '#ffd3c6'],
] as const;
const KINDS: readonly Kind[] = ['peony', 'willow', 'ring', 'peony', 'willow'];
const PAUSE = 0.62;
const LIFE = 3.8;
// One after the other, on both sides of the moon, for as long as somebody watches.
export function drawFireworks(ctx: Context, time: number, moon: readonly [number, number, number]) {
  const [middle, , radius] = moon;
  const near = middle - radius - 34,
    far = middle + radius + 34;
  const newest = Math.floor(time / PAUSE);
  for (let k = Math.max(0, newest - Math.ceil(LIFE / PAUSE)); k <= newest; k++) {
    // Every now and then the sky rests.
    if (k > 6 && k % 9 > 6) continue;
    const place = 24 + ((k * 0.618034 + 0.12) % 1) * (near - 24 + 456 - far);
    drawFirework(ctx, {
      x: place < near ? place : place - near + far,
      y: 26 + scatter(k + 3) * 52,
      reach: 24 + scatter(k + 8) * 24,
      colors: COLORS[k % COLORS.length],
      kind: KINDS[k % KINDS.length],
      age: time - k * PAUSE,
    });
  }
}
