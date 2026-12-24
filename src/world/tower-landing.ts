import type { WorldFrame } from '../types.ts';
import { drawAmbush, drawBowledOver, isBowledOver } from './ambush.ts';
import {
  balusters,
  beam,
  bonsai,
  eave,
  hangingLantern,
  lattice,
  litDoor,
  moonWindow,
  pillar,
  planks,
} from './architecture.ts';
import { basketTop, drawBigLantern, type BigLantern } from './big-lantern.ts';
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
  during,
  glow,
  mix,
  scatter,
  settleDusk,
  stamp,
  thread,
  type Context,
  type Lamp,
} from './paint.ts';
import { drawSkyLantern, type Heaven } from './sky.ts';
import { viewOf } from './views.ts';
import { drawSprout, type SproutPose } from './sprout.ts';
import { COMPANY_SECONDS, LOST_SECONDS, REST_AFTER_SECONDS } from './world-motion.ts';
import { JETTY, LANDING_START, doorSlots, stageOf, type Slot } from './tower-layout.ts';
// Floors 61 to 100: every answer is a sky lantern tied to the landing, and the right one lifts you.

const DECK = 222;
const ROOM_FOR_SPROUT = 28;
const RISE = 96;
const LIT_WAITING = 0.82;

const homeOf = (index: number, time: number) => ({
  x: 146 + scatter(index * 3) * 300,
  y: 14 + scatter(index + 3) * 120 + Math.sin(time * 0.4 + index) * 3,
  size: 1 + (index % 2),
});
export function landingSky(floor: number, time: number): Heaven {
  const district = districtOf(floor);
  return {
    district,
    time,
    lanterns: floor % 20,
    moon: district === 4 ? [340, 92] : [306, 70],
    isles: [
      { x: 226, y: 158, width: 74, seed: 3, far: 0.45 },
      { x: 408, y: 140, width: 84, seed: 1, far: 0.4 },
    ],
    place: homeOf,
  };
}

function paintLanding(ctx: Context, district: number) {
  const r = brush(ctx);
  const view = viewOf(district);
  const accent = ACCENTS[district];
  const wall = mix('#6b4152', view.night, 0.1);
  const lamps: Lamp[] = [];
  // The tower stands at the left, one storey to a picture.
  const storey = (top: number, bottom: number) => {
    r(17, top, 104, bottom - top, M.ink);
    r(18, top, 102, bottom - top, wall);
    for (let x = 24; x < 118; x += 7) r(x, top, 1, bottom - top, mix(wall, M.ink, 0.25));
    beam(r, 18, top + 2, 102, accent);
  };
  storey(-10, 28);
  for (const x of [34, 84]) lattice(r, x, 8, 20, 14, 4);
  storey(52, 240);
  eave(r, 69, 54, 172, 26, { bells: true, materials: materialsOf(district) });
  for (const x of [18, 111]) {
    pillar(r, x, 62, 162, 9);
    pillar(r, x, -10, 38, 9, false);
    r(x, 233, 9, 7, M.red);
    r(x, 233, 2, 7, M.redLight);
  }
  moonWindow(r, 69, 100, 19);
  lamps.push({ x: 69, y: 100, radius: 56 });
  // An open door with the light of the stairs
  litDoor(r, 51, 153, 36, 71);
  lamps.push({ x: 69, y: 190, radius: 60, strength: 0.8 });
  // The landing is a jetty with nothing but cloud underneath.
  planks(r, 0, DECK, 448);
  for (let x = 140; x < 440; x += 78) {
    r(x - 1, 232, 9, 8, M.ink);
    r(x, 232, 7, 8, M.red);
    r(x, 232, 2, 8, M.redLight);
    for (const side of [-1, 1])
      thread(
        r,
        [
          [x + 3.5 + side * 4, 233],
          [x + 3.5 + side * 11, 241],
        ],
        2.4,
        M.redDark,
      );
  }
  balusters(r, 122, 136, DECK - 21, 21, materialsOf(district));
  bonsai(r, 32, DECK, 0.7, -1);
  r(133, 54, 1, 6, M.ink);
  hangingLantern(r, 133, 66, 1.4);
  lamps.push({ x: 133, y: 66, radius: 70 });
  for (let x = 170; x < 440; x += 90) lamps.push({ x, y: 224, radius: 60, strength: 0.6 });
  settleDusk(ctx, { night: view.night, amount: view.dusk * 0.95, lamps });
  glow(ctx, 69, 98, 44, M.flame, 0.35, 'source-atop');
  glow(ctx, 133, 66, 34, M.flame, 0.4, 'source-atop');
}

const bobOf = (index: number, time: number) => Math.sin(time * 0.9 + index * 1.9) * 2.5;
function drawRope(ctx: Context, [x, y, w, h]: Slot, index: number, bob: number) {
  const r = brush(ctx);
  const cx = x + w / 2,
    from = y + bob + h + 25;
  const peg = cx + (scatter(index) - 0.5) * 12;
  const line = along(
    12,
    (down) =>
      [
        between(cx, peg, down) + Math.sin(down * Math.PI) * 4,
        between(from, DECK - 3, down),
      ] as const,
  );
  thread(r, line, 1.6, M.ink + 'a0');
  thread(r, line, 0.8, M.plankLight);
  r(peg - 2, DECK - 7, 6, 7, M.ink);
  r(peg - 1, DECK - 7, 4, 7, M.gold);
}

