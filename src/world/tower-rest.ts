import { guestsAfter } from '../game/new-year.ts';
import type { WorldFrame } from '../types.ts';
import { balusters, beam, bonsai, eave, hangingLantern, pillar, planks } from './architecture.ts';
import { drawGuest } from './guests.ts';
import { ACCENTS, M, materialsOf } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  along,
  between,
  brush,
  cached,
  clamp,
  disc,
  districtOf,
  glow,
  mix,
  settleDusk,
  shade,
  stamp,
  thread,
  wrap,
  type Brush,
  type Context,
  type Lamp,
} from './paint.ts';
import { viewOf, type Heaven } from './sky.ts';
import { drawSprout } from './sprout.ts';
import { drawLanternArrival } from './tower-landing.ts';
import { STAIR_SECONDS, drawStairArrival } from './tower-room.ts';
// Every twenty floors the stairs lead out on to a terrace, with tea and a new view.

const STAIRS_AT = 230;

export function restSky(floor: number, time: number): Heaven {
  return {
    district: districtOf(floor),
    time,
    lanterns: 20,
    moon: [150, 78],
    isles: [
      { x: 6, y: 146, width: 90, seed: 5, far: 0.35 },
      { x: 214, y: 156, width: 64, seed: 3, far: 0.45 },
    ],
  };
}

// A long silk banner in the colours of the district.
function banner(r: Brush, x: number, y: number, height: number, [base, light]: readonly string[]) {
  r(x - 2, y - 3, 20, 2, M.gold);
  const { ctx } = r;
  const wave = (down: number) => x + Math.sin(down * 0.09 + x) * 2;
  const edge = (across: number) =>
    along(16, (share) => [wave(share * height) + across, y + share * height] as const);
  ctx.beginPath();
  for (const [px, py] of [...edge(0), ...edge(14).reverse()]) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.lineWidth = 2;
  ctx.strokeStyle = M.ink;
  ctx.stroke();
  ctx.fillStyle = shade(r, [x - 2, 0, x + 16, 0], [mix(base, light, 0.35), base, base]);
  ctx.fill();
  for (const across of [1.5, 12.5]) thread(r, edge(across), 0.6, M.goldLight);
  for (const at of [14, 40]) if (at < height - 8) disc(r, wave(at) + 7, y + at, 4, 4, M.paperLight);
  for (const at of [1, 6, 11]) r(x + at, y + height, 2, 5, M.red);
}

function teaTable(r: Brush, x: number, y: number) {
  r(x - 27, y - 17, 54, 6, M.ink);
  r(x - 26, y - 16, 52, 4, M.plank);
  r(x - 26, y - 16, 52, 1, M.plankLight);
  for (const leg of [-22, 17]) {
    r(x + leg - 1, y - 12, 7, 13, M.ink);
    r(x + leg, y - 12, 5, 12, M.plankDark);
  }
  // Pot and two bowls, one for a guest
  disc(r, x - 2, y - 22, 8, 6, M.ink);
  disc(r, x - 2, y - 22, 7, 5, '#4c7fae');
  disc(r, x - 4, y - 24, 3, 2, '#94c3dd');
  r(x - 4, y - 29, 4, 3, M.gold);
  thread(
    r,
    [
      [x + 4, y - 21],
      [x + 7, y - 22],
      [x + 9.5, y - 26],
    ],
    1.8,
    '#4c7fae',
  );
  for (const bowl of [-20, 15]) {
    r(x + bowl - 1, y - 21, 9, 5, M.ink);
    r(x + bowl, y - 20, 7, 3, '#e9eef4');
    r(x + bowl + 1, y - 20, 5, 1, '#8fbd7c');
  }
}

