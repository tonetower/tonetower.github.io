import type { GuestName, WorldFrame } from '../types.ts';
import { planks } from './architecture.ts';
import {
  beatAt,
  drawDancer,
  drawFlash,
  drawPetals,
  drawRelease,
  turnAt,
  type Moon,
} from './finale-parts.ts';
import { drawFireworks } from './fireworks.ts';
import { drawGuest, drawGuestOnMoon } from './guests.ts';
import { GATE, paintHeavenGate } from './heaven-gate.ts';
import { drawMagpieBridge } from './magpies.ts';
import { M, materialsOf } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  between,
  brush,
  cached,
  clamp,
  during,
  ease,
  glow,
  settleDusk,
  stamp,
  thread,
  type Context,
} from './paint.ts';
import { paintRock } from './isles.ts';
import { drawHeaven } from './sky.ts';
import { drawKoi } from './sky-animals.ts';
import { viewOf } from './views.ts';
import { drawTram, seatAt } from './skyrail-tram.ts';
import { drawLand } from './skyrail-world.ts';
import { drawSprout } from './sprout.ts';
// The end of the line: the gate of heaven. It stays dark until the last seat is taken by the
// animal that brings the year. Then its face appears on the moon, and all twelve dance.

const SKY = 5;
const HEAVEN = materialsOf(SKY);
const LEVEL = 5;
const MOON: Moon = [226, 82, 60];
const TRAM = { x: 212, y: 203 };
const ARRIVED = 2.3;
// The host wakes up, the gate lights up, the koi leaps, the moon answers, and everybody gets off.
const AWAKE = 2.5;
const OPEN = 3.2;
const LEAP = 3.7;
const LANDED = 5.6;
const RISEN = 4.8;
const DANCE = 5.4;
const FLOOR = 229;

export function drawRailFinale(
  ctx: Context,
  t: number,
  { reduced, guests = [] }: Pick<WorldFrame, 'reduced' | 'guests'>,
) {
  const time = reduced ? 0 : t;
  const host = guests.at(-1);
  drawHeaven(ctx, { district: SKY, time, moon: MOON });
  if (host) {
    const risen = during(t, RISEN, 1.2);
    glow(ctx, MOON[0], MOON[1], 130, '#ffdf9a', 0.5 * risen);
    drawGuestOnMoon(ctx, host, { x: MOON[0], y: MOON[1], radius: MOON[2], alpha: risen });
  }
  if (!reduced && t > OPEN) drawFireworks(ctx, t - OPEN, MOON);
  drawRelease(ctx, t - OPEN, MOON, reduced);
  drawLeap(ctx, t, reduced);
  drawPlatform(ctx, clamp((t - OPEN) / 0.6), time);
  if (!reduced && t > OPEN && t < OPEN + 1.4) drawFlash(ctx, GATE.x, GATE.y - 20, (t - OPEN) / 1.4);

  const glide = 1 - (1 - clamp(t / ARRIVED)) ** 3;
  const x = between(-120, TRAM.x, glide);
  const riding = guests.slice(0, -1);
  const off = (k: number) => DANCE + k * 0.13;
  drawTram(ctx, {
    x,
    y: TRAM.y,
    level: LEVEL,
    turn: x / 7,
    speed: 1 - glide,
    time,
    district: SKY,
    // Whoever has got off leaves an empty seat behind.
    guests: riding.map((guest, k) => (t < off(k) ? guest : undefined)),
    happy: t > AWAKE,
    passenger: t < DANCE ? { time, reduced, mood: t > AWAKE ? 'happy' : 'listen' } : undefined,
  });
  drawTerrace(ctx);
  riding.forEach((guest, k) =>
    drawDancer(ctx, guest, {
      from: seatAt(k, TRAM.x, TRAM.y, LEVEL),
      to: placeOf(k),
      age: t - off(k),
      time: t,
      reduced,
    }),
  );
  if (host) drawHost(ctx, host, t, { reduced, time });
  drawHero(ctx, t, reduced);
  if (!reduced) drawPetals(ctx, t - OPEN);
}

// Six to the left of the middle and five to the right. The middle belongs to the host and the sprout.
const placeOf = (k: number) => ({
  x: k < 6 ? 22 + k * 32 : 300 + (k - 6) * 35,
  y: FLOOR + (k % 2 ? 0 : 5),
});
const HOST_X = 224;
const HERO_X = 264;

