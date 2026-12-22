import { blossom, eave, hangingLantern, pine, warmLight } from './architecture.ts';
import { M } from './palette.ts';
import {
  along,
  brush,
  cached,
  disc,
  glow,
  grain,
  scatter,
  shade,
  slab,
  snap,
  stamp,
  thread,
  wrap,
  type Brush,
  type Context,
} from './paint.ts';
import { drawCloud } from './sky.ts';
import { drawSprout, type SproutPose } from './sprout.ts';
// One small tram that gains something at every checkpoint, and never loses it again.

export const RAIL_CARS = ['Local', 'Climber', 'Express', 'Skyglider', 'Comet'];
const TEAL = { base: '#478e91', light: '#7bc4b0', shade: '#346d78', dark: '#2b5a68' };
const BODY = 86;
const CABIN = 60;
const ROOM = { x: 66, y: 74, width: 190, height: 88 };

function wheel(r: Brush, x: number, y: number, turn: number, gold: boolean) {
  disc(r, x, y, 7, 7, M.ink);
  disc(r, x, y, 6, 6, gold ? M.gold : '#6d7f8b');
  disc(r, x, y, 4, 4, gold ? M.redDark : '#3d4a63');
  for (const spoke of [0, Math.PI / 2])
    thread(
      r,
      [-3, 3].map(
        (at) => [x + Math.cos(turn + spoke) * at, y + 0.5 + Math.sin(turn + spoke) * at] as const,
      ),
      1,
      gold ? M.goldLight : '#a9b6c4',
    );
  r(x - 1, y - 1, 2, 2, M.goldLight);
}

