import type { WorldFrame } from '../types.ts';
import {
  balusters,
  bonsai,
  eave,
  hangingLantern,
  moonGate,
  pagoda,
  planks,
} from './architecture.ts';
import { ACCENTS, M } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  between,
  brush,
  cached,
  clamp,
  disc,
  during,
  ease,
  glow,
  scatter,
  settleDusk,
  stamp,
  thread,
  type Context,
} from './paint.ts';
import { drawBigLantern } from './big-lantern.ts';
import { drawBridge, drawTramStop } from './skyrail-world.ts';
import { drawTram } from './skyrail-tram.ts';
import { drawHeaven, drawKoi, drawSkyLantern, paintRock, viewOf } from './sky.ts';
import { drawSprout } from './sprout.ts';
// The end of a finished run: first light, a hundred lanterns, and the koi comes to look.

const DAWN = 4;
export function drawFinale(ctx: Context, s: WorldFrame) {
  const t = s.reduced ? 12 : Math.max(0, s.elapsed || 0);
  const time = s.reduced ? 0 : t;
  const rail = s.scene === 'rail';
  drawHeaven(ctx, {
    district: DAWN,
    time,
    moon: rail ? [128, 82, 56] : [240, 86, 62],
    isles: rail
      ? [{ x: 214, y: 138, width: 70, seed: 3, far: 0.45 }]
      : [
          { x: 14, y: 150, width: 90, seed: 5 },
          { x: 372, y: 142, width: 92, seed: 1 },
        ],
  });
  if (!s.reduced) drawFireworks(ctx, t);
  drawRelease(ctx, t, s.reduced);
  if (!s.reduced && t > 3)
    drawKoi(ctx, -70 + (((t - 3) * 26) % 660), 52 + Math.sin(t * 0.5) * 9, t);
  if (rail) drawArrival(ctx, t, s.reduced);
  else drawSummit(ctx, t, s.reduced);
}

// Lanterns let go from below, a few at a time, until the sky is full of them.
function drawRelease(ctx: Context, t: number, reduced: boolean) {
  for (let k = 0; k < 48; k++) {
    const age = reduced ? 0 : t - 0.7 - k * 0.06;
    if (age < 0) continue;
    const climb = reduced ? 20 + scatter(k) * 180 : age * (15 + (k % 5) * 4);
    const x = 12 + scatter(k * 3) * 456 + (reduced ? 0 : Math.sin(t * 0.5 + k) * 6);
    const y = 236 - (climb % 236);
    drawSkyLantern(ctx, x, y, 1 + (k % 3), clamp(y / 26));
  }
}

// The last ride ends on the roof, and the lantern goes up to join the others.
const RIDE_SECONDS = 1.1;
function drawLastRide(ctx: Context, t: number, x: number) {
  const up = during(t, 0, RIDE_SECONDS),
    leave = during(t, RIDE_SECONDS + 0.1, 2.6);
  const size = between(1, 0.12, leave ** 0.7);
  const width = 66 * size,
    height = 70 * size;
  const cx = between(between(x - 44, x + 8, up), 60, leave),
    cy = between(between(300, 128, up), 24, leave);
  if (width <= 14) {
    drawSkyLantern(ctx, cx, cy, 3, 1 - during(t, 3.4, 0.6));
    return;
  }
  drawBigLantern(
    ctx,
    {
      x: cx - width / 2,
      y: cy - height / 2,
      width,
      height,
      light: 1,
      strings: 28 * size * (1 - during(t, RIDE_SECONDS, 0.4)),
      district: DAWN,
    },
    t < RIDE_SECONDS ? { time: t, mood: 'happy' } : undefined,
  );
}

function drawSummit(ctx: Context, t: number, reduced: boolean) {
  // The topmost storey lights up window by window.
  const lit = reduced ? 100 : 80 + Math.round(clamp((t - 0.4) / 1.8) * 20);
  const scene = cached(['summit', lit].join(), WIDTH, HEIGHT, (layer) => {
    const r = brush(layer);
    pagoda(r, { x: 372, ground: 330, width: 210, height: 250, lit, door: false });
    balusters(r, 20, 300, 197, 22);
    planks(r, 0, 218, WIDTH);
    r(0, 229, WIDTH, 11, M.stoneDark);
    r(0, 229, WIDTH, 1, M.stoneLight);
    bonsai(r, 58, 219, 1.2, 1);
    bonsai(r, 250, 219, 0.9, -1);
    for (const x of [106, 206]) {
      r(x - 1, 168, 4, 51, M.ink);
      r(x, 168, 2, 51, M.red);
      hangingLantern(r, x + 1, 166, 1.6);
    }
    const lamps = [
      { x: 107, y: 166, radius: 84 },
      { x: 207, y: 166, radius: 84 },
      { x: 372, y: 150, radius: 120, strength: 0.6 },
    ];
    const { night, dusk } = viewOf(DAWN);
    settleDusk(layer, { night, amount: dusk * 0.75, lamps });
    for (const { x, y } of lamps.slice(0, 2)) glow(layer, x, y, 36, M.flame, 0.45, 'source-atop');
  });
  stamp(ctx, scene, 0, 0);
  if (!reduced) drawLastRide(ctx, t, 156);
  if (t < RIDE_SECONDS) return;
  const land = reduced ? 1 : during(t, RIDE_SECONDS, 0.3);
  const cheer = reduced || t < 1.6 || t > 6 ? 0 : Math.max(0, Math.sin(t * 5)) * 9;
  drawSprout(ctx, between(164, 156, land), between(214, 227, land), {
    time: t,
    reduced,
    mood: 'happy',
    lift: cheer + Math.sin(land * Math.PI) * 12,
  });
}

