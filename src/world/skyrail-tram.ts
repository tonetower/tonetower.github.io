import type { GuestName } from '../types.ts';
import { blossom, eave, hangingLantern, warmLight } from './architecture.ts';
import { drawGuest, drawGuestHead } from './guests.ts';
import { M, materialsOf } from './palette.ts';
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
import { plumTree } from './plum-tree.ts';
import { drawCloud } from './clouds.ts';
import { drawSprout, type SproutPose } from './sprout.ts';
// The last train home before New Year. It gains something at every landing and never loses it again.

const LACQUER = { base: '#c14e42', light: '#ee8d6b', shade: '#a03f3e', dark: '#7d2f3a' };
const HEAVEN = materialsOf(4);
const BODY = 86;
const CABIN = 60;
const ROOM = { x: 124, y: 74, width: 248, height: 88 };
const GARDEN_AT = -54;
const BANQUET_AT = -108;

// The small round lanterns that hang in a row under a roof
function paperLantern(r: Brush, x: number, y: number) {
  disc(r, x, y, 3.2, 2.9, M.redDark);
  disc(r, x, y, 2.7, 2.4, '#ff8a4c');
  disc(r, x, y, 1.3, 2.1, M.paperLight);
  r(x - 1.3, y - 3.2, 2.6, 0.9, M.gold);
  r(x - 1.3, y + 2.3, 2.6, 0.9, M.gold);
}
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
    eave(r, left + CABIN / 2, y - 45, CABIN + 26, 13, { bells: true, materials: HEAVEN });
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
    shade(r, [0, y - 54, 0, y - 47], [M.tileLight, M.tile, M.tileDark]),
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
  r(left, y - 45, CABIN, 33, LACQUER.base);
  r(left, y - 45, 2, 33, LACQUER.light);
  r(left + CABIN - 3, y - 45, 3, 33, LACQUER.shade);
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
  r(left + CABIN, y - 25, open, 13, LACQUER.base);
  r(left + BODY - 2, y - 25, 2, 13, LACQUER.shade);
  r(left, y - 24, BODY, 2, level >= 1 ? M.gold : '#ffe3ac');
  r(left, y - 24, BODY, 1, level >= 1 ? M.goldLight : '#ffe3ac');
  r(left, y - 22, BODY, 10, LACQUER.shade);
  r(left, y - 13, BODY, 1, LACQUER.dark);
  for (let k = 0; k < 4; k++) {
    r(left + 5 + k * 20, y - 20, 15, 6, LACQUER.dark);
    r(left + 5 + k * 20, y - 20, 15, 1, level >= 1 ? M.gold : LACQUER.base);
    if (level >= 3) disc(r, left + 12.5 + k * 20, y - 17, 2, 1.4, M.goldLight);
  }
  // 春, spring: this is the train that takes everybody home for the Spring Festival.
  const sign = { x: left + CABIN + 12, y: y - 17.5 };
  disc(r, sign.x, sign.y, 7.4, 7.4, M.ink);
  disc(r, sign.x, sign.y, 6.6, 6.6, level >= 1 ? M.gold : '#ffe3ac');
  disc(r, sign.x, sign.y, 5.6, 5.6, LACQUER.dark);
  r.ctx.font = "bold 8.6px 'Songti SC', 'Noto Serif CJK TC', 'PMingLiU', serif";
  r.ctx.textAlign = 'center';
  r.ctx.fillStyle = M.goldLight;
  r.ctx.fillText('春', sign.x, sign.y + 3.1);
  r(left + CABIN, y - 27, open + 2, 3, M.ink);
  r(left + CABIN, y - 26, open + 1, 1, M.goldLight);
  r(left + BODY, y - 32, 7, 2, M.ink);
  hangingLantern(r, left + BODY + 6, y - 24, level >= 1 ? 1 : 0.8);
  if (level < 1) return;
  // A garland of small lanterns under the roof
  const rope = level >= 4 ? 42 : 45;
  for (let k = 0; k < 5; k++) {
    const x = left + 3 + k * 13.5;
    paperLantern(r, x + 1, y - rope + 2);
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
  for (const at of [7, 13, 34, 40])
    blossom(r, x + at, hill(x + at) - 0.6, 1.3, at % 2 ? '#ffd9cf' : '#ffab9c', M.goldLight);
}

