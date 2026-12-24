import { GUEST_EVERY, guestsAfter } from '../game/new-year.ts';
import type { GuestName, WorldFrame } from '../types.ts';
import {
  balusters,
  beam,
  eave,
  hangingLantern,
  moonGate,
  moonWindow,
  pillar,
  pine,
} from './architecture.ts';
import { drawGuest } from './guests.ts';
import { drawMagpieBridge } from './magpies.ts';
import { ACCENTS, M, P, materialsOf, type Materials } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  along,
  between,
  brush,
  cached,
  clamp,
  disc,
  drifting,
  during,
  glow,
  hold,
  regionOf,
  scatter,
  settleDusk,
  slab,
  snap,
  stamp,
  thread,
  wrap,
  type Brush,
  type Context,
  type Lamp,
} from './paint.ts';
import { RAIL_SPAN } from './rail-journey.ts';
import { drawTram, seatAt } from './skyrail-tram.ts';
import { drawCloudSea } from './clouds.ts';
import { drawIsle, paintRock } from './isles.ts';
import { drawRain, drawSkyLantern, paintHeaven, type LanternPlace } from './sky.ts';
import { drawKoi } from './sky-animals.ts';
import { RAIN, viewOf } from './views.ts';
import type { Mood } from './sprout.ts';
import { drawContour } from './tone-light.ts';
import { HEARTS_BESIDE_SIGN, drawLabel, drawStepSign, drawTowerHearts } from './tower-details.ts';
// Skyrail: isles on a line, open air between them, and a tram that waits for the next bridge.

export const GAP = 58;
const GAP_AT = 270;
export const RAIL = 204;
const TRAM_X = 150;
const SIGN_AT = 75;
const CELEBRATION = 1.65;
const RESCUE = 1.5;
// Where the magpies build the bridges
const HEAVENLY_RIVER = 5;
type Look = 'pine' | 'gate' | 'bamboo' | 'pavilion' | 'station';
export const LOOKS: readonly Look[] = ['pine', 'gate', 'bamboo', 'pavilion'];

const lanternPlace: LanternPlace = (index, time) => ({
  x: 24 + ((index * 0.618034 + 0.2) % 1) * 436 + Math.sin(time * 0.16 + index * 2.1) * 5,
  y: 66 + scatter(index + 3) * 74 + Math.sin(time * 0.42 + index) * 3,
  size: 3 - (index % 3),
});

