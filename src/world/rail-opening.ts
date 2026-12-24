import type { GuestName, WorldFrame } from '../types.ts';
import { pine, planks } from './architecture.ts';
import { drawCloudSea } from './clouds.ts';
import { ball, type Tones } from './guest-shapes.ts';
import { drawGuest } from './guests.ts';
import { GATE, paintHeavenGate } from './heaven-gate.ts';
import { HOME } from './home-layout.ts';
import { paintRock } from './isles.ts';
import { INK, M } from './palette.ts';
import {
  FINE,
  HEIGHT,
  WIDTH,
  along,
  between,
  brush,
  cached,
  clamp,
  createLayer,
  disc,
  drifting,
  during,
  hold,
  scatter,
  settleDusk,
  slab,
  stamp,
  thread,
  wrap,
  type Context,
} from './paint.ts';
import { RAIL_SPAN } from './rail-journey.ts';
import { besideMoon, drawHeaven, drawSkyLantern } from './sky.ts';
import { drawTram, seatAt } from './skyrail-tram.ts';
import {
  GAP,
  LOOKS,
  RAIL,
  WAIT_AT,
  drawBridge,
  drawEdges,
  drawHop,
  drawLand,
} from './skyrail-world.ts';
import { drawSprout } from './sprout.ts';
import { drawContour } from './tone-light.ts';
import { viewOf } from './views.ts';
// Why a sprout drives a train: it waits for spring, spring waits for twelve animals, and they wait
// for bridges. This year's animal is missing here, because it is only found at the last gate.

const { height } = HOME;
// The line of the game, moved down into a picture that is taller
const LOWER = 98;
const GROUND = RAIL + LOWER;

const SNOWBALL: Tones = ['#ffffff', '#f1f7ff', '#b9cdea'];
const SNOW = { light: '#f7fbff', shade: '#c3d6ee' };
// Snow lies on everything that can be seen from above: the outline without the same outline a
// little further down.
const snowed = (key: string, wide: number, tall: number, paint: (layer: Context) => void) =>
  cached(['snowed', key].join(), wide, tall, (layer) => {
    paint(layer);
    const { canvas, ctx: snow } = createLayer(wide, tall);
    stamp(snow, layer.canvas, 0, 0);
    snow.globalCompositeOperation = 'source-in';
    snow.fillStyle = SNOW.light;
    snow.fillRect(0, 0, wide, tall);
    snow.globalCompositeOperation = 'destination-out';
    stamp(snow, layer.canvas, 0, 3);
    layer.setTransform(FINE, 0, 0, FINE, 0, 0);
    stamp(layer, canvas, 0, 0);
  });
function drawSnowfall(ctx: Context, time: number) {
  const r = brush(ctx);
  const before = ctx.globalAlpha;
  for (let k = 0; k < 90; k++) {
    const near = scatter(k + 4);
    const size = 0.6 + near * 1.3;
    ctx.globalAlpha = before * (0.35 + near * 0.5);
    disc(
      r,
      wrap(scatter(k) * 520 - time * (5 + near * 9) + Math.sin(time * 0.7 + k) * 5, 500) - 10,
      wrap(scatter(k + 90) * (height + 20) + time * (13 + near * 20), height + 20) - 10,
      size,
      size - 0.25,
      SNOW.light,
    );
  }
  ctx.globalAlpha = before;
}

