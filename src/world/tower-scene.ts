import type { Point, WorldFrame } from '../types.ts';
import { hangingLantern, litDoor, pagoda, pine, planks } from './architecture.ts';
import { M } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  between,
  brush,
  cached,
  clamp,
  disc,
  districtOf,
  during,
  ease,
  glow,
  settleDusk,
  stamp,
  type Context,
} from './paint.ts';
import { drawNian } from './nian.ts';
import { paintRock } from './isles.ts';
import { drawHeaven, type Heaven } from './sky.ts';
import { viewOf } from './views.ts';
import { drawSprout } from './sprout.ts';
import { drawToneLantern } from './tone-light.ts';
import { drawFloorGauge, drawFloorSign, drawTowerHearts } from './tower-details.ts';
import { drawLanding, heartOnLantern, landingSky } from './tower-landing.ts';
import { LANDING_START, doorSlots, roomStart, stageOf } from './tower-layout.ts';
import { drawRest, restSky } from './tower-rest.ts';
import { drawRoom, roomSky } from './tower-room.ts';
import { COMPANY_SECONDS, LOST_SECONDS } from './world-motion.ts';
// The tower while you climb it: one sky behind, storeys that pass by, signs in front.

const floorOf = (s: WorldFrame) => s.floor ?? s.progress;
function skyOf(s: WorldFrame): Heaven {
  const time = s.reduced ? 0 : s.time;
  if (s.scene === 'tower-rest') return restSky(s.progress, time);
  const floor = floorOf(s);
  return stageOf(floor) === 'landing' ? landingSky(floor, time) : roomSky(floor, s.count, time);
}
function drawStorey(ctx: Context, s: WorldFrame) {
  if (s.scene === 'tower-rest') drawRest(ctx, s);
  else if (stageOf(floorOf(s)) === 'landing') drawLanding(ctx, s);
  else drawRoom(ctx, s);
}

export function drawTower(ctx: Context, s: WorldFrame) {
  const frame = s.reduced ? { ...s, time: 0 } : s;
  const offset = s.climb ?? 0;
  const previous = offset < 0 ? s.cameFrom : undefined;
  const sky = skyOf(frame);
  if (previous) {
    // While the camera climbs, the view behind the storeys changes without a seam.
    const share = clamp(1 + offset / HEIGHT);
    const before = ctx.globalAlpha;
    drawHeaven(ctx, { ...skyOf({ ...frame, ...previous }), view: 'below' });
    ctx.globalAlpha = before * share;
    drawHeaven(ctx, sky);
    ctx.globalAlpha = before;
    ctx.save();
    ctx.translate(0, offset + HEIGHT);
    drawStorey(ctx, { ...frame, ...previous, arrival: undefined });
    ctx.restore();
  } else drawHeaven(ctx, sky);
  ctx.save();
  if (offset) ctx.translate(0, offset);
  drawStorey(ctx, frame);
  ctx.restore();
  if (s.scene === 'tower-rest') {
    drawSigns(ctx, { ...s, floor: Math.max(0, s.progress - 1) });
    return;
  }
  if (frame.result === 'success') drawAnswer(ctx, frame, sky);
  if (frame.ending === 'lost') drawLostEnding(ctx, frame);
  drawSigns(ctx, s, heartSource(s));
}

// Signs stay above roofs, vines and ending effects in every district, and in the corner of the
// view, wherever it is.
function drawSigns(ctx: Context, s: WorldFrame, dropSource?: Point) {
  const left = s.left ?? 0;
  drawFloorGauge(ctx, s);
  ctx.save();
  ctx.translate(left, 0);
  drawFloorSign(ctx, s);
  drawTowerHearts(ctx, s, {
    dropSource: dropSource && { x: dropSource.x - left, y: dropSource.y },
  });
  ctx.restore();
}

function heartSource(s: WorldFrame) {
  if (!s.heartDrop || s.answer === undefined) return undefined;
  if (stageOf(floorOf(s)) === 'landing') return heartOnLantern(s, s.answer);
  const slot = doorSlots(s.count, floorOf(s))[s.answer];
  return slot && { x: slot[0] + slot[2] / 2, y: slot[1] + slot[3] * 0.36 };
}

function drawAnswer(ctx: Context, s: WorldFrame, { place }: Heaven) {
  if (!s.tones?.length || s.reduced || s.heartDrop || !place) return;
  const landing = stageOf(floorOf(s)) === 'landing';
  const width = 96;
  drawToneLantern(ctx, {
    tones: s.tones,
    elapsed: s.elapsed - 0.15,
    x: (landing ? 292 : 240) - width / 2,
    y: landing ? 104 : s.count === 2 ? 96 : s.count === 3 ? 92 : 78,
    width,
    home: place(floorOf(s) % 20, s.time),
    time: s.time,
  });
}