// The low curved roof of the first cars; the last one gets the swept tiles of the tower.
function paintRoof(r: Brush, left: number, y: number, level: number) {
  if (level >= 4) {
    eave(r, left + CABIN / 2, y - 45, CABIN + 26, 13, { bells: true });
    return;
  }
  const [from, to] = [left - 5, left + CABIN + 5];
  const crown = (at: number) => {
    const out = Math.abs((at - left - CABIN / 2) / (CABIN / 2 + 5));
    return y - 48 - 6 * Math.sqrt(Math.max(0, 1 - out ** 4));
  };
  slab(
    r,
    from - 0.8,
    to + 0.8,
    (at) => crown(at) - 1,
    () => y - 45,
    M.ink,
  );
  slab(
    r,
    from,
    to,
    crown,
    () => y - 47,
    shade(r, [0, y - 54, 0, y - 47], ['#d98d6c', '#a5604f', '#8c4a44']),
  );
  r(from, y - 48, to - from, 2, level >= 1 ? M.goldLight : '#ffe3ac');
}
function paintCabin(r: Brush, left: number, y: number, level: number) {
  r(left - 4, y - 12, BODY + 8, 4, M.ink);
  r(left - 3, y - 12, BODY + 6, 2, level >= 1 ? M.goldDark : '#8c574e');
  r(left - 3, y - 12, BODY + 6, 1, level >= 1 ? M.gold : '#c38363');
  r(left - 9, y - 10, 6, 2, M.ink);
  r(left + BODY + 3, y - 10, 6, 2, M.ink);
  r(left - 1, y - 46, CABIN + 2, 35, M.ink);
  r(left, y - 45, CABIN, 33, TEAL.base);
  r(left, y - 45, 2, 33, TEAL.light);
  r(left + CABIN - 3, y - 45, 3, 33, TEAL.shade);
  for (let k = 0; k < 3; k++) {
    const x = left + 5 + k * 18;
    if (level >= 4) {
      disc(r, x + 7, y - 34, 8, 8, M.gold);
      disc(r, x + 7, y - 34, 6.4, 6.4, warmLight(r, x + 7, y - 36, 12));
      r(x + 6, y - 40, 1, 13, '#8c574e');
      r(x + 1, y - 34, 13, 1, '#8c574e');
      continue;
    }
    r(x - 1, y - 42, 16, 17, level >= 1 ? M.goldDark : M.ink);
    r.ctx.fillStyle = warmLight(r, x + 7, y - 36, 17);
    r.ctx.fillRect(x, y - 41, 14, 15);
    r(x + 6, y - 41, 1, 15, '#8c574e');
  }
  paintRoof(r, left, y, level);
}
// The open front platform hides the sprout's boots, so it is laid over the passenger.
function paintFront(r: Brush, left: number, y: number, level: number) {
  const open = BODY - CABIN;
  r(left + CABIN, y - 27, open + 1, 16, M.ink);
  r(left + CABIN, y - 25, open, 13, TEAL.base);
  r(left + BODY - 2, y - 25, 2, 13, TEAL.shade);
  r(left, y - 24, BODY, 2, level >= 1 ? M.gold : '#ffe3ac');
  r(left, y - 24, BODY, 1, level >= 1 ? M.goldLight : '#ffe3ac');
  r(left, y - 22, BODY, 10, TEAL.shade);
  r(left, y - 13, BODY, 1, TEAL.dark);
  for (let k = 0; k < 4; k++) {
    r(left + 5 + k * 20, y - 20, 15, 6, TEAL.dark);
    r(left + 5 + k * 20, y - 20, 15, 1, level >= 1 ? M.gold : TEAL.base);
    if (level >= 3) disc(r, left + 12.5 + k * 20, y - 17, 2, 1.4, M.goldLight);
  }
  r(left + CABIN, y - 27, open + 2, 3, M.ink);
  r(left + CABIN, y - 26, open + 1, 1, M.goldLight);
  r(left + BODY, y - 32, 7, 2, M.ink);
  hangingLantern(r, left + BODY + 6, y - 24, level >= 1 ? 1 : 0.8);
  if (level < 1) return;
  // A garland of small lanterns under the roof
  const rope = level >= 4 ? 42 : 45;
  for (let k = 0; k < 5; k++) {
    const x = left + 3 + k * 13.5;
    r(x - 1, y - rope, 4, 5, '#ff9a5c');
    r(x, y - rope + 1, 2, 3, M.paperLight);
    r(x - 1, y - rope - 1, 4, 1, M.gold);
  }
}
function paintGarden(r: Brush, x: number, y: number) {
  r(x + 46, y - 10, 8, 2, M.ink);
  r(x - 1, y - 15, 47, 9, M.ink);
  r(x, y - 14, 45, 7, M.red);
  r(x, y - 14, 45, 1, M.goldLight);
  r(x, y - 8, 45, 1, M.goldDark);
  for (let k = 0; k < 4; k++) r(x + 4 + k * 11, y - 12, 6, 2, M.gold);
  const hill = (at: number) => {
    const share = (at - x - 1) / 43;
    return y - 16.5 - Math.sin(share * Math.PI) * 5 - grain(share * 14, 3) * 1.6;
  };
  slab(r, x + 1, x + 44, hill, () => y - 14, M.pine);
  thread(
    r,
    along(20, (share) => [x + 1.5 + share * 42, hill(x + 1.5 + share * 42) + 0.4]),
    1,
    '#a9d08c',
  );
  pine(r, x + 24, y - 20, 0.95, -1);
  for (const at of [7, 13, 34, 40])
    blossom(r, x + at, hill(x + at) - 0.6, 1.3, at % 2 ? '#ffd9cf' : '#ffab9c', M.goldLight);
}

