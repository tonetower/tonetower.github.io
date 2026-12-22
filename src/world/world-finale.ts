import type { WorldFrame } from '../types.ts';
import {
  balusters,
  beam,
  bonsai,
  eave,
  hangingLantern,
  lattice,
  litDoor,
  moonGate,
  pagoda,
  pine,
  planks,
} from './architecture.ts';
import { drawBigLantern } from './big-lantern.ts';
import { drawDragon } from './dragon.ts';
import { drawFireworks } from './fireworks.ts';
import { drawNian } from './nian.ts';
import { ACCENTS, M } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  along,
  between,
  brush,
  cached,
  clamp,
  during,
  ease,
  glow,
  scatter,
  settleDusk,
  stamp,
  thread,
  wrap,
  type Context,
} from './paint.ts';
import { drawBridge, drawTramStop } from './skyrail-world.ts';
import { drawTram } from './skyrail-tram.ts';
import {
  besideMoon,
  drawCloud,
  drawHeaven,
  drawKoi,
  drawSkyLantern,
  paintRock,
  viewOf,
} from './sky.ts';
import { drawSprout } from './sprout.ts';
// The end of a finished run. Light climbs the whole tower, and a hundred lanterns become a dragon.

const DAWN = 4;
type Moon = readonly [x: number, y: number, radius: number];
export function drawFinale(ctx: Context, s: WorldFrame) {
  const rail = s.scene === 'rail';
  const t = s.reduced ? STILL[rail ? 'rail' : 'tone'] : Math.max(0, s.elapsed || 0);
  if (rail) drawLastStation(ctx, t, s.reduced);
  else drawAscent(ctx, t, s.reduced);
}
// The moment that stands for the whole ending where nothing may move, and on score cards.
export const STILL = { tone: 9.7, rail: 11.6 };

// --- Tower: the last lantern flies up the outside, through all five skies.
const CLIMB = 4.8;
const STOREY = 72;
const STOREYS = 13;
const DEPTH = STOREY * STOREYS;
const SHAFT = { x: 372, width: 214, room: 270 };
const MOON: Moon = [240, 86, 62];
const LANTERN_X = 156;

function drawAscent(ctx: Context, t: number, reduced: boolean) {
  const share = clamp(t / CLIMB);
  const rise = share ** 3 * (share * (share * 6 - 15) + 10);
  const camera = DEPTH * (1 - rise);
  const time = reduced ? 0 : t;
  if (camera > 0.5) {
    drawPassingSkies(ctx, rise * DAWN, time);
    ctx.save();
    ctx.translate(0, -camera);
    if (camera < HEIGHT) {
      drawSummit(ctx, 80);
      drawStruts(ctx);
    }
    drawShaft(ctx, camera);
    ctx.restore();
    drawBanks(ctx, rise, time);
    drawBigLantern(
      ctx,
      {
        x: LANTERN_X - 33 + Math.sin(time * 1.7) * 5 * Math.sin(rise * Math.PI),
        y: between(98, 93, rise),
        width: 66,
        height: 70,
        light: 1,
        strings: 28,
        district: DAWN,
      },
      { time, mood: 'happy' },
    );
    return;
  }
  const at = t - CLIMB;
  drawHeaven(ctx, {
    district: DAWN,
    time,
    moon: MOON,
    isles: summitIsles(0),
  });
  if (!reduced && at > 0.8) drawFireworks(ctx, at - 0.8, MOON);
  drawRelease(ctx, at, MOON, reduced);
  drawMoonDragon(ctx, MOON, {
    time: at,
    size: 7,
    turnAt: (share) => at * 0.6 + 0.3 - (1 - share) * 2.3,
    placeAt: (turn) => orbit(MOON, turn, at),
    grown: during(at, 2.9, 1.5),
  });
  if (!reduced) drawGathering(ctx, at);
  drawSummit(ctx, reduced ? 100 : 80 + Math.round(clamp((at - 0.1) / 0.9) * 20));
  if (!reduced) {
    // The last window is lit, and the whole roof answers.
    const flash = at - 0.7;
    if (flash > 0 && flash < 1.6) drawFlash(ctx, 372, 72, flash / 1.6);
    drawDeparture(ctx, at);
  }
  const party = reduced ? 1 : clamp(at / 0.3);
  const beat = reduced || at < 0.6 ? 0 : Math.abs(Math.sin(at * 4.4));
  const arrive = reduced ? 1 : clamp((at - 2.4) / 1.7);
  if (arrive > 0)
    drawNian(ctx, between(-24, 108, arrive), 228, {
      time: at,
      reduced,
      mood: 'happy',
      walking: arrive < 1,
      direction: arrive < 1 || Math.floor(at / 1.43) % 2 ? 1 : -1,
      lift: arrive < 1 ? 0 : beat * 9,
    });
  drawSprout(ctx, between(LANTERN_X + 8, LANTERN_X + 4, party), between(214, 227, ease(party)), {
    time: at,
    reduced,
    mood: 'happy',
    lift: Math.sin(party * Math.PI) * 12 + beat * 7,
    direction: Math.floor(at / 1.43) % 2 && arrive >= 1 ? -1 : 1,
  });
  if (!reduced) drawPetals(ctx, at);
}