// Where the chosen lantern waits for its passenger, basket on the boards.
const lowered = (height: number) => DECK - 25 - ROOM_FOR_SPROUT - height;
const risenAt = (seconds: number) => RISE * clamp((seconds - 1) / 0.7) ** 1.6;
// It is lit, comes down, takes the sprout on board and climbs until the camera follows.
function ride([x, y, width, height]: Slot, s: WorldFrame, index: number) {
  const t = s.reduced ? 1.15 : s.elapsed;
  const down = during(t, 0.1, 0.42);
  const lantern: BigLantern = {
    x,
    y: between(y + bobOf(index, s.time) * (1 - down), lowered(height), down) - risenAt(t),
    width,
    height,
    light: between(LIT_WAITING, 1, s.open),
    strings: ROOM_FOR_SPROUT * down,
    district: districtOf(s.floor ?? s.progress),
  };
  return { lantern, aboard: t >= 0.98, t };
}

// A recovered heart waits on the paper of the right lantern and moves with it.
export function heartOnLantern(s: WorldFrame, answer: number) {
  const slot = doorSlots(s.count, s.floor ?? s.progress)[answer];
  if (!slot) return undefined;
  const { x, y, width, height } = ride(slot, s, answer).lantern;
  return { x: x + width / 2, y: y + height * 0.4 };
}

// The lantern sets the sprout down, lets go and becomes one of the lights in the sky.
// A landing starts at the jetty, a rest at the stairs, so the caller says where to step off.
const LANTERN_ARRIVAL_SECONDS = 2.6;
// It passes in front of the waiting lanterns with its passenger and behind them on its own.
const LANTERN_IN_FRONT_SECONDS = 0.9;
export function drawLanternArrival(ctx: Context, s: WorldFrame, stand: number) {
  const age = s.arrival ?? Infinity;
  const from = s.cameFrom;
  if (age >= LANTERN_ARRIVAL_SECONDS || from?.scene !== 'tone') return false;
  const floor = from.floor ?? 0;
  if (stageOf(floor) !== 'landing') return false;
  const [x, , width, height] = doorSlots(from.count, floor)[Math.max(0, from.selected ?? 0)];
  // The storey it comes from is one picture further down.
  const left =
    HEIGHT + lowered(height) - risenAt(s.scene === 'tower-rest' ? REST_AFTER_SECONDS : 1.7);
  const dock = { x: stand + 8 - width / 2, y: lowered(height) - 14 };
  const fly = during(age, 0, 0.6),
    leave = during(age, 0.7, 1.9);
  const home = homeOf(floor % 20, s.time);
  const size = between(1, 0.12, leave ** 0.7);
  const w = width * size,
    h = height * size;
  const cx = between(between(x, dock.x, fly) + width / 2, home.x, leave),
    cy = between(between(left, dock.y, fly) + height / 2, home.y, leave);
  const hop = during(age, 0.5, 0.3);
  if (w > 14)
    drawBigLantern(
      ctx,
      {
        x: cx - w / 2,
        y: cy - h / 2,
        width: w,
        height: h,
        light: 1,
        strings: ROOM_FOR_SPROUT * (1 - during(age, 0.6, 0.3)) * size,
        district: districtOf(floor),
      },
      hop > 0 ? undefined : { time: s.time, mood: 'happy' },
    );
  else drawSkyLantern(ctx, cx, cy, 3);
  if (hop <= 0 || (s.scene === 'tower-rest' && age > 1.1)) return age <= 1.1;
  const basket = dock.y + height + 22 + ROOM_FOR_SPROUT;
  drawSprout(
    ctx,
    between(dock.x + width / 2, stand, hop),
    between(basket, JETTY, hop) - Math.sin(hop * Math.PI) * 14,
    { time: s.time, mood: hop < 1 ? 'happy' : 'listen', walking: hop < 1 },
  );
  return true;
}

function drawLandingSprout(ctx: Context, s: WorldFrame, cx: number) {
  const wrong = s.result === 'wrong';
  const pose: SproutPose = {
    time: s.time,
    reduced: s.reduced,
    mood:
      wrong && (s.elapsed > 0.5 || s.reduced)
        ? 'sad'
        : s.phase === 'listening' || s.phase === 'answering'
          ? 'listen'
          : 'calm',
  };
  const age = s.arrival ?? Infinity;
  if (age < 1.1 && !s.result) {
    // The first landing is reached through the tower's own door.
    const out = during(age, 0.35, 0.7);
    drawSprout(ctx, between(70, LANDING_START, out), between(224, JETTY, out), {
      ...pose,
      walking: out > 0 && out < 1,
    });
    return;
  }
  if (s.ending === 'lost' && s.elapsed > LOST_SECONDS) return;
  const reach = wrong
    ? Math.sign(cx - LANDING_START) * Math.min(60, Math.abs(cx - LANDING_START) - 30)
    : 0;
  if (isBowledOver(s)) {
    drawBowledOver(ctx, {
      from: { x: LANDING_START + reach, y: JETTY },
      to: { x: LANDING_START, y: JETTY },
      elapsed: s.elapsed,
      pose,
    });
    return;
  }
  drawSprout(ctx, LANDING_START + reach * s.walk, JETTY, {
    ...pose,
    walking: s.walk > 0.01 && s.walk < 0.985,
    direction: reach < 0 && s.walk > 0.01 ? -1 : 1,
  });
}