// The lights go down, the sprout sits, and the beast is sorry. It only ever wanted some light too.
function drawLostEnding(ctx: Context, s: WorldFrame) {
  const age = s.reduced ? 3 : s.elapsed;
  const fade = clamp((age - 0.7) * 0.35, 0, 0.55);
  const r = brush(ctx);
  ctx.globalAlpha = fade;
  r(0, 0, WIDTH, HEIGHT, viewOf(districtOf(floorOf(s))).night);
  ctx.globalAlpha = 1;
  if (age <= LOST_SECONDS) return;
  const floor = floorOf(s);
  const x = stageOf(floor) === 'landing' ? LANDING_START : roomStart(s.count);
  const rise = Math.min(26, (age - LOST_SECONDS) * 14);
  glow(ctx, x, 206 - rise, 74, M.flame, 0.6);
  drawSprout(ctx, x, 230, { time: s.time, reduced: s.reduced, mood: 'sad', seated: true });
  hangingLantern(r, x + 1, 196 - rise, 1.3);
  if (age > COMPANY_SECONDS) {
    const [left, top, width, height] = doorSlots(s.count, floor)[Math.max(0, s.selected ?? 0)];
    const landing = stageOf(floor) === 'landing';
    const down = landing ? 1 : clamp((age - COMPANY_SECONDS) / 0.5);
    const from = left + width / 2,
      seat = x + (from < x ? -32 : 32);
    const over = during(age, COMPANY_SECONDS + 0.4, 1.6);
    drawNian(ctx, between(from, seat, over), between(Math.min(231, top + height), 231, down ** 2), {
      time: age,
      reduced: s.reduced,
      mood: 'sad',
      walking: over > 0 && over < 1,
      direction: over < 1 ? Math.sign(seat - from) : Math.sign(x - seat),
    });
  }
  for (let k = 0; k < 7; k++)
    disc(r, x + Math.sin(age + k) * 20, 222 - ((age * 9 + k * 12) % 65), 0.9, 0.7, M.goldLight);
}

// The way in: steps, two wooden leaves and the light behind them.
export function drawTowerEntry(ctx: Context, s: WorldFrame) {
  const time = s.reduced ? 0 : s.time;
  const height = 280;
  drawHeaven(ctx, {
    district: 0,
    time,
    moon: [392, 66],
    isles: [
      { x: 6, y: 128, width: 92, seed: 5 },
      { x: 388, y: 138, width: 96, seed: 1 },
    ],
  });
  ctx.save();
  ctx.translate(0, HEIGHT - height);
  const yard = cached(['entry', s.progress].join(), WIDTH, height, (layer) => {
    const r = brush(layer);
    paintRock(r, { x: 66, y: 257, width: 348, depth: 30, seed: 5, district: 0 });
    pagoda(r, { x: 240, ground: 258, width: 168, height: 330, lit: s.progress, door: false });
    pine(r, 112, 258, 1.7, 1);
    pine(r, 370, 258, 1.4, -1);
    for (const [from, to] of [
      [0, 64],
      [416, WIDTH],
    ])
      planks(r, from, 260, to - from);
    // The doorway, wide enough for the whole tower to breathe through
    litDoor(r, 210, 184, 60, 76);
    for (let step = 0; step < 4; step++) {
      r(194 - step * 7, 258 + step * 5, 92 + step * 14, 6, M.ink);
      r(195 - step * 7, 259 + step * 5, 90 + step * 14, 4, M.stone);
      r(195 - step * 7, 259 + step * 5, 90 + step * 14, 1, M.stoneLight);
    }
    const lamps = [
      { x: 240, y: 214, radius: 120 },
      { x: 184, y: 206, radius: 70 },
      { x: 296, y: 206, radius: 70 },
    ];
    for (const { x, y } of lamps.slice(1)) hangingLantern(r, x, y, 1.7);
    const { night, dusk } = viewOf(0);
    settleDusk(layer, { night, amount: dusk, lamps });
    for (const { x, y } of lamps) glow(layer, x, y, 44, M.flame, 0.45, 'source-atop');
  });
  stamp(ctx, yard, 0, 0);
  const entry = clamp(s.entry);
  const leaf = 30 * (1 - during(entry, 0.18, 0.5));
  const r = brush(ctx);
  for (const x of [210, 270 - leaf]) {
    if (leaf < 1) break;
    r(x, 184, leaf, 76, '#24505a');
    r(x, 184, leaf, 1, '#3b7a7c');
    r(x, 184, 1, 76, '#163a49');
    if (leaf > 8)
      for (let row = 0; row < 5; row++)
        for (const column of [0.2, 0.7]) r(x + leaf * column, 192 + row * 14, 2, 2, M.gold);
  }
  glow(ctx, 240, 220, 110, '#ffb35c', 0.4 * (1 - leaf / 30));
  const inside = ease((entry - 0.72) / 0.28);
  if (inside < 1) {
    ctx.save();
    if (inside > 0) {
      ctx.beginPath();
      ctx.rect(210, 184, 60, 96);
      ctx.clip();
    }
    drawSprout(ctx, 240, 290 - entry * 38, {
      time: s.time,
      reduced: s.reduced,
      walking: entry < 1,
    });
    ctx.restore();
  }
  // The board over the door carries two golden leaves.
  r(225, 160, 30, 15, M.ink);
  r(226, 161, 28, 13, M.gold);
  r(228, 163, 24, 9, M.redDark);
  for (const side of [-1, 1]) {
    ctx.fillStyle = M.goldLight;
    ctx.beginPath();
    ctx.ellipse(240 + side * 3.2, 166.4, 3.4, 1.7, side * -0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  r(239.6, 167, 0.8, 4, M.goldLight);
  ctx.restore();
}