function drawArrival(ctx: Context, t: number, reduced: boolean) {
  drawBridge(ctx, 212);
  drawTramStop(ctx, 90, DAWN);
  const platform = cached('terminus', WIDTH, HEIGHT, (layer) => {
    const paint = brush(layer);
    for (const [x, width] of [
      [-40, 126],
      [272, 250],
    ])
      paintRock(paint, { x, y: 203, width, depth: 46, seed: 5, district: DAWN });
    planks(paint, 0, 203, 212);
    planks(paint, 270, 203, 210);
    // A moon gate: whoever walks through has arrived.
    paint(318, 110, 132, 94, M.ink);
    paint(319, 111, 130, 93, '#8a4a52');
    for (let x = 324; x < 446; x += 9) paint(x, 111, 1, 93, '#6b3745');
    moonGate(paint, 384, 164, 34);
    paint(346, 203, 76, 1, M.goldLight);
    for (const x of [322, 438]) {
      paint(x - 1, 110, 10, 94, M.ink);
      paint(x, 110, 8, 94, M.red);
      paint(x, 110, 2, 94, M.redLight);
    }
    eave(paint, 384, 110, 180, 28, { bells: true });
    paint(356, 72, 56, 14, M.ink);
    paint(357, 73, 54, 13, M.redDark);
    for (let k = 0; k < 6; k++) paint(361 + k * 8, 75, 5, 9, M.paper);
    eave(paint, 384, 74, 88, 16, { bells: true });
    for (const x of [300, 468]) hangingLantern(paint, x, 150, 1.6, [M.red, ACCENTS[4][0], M.paper]);
    const lamps = [
      { x: 384, y: 164, radius: 110 },
      { x: 300, y: 150, radius: 60 },
      { x: 468, y: 150, radius: 60 },
    ];
    const { night, dusk } = viewOf(DAWN);
    settleDusk(layer, { night, amount: dusk * 0.7, lamps });
  });
  stamp(ctx, platform, 0, 0);
  glow(ctx, 384, 166, 100, '#ffd79a', 0.35 + 0.2 * clamp((t - 3) / 2));
  const glide = 1 - (1 - clamp(t / 2.6)) ** 3;
  const x = -70 + glide * 300;
  const aboard = t < 2.9;
  drawTram(ctx, {
    x,
    y: 203,
    level: 4,
    turn: x / 7,
    speed: 1 - glide,
    time: t,
    district: DAWN,
    passenger: aboard ? { time: t, reduced, mood: 'happy' } : undefined,
  });
  if (aboard) return;
  // Off the platform, over to the gate, and a wave before the light.
  const walk = clamp((t - 2.9) / 1.9);
  drawSprout(ctx, x + 27 + walk * (384 - x - 27), 204 - Math.sin(ease(walk * 4) * Math.PI) * 10, {
    time: t,
    reduced,
    walking: walk < 1,
    mood: walk < 1 ? 'calm' : 'happy',
    lift: walk >= 1 && !reduced && t < 8 ? Math.max(0, Math.sin(t * 5)) * 7 : 0,
  });
}

// Quiet fireworks: they open slowly, sag a little and go out.
const BURSTS = [
  { x: 74, y: 52, reach: 34, colors: [M.goldLight, '#ff9f8f'] },
  { x: 398, y: 34, reach: 26, colors: ['#9fe0d0', M.goldLight] },
  { x: 330, y: 58, reach: 20, colors: ['#ffb3a0', M.paperLight] },
] as const;
function drawFireworks(ctx: Context, t: number) {
  BURSTS.forEach((burst, k) => {
    const age = (t - 2.4 + (3 - k) * 1.4) % 4.8;
    if (t >= 2.4 + k * 1.4 && age <= 2.2) drawFirework(ctx, { ...burst, age });
  });
}
interface Firework {
  x: number;
  y: number;
  reach: number;
  colors: readonly [string, string];
  age: number;
}
export function drawFirework(ctx: Context, { x, y, reach, colors, age }: Firework) {
  const r = brush(ctx);
  const open = 1 - (1 - clamp(age / 0.9)) ** 3;
  const fade = 1 - clamp((age - 0.7) / 1.5);
  if (age < 0.5) glow(ctx, x, y, reach * 1.6, colors[0], 0.5 * (1 - age / 0.5));
  for (let ray = 0; ray < 18; ray++) {
    const turn = (ray / 18) * Math.PI * 2;
    const far = reach * open * (ray % 2 ? 0.66 : 1);
    const at = (back: number) =>
      [
        x + Math.cos(turn) * far * back,
        y + Math.sin(turn) * far * back + age * age * 3.4 * back,
      ] as const;
    // A spark with a tail that thins out behind it
    ctx.globalAlpha = fade * 0.4;
    thread(r, [at(0.4), at(1)], 0.7, colors[ray % 2]);
    ctx.globalAlpha = fade;
    thread(r, [at(0.75), at(1)], 1.1, colors[ray % 2]);
    disc(r, at(1)[0], at(1)[1] - 0.5, 1.1, 0.85, '#ffffff');
  }
  ctx.globalAlpha = 1;
}
