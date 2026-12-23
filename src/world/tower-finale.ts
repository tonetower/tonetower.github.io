import type { GuestName, WorldFrame } from '../types.ts';
import {
  balusters,
  beam,
  bonsai,
  eave,
  hangingLantern,
  lattice,
  litDoor,
  pagoda,
  pine,
  planks,
} from './architecture.ts';
import { drawBigLantern } from './big-lantern.ts';
import { drawDragon } from './dragon.ts';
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
import { drawNian } from './nian.ts';
import { ACCENTS, M, materialsOf } from './palette.ts';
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
  type Context,
} from './paint.ts';
import { drawCloud, drawHeaven, drawSkyLantern, paintRock, viewOf } from './sky.ts';
import { drawSprout } from './sprout.ts';
// The top of the tower. The last lantern flies up the outside, through all five skies, to somebody
// who has been afraid of the dark all year: the Nian. With a light of its own the New Year begins.

const DAWN = 4;
const CLIMB = 4.8;
const STOREY = 72;
const STOREYS = 13;
const DEPTH = STOREY * STOREYS;
const SHAFT = { x: 372, width: 214, room: 270 };
const MOON: Moon = [240, 86, 62];
const LANTERN_X = 156;

export function drawTowerFinale(
  ctx: Context,
  t: number,
  { reduced, guests = [] }: Pick<WorldFrame, 'reduced' | 'guests'>,
) {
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
    if (camera < HEIGHT) drawHidingNian(ctx, -camera, time);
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
  drawCelebration(ctx, t - CLIMB, { reduced, guests });
}