function paintTerrace(ctx: Context, district: number) {
  const r = brush(ctx);
  const view = viewOf(district);
  const accent = ACCENTS[district];
  const lamps: Lamp[] = [];
  const materials = materialsOf(district);
  balusters(r, 6, 300, 201, 21, materials);
  planks(r, 0, 222, WIDTH);
  r(0, 233, WIDTH, 7, materials.stoneDark);
  r(0, 233, WIDTH, 1, materials.stone);
  // An open tea pavilion on the right
  for (const x of [310, 432]) pillar(r, x, 96, 126, 9);
  r(319, 188, 113, 3, M.redLight);
  r(319, 191, 113, 2, M.redDark);
  for (let x = 324; x < 430; x += 12) r(x, 191, 3, 30, M.redDark);
  beam(r, 302, 88, 146, accent);
  eave(r, 375, 88, 196, 30, { bells: true, materials });
  for (const x of [342, 408]) {
    r(x, 97, 1, 10, M.ink);
    hangingLantern(r, x, 118, 1.5);
    lamps.push({ x, y: 118, radius: 84 });
  }
  banner(r, 288, 104, 64, accent);
  teaTable(r, 392, 224);
  r(332, 218, 28, 6, M.ink);
  r(333, 219, 26, 4, accent[0]);
  r(333, 219, 26, 1, accent[1]);
  // A string of lanterns runs out over the edge
  r(28, 118, 4, 104, M.ink);
  r(29, 118, 2, 104, M.red);
  const cord = (share: number) =>
    [30 + share * 260, 120 - share * 30 + Math.sin(share * Math.PI) * 34] as const;
  thread(r, along(40, cord), 0.9, M.goldDark);
  for (const share of [0.2, 0.42, 0.64, 0.86]) {
    const [x, y] = cord(share);
    hangingLantern(r, x, y + 9, 1.1);
    lamps.push({ x, y: y + 9, radius: 60, strength: 0.8 });
  }
  for (const [x, scale, lean] of [
    [66, 1.1, 1],
    [262, 0.8, -1],
  ])
    bonsai(r, x, 224, scale, lean);
  lamps.push({ x: 380, y: 196, radius: 90, strength: 0.8 });
  settleDusk(ctx, { night: view.night, amount: view.dusk * 0.9, lamps });
  for (const { x, y } of lamps.slice(0, 6)) glow(ctx, x, y, 34, M.flame, 0.4, 'source-atop');
}

// Whoever has seen the light so far comes to the terrace. The two who are new hurry in last.
export const VISITORS = [198, 172, 146, 120, 94, 70, 44, 20];
const NEW = 2;
export const TEA_SEAT = { x: 346, y: 222 };
function drawVisitors(ctx: Context, s: WorldFrame, age: number) {
  const here = (s.guests ?? []).slice(0, guestsAfter(s.progress));
  here.toReversed().forEach((guest, k) => {
    const come = k < NEW ? clamp((age - 0.2 - k * 0.15) / 1.1) : 1;
    drawGuest(ctx, guest, {
      x: between(-24, VISITORS[k], come),
      y: k % 2 ? 224 : 229,
      time: s.time + k * 0.6,
      reduced: s.reduced,
      walking: come < 1,
      happy: k < NEW && come >= 1,
    });
  });
}

export function drawRest(ctx: Context, s: WorldFrame) {
  const district = districtOf(s.progress);
  stamp(
    ctx,
    cached(['terrace', district].join(), WIDTH, HEIGHT, (layer) => paintTerrace(layer, district)),
    0,
    0,
  );
  const age = s.reduced || s.departed ? Infinity : (s.restTime ?? Infinity);
  drawVisitors(ctx, s, age);
  if (s.departed) return;
  const pose = { time: s.time, reduced: s.reduced };
  const byLantern = drawLanternArrival(ctx, { ...s, arrival: age }, STAIRS_AT);
  if (byLantern) return;
  if (age < STAIR_SECONDS) {
    drawStairArrival(ctx, STAIRS_AT, age, pose);
    return;
  }
  // It sits down at the table and looks at the moon.
  const walk = clamp((age - STAIR_SECONDS) / 1.1);
  const seated = walk >= 1;
  drawSprout(ctx, between(STAIRS_AT, TEA_SEAT.x, walk), seated ? TEA_SEAT.y : 230 - walk * 5, {
    ...pose,
    walking: !seated,
    seated,
    direction: seated ? -1 : 1,
    mood: seated ? 'happy' : 'calm',
  });
  if (s.reduced) return;
  // Steam from the pot
  for (let k = 0; k < 3; k++) {
    const rise = wrap(s.time * 0.35 + k / 3, 1);
    const drift = (up: number) =>
      [389 + Math.sin((rise + up * 0.3) * 6 + k) * 3, 194 - (rise + up * 0.3) * 22] as const;
    ctx.globalAlpha = 0.4 * Math.sin(rise * Math.PI);
    thread(brush(ctx), along(6, drift), 1.6, '#ffffff');
  }
  ctx.globalAlpha = 1;
}