const summitIsles = (sink: number) => [
  { x: 14, y: 150 + sink, width: 90, seed: 5 },
  { x: 372, y: 142 + sink, width: 92, seed: 1 },
];
const MOONS = [22, 28, 38, 50, MOON[2]];
function drawPassingSkies(ctx: Context, at: number, time: number) {
  const low = Math.min(DAWN - 1, Math.floor(at));
  const share = during(at - low, 0.34, 0.32);
  const before = ctx.globalAlpha;
  for (const [district, alpha] of [
    [low, 1],
    [low + 1, share],
  ]) {
    if (alpha <= 0 || (district === low && share >= 1)) continue;
    ctx.globalAlpha = before * alpha;
    drawHeaven(ctx, {
      district,
      time,
      moon: [MOON[0] - 80 + district * 20, MOON[1], MOONS[district]],
      isles: summitIsles((at - district) * 90),
      lanterns: 12,
    });
  }
  ctx.globalAlpha = before;
}
// A bank of cloud hides every change of sky.
function drawBanks(ctx: Context, rise: number, time: number) {
  for (let bank = 0; bank < DAWN; bank++) {
    const near = (rise * DAWN - bank - 0.5) * (DEPTH / DAWN);
    if (Math.abs(near) > 230) continue;
    for (let k = 0; k < 9; k++)
      drawCloud(ctx, {
        x: -70 + k * 62 + Math.sin(time * 0.6 + k) * 5,
        y: 120 + near * 1.25 + (scatter(k + bank * 9) - 0.5) * 70,
        width: 150 + (k % 3) * 24,
        seed: k + bank * 9,
        district: bank + 1,
        alpha: 0.94,
      });
  }
}

// Storeys are lit from the lantern downwards.
function drawShaft(ctx: Context, camera: number) {
  const storey = (district: number, lit: boolean) =>
    cached(['storey', district, lit].join(), SHAFT.room, STOREY + 14, (layer) => {
      const r = brush(layer);
      const middle = SHAFT.room / 2,
        left = middle - SHAFT.width / 2;
      r(left - 1, 0, SHAFT.width + 2, STOREY + 14, M.ink);
      r(left, 0, SHAFT.width, STOREY + 14, '#5d3a50');
      for (let column = 0; column < 5; column++) {
        const x = left + 14 + column * 39;
        if (lit) lattice(r, x, 38, 30, 34, 3);
        else {
          r(x - 1, 37, 32, 36, M.ink);
          r(x, 38, 30, 34, '#38294a');
          for (const at of [10, 20]) r(x + at, 38, 1, 34, '#543750');
          for (const at of [12, 23]) r(x, 38 + at, 30, 1, '#543750');
        }
      }
      for (const post of [left, left + SHAFT.width - 7]) {
        r(post, 0, 7, STOREY + 14, M.red);
        r(post, 0, 2, STOREY + 14, M.redLight);
      }
      beam(r, left + 7, 27, SHAFT.width - 14, ACCENTS[district]);
      eave(r, middle, 24, SHAFT.width + 46, 20, { bells: true });
      const { night, dusk } = viewOf(district);
      const lamps = lit ? [{ x: middle, y: 56, radius: 130, strength: 0.95 }] : [];
      settleDusk(layer, { night, amount: dusk * 0.9, lamps });
      if (lit) glow(layer, middle, 56, 120, M.flame, 0.35, 'source-atop');
    });
  for (let k = STOREYS + 2; k >= 0; k--) {
    const y = HEIGHT + k * STOREY;
    const seen = y - camera;
    if (seen > HEIGHT || seen < -STOREY - 14) continue;
    const district = clamp(DAWN - Math.floor((k / STOREYS) * 5), 0, DAWN);
    const left = SHAFT.x - SHAFT.room / 2;
    const lit = during(seen + 40, 96, 44);
    stamp(ctx, storey(district, false), left, y);
    stamp(ctx, storey(district, true), left, y, lit);
    if (lit > 0 && lit < 1) glow(ctx, SHAFT.x, y + 54, 150, '#ffd58a', 0.5 * (1 - lit));
  }
  if (camera < DEPTH - HEIGHT) return;
  // The foot of the tower, where the lantern takes off
  const foot = cached('tower-foot', WIDTH, 90, (layer) => {
    const r = brush(layer);
    paintRock(r, { x: 40, y: 32, width: 470, depth: 48, seed: 5, district: 0 });
    pine(r, 74, 33, 1.5, -1);
    litDoor(r, SHAFT.x - 18, -14, 36, 46);
    planks(r, 96, 32, WIDTH - 96);
    const { night, dusk } = viewOf(0);
    settleDusk(layer, {
      night,
      amount: dusk * 0.8,
      lamps: [
        { x: SHAFT.x, y: 14, radius: 110 },
        { x: LANTERN_X, y: 20, radius: 90 },
      ],
    });
  });
  stamp(ctx, foot, 0, DEPTH + HEIGHT - 54);
}
// Beams hold the terrace out over the clouds.
function drawStruts(ctx: Context) {
  const r = brush(ctx);
  for (const x of [40, 110, 180, 250]) {
    const line = [
      [x, HEIGHT],
      [SHAFT.x - SHAFT.width / 2, HEIGHT + 62],
    ] as const;
    thread(r, line, 6, M.ink);
    thread(r, line, 3.6, M.plankDark);
  }
  r(0, HEIGHT, WIDTH, 4, M.ink);
}