interface Tram {
  // Middle of the car and the height of the rails
  x: number;
  y: number;
  level: number;
  turn: number;
  speed: number;
  time: number;
  district: number;
  passenger?: SproutPose;
}
export function drawTram(ctx: Context, tram: Tram) {
  const { x, y, level, turn, speed, time, district, passenger } = tram;
  const r = brush(ctx);
  const left = snap(x) - BODY / 2,
    ground = snap(y);
  if (level >= 4) drawStarTrail(ctx, left - 58, ground - 26, time, speed);
  const layer = (part: 'cabin' | 'front' | 'garden') =>
    stamp(
      ctx,
      cached(['tram', part, level].join(), ROOM.width, ROOM.height, (sprite) => {
        const paint = brush(sprite);
        if (part === 'cabin') paintCabin(paint, ROOM.x, ROOM.y, level);
        else if (part === 'front') paintFront(paint, ROOM.x, ROOM.y, level);
        else paintGarden(paint, ROOM.x - 54, ROOM.y);
      }),
      left - ROOM.x,
      ground - ROOM.y,
    );
  const gold = level >= 1;
  const wheels = [left + 17, left + BODY - 17];
  if (level >= 2) {
    wheels.push(left - 45, left - 19);
    layer('garden');
  }
  for (const at of wheels) wheel(r, at, ground - 5, turn, gold);
  layer('cabin');
  if (passenger) drawSprout(ctx, left + 70, ground - 18, { ...passenger, seated: true });
  layer('front');
  if (level >= 1) drawPennant(r, left + 3, ground - (level >= 4 ? 58 : 53), time, speed);
  for (const at of [12, 30, 48]) glow(ctx, left + at, ground - 33, 20, M.flame, 0.3);
  glow(ctx, left + BODY + 6, ground - 24, level >= 1 ? 46 : 38, '#ffc873', 0.55);
  if (level >= 3) drawWake(ctx, left, ground, time, speed, district);
}

// A silk pennant from the first checkpoint on. It streams out while the tram is moving.
function drawPennant(r: Brush, x: number, y: number, time: number, speed: number) {
  r(x - 1, y - 11, 3, 13, M.ink);
  r(x, y - 11, 1, 13, M.gold);
  r(x - 1, y - 13, 3, 3, M.goldLight);
  const flow = (at: number) =>
    y -
    10 +
    Math.sin(time * (2.4 + speed * 7) + at * 0.45) * (at / 20) * 2 +
    at * at * 0.02 * (1 - speed);
  const upper = (px: number) => flow(x - 1 - px);
  slab(
    r,
    x - 21,
    x - 1,
    upper,
    (px) => upper(px) + 7 - (x - 1 - px) * 0.28,
    shade(r, [x - 21, 0, x - 1, 0], [M.redDark, M.red, M.red, M.redLight]),
  );
}

// From the fourth car on it glides: clouds gather under the wheels and stream out behind.
function drawWake(
  ctx: Context,
  left: number,
  ground: number,
  time: number,
  speed: number,
  district: number,
) {
  for (let k = 0; k < 5; k++) {
    const age = wrap(time * (0.1 + speed * 0.3) + k / 5, 1);
    drawCloud(ctx, {
      x: left + BODY - 24 - age * (170 + speed * 60),
      y: ground + 5 + Math.sin(k * 2.4) * 1.5,
      width: 26 + (k % 3) * 6,
      seed: k + 2,
      district,
      alpha: 0.85 * Math.sin(age * Math.PI),
    });
  }
}
function drawStarTrail(ctx: Context, x: number, y: number, time: number, speed: number) {
  const r = brush(ctx);
  for (let k = 0; k < 14; k++) {
    const age = wrap(time * (0.16 + speed * 0.5) + scatter(k), 1);
    const px = x - age * (50 + speed * 70),
      py = y + (scatter(k + 7) - 0.5) * 30 + Math.sin(time + k) * 2;
    ctx.globalAlpha = 1 - age;
    disc(r, px, py, 0.9, 0.65, k % 3 ? M.goldLight : '#ffc4a8');
    if (k % 4) continue;
    r(px - 2, py + 1 / 3, 4, 1 / 3, M.goldLight);
    r(px - 1 / 6, py - 1.5, 1 / 3, 4, M.goldLight);
  }
  ctx.globalAlpha = 1;
}