// It has been waiting in front of the gate for so long that it fell asleep.
function drawHost(
  ctx: Context,
  host: GuestName,
  t: number,
  { reduced, time }: { reduced: boolean; time: number },
) {
  if (t >= DANCE || reduced) {
    drawDancer(ctx, host, {
      from: { x: 318, y: TRAM.y },
      to: { x: HOST_X, y: FLOOR + 3 },
      age: t - DANCE,
      time: t,
      reduced,
      size: 1.22,
    });
    if (t < DANCE + 0.05) drawGuest(ctx, host, { x: 318, y: TRAM.y, time, happy: true });
    return;
  }
  const awake = t > AWAKE;
  drawGuest(ctx, host, {
    x: 318,
    y: TRAM.y,
    time,
    direction: -1,
    happy: awake,
    asleep: !awake,
    lift: awake ? beatAt(t - AWAKE) * 8 : 0,
  });
  if (awake) return;
  // Three small sighs rise from a sleeper.
  const r = brush(ctx);
  for (let k = 0; k < 3; k++) {
    const rise = (time * 0.45 + k / 3) % 1;
    const [x, y, size] = [330 + rise * 12, 164 - rise * 26, 1.4 + rise * 2.2];
    ctx.globalAlpha = Math.sin(rise * Math.PI) * 0.9;
    thread(
      r,
      [
        [x - size, y - size],
        [x + size, y - size],
        [x - size, y + size],
        [x + size, y + size],
      ],
      1.1,
      '#e6ebff',
    );
  }
  ctx.globalAlpha = 1;
}
function drawHero(ctx: Context, t: number, reduced: boolean) {
  if (t < DANCE) return;
  const come = reduced ? 1 : clamp((t - DANCE) / 0.7);
  drawSprout(
    ctx,
    between(TRAM.x + 27, HERO_X, ease(come)),
    between(TRAM.y - 18, FLOOR + 3, ease(come)) - Math.sin(come * Math.PI) * 24,
    {
      time: t,
      reduced,
      mood: 'happy',
      bloom: during(t, DANCE + 0.6, 1.2),
      lift: come < 1 || reduced ? 0 : beatAt(t) * 7,
      direction: come < 1 ? 1 : -turnAt(t),
    },
  );
}

// The koi that has carried the train so often leaps over the gate as well. Afterwards it has the
// whole sky for a pond.
const LAP = 24;
function drawLeap(ctx: Context, t: number, reduced: boolean) {
  if (reduced || t > LANDED) {
    const swim = reduced ? 0.8 : ((t - LANDED) / LAP) % 1;
    const [x, y] = [WIDTH + 50 - swim * (WIDTH + 180), 40 + Math.sin(swim * 9) * 12];
    drawKoi(ctx, { x, y, time: reduced ? 0 : t, facing: -1 });
    return;
  }
  if (t < LEAP) return;
  const share = (t - LEAP) / (LANDED - LEAP);
  const place = (at: number) =>
    [between(250, 520, at), 236 - Math.sin(at * Math.PI) * 196] as const;
  const [x, y] = place(share),
    [toX, toY] = place(share + 0.02);
  drawKoi(ctx, { x, y, time: t * 1.6, size: 1.6, turn: Math.atan2(toY - y, toX - x) });
}

// Stone steps in front of the rails, where there is room to dance
function drawTerrace(ctx: Context) {
  stamp(
    ctx,
    cached('last-terrace', WIDTH, 40, (layer) => {
      const r = brush(layer);
      r(0, 11, WIDTH, 29, M.ink);
      r(0, 12, WIDTH, 28, HEAVEN.stoneDark);
      r(0, 12, WIDTH, 8, HEAVEN.stone);
      r(0, 12, WIDTH, 2, HEAVEN.stoneLight);
      r(0, 20, WIDTH, 1, HEAVEN.gold);
      for (let x = 14; x < WIDTH; x += 46) r(x, 21, 1, 19, '#6d8fa0');
      const { night, dusk } = viewOf(SKY);
      settleDusk(layer, {
        night,
        amount: dusk * 0.7,
        lamps: [
          { x: 240, y: 14, radius: 190 },
          { x: GATE.x, y: 8, radius: 120 },
        ],
      });
    }),
    0,
    HEIGHT - 40,
  );
}

function drawPlatform(ctx: Context, open: number, time: number) {
  drawMagpieBridge(ctx, { x: 32, y: 204, width: 58, age: Infinity, time });
  drawLand(ctx, { look: 'station', x: -92, district: SKY });
  const platform = (lit: boolean) =>
    cached(['last-gate', lit].join(), WIDTH, HEIGHT, (layer) => paintGate(layer, lit));
  stamp(ctx, platform(false), 0, 0);
  if (open <= 0) return;
  stamp(ctx, platform(true), 0, 0, open);
  glow(ctx, GATE.x, GATE.y + 2, 110, '#ffd79a', 0.5 * open);
}
function paintGate(layer: Context, lit: boolean) {
  const paint = brush(layer);
  paintRock(paint, { x: 92, y: 203, width: 430, depth: 34, seed: 5, district: SKY });
  planks(paint, 90, 203, WIDTH - 90);
  paintHeavenGate(layer, lit);
}