function planks(r: Brush, x: number, width: number) {
  for (let at = 0; at < width; at += 7) {
    const board = Math.min(7, width - at);
    r(x + at, RAIL - 1, board, 6, M.ink);
    r(x + at, RAIL - 1, Math.min(6, board), 4, M.plank);
    r(x + at, RAIL - 1, Math.min(6, board), 1, M.plankLight);
  }
  r(x, RAIL - 2, width, 1, M.goldLight);
}
const arch = (at: number) => Math.sin((at / GAP) * Math.PI) * 9;
function paintBridge(r: Brush, x: number, width: number) {
  const under = (at: number) => RAIL + 14 - arch(at - x);
  slab(
    r,
    x,
    x + width,
    () => RAIL + 4,
    (at) => under(at) + 2,
    M.ink,
  );
  slab(r, x, x + width, () => RAIL + 4, under, M.red);
  r(x, RAIL + 4, width, 1, M.redLight);
  thread(
    r,
    along(24, (share) => [x + share * width, under(x + share * width)]),
    1.1,
    M.gold,
  );
  planks(r, x, width);
}
// Each bridge is laid from the near side to the far side, following its line of light.
export function drawBridge(ctx: Context, x: number, built = 1) {
  const whole = cached('bridge', GAP, 28, (layer) => {
    layer.translate(0, 4 - RAIL);
    paintBridge(brush(layer), 0, GAP);
  });
  drawBuilt(ctx, whole, x, built);
  if (built > 0 && built < 1) glow(ctx, x + GAP * built, RAIL, 34, '#ffe3a0', 0.8);
}
function drawBuilt(ctx: Context, whole: HTMLCanvasElement, x: number, built: number) {
  if (built <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(snap(x), RAIL - 4, snap(GAP * clamp(built)), 28);
  ctx.clip();
  stamp(ctx, whole, x, RAIL - 4);
  ctx.restore();
}

// After a missed word the crew lays bare boards on ropes, so the tram can still go on.
function drawPlankBridge(ctx: Context, x: number, built: number) {
  const whole = cached('plank-bridge', GAP, 28, (layer) => {
    layer.translate(0, 4 - RAIL);
    const r = brush(layer);
    const sag = (share: number) => RAIL + 5 + Math.sin(share * Math.PI) * 6;
    const rope = along(24, (share) => [share * GAP, sag(share)] as const);
    thread(r, rope, 2.6, M.ink);
    thread(r, rope, 1.1, '#c9a06a');
    for (let at = 7; at < GAP; at += 14) r(at, RAIL + 4, 1, sag(at / GAP) - RAIL - 4, '#9c7446');
    for (let at = 0; at < GAP; at += 7) {
      r(at, RAIL - 1, 7, 6, M.ink);
      r(at, RAIL - 1, 5, 4, '#9a7258');
      r(at, RAIL - 1, 5, 1, '#c0977a');
    }
  });
  drawBuilt(ctx, whole, x, built);
}

// The near clouds, from their highest crest down
const FRONT = { top: 196, height: HEIGHT - 196 };
const LAND = { width: RAIL_SPAN - GAP, room: 46, top: 70 };
function lampPost(r: Brush, x: number, lamps: Lamp[]) {
  r(x - 1, RAIL - 40, 4, 40, M.ink);
  r(x, RAIL - 40, 2, 40, M.red);
  r(x, RAIL - 40, 1, 40, M.redLight);
  r(x - 1, RAIL - 42, 14, 4, M.ink);
  r(x, RAIL - 41, 12, 2, M.gold);
  hangingLantern(r, x + 9, RAIL - 28, 1.1);
  lamps.push({ x: x + 9, y: RAIL - 28, radius: 62 });
}
function paintGate(r: Brush, x: number, lamps: Lamp[], district: number) {
  const accent = ACCENTS[district],
    materials = materialsOf(district);
  for (const at of [38, 92]) pillar(r, x + at, RAIL - 74, 76, 7);
  beam(r, x + 31, RAIL - 76, 75, accent);
  eave(r, x + 68, RAIL - 77, 100, 15, { bells: true, materials });
  for (const at of [54, 82]) {
    r(x + at, RAIL - 68, 1, 7, M.ink);
    hangingLantern(r, x + at, RAIL - 55);
    lamps.push({ x: x + at, y: RAIL - 55, radius: 48 });
  }
}
function paintBamboo(r: Brush, x: number, seed: number) {
  for (let k = 0; k < 7; k++) {
    const tall = 44 + scatter(k + seed) * 22;
    const left = x + 40 + k * 5,
      bend = scatter(k * 3 + seed) * 5 - 2;
    const green = k % 2 ? '#4f8a72' : '#76ad7c';
    const at = (up: number) => [left + 1 + bend * up, RAIL + 1 - up * tall] as const;
    thread(r, [at(0), at(1)], 1.8, green);
    for (let joint = 10; joint < tall; joint += 10) {
      const [px, py] = at(joint / tall);
      r(px - 1, py, 2, 0.8, '#c4dc9a');
    }
    for (let leaf = 0; leaf < 4; leaf++)
      disc(
        r,
        left + bend + (leaf % 2 ? 5 : -4),
        RAIL - tall + 6 + leaf * 8,
        5,
        1.5,
        leaf % 2 ? '#76ad7c' : '#8fc08a',
      );
  }
}
function paintPavilion(r: Brush, x: number, lamps: Lamp[], materials: Materials) {
  const middle = x + 62;
  r(middle - 19, RAIL - 24, 38, 25, M.ink);
  r(middle - 18, RAIL - 23, 36, 24, M.redDark);
  moonWindow(r, middle, RAIL - 11, 7.5);
  for (const at of [-18, 14]) {
    r(middle + at, RAIL - 23, 4, 24, M.red);
    r(middle + at, RAIL - 23, 1, 24, M.redLight);
  }
  eave(r, middle, RAIL - 22, 60, 14, { bells: true, materials });
  lamps.push({ x: middle, y: RAIL - 11, radius: 54 });
}
// Every twentieth bridge ends at a hall with a moon gate.
function paintStation(r: Brush, x: number, lamps: Lamp[], district: number) {
  const accent = ACCENTS[district],
    materials = materialsOf(district);
  const middle = x + 61;
  r(middle - 59, RAIL - 56, 118, 57, M.ink);
  r(middle - 58, RAIL - 55, 116, 56, '#6b4152');
  for (let at = -52; at < 58; at += 7) r(middle + at, RAIL - 55, 1, 56, '#4a2f44');
  moonGate(r, middle, RAIL - 25, 20);
  for (const at of [-44, 44]) moonWindow(r, middle + at, RAIL - 26, 8);
  for (const at of [-59, -31, 24, 52]) pillar(r, middle + at, RAIL - 55, 57, 7);
  beam(r, middle - 62, RAIL - 60, 124, accent);
  eave(r, middle, RAIL - 60, 160, 22, { bells: true, materials });
  r(middle - 22, RAIL - 90, 44, 10, M.ink);
  r(middle - 21, RAIL - 89, 42, 9, M.redDark);
  for (let k = 0; k < 6; k++) r(middle - 18 + k * 6.6, RAIL - 88, 4, 7, M.paper);
  eave(r, middle, RAIL - 88, 68, 12, { bells: true, materials });
  lamps.push(
    { x: middle, y: RAIL - 25, radius: 90 },
    { x: middle - 44, y: RAIL - 26, radius: 40 },
    { x: middle + 44, y: RAIL - 26, radius: 40 },
  );
}

function landSprite(look: Look, seed: number, district: number) {
  return cached(
    ['land', look, seed, district].join(),
    LAND.width + LAND.room * 2,
    HEIGHT - LAND.top + 20,
    (ctx) => {
      ctx.save();
      ctx.translate(0, -LAND.top);
      const r = brush(ctx);
      const x = LAND.room;
      const lamps: Lamp[] = [];
      paintRock(r, { x, y: RAIL, width: LAND.width, depth: 34, seed, district });
      if (look === 'pine') {
        pine(r, x + 50, RAIL + 1, 1.7);
        lampPost(r, x + 88, lamps);
      } else if (look === 'gate') paintGate(r, x, lamps, district);
      else if (look === 'bamboo') {
        paintBamboo(r, x, seed);
        lampPost(r, x + 88, lamps);
      } else if (look === 'pavilion') {
        paintPavilion(r, x, lamps, materialsOf(district));
        pine(r, x + 104, RAIL + 1, 1.1, -1);
      } else {
        balusters(r, x - 2, x + LAND.width + 2, RAIL - 16, 18, materialsOf(district));
        paintStation(r, x, lamps, district);
      }
      planks(r, x, LAND.width);
      ctx.restore();
      const { night, dusk } = viewOf(district);
      const local = lamps.map((lamp) => ({ ...lamp, y: lamp.y - LAND.top }));
      settleDusk(ctx, { night, amount: dusk * 0.85, lamps: local });
      for (const { x: lx, y } of local) glow(ctx, lx, y, 26, M.flame, 0.42, 'source-atop');
    },
  );
}
function signSprite(district: number) {
  return cached(['sign', district].join(), 80, 90, (ctx) => {
    const r = brush(ctx);
    r(37, 34, 6, 50, M.ink);
    r(38, 34, 4, 50, M.red);
    r(38, 34, 1, 50, M.redLight);
    r(14, 28, 52, 28, M.ink);
    r(15, 29, 50, 26, M.gold);
    r(17, 31, 46, 22, '#1d2a44');
    eave(r, 40, 30, 66, 12, { bells: true, materials: materialsOf(district) });
    const { night, dusk } = viewOf(district);
    settleDusk(ctx, { night, amount: dusk * 0.7, lamps: [{ x: 40, y: 44, radius: 50 }] });
  });
}
// Posts with golden caps mark both edges of an open gap. They turn red when time runs short.
export function drawEdges(ctx: Context, x: number, alarm = 0) {
  const r = brush(ctx);
  for (const post of [x - 1, x + GAP + 2]) glow(ctx, post, RAIL - 12, 26, '#ff5a48', alarm);
  for (const post of [x - 3, x + GAP]) {
    r(post - 1, RAIL - 13, 6, 14, M.ink);
    r(post, RAIL - 12, 4, 13, M.red);
    r(post, RAIL - 12, 1, 13, M.redLight);
    r(post - 1, RAIL - 14, 6, 3, M.gold);
  }
}

export function drawSkyrail(ctx: Context, s: WorldFrame) {
  const time = s.reduced ? 0 : s.time;
  const journey = s.journey ?? {
    camera: s.progress * RAIL_SPAN,
    creep: 0,
    segment: s.progress,
    repaired: new Set<number>(),
    failed: new Set<number>(),
    celebration: 0,
    rescue: 0,
    koi: 1,
    halls: new Set<number>(),
    region: regionOf(s.progress),
    moving: false,
  };
  const { camera, segment, repaired, failed, halls, region, moving } = journey;
  const low = Math.floor(region),
    share = region - low;
  const districts = share > 0.01 ? [low, low + 1] : [low];
  const fade = (draw: (district: number) => void) =>
    districts.forEach((district, layer) => {
      const before = ctx.globalAlpha;
      if (layer) ctx.globalAlpha = before * share;
      draw(district);
      ctx.globalAlpha = before;
    });
  const newest = repaired.size ? Math.max(...repaired) : null;
  const age = CELEBRATION - journey.celebration;
  const celebrating = journey.celebration > 0 && !s.reduced;
  const first = Math.floor((camera - GAP_AT) / RAIL_SPAN) - 1;
  const near = Array.from({ length: 6 }, (_, k) => ({
    index: first + k,
    x: snap((first + k) * RAIL_SPAN + GAP_AT - camera),
  }));

  const koi = Math.round(journey.koi * 8) / 8;
  const lit = (district: number) =>
    clamp(s.progress - district * 20 - (celebrating && age < 1.6 ? 1 : 0), 0, 20);
  const paintFar = (on: Context, district: number, at: number) => {
    paintHeaven(on, {
      district,
      time: at,
      camera,
      moon: [392 - Math.min(4, district) * 4, 98],
      lanterns: lit(district),
      place: lanternPlace,
      // There is only one koi, and sometimes it is needed further down.
      koi: district >= 2 ? koi : 0,
      moving,
    });
    const farthest = Math.floor((camera * 0.3) / 236) - 1;
    for (let k = farthest; k < farthest + 4; k++)
      drawIsle(
        on,
        {
          x: k * 236 - camera * 0.3 + 30,
          y: 132 + scatter(k) * 26,
          width: 66 + scatter(k + 7) * 40,
          seed: k + 5,
          far: 0.34 + scatter(k + 2) * 0.2,
        },
        district,
        at,
      );
    const clouds = { district, time: at, camera: camera * 1.6, top: 186, rows: 1, alpha: 0.92 };
    drawCloudSea(on, clouds);
  };
  const paintLand = (on: Context, district: number) => {
    for (const { index, x } of near) {
      if (x + GAP - LAND.room > WIDTH) continue;
      const look = index === -1 || halls.has(index) ? 'station' : LOOKS[wrap(index, 4)];
      stamp(on, landSprite(look, wrap(index, 8), district), x + GAP - LAND.room, LAND.top);
    }
  };
  // At a standstill everything behind the tram is one picture. On the way only the sky is.
  // Two skies that fade into each other keep a sheet each.
  const stands = near.map(({ index }) => halls.has(index));
  fade((district) => {
    const side = district % 2;
    const now = drifting(time, { rate: moving ? 30 : undefined, turn: side / 2 });
    const state = [district, now, camera, moving, stands, lit(district), koi];
    hold(ctx, 'rail' + side, state, (sheet) => {
      paintFar(sheet, district, now);
      if (!moving) paintLand(sheet, district);
    });
    if (moving) paintLand(ctx, district);
    if (district === RAIN) drawRain(ctx, time, camera);
  });

  // The edge turns red in the last four seconds, or in the last half where there are fewer.
  const late = s.timed !== false && (s.remaining ?? 0) <= 4 && (s.approach ?? 1) >= 0.5;
  const alarm = late && s.phase === 'answering' ? 0.55 + 0.35 * Math.sin(time * 9) : 0;
  for (const { index, x } of near) {
    const done = repaired.has(index) || (index < segment && !failed.has(index));
    if (failed.has(index) && index < segment)
      drawPlankBridge(
        ctx,
        x,
        index === segment - 1 ? during(RESCUE - journey.rescue, 0.05, 0.35) : 1,
      );
    else if (!done) drawEdges(ctx, x, index === segment ? alarm : 0);
    else {
      const fresh = celebrating && index === newest;
      if (low === HEAVENLY_RIVER)
        drawMagpieBridge(ctx, { x, y: RAIL, width: GAP, age: fresh ? age : Infinity, time });
      else drawBridge(ctx, x, fresh ? during(age, 0.18, 0.26) : 1);
    }
  }
  let dropSource;
  for (const { index, x } of near) {
    if (index < segment) continue;
    const post = x + SIGN_AT;
    // The sign steps aside before the tram passes it.
    const alpha = clamp((post - 210) / 50);
    stamp(ctx, signSprite(low), post - 40, RAIL - 84, alpha);
    if (index > segment || alpha < 0.5) continue;
    const ready = s.result === 'success';
    glow(ctx, post, RAIL - 40, 46, ready ? '#a4d98a' : late ? '#e0564f' : M.flame, 0.3);
    drawLabel(
      ctx,
      ready ? 'GO' : s.timed === false ? '∞' : Math.ceil(s.remaining ?? 0) + 's',
      post,
      RAIL - 36,
      ready ? '#c9f0b0' : late ? '#ff9c8c' : '#fff0cc',
      17,
    );
  }
  const current = near.find(({ index }) => index === segment);
  if (current && (s.heartAhead || s.heartDrop))
    dropSource = { x: current.x + SIGN_AT + 1, y: RAIL - 86 };

  if (s.result === 'success' && current && !s.reduced && s.tones?.length) {
    const settle = during(s.elapsed, 0.2, 0.2);
    drawContour(ctx, {
      tones: s.tones,
      x: current.x - 24,
      y: between(RAIL - 60, RAIL - 1, settle),
      width: GAP + 6,
      height: 26 * (1 - settle),
      drawn: during(s.elapsed, 0, 0.22),
      alpha: 1 - during(s.elapsed, 0.42, 0.3),
    });
  }
  const boarding = boardingOf(s, journey, newest);
  const standAt = (index: number) => index * RAIL_SPAN + GAP_AT + GAP + WAIT_AT - camera;
  if (boarding.waiting) drawWaiting(ctx, boarding.waiting, s, { ...journey, standAt, time });
  drawCar(ctx, s, { ...journey, district: low, time, late: alarm > 0, guests: boarding.seated });
  if (boarding.hopping && newest !== null) {
    const { guest, share } = boarding.hopping;
    const seat = seatAt(boarding.seated.length, TRAM_X, RAIL - 1, regionOf(s.progress));
    drawHop(ctx, guest, { from: standAt(newest), seat, share, time });
  }
  if (celebrating && newest !== null && age > 0.5) {
    // What was a tone, and then a bridge, ends as a lantern in the sky.
    const home = lanternPlace(wrap(s.progress - 1, 20), time);
    const fly = during(age, 0.5, 1.1);
    drawSkyLantern(
      ctx,
      between(newest * RAIL_SPAN + GAP_AT - camera + GAP / 2, home.x, fly) +
        Math.sin(fly * Math.PI) * 14,
      between(RAIL - 14, home.y, fly),
      fly > 0.95 ? home.size : 3,
    );
  }
  fade((district) => {
    const front = { district, camera: camera * 2.4, top: 230, rows: 1 };
    if (moving) return drawCloudSea(ctx, { ...front, time });
    const now = drifting(time, { turn: 0.25 + (district % 2) / 2 });
    const paint = (sheet: Context) => drawCloudSea(sheet, { ...front, time: now });
    hold(ctx, 'rail-front' + (district % 2), [district, now, camera], paint, FRONT);
  });
  const top = s.top ?? 0;
  // Nobody knows how long the line is. The train shows who has come along so far.
  if (!s.practice) drawStepSign(ctx, 'BRIDGE ' + ((s.floor ?? s.progress) + 1), top);
  drawTowerHearts(
    ctx,
    s.phase === 'landing' ? { ...s, restTime: Math.max(0, s.elapsed - 0.9) } : s,
    { x: s.practice ? 12 : HEARTS_BESIDE_SIGN, y: top + 5, dropSource },
  );
}

// Every tenth bridge leads to somebody who wants to come along. Only the last platform is empty,
// because the guest of honour waits at the gate of heaven.
export const WAIT_AT = 74;
const HOP = 0.5;
interface Boarding {
  seated: readonly GuestName[];
  waiting?: GuestName;
  hopping?: { guest: GuestName; share: number };
}
type Journey = NonNullable<WorldFrame['journey']>;
function boardingOf(
  s: WorldFrame,
  { celebration }: Pick<Journey, 'celebration'>,
  newest: number | null,
): Boarding {
  const { guests, progress, practice, phase, elapsed, reduced } = s;
  if (!guests || practice) return { seated: [] };
  const boarders = guests.slice(0, -1);
  const count = guestsAfter(progress);
  const seated = boarders.slice(0, count);
  const landing = phase === 'landing';
  const arrived = count > 0 && count <= boarders.length && progress % GUEST_EVERY === 0;
  if (arrived && newest !== null && !reduced && (landing || celebration > 0)) {
    // In a station the new part of the train is fitted first.
    const share = during(landing ? elapsed : CELEBRATION - celebration, landing ? 1.3 : 0.5, HOP);
    if (share < 1)
      return { seated: seated.slice(0, -1), hopping: { guest: boarders[count - 1], share } };
  }
  const next = (progress + 1) % GUEST_EVERY === 0 && s.result !== 'success';
  return { seated, waiting: next ? boarders[count] : undefined };
}
// From the platform right into the seat
export function drawHop(
  ctx: Context,
  guest: GuestName,
  {
    from,
    seat,
    share,
    time,
  }: { from: number; seat: ReturnType<typeof seatAt>; share: number; time: number },
) {
  const scale = between(1, seat.size, share);
  ctx.save();
  ctx.translate(
    between(from, seat.x, share),
    between(RAIL - 1, seat.y, share) - Math.sin(share * Math.PI) * 38,
  );
  ctx.scale(scale, scale);
  drawGuest(ctx, guest, { x: 0, y: 0, time, happy: true, direction: -1 });
  ctx.restore();
}
// Whoever has been missed runs ahead to the next stop.
function drawWaiting(
  ctx: Context,
  guest: GuestName,
  s: WorldFrame,
  {
    segment,
    rescue,
    standAt,
    time,
  }: Pick<Journey, 'segment' | 'rescue'> & {
    standAt: (index: number) => number;
    time: number;
  },
) {
  const run = rescue > 0 && !s.reduced ? clamp((RESCUE - rescue) / 1.3) : 1;
  const running = run < 1;
  const x = standAt(segment - 1 + run);
  // The gap lies in the middle of the way.
  const leap = running ? Math.sin(clamp((run - 0.18) / 0.62) * Math.PI) * 26 : 0;
  drawGuest(ctx, guest, {
    x,
    y: RAIL - 1,
    time,
    reduced: s.reduced,
    happy: !running && time % 5 > 3.4,
    walking: running,
    direction: running ? 1 : -1,
    lift: leap,
  });
}

const UPGRADE_SECONDS = 1.1;
interface Ride {
  camera: number;
  creep: number;
  rescue: number;
  district: number;
  time: number;
  late: boolean;
  guests: readonly GuestName[];
}
function drawCar(
  ctx: Context,
  s: WorldFrame,
  { camera, creep, rescue, district, time, late, guests }: Ride,
) {
  const { elapsed, reduced } = s;
  const fall = s.fall || 0;
  // The new part is fitted while the tram stands in the station.
  const fitted = s.phase !== 'landing' || reduced || elapsed > UPGRADE_SECONDS;
  const level = regionOf(s.progress - (fitted ? 0 : 1));
  const moving = s.result === 'success' && !reduced ? Math.sin(clamp(elapsed / 0.9) * Math.PI) : 0;
  const cheer = s.result === 'success' && !reduced && elapsed < 0.9;
  const tram = (x: number, y: number, mood?: Mood) =>
    drawTram(ctx, {
      x,
      y,
      level,
      turn: (camera + creep) / 7,
      speed: Math.max(moving, clamp(creep / 20) * 0.16),
      time,
      district,
      guests,
      happy: cheer,
      passenger: mood && {
        time,
        reduced,
        mood,
        lift: cheer ? Math.abs(Math.sin((elapsed / 0.9) * Math.PI * 2)) * 4 : 0,
      },
    });
  const carried = koiRide(s, rescue);
  if (carried) {
    // The koi stays under the tram until the wheels are back on the rails, then it dives.
    const { ground, leave } = carried;
    drawKoi(ctx, {
      x: TRAM_X + 62 + leave * leave * 260,
      y: ground + 20 + Math.sin(leave * Math.PI) * -6 + leave * leave * 130,
      // A few strong strokes on the way down
      time: time + leave * 1.5,
      size: 2.35,
      turn: leave * 0.6,
    });
    tram(TRAM_X, ground, s.phase === 'review' && elapsed < KOI_AT + KOI_RISE ? 'sad' : 'listen');
    return;
  }
  const x = TRAM_X + creep + fall * 22,
    y = RAIL - 1 + fall * fall * 190;
  ctx.save();
  if (fall > 0) {
    ctx.translate(x, y);
    ctx.rotate(fall * 0.65);
    ctx.translate(-x, -y);
  }
  if (late && !reduced) drawSparks(ctx, x, time);
  tram(x, y, s.result === 'success' ? 'happy' : s.result === 'wrong' || late ? 'sad' : 'listen');
  ctx.restore();
  if (s.phase === 'landing' && s.progress > 0 && !reduced) drawUpgrade(ctx, x, y, elapsed);
}

// Nobody is lost in the clouds: the big koi brings the tram back up and sets it on the rails.
const KOI_AT = 1.35;
const KOI_RISE = 1.3;
const HOVER = 32;
function koiRide({ phase, reason, elapsed, reduced, time }: WorldFrame, rescue: number) {
  const high = RAIL - 1 - HOVER + (reduced ? 0 : Math.sin(time * 1.6) * 2.5);
  if (phase === 'review') {
    if (reason !== 'timeout' || (elapsed < KOI_AT && !reduced)) return null;
    if (reduced) return { ground: high, leave: 0 };
    const rise = 1 - (1 - clamp((elapsed - KOI_AT) / KOI_RISE)) ** 3;
    return { ground: between(RAIL + 130, high, rise), leave: 0 };
  }
  if (rescue <= 0 || reduced) return null;
  const age = RESCUE - rescue;
  return {
    ground: between(high, RAIL - 1, during(age, 0, 0.45)),
    leave: clamp((age - 0.4) / (RESCUE - 0.4)),
  };
}

// The brakes do what they can.
function drawSparks(ctx: Context, x: number, time: number) {
  const r = brush(ctx);
  for (let k = 0; k < 8; k++) {
    const age = wrap(time * 2.2 + scatter(k), 1);
    const wheel = x + (k % 2 ? 26 : -26);
    ctx.globalAlpha = 1 - age;
    disc(
      r,
      wheel - 4 - age * (10 + scatter(k + 3) * 12),
      RAIL - 2 - Math.sin(age * 2.4) * (4 + scatter(k + 9) * 6),
      1.1 - age * 0.6,
      0.9 - age * 0.5,
      k % 3 ? '#ffb35c' : M.goldLight,
    );
  }
  ctx.globalAlpha = 1;
}
function drawUpgrade(ctx: Context, x: number, y: number, elapsed: number) {
  const age = elapsed - UPGRADE_SECONDS + 0.25;
  if (age < 0 || age > 1.5) return;
  const r = brush(ctx);
  glow(ctx, x, y - 30, 90, '#ffe3a0', 0.7 * Math.max(0, 1 - Math.abs(age - 0.25) / 0.5));
  ctx.globalAlpha = 1 - age / 1.5;
  for (let k = 0; k < 18; k++) {
    const turn = (k / 18) * Math.PI * 2;
    const reach = 20 + age * 44 * (0.7 + scatter(k) * 0.6);
    const px = x + Math.cos(turn) * reach * 1.3,
      py = y - 28 + Math.sin(turn) * reach * 0.8 + age * age * 14;
    disc(r, px, py, 1.2, 1, k % 3 ? M.goldLight : P.teal);
  }
  ctx.globalAlpha = 1;
}

// Pieces of the same line for the pictures around the game
export function drawLand(
  ctx: Context,
  { look, x, seed = 0, district }: { look: Look; x: number; seed?: number; district: number },
) {
  stamp(ctx, landSprite(look, seed, district), x - LAND.room, LAND.top);
}