const WINTER = 3;
const MOON = [318, 118, 66] as const;
// The race of all the other years, as a shadow play on the moon
function drawMemory(ctx: Context, guests: readonly GuestName[], time: number) {
  const [x, y, radius] = MOON;
  const now = drifting(time, { turn: 0.5 });
  const size = 0.62;
  const apart = 27;
  hold(
    ctx,
    'memory',
    [now, guests],
    (sheet) => {
      guests.forEach((guest, k) => {
        const at = x - radius - 20 + wrap(now * 17 - k * apart, guests.length * apart);
        if (at > x + radius + 24) return;
        sheet.save();
        sheet.translate(at, y + 43 + ((at - x) / radius) ** 2 * -5);
        sheet.scale(size, size);
        drawGuest(sheet, guest, {
          x: 0,
          y: 0,
          time: now + k * 0.17,
          walking: true,
          lift: Math.abs(Math.sin(now * 7 + k * 1.3)) * 5,
        });
        sheet.restore();
      });
      sheet.globalCompositeOperation = 'source-in';
      sheet.fillStyle = '#a8783f';
      sheet.fillRect(0, 0, WIDTH, height);
      sheet.globalCompositeOperation = 'destination-in';
      sheet.beginPath();
      sheet.arc(x, y, radius - 1, 0, Math.PI * 2);
      sheet.fill();
      sheet.globalCompositeOperation = 'source-over';
    },
    { top: 40, height: 160 },
  );
}
const TRAM = 318;
function drawWinter(ctx: Context, guests: readonly GuestName[], time: number, reduced: boolean) {
  drawHeaven(ctx, { district: WINTER, time, height, moon: MOON, seaTop: 292 });
  drawMemory(ctx, guests, time);
  const now = drifting(time, { turn: 0.25 });
  hold(ctx, 'winter', [now], (sheet) => paintWinterStation(sheet, now), { top: 190, height: 210 });
  drawSprout(ctx, 202, GROUND + 1, { time, reduced, mood: 'sad' });
  drawSnowfall(ctx, time);
}
function paintWinterStation(ctx: Context, time: number) {
  const platform = snowed('platform', WIDTH, height, (layer) => {
    const r = brush(layer);
    paintRock(r, { x: 34, y: GROUND, width: 412, depth: 58, seed: 4, district: WINTER });
    pine(r, 420, GROUND + 1, 2.1, -1);
    planks(r, 34, GROUND, 412);
    const { night, dusk } = viewOf(WINTER);
    settleDusk(layer, { night, amount: dusk * 0.7, lamps: [{ x: TRAM, y: 280, radius: 90 }] });
  });
  const station = snowed('station', WIDTH, height, (layer) => {
    layer.translate(0, LOWER);
    drawLand(layer, { look: 'station', x: 52, district: WINTER });
  });
  stamp(ctx, platform, 0, 0);
  stamp(ctx, station, 0, 0);
  // Nobody has cleared the train for weeks.
  const train = { x: TRAM, y: GROUND - 1, level: 0, turn: 0, speed: 0 };
  drawTram(ctx, { ...train, time, district: WINTER });
  drawDrifts(ctx);
  // The sprout has had time to make itself some company.
  drawSnowman(ctx, 236, GROUND + 1);
  drawCloudSea(ctx, { district: WINTER, time, top: 360, rows: 3, height });
}
function drawDrifts(ctx: Context) {
  const r = brush(ctx);
  const left = TRAM - 43;
  const heap = (from: number, to: number, foot: number, tall: number) => {
    const top = (x: number) => {
      const out = (x - from) / (to - from);
      return (
        foot - Math.sin(out * Math.PI) ** 0.6 * (tall + Math.sin(out * 9 + from) * tall * 0.14)
      );
    };
    slab(r, from, to, top, () => foot, SNOW.shade);
    slab(r, from, to, top, (x) => between(top(x), foot, 0.6), SNOW.light);
  };
  const roof = GROUND - 1 - 50;
  heap(left - 6, left + 66, roof, 9);
  heap(left + 60, left + 86, GROUND - 27, 3);
  heap(left - 26, left + 30, GROUND + 1, 9);
  heap(left + 52, left + 122, GROUND + 1, 11);
}
function drawSnowman(ctx: Context, x: number, y: number) {
  const r = brush(ctx);
  ball(ctx, [x, y - 7], [9.5, 8], SNOWBALL);
  ball(ctx, [x, y - 20], [7, 6.6], SNOWBALL);
  // Two twigs of pine, so that everybody knows who it is
  for (const side of [-1, 1]) {
    thread(
      r,
      [
        [x, y - 26],
        [x + side * 2, y - 30],
      ],
      1.2,
      M.redDark,
    );
    disc(r, x + side * 5, y - 31.5, 4.4, 1.9, M.pineDark);
    disc(r, x + side * 5, y - 32.2, 3.6, 1.2, M.pineLight);
    disc(r, x + side * 2.6, y - 21.4, 0.9, 1.1, INK);
  }
  thread(
    r,
    along(8, (share) => [x + (share - 0.5) * 4, y - 18.4 + Math.sin(share * Math.PI) * 1.4]),
    0.9,
    INK,
  );
  r(x - 6.4, y - 15, 12.8, 2.6, M.red);
  r(x + 2.4, y - 13, 2.8, 6, M.red);
}