export function drawLanding(ctx: Context, s: WorldFrame) {
  const floor = s.floor ?? s.progress;
  const district = districtOf(floor);
  const slots = doorSlots(s.count, floor);
  const selected = s.selected ?? -1;
  const right = s.result === 'success',
    wrong = s.result === 'wrong';
  const answer = s.phase === 'review' || wrong ? s.answer : undefined;
  stamp(
    ctx,
    cached(['landing', district].join(), WIDTH, HEIGHT, (layer) => paintLanding(layer, district)),
    0,
    0,
  );
  const arrives = () => !s.result && drawLanternArrival(ctx, s, LANDING_START);
  const inFront = (s.arrival ?? Infinity) < LANTERN_IN_FRONT_SECONDS;
  const landed = !inFront && arrives();
  slots.forEach((slot, index) => {
    if (!(right && index === selected)) drawRope(ctx, slot, index, bobOf(index, s.time));
  });
  slots.forEach(([x, y, width, height], index) => {
    if (right && index === selected) return;
    const failed = wrong && index === selected;
    // The wrong lantern sputters out, the right one shines, the rest wait.
    const light = failed
      ? LIT_WAITING - 0.72 * s.open
      : index === answer
        ? 1
        : LIT_WAITING - (right ? 0.45 : wrong ? 0.3 : 0) * s.open;
    const sink = failed ? 6 * s.open : 0;
    const top = y + bobOf(index, s.time) + sink;
    if (index === answer) glow(ctx, x + width / 2, y + height / 2, width * 1.2, '#ffb35c', 0.4);
    drawBigLantern(ctx, { x, y: top, width, height, light, strings: 0, district });
    if (!failed || s.open < 0.3) return;
    drawSmoke(ctx, x + width / 2, top - 2, s);
  });
  const slot = slots[Math.max(0, selected)];
  if (!right) {
    const cx = slot[0] + slot[2] / 2;
    if (!landed && !(inFront && arrives())) drawLandingSprout(ctx, s, cx);
    if (wrong && !(s.ending === 'lost' && s.elapsed > COMPANY_SECONDS))
      drawStowaway(ctx, s, slot, cx);
    return;
  }
  if (s.departed) return;
  const { aboard, t, lantern } = ride(slot, s, Math.max(0, selected));
  const cx = lantern.x + lantern.width / 2;
  const pose = { time: s.time, reduced: s.reduced, mood: 'happy' as const };
  glow(ctx, cx, lantern.y + lantern.height * 0.6, 104, '#ffb35c', 0.45 * s.open);
  drawBigLantern(ctx, lantern, aboard ? pose : undefined);
  if (aboard) return;
  // Run along the jetty, then one hop over the rim of the basket.
  const run = during(t, 0.2, 0.56),
    hop = clamp((t - 0.74) / 0.24);
  const edge = cx - Math.sign(cx - LANDING_START) * 24;
  drawSprout(
    ctx,
    between(between(LANDING_START, edge, run), cx, hop),
    between(JETTY, basketTop(lantern) + 8, hop) - Math.sin(hop * Math.PI) * 24,
    {
      ...pose,
      mood: t < 0.2 || hop > 0 ? 'happy' : 'calm',
      walking: run > 0 && hop <= 0,
      direction: cx < LANDING_START ? -1 : 1,
      seated: hop > 0.5,
    },
  );
}

// The beast sat in the basket. It lands on the boards under the lantern it blew out.
function drawStowaway(ctx: Context, s: WorldFrame, [, y, , height]: Slot, cx: number) {
  const basket = y + height + 26;
  const drop = s.reduced ? 1 : during(s.elapsed, 0.12, 0.3);
  drawAmbush(ctx, {
    x: cx,
    y: between(basket, JETTY, drop),
    toward: { x: LANDING_START + Math.sign(cx - LANDING_START) * 40, y: JETTY },
    elapsed: s.elapsed,
    reduced: s.reduced,
  });
}

function drawSmoke(ctx: Context, x: number, y: number, s: WorldFrame) {
  if (s.reduced) return;
  const r = brush(ctx);
  for (let k = 0; k < 5; k++) {
    const age = s.elapsed - 0.25 - k * 0.12;
    if (age < 0 || age > 1.1) continue;
    const size = 2 + age * 4;
    ctx.globalAlpha = 0.5 * (1 - age / 1.1);
    disc(r, x + Math.sin(age * 5 + k) * 5, y - age * 26, size, size * 0.8, '#8a86a8');
  }
  ctx.globalAlpha = 1;
}