// The last car is an open wagon with everything that a feast needs, and the seat of honour.
function paintBanquet(r: Brush, x: number, y: number) {
  r(x + 46, y - 10, 8, 2, M.ink);
  for (const post of [x + 1, x + 42]) {
    r(post - 1, y - 47, 4, 38, M.ink);
    r(post, y - 46, 2, 37, M.red);
    r(post, y - 46, 1, 37, M.redLight);
  }
  eave(r, x + 22.5, y - 46, 58, 10, { bells: true, materials: HEAVEN });
  for (let k = 0; k < 4; k++) {
    const at = x + 6 + k * 10;
    paperLantern(r, at + 2.5, y - 42.5);
  }
  r(x - 1, y - 21, 47, 15, M.ink);
  r(x, y - 20, 45, 13, M.red);
  r(x, y - 20, 45, 1.5, M.goldLight);
  r(x, y - 8, 45, 1, M.goldDark);
  for (let k = 0; k < 4; k++) {
    r(x + 3 + k * 10.5, y - 17, 8, 7, M.redDark);
    disc(r, x + 7 + k * 10.5, y - 14, 2.2, 1.9, M.gold);
  }
}
function paintThrone(r: Brush, x: number, y: number) {
  r(x - 8, y - 38, 16, 22, M.ink);
  r(x - 7, y - 37, 14, 20, M.goldDark);
  r(x - 5.5, y - 35.5, 11, 18, M.redDark);
  for (const at of [-8, 5]) disc(r, x + at + 1.5, y - 38, 2, 2, M.goldLight);
  disc(r, x, y - 39, 3, 3, M.gold);
}