const NIGHT = 2;
// One bridge after the other comes undone, from the far end to the near end.
const UNDONE = 0.9;
const undone = (time: number, start: number) => during(time, start, UNDONE);
interface Stretch {
  first: number;
  looks: readonly (typeof LOOKS)[number][];
  // When the bridge behind each isle disappears
  breaks: readonly number[];
}
const FAR: Stretch = {
  first: 1,
  looks: ['gate', 'bamboo', 'pavilion', 'pine'],
  breaks: [0.5, 0.9, 1.3, 1.7],
};
const NEAR: Stretch = { first: -52, looks: ['pine', 'gate', 'bamboo'], breaks: [2.6, 3.3] };
const EDGE = NEAR.first + RAIL_SPAN - GAP;
const ISLE = { room: 50, width: RAIL_SPAN - GAP + 100 };
function drawStretch(ctx: Context, { first, looks, breaks }: Stretch, time: number) {
  const x = (k: number) => first + k * RAIL_SPAN;
  looks.forEach((look, k) => {
    const isle = snowed(look, ISLE.width, HEIGHT + 20, (layer) =>
      drawLand(layer, { look, x: ISLE.room, seed: k + 2, district: NIGHT }),
    );
    stamp(ctx, isle, x(k) - ISLE.room, 0);
  });
  breaks.forEach((start, k) => {
    const gap = x(k + 1) - GAP;
    const gone = undone(time, start);
    if (gone > 0) drawEdges(ctx, gap);
    drawBridge(ctx, gap, 1 - gone);
    drawEmbers(ctx, gap, time - start);
  });
}
// What is left of a word that nobody says any more
function drawEmbers(ctx: Context, x: number, age: number) {
  if (age <= 0 || age > 3.4) return;
  const r = brush(ctx);
  const before = ctx.globalAlpha;
  for (let k = 0; k < 26; k++) {
    const share = (k + scatter(k)) / 26;
    const own = age - (1 - share) * UNDONE * 0.8;
    if (own <= 0 || own > 2.3) continue;
    ctx.globalAlpha = before * (1 - own / 2.3);
    disc(
      r,
      x + share * GAP + Math.sin(own * 2.4 + k) * 5,
      RAIL + 2 - own * (4 + scatter(k + 5) * 9) + own * own * 6,
      1.5 - own * 0.35,
      1.4 - own * 0.35,
      k % 3 ? '#ffe3a0' : '#ffb765',
    );
  }
  ctx.globalAlpha = before;
}
const FAR_SIZE = 0.5;
// Someone who looks for a way, first here, then there
function drawWaiting(
  ctx: Context,
  guest: GuestName | undefined,
  { x, k, time, reduced = false }: { x: number; k: number; time: number; reduced?: boolean },
) {
  if (!guest) return;
  const direction = Math.sin(time * 0.6 + k * 1.9) > 0 ? 1 : -1;
  drawGuest(ctx, guest, { x, y: RAIL - 1, time: time + k, direction, reduced });
}
// Further up the line everybody can see the gate, and nobody can get there.
function paintFarEnd(ctx: Context, guests: readonly GuestName[], time: number) {
  ctx.save();
  ctx.translate(0, 82);
  ctx.scale(FAR_SIZE, FAR_SIZE);
  drawStretch(ctx, FAR, time);
  [60, 262, 414, 602].forEach((x, k) => drawWaiting(ctx, guests[k + 5], { x, k: k + 5, time }));
  ctx.restore();
  const gate = snowed('gate of heaven', WIDTH, 260, (layer) => {
    const rock = { x: 300, y: GATE.foot, width: 190, depth: 50, seed: 5, district: NIGHT };
    paintRock(brush(layer), rock);
    paintHeavenGate(layer, false);
  });
  ctx.save();
  ctx.translate(198, 74);
  ctx.scale(0.54, 0.54);
  stamp(ctx, gate, 0, 0);
  ctx.restore();
  drawCloudSea(ctx, { district: NIGHT, time, top: 236, rows: 2, height: 300, alpha: 0.9 });
}
function drawStranded(ctx: Context, guests: readonly GuestName[], time: number, reduced: boolean) {
  drawHeaven(ctx, { district: NIGHT, time, height, moon: [92, 84, 34], seaTop: 270 });
  const now = drifting(time, { turn: 0.35 });
  hold(ctx, 'stranded', [now, guests], (sheet) => paintFarEnd(sheet, guests, now), {
    top: 80,
    height: 230,
  });
  const wait = (guest: GuestName | undefined, x: number, k: number) =>
    drawWaiting(ctx, guest, { x, k, time, reduced });
  ctx.save();
  ctx.translate(0, LOWER);
  drawStretch(ctx, NEAR, time);
  wait(guests[1], EDGE + GAP + 92, 1);
  wait(guests[2], EDGE + GAP + 34, 2);
  wait(guests[3], EDGE + GAP + RAIL_SPAN + 40, 3);
  drawRunner(ctx, guests[0], time, reduced);
  ctx.restore();
  const later = drifting(time, { turn: 0.7 });
  hold(
    ctx,
    'stranded-front',
    [later],
    (sheet) => drawCloudSea(sheet, { district: NIGHT, time: later, top: 356, rows: 3, height }),
    { top: 320, height: height - 320 },
  );
  drawSnowfall(ctx, time);
}
// It wants to cross while the bridge is still there, and just manages to stop.
function drawRunner(ctx: Context, guest: GuestName | undefined, time: number, reduced: boolean) {
  if (!guest) return;
  const halt = NEAR.breaks[0] + UNDONE * 0.75;
  const back = during(time, halt, 0.45);
  const running = time < halt;
  const x = running ? between(-30, EDGE + 18, time / halt) : between(EDGE + 18, EDGE - 18, back);
  drawGuest(ctx, guest, {
    x,
    y: RAIL - 1,
    time,
    reduced,
    walking: running,
    lift: running ? Math.abs(Math.sin(time * 7)) * 4 : Math.sin(back * Math.PI) * 16,
  });
}