// The big lantern shrinks until it fits into a paw.
const HANDOVER = 1;
const HANDED = 2.1;
const PARTY = HANDED + 0.5;
const NIAN_X = 252;
const SPROUT_X = 210;
const PAW_X = NIAN_X - 20;
const TERRACE = 227;
function drawHidingNian(ctx: Context, shift: number, time: number) {
  drawNian(ctx, NIAN_X, TERRACE + shift, { time, reduced: false, mood: 'sad', direction: -1 });
}
function drawCelebration(
  ctx: Context,
  at: number,
  { reduced, guests }: { reduced: boolean; guests: readonly GuestName[] },
) {
  const time = reduced ? 0 : at;
  const party = at - PARTY;
  drawHeaven(ctx, { district: DAWN, time, moon: MOON, isles: summitIsles(0) });
  if (!reduced && party > 0) drawFireworks(ctx, party, MOON);
  drawRelease(ctx, party, MOON, reduced);
  const grown = during(party, 1.4, 1.5);
  const head = party * 0.6 + 1.14;
  drawMoonDragon(ctx, { time: at, head, grown });
  if (!reduced) drawGathering(ctx, { at, party, head, grown });
  drawSummit(ctx, reduced ? 100 : 80 + Math.round(clamp((at - HANDED) / 0.8) * 20));
  if (!reduced && at > HANDED && at < HANDED + 1.6)
    drawFlash(ctx, NIAN_X, TERRACE - 24, (at - HANDED) / 1.6);

  // Everybody who saw the light comes up to dance, half of them on either side.
  const dancers = guests.slice(0, 10);
  dancers.forEach((guest, k) => {
    const left = k < 5;
    const x = left ? 24 + k * 37 : 296 + (k - 5) * 37;
    drawDancer(ctx, guest, {
      from: { x: left ? -30 : WIDTH + 30, y: TERRACE - 20 },
      to: { x, y: TERRACE + (k % 2 ? 0 : 5) },
      age: party - 0.3 - k * 0.14,
      time: at,
      reduced,
    });
  });
  const happy = at > HANDED;
  const beat = reduced || party < 0 ? 0 : beatAt(at);
  if (happy) glow(ctx, PAW_X, TERRACE - 22, 60, '#ffc873', 0.75);
  drawNian(ctx, NIAN_X, TERRACE + 1, {
    time: at,
    reduced,
    mood: happy ? 'happy' : 'sad',
    direction: happy ? turnAt(at) : -1,
    lift: beat * 9,
  });
  // Out of the basket, over to the corner, and the lantern changes hands.
  const out = reduced ? 1 : clamp(at / 0.45);
  const walk = reduced ? 1 : clamp((at - 0.45) / 0.75);
  drawSprout(
    ctx,
    between(LANTERN_X, LANTERN_X + 16, out) + ease(walk) * (SPROUT_X - LANTERN_X - 16),
    between(214, TERRACE, ease(out)),
    {
      time: at,
      reduced,
      mood: 'happy',
      walking: walk > 0 && walk < 1,
      bloom: during(at, HANDED + 0.3, 1.2),
      lift: Math.sin(out * Math.PI) * 12 + beat * 7,
      direction: party < 0 ? 1 : -turnAt(at),
    },
  );
  drawHandover(ctx, at, beat * 9);
  if (!reduced) drawPetals(ctx, party);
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
      eave(r, middle, 24, SHAFT.width + 46, 20, {
        bells: true,
        materials: materialsOf(district),
      });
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
    const materials = materialsOf(DAWN);
    balusters(r, 20, 300, 197, 22, materials);
    planks(r, 0, 218, WIDTH);
    r(0, 229, WIDTH, 11, materials.stoneDark);
    r(0, 229, WIDTH, 1, materials.stoneLight);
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

function drawHandover(ctx: Context, at: number, lift: number) {
  const come = during(at, HANDOVER, HANDED - HANDOVER);
  const size = between(1, 0.2, come);
  const paw = { x: PAW_X, y: TERRACE - 22 - lift };
  const x = between(LANTERN_X, paw.x, come),
    y = between(128, paw.y, come) - Math.sin(come * Math.PI) * 26;
  if (come >= 1) {
    hangingLantern(brush(ctx), x, y, 1.5);
    return;
  }
  const [width, height] = [66 * size, 70 * size];
  drawBigLantern(ctx, {
    x: x - width / 2,
    y: y - height / 2,
    width,
    height,
    light: 1,
    strings: 28 * size * (1 - during(at, 0.6, 0.4)),
    basket: at < 0.7,
    district: DAWN,
  });
}

// --- A hundred lanterns make the dragon of the New Year dance. It winds around the moon: behind it,
// and in front again.
const orbit = ([x, y]: Moon, turn: number, time: number): readonly [number, number] => {
  const wave = Math.sin(turn * 7 - time * 1.3) * 6;
  return [
    x - 24 + Math.cos(turn) * (172 + wave * 0.4),
    y + 6 + Math.sin(turn) * (46 + wave) - Math.cos(turn) * 9,
  ];
};
interface MoonDragon {
  time: number;
  // How far around the moon its head has come
  head: number;
  // It takes shape from the head to the tail.
  grown: number;
}
const turnBehind = (head: number, share: number) => head - (1 - share) * 2.3;
function drawMoonDragon(ctx: Context, { time, head, grown }: MoonDragon) {
  if (grown <= 0) return;
  const turns = along(72, (share) => turnBehind(head, share));
  const dragon = {
    spine: turns.map((turn) => orbit(MOON, turn, time)),
    size: 7,
    time,
    colors: 'gold' as const,
    glowing: true,
  };
  const [x, y, radius] = MOON;
  const there = (joint: number) => joint >= (turns.length - 1) * (1 - grown);
  // It arrives in front of everything, and only then flies its first round.
  const inFront = (joint: number) => turns[joint] < 1.9 || Math.sin(turns[joint]) > -0.6;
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
function drawGathering(
  ctx: Context,
  { at, party, head, grown }: { at: number; party: number; head: number; grown: number },
) {
  if (grown >= 1) return;
  for (let k = 0; k < 40; k++) {
    const share = k / 39;
    const start = (1 - share) * 0.9 - 0.5;
    const come = during(party, start, 1.5);
    const seen = clamp((party - start) * 4) * clamp((1 - grown - share) * 8 + 1);
    if (seen <= 0) continue;
    const [x, y] = orbit(MOON, turnBehind(head, share), at);
    drawSkyLantern(
      ctx,
      between(30 + scatter(k * 5) * 380, x, come),
      between(236, y, come) - Math.sin(come * Math.PI) * 20,
      2,
      seen,
    );
  }
}
