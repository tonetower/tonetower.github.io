import type { WorldFrame } from '../types.ts';
import {
  balusters,
  eave,
  hangingLantern,
  litDoor,
  moonWindow,
  pagoda,
  pillar,
  pine,
  planks,
} from './architecture.ts';
import { GIFTS, drawHomeGifts, plumTree } from './home-gifts.ts';
import { drawHomeRewards } from './home-rewards.ts';
import { M } from './palette.ts';
import {
  WIDTH,
  along,
  brush,
  cached,
  clamp,
  districtOf,
  glow,
  scatter,
  settleDusk,
  slab,
  stamp,
  thread,
  type Brush,
  type Context,
  type Lamp,
} from './paint.ts';
import { drawTram } from './skyrail-tram.ts';
import { drawCloudSea, drawHeaven, paintRock, viewOf } from './sky.ts';
import { drawSprout } from './sprout.ts';
// The first screen: the tower on one isle, the tram on the other, a red bridge between them.

const DUSK = 0;
const GROUND = 207;
const FULL_HEIGHT = 288;

function paintBridge(r: Brush) {
  const from = 212,
    to = 270;
  const arc = (x: number) => GROUND + 19 - Math.sin(((x - from) / (to - from)) * Math.PI) * 11;
  slab(
    r,
    from,
    to,
    () => GROUND + 5,
    (x) => arc(x) + 2,
    M.ink,
  );
  slab(r, from, to, () => GROUND + 5, arc, M.red);
  r(from, GROUND + 5, to - from, 1, M.redLight);
  thread(
    r,
    along(24, (share) => {
      const x = from + share * (to - from);
      return [x, arc(x)] as const;
    }),
    1.1,
    M.gold,
  );
  for (let x = from - 2; x <= to; x += 12) {
    r(x, GROUND - 13, 4, 14, M.ink);
    r(x, GROUND - 12, 3, 13, M.red);
    r(x, GROUND - 14, 3, 2, M.gold);
  }
  r(from - 4, GROUND - 9, to - from + 8, 3, M.ink);
  r(from - 4, GROUND - 9, to - from + 8, 2, M.redLight);
}
function paintStation(r: Brush, x: number, lamps: Lamp[]) {
  r(x - 45, GROUND - 48, 90, 49, M.ink);
  r(x - 44, GROUND - 47, 88, 48, '#6b4152');
  for (let at = -40; at < 44; at += 7) r(x + at, GROUND - 47, 1, 48, '#4a2f44');
  moonWindow(r, x - 27, GROUND - 25, 9);
  moonWindow(r, x + 27, GROUND - 25, 9);
  litDoor(r, x - 8, GROUND - 29, 16, 30);
  for (const at of [-45, 38]) pillar(r, x + at, GROUND - 47, 48, 7);
  eave(r, x, GROUND - 46, 122, 20, { bells: true });
  lamps.push(
    { x, y: GROUND - 16, radius: 62 },
    { x: x - 27, y: GROUND - 25, radius: 34 },
    { x: x + 27, y: GROUND - 25, radius: 34 },
  );
}
function paintIsles(ctx: Context, lit: number) {
  const r = brush(ctx);
  const lamps: Lamp[] = [{ x: 145, y: GROUND - 10, radius: 70 }];
  paintRock(r, { x: 48, y: GROUND, width: 166, depth: 62, seed: 4, district: DUSK });
  paintRock(r, { x: 268, y: GROUND, width: 212, depth: 54, seed: 9, district: DUSK });
  if (lit >= GIFTS.tree) {
    plumTree(r, 72, GROUND + 1);
    lamps.push({ x: 70, y: GROUND - 42, radius: 62 });
  } else pine(r, 72, GROUND + 1, 1.9, -1);
  pine(r, 200, GROUND + 1, 1.2, 1);
  for (let tier = 0; tier < 5; tier++)
    lamps.push({
      x: 145,
      y: GROUND - 18 - tier * 35,
      radius: 40 + clamp(lit / 20 - tier) * 28,
      strength: 0.35 + clamp(lit / 20 - tier) * 0.5,
    });
  pagoda(r, { x: 145, ground: GROUND + 1, width: 104, height: 172, lit });
  paintStation(r, 335, lamps);
  pine(r, 284, GROUND + 1, 1.15, -1);
  balusters(r, 388, 474, GROUND - 17, 18);
  planks(r, 100, GROUND, 116);
  planks(r, 266, GROUND, WIDTH - 266);
  paintBridge(r);
  planks(r, 208, GROUND, 66);
  for (const x of [225, 258]) {
    r(x, GROUND - 40, 4, 40, M.ink);
    r(x + 1, GROUND - 40, 2, 40, M.red);
    hangingLantern(r, x + 2, GROUND - 40, 1.3);
    lamps.push({ x: x + 2, y: GROUND - 40, radius: 58 });
  }
  const { night, dusk } = viewOf(DUSK);
  settleDusk(ctx, { night, amount: dusk * 0.65, lamps });
  for (const { x, y } of lamps.slice(-2)) glow(ctx, x, y, 34, M.flame, 0.45, 'source-atop');
}

export function drawHome(ctx: Context, s: WorldFrame) {
  const time = s.reduced ? 0 : s.time;
  const height = s.height ?? FULL_HEIGHT;
  // A taller picture adds more sky above and more cloud below.
  const above = Math.max(0, (height - FULL_HEIGHT) / 2);
  drawHeaven(ctx, {
    district: DUSK,
    time,
    height,
    moon: [242, 84 + above, 31],
    seaTop: 184 + above,
    isles: [
      { x: 440, y: 64 + above, width: 46, seed: 6, far: 0.24 },
      { x: -16, y: 118 + above, width: 66, seed: 3, far: 0.45 },
      { x: 298, y: 96 + above, width: 62, seed: 1, far: 0.4 },
    ],
    lanterns: 16,
    place: (index, t) => ({
      x: 16 + ((index * 0.618034 + 0.31) % 1) * 448 + Math.sin(t * 0.16 + index * 2.1) * 5,
      y: 16 + scatter(index + 3) * (124 + above) + Math.sin(t * 0.42 + index) * 3,
      size: 3 - (index % 3),
    }),
  });
  ctx.save();
  if (above) ctx.translate(0, above);
  const lit = clamp(Math.floor(s.progress), 0, 100);
  stamp(
    ctx,
    cached(['home', lit].join(), WIDTH, FULL_HEIGHT, (layer) => paintIsles(layer, lit)),
    0,
    0,
  );
  drawHomeGifts(ctx, lit, time);
  drawTram(ctx, {
    x: 424,
    y: GROUND - 1,
    level: districtOf(Math.min(99, s.railProgress ?? 0)),
    turn: 0,
    speed: 0,
    time,
    district: DUSK,
  });
  drawHomeRewards(ctx, s);
  drawSprout(ctx, s.actor.x, s.actor.y + 2, {
    time: s.time,
    reduced: s.reduced,
    walking: s.walking,
    direction: s.direction,
    mood: s.walking ? 'calm' : 'listen',
  });
  ctx.restore();
  // The isles stand in cloud up to their knees.
  drawCloudSea(ctx, { district: DUSK, time, top: 246 + above, rows: 5, height });
}
