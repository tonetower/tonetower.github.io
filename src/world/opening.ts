import type { GuestName, WorldFrame } from '../types.ts';
import { drawGuest } from './guests.ts';
import { GATE, paintHeavenGate } from './heaven-gate.ts';
import { HOME } from './home-layout.ts';
import { drawHome } from './home-world.ts';
import { WIDTH, brush, cached, clamp, disc, glow, stamp, wrap, type Context } from './paint.ts';
import { drawCloud, drawCloudSea } from './clouds.ts';
import { paintRock } from './isles.ts';
import { drawRailOpening } from './rail-opening.ts';
import { drawHeaven, type Heaven } from './sky.ts';
import { drawToneLantern } from './tone-light.ts';
// Three pictures that tell why anybody would climb a tower. Skyrail has three of its own.

const { height } = HOME;
const SEA = 296;
// The gate is moved down, because this picture is taller than the one it was made for.
const LOWER = 76;
const FOOT = GATE.foot + LOWER;

function drawGate(ctx: Context, lit: boolean) {
  const picture = cached(['opening-gate', lit].join(), WIDTH, height, (layer) => {
    layer.translate(0, LOWER);
    paintRock(brush(layer), { x: 288, y: GATE.foot, width: 230, depth: 60, seed: 5, district: 5 });
    paintHeavenGate(layer, lit);
  });
  stamp(ctx, picture, 0, 0);
  if (lit) glow(ctx, GATE.x, GATE.y + LOWER, 120, '#ffd79a', 0.5);
}
// The road rises out of the clouds and ends at the gate.
const road = (x: number) => FOOT + 52 * Math.max(0, 1 - x / 292) ** 1.5;
// In the old race the rat came first and the pig came last.
function inOldOrder(guests: readonly GuestName[]) {
  const first = guests.indexOf('rat');
  return [...guests.slice(first), ...guests.slice(0, first)];
}
const APART = 37;
const SPEED = 26;
const START = 352;
function drawRace(ctx: Context, guests: readonly GuestName[], time: number, reduced: boolean) {
  const heaven: Heaven = { district: 5, time, height, moon: [126, 112, 54], seaTop: SEA };
  drawHeaven(ctx, heaven);
  drawGate(ctx, true);
  for (let k = 0; k < 13; k++) {
    const x = 296 - k * 26;
    drawCloud(ctx, { x: x - 26, y: road(x) + 9, width: 52, seed: k, district: 5 });
  }
  // They run in from the left and disappear in the light of the gate, one after the other.
  inOldOrder(guests).forEach((guest, k) => {
    const x = wrap(START - k * APART + time * SPEED, guests.length * APART) - APART;
    const near = clamp((x - 330) / (GATE.x - 330));
    ctx.save();
    ctx.globalAlpha = 1 - near ** 2;
    ctx.translate(x, road(x) + 2 - near * 3);
    ctx.scale(1 - near * 0.2, 1 - near * 0.2);
    drawGuest(ctx, guest, {
      x: 0,
      y: 0,
      time: time + k * 0.17,
      walking: true,
      reduced,
      lift: reduced ? 0 : Math.abs(Math.sin(time * 7 + k * 1.3)) * 5,
    });
    ctx.restore();
  });
  drawCloudSea(ctx, { district: 5, time, top: 368, rows: 3, height });
}

// Where the animals stand when nobody can see the road
const LOST = [
  [44, 226, 1],
  [138, 292, -1],
  [196, 214, -1],
  [54, 322, 1],
  [226, 326, 1],
  [152, 132, 1],
] as const;
function drawDark(ctx: Context, guests: readonly GuestName[], time: number, reduced: boolean) {
  const r = brush(ctx);
  drawHeaven(ctx, { district: 2, time, height, moon: [96, 88, 30], seaTop: SEA });
  for (const [x, y, width] of [
    [58, 100, 84],
    [40, 122, 118],
  ])
    drawCloud(ctx, { x, y, width, seed: 4, district: 2 });
  drawGate(ctx, false);
  inOldOrder(guests)
    .filter((_, k) => k % 2 === 0)
    .forEach((guest, k) => {
      const [x, y, facing] = LOST[k];
      const float = Math.sin(time * 0.8 + k * 2) * 2;
      const look = Math.sin(time * 0.5 + k * 1.7) > 0.4 ? -facing : facing;
      drawCloud(ctx, { x: x - 27, y: y + 6 + float, width: 54, seed: k, district: 2 });
      drawGuest(ctx, guest, { x, y: y + float, time, direction: look, reduced });
    });
  drawCloudSea(ctx, { district: 2, time, top: 368, rows: 3, height });
  ctx.fillStyle = 'rgba(12,14,40,.4)';
  ctx.fillRect(0, 0, WIDTH, height);
  // Somebody is hiding behind the gate. Only two eyes can be seen, and they look frightened.
  const open = time % 3.4 > 3.2 ? 0.12 : 1;
  for (const side of [-1, 1]) {
    const [x, y] = [GATE.x + side * 7 + Math.sin(time * 0.6) * 5, GATE.y + LOWER + 10];
    glow(ctx, x, y, 11, '#ffd98c', 0.4 * open);
    disc(r, x, y, 3.6, 4.4 * open, '#ffe9a8');
    disc(r, x + Math.sin(time * 0.6) * 1.2, y, 1.4, 2 * open, '#1c2352');
  }
}

const EVERY = 4.2;
// One tone after the other turns into a lantern above the tower that is still dark.
function drawFirstLanterns(ctx: Context, tones: readonly string[], time: number, reduced: boolean) {
  const turn = reduced ? 0 : Math.floor(time / EVERY);
  const home = (k: number) => ({ x: 214 + ((k * 47) % 190), y: 58 + ((k * 31) % 96), size: 3 });
  for (let k = Math.max(0, turn - 5); k <= turn; k++)
    drawToneLantern(ctx, {
      tones: [tones[k % tones.length]],
      elapsed: reduced ? 0.6 : time - k * EVERY - 0.8,
      x: 190,
      y: 236,
      width: 96,
      home: home(k),
      time,
    });
}

export function drawOpening(ctx: Context, s: WorldFrame) {
  const { reduced, guests = [], tones = [], story } = s;
  const time = reduced ? 0 : s.elapsed;
  if (story?.world === 'tide') drawRailOpening(ctx, story.picture, s);
  else if (story?.picture === 0) drawRace(ctx, guests, time, reduced);
  else if (story?.picture === 1) drawDark(ctx, guests, time, reduced);
  else {
    drawHome(ctx, { ...s, progress: 0, railProgress: 0, rewards: undefined, walking: false });
    if (tones.length) drawFirstLanterns(ctx, tones, time, reduced);
  }
  if (reduced) return;
  ctx.fillStyle = '#10162f';
  ctx.globalAlpha = 1 - clamp(s.elapsed / 0.7);
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.globalAlpha = 1;
}
