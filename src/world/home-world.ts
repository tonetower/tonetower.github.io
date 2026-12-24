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
import { HOME, STATION, TOWER } from './home-layout.ts';
import {
  FESTIVAL,
  GOAT_ISLE,
  drawFestoons,
  drawGreeting,
  drawHomeFireworks,
  drawHomeRewards,
  isGreeting,
} from './home-rewards.ts';
import { ACCENTS, M, materialsOf } from './palette.ts';
import {
  WIDTH,
  along,
  brush,
  cached,
  clamp,
  disc,
  drifting,
  glow,
  hold,
  regionOf,
  scatter,
  settleDusk,
  slab,
  stamp,
  thread,
  type Brush,
  type Context,
  type Lamp,
} from './paint.ts';
import { drawFallingPetals, plumTree } from './plum-tree.ts';
import { drawTram } from './skyrail-tram.ts';
import { drawCloudSea } from './clouds.ts';
import { paintRock } from './isles.ts';
import { drawHeaven } from './sky.ts';
import { viewOf } from './views.ts';
import { drawSprout } from './sprout.ts';
// The first screen: the tower on one isle, on the other the station with its rails on stilts, and a
// red bridge between them.

const DUSK = 0;
const { ground: GROUND, deck: DECK } = HOME;
const MOON = [322, 100, 42] as const;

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
function paintStation(r: Brush, x: number, lamps: Lamp[], golden: boolean) {
  r(x - 45, GROUND - 48, 90, 49, M.ink);
  r(x - 44, GROUND - 47, 88, 48, '#6b4152');
  for (let at = -40; at < 44; at += 7) r(x + at, GROUND - 47, 1, 48, '#4a2f44');
  moonWindow(r, x - 27, GROUND - 25, 9);
  moonWindow(r, x + 27, GROUND - 25, 9);
  litDoor(r, x - 8, GROUND - 29, 16, 30);
  for (const at of [-45, 38]) pillar(r, x + at, GROUND - 47, 48, 7);
  eave(r, x, GROUND - 46, 118, 19, { bells: true, materials: materialsOf(golden ? 4 : DUSK) });
  lamps.push(
    { x, y: GROUND - 16, radius: 62 },
    { x: x - 27, y: GROUND - 25, radius: 34 },
    { x: x + 27, y: GROUND - 25, radius: 34 },
  );
}
// The rails run on stilts above the station, so the longest train has room at home.
function paintDeck(r: Brush, lamps: Lamp[]) {
  for (const x of [270, 393, 468]) {
    pillar(r, x, DECK + 8, GROUND - DECK - 8, 7);
    r(x - 3, DECK + 8, 13, 3, M.gold);
  }
  r(262, DECK + 7, WIDTH - 262, 8, M.ink);
  r(263, DECK + 8, WIDTH - 263, 6, ACCENTS[0][0]);
  for (let x = 268; x < WIDTH; x += 14) disc(r, x, DECK + 11, 3, 1.6, ACCENTS[0][1]);
  r(263, DECK + 8, WIDTH - 263, 1, M.gold);
  planks(r, 260, DECK, WIDTH - 260);
  for (const x of [292, 434]) {
    hangingLantern(r, x, DECK + 14, 1);
    lamps.push({ x, y: DECK + 22, radius: 46 });
  }
}

interface Homestead {
  lit: number;
  festival: number;
  goat: boolean;
}
function paintIsles(ctx: Context, { lit, festival, goat }: Homestead) {
  const r = brush(ctx);
  const golden = festival >= FESTIVAL.roofs;
  const lamps: Lamp[] = [{ x: TOWER.x, y: GROUND - 10, radius: 70 }];
  paintRock(r, { x: 34, y: GROUND, width: 180, depth: 66, seed: 4, district: DUSK });
  paintRock(r, { x: 262, y: GROUND, width: 218, depth: 58, seed: 9, district: DUSK });
  if (goat) {
    const { x, y } = GOAT_ISLE;
    paintRock(r, { x: x - 24, y, width: 48, depth: 30, seed: 3, district: DUSK });
  }
  plumTree(r, 70, GROUND + 1);
  lamps.push({ x: 68, y: GROUND - 42, radius: 62 });
  pine(r, 206, GROUND + 1, 1.1, 1);
  const storeys = 10;
  for (let storey = 0; storey < storeys; storey++) {
    const share = clamp(lit / storeys - storey);
    lamps.push({
      x: TOWER.x,
      y: GROUND - 12 - (storey * TOWER.height) / storeys,
      radius: 34 + share * 26,
      strength: 0.3 + share * 0.5,
    });
  }
  pagoda(r, { ...TOWER, ground: GROUND + 1, lit, golden, tiers: storeys });
  paintDeck(r, lamps);
  paintStation(r, STATION.x, lamps, golden);
  pine(r, 284, GROUND + 1, 1.05, -1);
  balusters(r, 384, 474, GROUND - 17, 18);
  planks(r, 98, GROUND, 116);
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
  const { guests = [], festival = 0 } = s.rewards ?? {};
  const lit = clamp(Math.floor(s.progress), 0, 100);
  drawHeaven(ctx, {
    district: DUSK,
    time,
    height: HOME.height,
    moon: MOON,
    seaTop: 300,
    river: festival >= FESTIVAL.river,
    isles: [
      { x: -14, y: 186, width: 62, seed: 3, far: 0.45 },
      { x: 236, y: 214, width: 50, seed: 1, far: 0.4 },
    ],
    lanterns: 16,
    place: (index, t) => ({
      x: 16 + ((index * 0.618034 + 0.31) % 1) * 448 + Math.sin(t * 0.16 + index * 2.1) * 5,
      y: 16 + scatter(index + 3) * 200 + Math.sin(t * 0.42 + index) * 3,
      size: 3 - (index % 3),
    }),
  });
  if (festival >= FESTIVAL.fireworks) drawHomeFireworks(ctx, time);
  const land: Homestead = { lit, festival, goat: guests.includes('goat') };
  const now = drifting(time, { turn: 0.35 });
  const level = regionOf(s.railProgress ?? 0);
  hold(
    ctx,
    'home',
    [now, land, level],
    (sheet) => {
      const isles = cached(['home', ...Object.values(land)].join(), WIDTH, HOME.height, (layer) =>
        paintIsles(layer, land),
      );
      stamp(sheet, isles, 0, 0);
      drawFallingPetals(sheet, now);
      if (festival >= FESTIVAL.lanterns) drawFestoons(sheet, now);
      drawTram(sheet, { x: 424, y: DECK - 1, level, turn: 0, speed: 0, time: now, district: DUSK });
    },
    { height: HOME.height },
  );
  drawHomeRewards(ctx, s);
  const greeting = isGreeting(s, 'sprout');
  drawSprout(ctx, s.actor.x, s.actor.y + 2, {
    time: s.time,
    reduced: s.reduced,
    walking: s.walking,
    direction: s.direction,
    mood: greeting ? 'happy' : s.walking ? 'calm' : 'listen',
    lift: greeting && !s.reduced ? Math.abs(Math.sin(s.elapsed * 5)) * 7 : 0,
  });
  if (greeting) drawGreeting(ctx, s.actor, s.reduced ? 0 : s.elapsed);
  // The isles stand in cloud up to their knees.
  const later = drifting(time, { turn: 0.7 });
  hold(
    ctx,
    'home-front',
    [later],
    (sheet) =>
      drawCloudSea(sheet, { district: DUSK, time: later, top: 364, rows: 5, height: HOME.height }),
    { top: 330, height: HOME.height - 330 },
  );
}