const MORNING = 4;
const LATE_MOON = [350, 104, 50] as const;
const SPEED = 42;
const TRAM_X = 150;
const FIRST_GAP = 296;
// There are seats at the windows, and after that on the roof.
const FREE = [0, 1, 2, 5, 6, 7, 8];
const HOP_AT = 226;
function drawDeparture(
  ctx: Context,
  { guests, tones }: { guests: readonly GuestName[]; tones: readonly string[] },
  time: number,
  reduced: boolean,
) {
  const camera = time * SPEED;
  const built = Math.floor(camera / RAIL_SPAN);
  drawHeaven(ctx, {
    district: MORNING,
    time,
    height,
    moon: LATE_MOON,
    seaTop: 278,
    isles: [
      { x: 60, y: 150, width: 84, seed: 6, far: 0.42 },
      { x: 236, y: 196, width: 52, seed: 1, far: 0.5 },
    ],
  });
  ctx.save();
  ctx.translate(0, LOWER);
  const seated: (GuestName | undefined)[] = [];
  let hop: (() => void) | undefined;
  const gapAt = (index: number) => FIRST_GAP + index * RAIL_SPAN - camera;
  for (let index = Math.max(-2, built - 3); index <= built + 2; index++) {
    const x = gapAt(index);
    const look = index === -1 ? 'station' : LOOKS[wrap(index, LOOKS.length)];
    drawLand(ctx, { look, x: x + GAP, seed: wrap(index, 8), district: MORNING });
  }
  for (let index = Math.max(-2, built - 3); index <= built + 2; index++) {
    const x = gapAt(index);
    const age = (FIRST_GAP - x) / SPEED;
    const grown = during(age, 0.75, 0.4);
    if (grown < 1) drawEdges(ctx, x);
    drawBridge(ctx, x, grown);
    if (age > 0 && age < 1.5 && tones.length) {
      const settle = during(age, 0.6, 0.35);
      drawContour(ctx, {
        tones: [tones[wrap(index, tones.length)]],
        x: x - 4,
        y: between(RAIL - 58, RAIL - 1, settle),
        width: GAP + 8,
        height: 24 * (1 - settle),
        drawn: during(age, 0, 0.5),
        alpha: 1 - during(age, 1, 0.4),
      });
    }
  }
  // As in the game, every word goes on as a lantern in the sky.
  for (let index = Math.max(0, built - 19); index <= built; index++) {
    const fly = during((FIRST_GAP - gapAt(index)) / SPEED, 1.2, 1.6);
    const x = between(gapAt(index) + GAP / 2, 24 + wrap(index * 0.618 + 0.1, 1) * 430, fly);
    const y = between(RAIL + LOWER - 14, 46 + scatter(index + 9) * 90, fly);
    const alpha = clamp(fly * 5) * besideMoon(x, y, LATE_MOON);
    drawSkyLantern(ctx, x, y - LOWER, 3, alpha);
  }
  guests.slice(0, FREE.length).forEach((guest, k) => {
    const stand = gapAt(k) + GAP + WAIT_AT;
    const share = clamp((HOP_AT - stand) / SPEED / 0.5);
    if (share >= 1) seated[FREE[k]] = guest;
    else if (share > 0) {
      const seat = seatAt(FREE[k], TRAM_X, RAIL - 1, 0);
      hop = () => drawHop(ctx, guest, { from: stand, seat, share, time });
    } else if (stand < WIDTH + 40)
      drawGuest(ctx, guest, { x: stand, y: RAIL - 1, time, reduced, direction: -1, happy: true });
  });
  drawTram(ctx, {
    x: TRAM_X,
    y: RAIL - 1,
    level: 0,
    turn: camera / 7,
    speed: 0.4,
    time,
    district: MORNING,
    guests: seated,
    happy: true,
    passenger: { time, reduced, mood: 'happy' },
  });
  hop?.();
  ctx.restore();
  drawCloudSea(ctx, { district: MORNING, time, camera: camera * 2.4, top: 352, rows: 3, height });
}

// The moments that say the most, for people who prefer a picture that stands still
const STILL = [0, 9, 5];
export function drawRailOpening(ctx: Context, picture: number, s: WorldFrame) {
  const { reduced, tones = [] } = s;
  const time = reduced ? STILL[picture] : s.elapsed;
  const guests = (s.guests ?? []).slice(0, -1);
  if (picture === 0) drawWinter(ctx, guests, time, reduced);
  else if (picture === 1) drawStranded(ctx, guests, time, reduced);
  else drawDeparture(ctx, { guests, tones }, time, reduced);
}