// Where everybody sits, seen from the rear end of the cabin and the height of the rails.
// Three at the windows, two among the flowers, four on the roof, and three at the banquet.
const WINDOW_SEATS = 3;
const ROOF = 5;
const SEATS: readonly (readonly [x: number, y: number])[] = [
  [48, -33],
  [30, -33],
  [12, -33],
  [GARDEN_AT + 37, -12],
  [GARDEN_AT + 8, -12],
  [54, -51],
  [39, -51.6],
  [23, -51.6],
  [8, -51],
  [BANQUET_AT + 34, -12],
  [BANQUET_AT + 11, -12],
  [BANQUET_AT + 22.5, -17],
];
const SEATED = 0.6;
const PARTS = {
  cabin: (r: Brush, level: number) => paintCabin(r, ROOM.x, ROOM.y, level),
  front: (r: Brush, level: number) => paintFront(r, ROOM.x, ROOM.y, level),
  tree: (r: Brush) => {
    r.ctx.translate(ROOM.x + GARDEN_AT + 22, ROOM.y - 16);
    r.ctx.scale(0.66, 0.66);
    plumTree(r, 0, 0);
  },
  garden: (r: Brush) => paintGarden(r, ROOM.x + GARDEN_AT, ROOM.y),
  throne: (r: Brush) => paintThrone(r, ROOM.x + BANQUET_AT + 22.5, ROOM.y),
  banquet: (r: Brush) => paintBanquet(r, ROOM.x + BANQUET_AT, ROOM.y),
};
export function seatAt(index: number, x: number, y: number, level: number) {
  const [across, up] = SEATS[index];
  const onRoof = index >= ROOF && index < ROOF + 4;
  return {
    x: snap(x) - BODY / 2 + across,
    y: snap(y) + up - (onRoof && level >= 4 ? 3 : 0),
    size: SEATED,
  };
}
type Riders = Pick<Tram, 'x' | 'y' | 'level' | 'time' | 'happy'>;
function drawRider(ctx: Context, guest: GuestName, index: number, ride: Riders) {
  const { x, y, size } = seatAt(index, ride.x, ride.y, ride.level);
  const { time, happy } = ride;
  if (index < WINDOW_SEATS) {
    ctx.save();
    ctx.beginPath();
    if (ride.level >= 4) ctx.ellipse(x, y - 0.5, 6.4, 6.4, 0, 0, Math.PI * 2);
    else ctx.rect(x - 7, y - 8, 14, 15);
    ctx.clip();
    drawGuestHead(ctx, guest, { x, y: y + 2, size, happy, time: time + index });
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  drawGuest(ctx, guest, { x: 0, y: 0, time: time + index * 0.7, happy });
  ctx.restore();
}

interface Tram {
  // Middle of the car and the height of the rails
  x: number;
  y: number;
  level: number;
  // How far the wheels have turned. Whatever streams behind the tram follows this way as well:
  // a time multiplied by a speed that changes would make it jump.
  turn: number;
  speed: number;
  time: number;
  district: number;
  passenger?: SproutPose;
  // Everybody who has got on so far, in the order of their seats
  guests?: readonly (GuestName | undefined)[];
  happy?: boolean;
}
export function drawTram(ctx: Context, tram: Tram) {
  const { x, y, level, turn, passenger, guests = [] } = tram;
  const r = brush(ctx);
  const left = snap(x) - BODY / 2,
    ground = snap(y);
  if (level >= 4)
    drawStarTrail(ctx, left + (level >= 5 ? BANQUET_AT : GARDEN_AT) - 4, ground - 26, tram);
  const seat = (...places: number[]) =>
    places.forEach((at) => {
      const guest = guests[at];
      if (guest) drawRider(ctx, guest, at, tram);
    });
  const layer = (part: keyof typeof PARTS) =>
    stamp(
      ctx,
      cached(['tram', part, level].join(), ROOM.width, ROOM.height, (sprite) =>
        PARTS[part](brush(sprite), level),
      ),
      left - ROOM.x,
      ground - ROOM.y,
    );
  const gold = level >= 1;
  const wheels = [left + 17, left + BODY - 17];
  if (level >= 2) {
    wheels.push(left + GARDEN_AT + 9, left + GARDEN_AT + 35);
    layer('tree');
    seat(3, 4);
    layer('garden');
  }
  if (level >= 5) {
    wheels.push(left + BANQUET_AT + 9, left + BANQUET_AT + 35);
    layer('throne');
    seat(11, 9, 10);
    layer('banquet');
  }
  for (const at of wheels) wheel(r, at, ground - 5, turn, gold);
  seat(5, 6, 7, 8);
  layer('cabin');
  seat(0, 1, 2);
  if (passenger) drawSprout(ctx, left + 70, ground - 18, { ...passenger, seated: true });
  layer('front');
  if (level >= 1) drawPennant(r, left + 3, ground - (level >= 4 ? 58 : 53), tram);
  for (const at of [12, 30, 48]) glow(ctx, left + at, ground - 33, 20, M.flame, 0.3);
  glow(ctx, left + BODY + 6, ground - 24, level >= 1 ? 46 : 38, '#ffc873', 0.55);
  if (level >= 3) drawWake(ctx, left, ground, tram);
}

// A silk pennant from the first checkpoint on. It streams out while the tram is moving.
type Motion = Pick<Tram, 'time' | 'turn' | 'speed'>;
function drawPennant(r: Brush, x: number, y: number, { time, turn, speed }: Motion) {
  r(x - 1, y - 11, 3, 13, M.ink);
  r(x, y - 11, 1, 13, M.gold);
  r(x - 1, y - 13, 3, 3, M.goldLight);
  const flow = (at: number) =>
    y -
    10 +
    Math.sin(time * 2.4 + turn * 0.16 + at * 0.45) * (at / 20) * 2 +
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
  { time, turn, speed, district }: Motion & Pick<Tram, 'district'>,
) {
  for (let k = 0; k < 5; k++) {
    const age = wrap(time * 0.1 + turn * 0.008 + k / 5, 1);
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
function drawStarTrail(ctx: Context, x: number, y: number, { time, turn, speed }: Motion) {
  const r = brush(ctx);
  for (let k = 0; k < 14; k++) {
    const age = wrap(time * 0.16 + turn * 0.012 + scatter(k), 1);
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