function drawSummit(ctx: Context, lit: number) {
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
}

// The lantern lets go of the terrace and joins the others.
function drawDeparture(ctx: Context, at: number) {
  const leave = during(at, 0.1, 2.5);
  const size = between(1, 0.12, leave ** 0.7);
  const width = 66 * size,
    height = 70 * size;
  const x = between(LANTERN_X, 60, leave),
    y = between(128, 24, leave);
  if (width <= 14) {
    drawSkyLantern(ctx, x, y, 3, 1 - during(at, 3.2, 0.6));
    return;
  }
  drawBigLantern(ctx, {
    x: x - width / 2,
    y: y - height / 2,
    width,
    height,
    light: 1,
    strings: 28 * size * (1 - during(at, 0, 0.4)),
    district: DAWN,
  });
}
function drawFlash(ctx: Context, x: number, y: number, share: number) {
  const reach = 30 + share * 420;
  glow(ctx, x, y, 190, '#ffb45e', 0.7 * (1 - share));
  ctx.globalAlpha = (1 - share) ** 1.5 * 0.55;
  ctx.beginPath();
  ctx.arc(x, y, reach, 0, Math.PI * 2);
  ctx.lineWidth = 1 + 5 * (1 - share);
  ctx.strokeStyle = '#ffe9b8';
  ctx.stroke();
  ctx.globalAlpha = 1;
}
function drawPetals(ctx: Context, time: number) {
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * clamp((time - 1) / 1.5);
  for (let k = 0; k < 30; k++) {
    const fall = 12 + scatter(k) * 12;
    const x = wrap(scatter(k + 40) * 520 + time * (9 + scatter(k + 7) * 10), 520) - 20;
    const y = wrap(scatter(k + 80) * 260 + time * fall, 260) - 10;
    ctx.fillStyle = k % 3 ? '#ffc2bd' : '#f79a9c';
    ctx.beginPath();
    ctx.ellipse(
      x + Math.sin(time * 1.4 + k) * 6,
      y,
      1.9,
      0.5 + Math.abs(Math.sin(time * 2 + k)),
      time * 0.8 + k,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = before;
}

// Lanterns let go from below, a few at a time, until the sky is full of them.
// They leave the moon alone, where their light would only be a smudge.
function drawRelease(ctx: Context, t: number, moon: Moon, reduced: boolean) {
  for (let k = 0; k < 40; k++) {
    const age = reduced ? 0 : t - 0.4 - k * 0.07;
    if (age < 0) continue;
    const climb = reduced ? 20 + scatter(k) * 180 : age * (15 + (k % 5) * 4);
    const x = 12 + scatter(k * 3) * 456 + (reduced ? 0 : Math.sin(t * 0.5 + k) * 6);
    const y = 236 - (climb % 236);
    const clear = besideMoon(x, y, moon);
    drawSkyLantern(ctx, x, y, 1 + (k % 3), clamp(y / 26) * clear);
  }
}

// --- The dragon that both endings share. It winds around the moon: behind it, and in front again.
const orbit = ([x, y]: Moon, turn: number, time: number): readonly [number, number] => {
  const wave = Math.sin(turn * 7 - time * 1.3) * 6;
  return [
    x - 24 + Math.cos(turn) * (172 + wave * 0.4),
    y + 6 + Math.sin(turn) * (46 + wave) - Math.cos(turn) * 9,
  ];
};
interface MoonDragon {
  time: number;
  size: number;
  // The way around the moon for a share of the body, from the tail at 0 to the head at 1
  turnAt: (share: number) => number;
  placeAt: (turn: number) => readonly [number, number];
  // It takes shape from the head to the tail.
  grown: number;
}
function drawMoonDragon(
  ctx: Context,
  [x, y, radius]: Moon,
  { time, size, turnAt, placeAt, grown }: MoonDragon,
) {
  if (grown <= 0) return;
  const turns = along(72, turnAt);
  const dragon = { spine: turns.map(placeAt), size, time, colors: 'gold' as const, glowing: true };
  const there = (joint: number) => joint >= (turns.length - 1) * (1 - grown);
  // It arrives in front of everything, and only then flies its first round.
  const inFront = (joint: number) => turns[joint] < 1 || Math.sin(turns[joint]) > -0.6;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-40, -40, WIDTH + 80, HEIGHT + 80);
  ctx.arc(x, y + 0.5, radius, 0, Math.PI * 2);
  ctx.clip('evenodd');
  drawDragon(ctx, {
    ...dragon,
    // One joint more than its share closes the seam where the body passes the edge.
    shown: (joint) =>
      there(joint) && !(inFront(joint) && inFront(Math.min(joint + 1, turns.length - 1))),
  });
  ctx.restore();
  drawDragon(ctx, { ...dragon, shown: (joint) => there(joint) && inFront(joint) });
}
// Lanterns leave their places and line up. Where they meet, scales appear.
function drawGathering(ctx: Context, at: number) {
  const grown = during(at, 2.9, 1.5);
  if (grown >= 1) return;
  for (let k = 0; k < 40; k++) {
    const share = k / 39;
    const start = 1 + (1 - share) * 0.9;
    const come = during(at, start, 1.5);
    const seen = clamp((at - start) * 4) * clamp((1 - grown - share) * 8 + 1);
    if (seen <= 0) continue;
    const [x, y] = orbit(MOON, at * 0.6 + 0.3 - (1 - share) * 2.3, at);
    drawSkyLantern(
      ctx,
      between(30 + scatter(k * 5) * 380, x, come),
      between(236, y, come) - Math.sin(come * Math.PI) * 20,
      2,
      seen,
    );
  }
}

// --- Skyrail: the last station stands at the Dragon Gate. The koi that caught the tram so often
// leaps over it, and as in the old tale, a dragon comes back.
const RAIL_MOON: Moon = [128, 82, 56];
const LEAP = 3.3;
const TURNED = 5.3;
const GATE_X = 424;
function drawLastStation(ctx: Context, t: number, reduced: boolean) {
  const time = reduced ? 0 : t;
  drawHeaven(ctx, {
    district: DAWN,
    time,
    moon: RAIL_MOON,
    isles: [{ x: 214, y: 138, width: 70, seed: 3, far: 0.45 }],
  });
  if (!reduced && t > 2.4) drawFireworks(ctx, t - 2.4, RAIL_MOON);
  drawRelease(ctx, t, RAIL_MOON, reduced);
  // From behind the gate it flies left, and then in circles around the moon.
  const JOIN = 0.9;
  const circle = (turn: number): readonly [number, number] => [
    RAIL_MOON[0] + 24 + Math.cos(turn) * 118,
    57 + Math.sin(turn) * 38 + Math.sin(turn * 6 - t * 1.3) * 5,
  ];
  drawMoonDragon(ctx, RAIL_MOON, {
    time: t,
    size: 6,
    turnAt: (share) => JOIN - 2.3 + (t - TURNED) * 0.72 - (1 - share) * 2.7,
    placeAt: (turn) => {
      const [x, y] = circle(Math.max(turn, JOIN));
      const ahead = Math.max(0, JOIN - turn);
      return [
        x + ahead * 92,
        y - Math.min(ahead * 21, 40) + Math.sin(turn * 6 - t * 1.3) * 4 * clamp(ahead),
      ];
    },
    grown: t > TURNED ? 1 : 0,
  });
  if (!reduced && t > LEAP && t < TURNED) {
    const share = (t - LEAP) / (TURNED - LEAP);
    const place = (at: number) => [216 + at * 236, 250 - Math.sin(at * 2.36) * 206] as const;
    const [x, y] = place(share),
      [toX, toY] = place(share + 0.02);
    drawKoi(ctx, { x, y, time: t * 1.6, size: 1.7, turn: Math.atan2(toY - y, toX - x) });
  }
  if (!reduced && t > TURNED - 0.1 && t < TURNED + 1.3)
    drawFlash(ctx, GATE_X, 70, (t - TURNED + 0.1) / 1.4);
  drawArrival(ctx, t, reduced);
  if (!reduced) drawPetals(ctx, t - 3);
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
