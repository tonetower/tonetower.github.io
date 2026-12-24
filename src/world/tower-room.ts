import type { Point, WorldFrame } from '../types.ts';
import { drawAmbush, drawBowledOver, isBowledOver } from './ambush.ts';
import {
  beam,
  blossom,
  bonsai,
  eave,
  hangingLantern,
  lattice,
  masonry,
  pillar,
  warmLight,
} from './architecture.ts';
import { ACCENTS, M } from './palette.ts';
import {
  WIDTH,
  HEIGHT,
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
  shade,
  slab,
  stamp,
  thread,
  type Brush,
  type Context,
  type Lamp,
} from './paint.ts';
import { drawSprout, type Mood, type SproutPose } from './sprout.ts';
import { type Heaven } from './sky.ts';
import { viewOf } from './views.ts';
import {
  GALLERY,
  GROUND,
  LADDER,
  STAIRS,
  alongPath,
  doorSlots,
  pathLength,
  roomPath,
  roomStart,
  type Slot,
} from './tower-layout.ts';
import { COMPANY_SECONDS, LOST_SECONDS } from './world-motion.ts';
// Floors 1 to 60: the tower cut open like a doll's house, with round windows on to the sky.

const LEFT = 50;
const RIGHT = 430;
const CENTER = 240;
type Circle = readonly [x: number, y: number, radius: number];
const windowsOf = (count: number): readonly Circle[] =>
  count === 2
    ? [[CENTER, 116, 54]]
    : count === 3
      ? [[CENTER, 80, 34]]
      : count === 6
        ? [
            [175, 82, 17],
            [305, 82, 17],
          ]
        : [[CENTER, 78, 30]];

// The part of the sky that a room looks out on.
export function roomSky(floor: number, count: number, time: number): Heaven {
  const [[x, y, radius]] = windowsOf(count);
  const wide = count === 2;
  return {
    district: districtOf(floor),
    time,
    lanterns: floor % 20,
    moon: radius < 20 ? [x + 3, y - 4] : [x + 12, y - (wide ? 24 : 2)],
    isles: [
      ...(wide ? [{ x: 175, y: 152, width: 60, seed: 3, far: 0.4 }] : []),
      { x: 436, y: 140, width: 80, seed: 1 },
      { x: -50, y: 150, width: 84, seed: 5 },
    ],
    // Lanterns gather where they can be seen: in the window and beside the tower.
    place: (index, t) => ({
      x: index % 3 ? x + (scatter(index) - 0.5) * radius * 1.7 : scatter(index) > 0.4 ? 26 : 446,
      y:
        (index % 3
          ? y - radius * 0.6 + scatter(index + 3) * radius
          : 60 + scatter(index + 3) * 80) +
        Math.sin(t * 0.4 + index) * 3,
      size: radius < 20 ? 1 : 3 - (index % 3),
    }),
  };
}

type DoorState = 'closed' | 'stairs' | 'cupboard' | 'answer';
// Shares of the height. The rows of .tone-door in the stylesheet keep to the same ones.
const DOOR_STRIP = 0.15;
const DOOR_KICK = 0.17;
const DOOR_STEPS = 8;
const DOOR_ROOM = 12;
function paintDoorway(r: Brush, [x, y, w, h]: Slot, state: DoorState) {
  if (state === 'cupboard') {
    // Nothing but the dark, and whoever hides in it.
    r.ctx.fillStyle = shade(r, [0, y, 0, y + h], ['#1a1330', '#2a2040', '#3a2a50']);
    r.ctx.fillRect(x, y, w, h);
    r(x, y + h - 5, w, 5, '#4a3350');
    return;
  }
  // A lit staircase leads up inside the wall.
  r.ctx.fillStyle = warmLight(r, x + w / 2, y + h * 0.3, h * 0.78);
  r.ctx.fillRect(x, y, w, h);
  const steps = 7;
  for (let k = 0; k < steps; k++) {
    const inset = 2 + k * w * 0.05;
    const top = y + h - 5 - k * h * 0.095;
    r(x + inset, top, w - inset * 2, h * 0.095 + 1, mix('#6f2f38', '#b8663f', k / steps));
    r(x + inset, top, w - inset * 2, 2, mix('#ffc070', M.paperLight, k / steps));
  }
  for (const post of [x + 4, x + w - 9]) {
    r(post, y, 5, h - 2, M.red);
    r(post, y, 1, h - 2, M.redLight);
  }
  hangingLantern(r, x + w / 2, y + 9, 0.8);
}
// The middle of a leaf stays plain lacquer, because that is where the tone is written.
function paintDoorLeaf(r: Brush, [x, y, , h]: Slot, width: number, lit: boolean) {
  if (width <= 2) return;
  const [face, light, dark, inlay] = lit
    ? ['#ffdf9f', '#fff3cf', '#d99a58', '#c98a4e']
    : ['#1f4853', '#3b7a7c', '#123541', M.gold];
  const kick = Math.round(h * DOOR_KICK);
  r.ctx.fillStyle = shade(r, [0, y, 0, y + h - 1], lit ? [light, face, face] : ['#275562', face]);
  r.ctx.fillRect(x, y, width, h - 1);
  r(x, y, width, 1, light);
  r(x, y, Math.min(1.5, width), h - 1, light);
  r(x + width - 1.5, y, 1.5, h - 1, dark);
  if (width <= 20) return;
  // Tall doors carry a strip of paper windows across the top.
  if (h > 80) {
    const strip = Math.round(h * DOOR_STRIP);
    lattice(r, x + 4, y + 4, width - 8, strip - 5, Math.max(4, Math.round(width / 10)));
    r(x + 3, y + strip + 1, width - 6, 0.7, inlay);
  }
  // The board at the foot holds the key.
  const foot = y + h - 1 - kick;
  r(x + 1.5, foot, width - 3, kick, dark);
  r(x + 1.5, foot, width - 3, 0.7, inlay);
  for (const side of [x + 3.5, x + width - 6.5])
    disc(r, side + 1.5, foot + kick / 2, 1.3, 1, inlay);
}
// The frame says whether a door was the right one. It belongs to the wall, so everybody passes in front.
const FRAMES: Record<DoorState, readonly [base: string, light: string, side: string]> = {
  closed: [M.goldDark, M.goldLight, M.gold],
  stairs: [M.goldDark, M.goldLight, M.gold],
  cupboard: ['#c93d45', '#ff8f7d', '#e85a55'],
  answer: ['#5f9a63', '#d2f0a8', '#93c97c'],
};
function paintDoor(r: Brush, slot: Slot, state: DoorState, open: number) {
  const [x, y, w, h] = slot;
  const [frame, light, side] = FRAMES[state];
  r(x - 6, y - 5, w + 12, h + 5, M.ink);
  r(x - 5, y - 4, w + 10, h + 4, frame);
  r(x - 5, y - 4, w + 10, 1, light);
  r(x - 5, y - 4, 1, h + 4, side);
  r(x - 3, y - 2, w + 6, h + 2, M.redDark);
  r(x - 3, y - 2, w + 6, 1, M.redLight);
  r(x - 1, y, w + 2, h, M.ink);
  if (open > 0) paintDoorway(r, slot, state);
  paintDoorLeaf(r, slot, Math.round(w * (1 - open)), state === 'answer');
  r(x - 8, y + h, w + 16, 3, M.stoneLight);
  r(x - 8, y + h + 2, w + 16, 1, M.stone);
}
// Doors that react are drawn over the still room, because they bring their own light.
function drawActiveDoor(
  ctx: Context,
  slot: Slot,
  state: DoorState,
  open: number,
  district: number,
) {
  const [x, y, w, h] = slot;
  const step = Math.round(clamp(open) * DOOR_STEPS);
  const { night, dusk } = viewOf(district);
  const sprite = cached(
    ['door', w, h, state, step, state === 'cupboard' ? district : ''].join(),
    w + DOOR_ROOM * 2,
    h + DOOR_ROOM * 2,
    (layer) => {
      paintDoor(brush(layer), [DOOR_ROOM, DOOR_ROOM, w, h], state, step / DOOR_STEPS);
      const amount = state === 'cupboard' ? dusk * 0.55 : 0;
      if (amount) settleDusk(layer, { night, amount, lamps: [] });
    },
  );
  stamp(ctx, sprite, x - DOOR_ROOM, y - DOOR_ROOM);
}

function paintWindow(ctx: Context, [x, y, radius]: Circle) {
  const r = brush(ctx);
  disc(r, x, y, radius + 6, radius + 6, M.ink);
  disc(r, x, y, radius + 5, radius + 5, M.red);
  disc(r, x, y - 1, radius + 3, radius + 3, M.redLight);
  disc(r, x, y, radius + 2, radius + 2, M.gold);
  disc(r, x, y, radius + 1, radius + 1, M.ink);
  ctx.globalCompositeOperation = 'destination-out';
  disc(r, x, y, radius, radius, '#000000');
  ctx.globalCompositeOperation = 'source-over';
  if (radius < 30) return;
  // A plum tree outside reaches in and flowers, and nothing stands in front of the moon.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y + 0.5, radius, 0, Math.PI * 2);
  ctx.clip();
  const reach = radius * 0.9;
  const bough = (share: number) =>
    [
      x - radius + share * reach * 1.05,
      y - radius * 0.72 + Math.sin(share * 2.6) * reach * 0.2 + share * share * reach * 0.2,
    ] as const;
  const twigs = [0.28, 0.5, 0.74].map((share, k) => {
    const [fx, fy] = bough(share);
    const long = reach * (0.34 - k * 0.05);
    return along(
      6,
      (out) =>
        [
          fx + out * long * 0.8,
          fy + (k === 1 ? -0.5 : 1) * out * long * (0.5 + out * 0.4),
        ] as const,
    );
  });
  thread(
    r,
    along(12, (share) => bough(share * 0.55)),
    2.4,
    '#3a2438',
  );
  thread(r, along(16, bough), 1.4, '#3a2438');
  for (const twig of twigs) thread(r, twig, 0.9, '#3a2438');
  const flowers = [bough(0.4), bough(0.62), bough(0.86), bough(1)];
  for (const twig of twigs) flowers.push(twig[2], twig[4], twig[6]);
  flowers.forEach(([fx, fy], k) => {
    const size = k % 3 === 1 ? 1 : 1.5 + scatter(k) * 0.5;
    blossom(r, fx, fy, size, k % 2 ? '#ffc2bd' : '#f79a9c', '#fff0c4');
  });
  ctx.restore();
}

// A paper umbrella left open to dry.
function umbrella(r: Brush, x: number, ground: number, [base, light, dark]: readonly string[]) {
  const top = ground - 27;
  r(x - 1, top + 6, 2, 21, '#96604f');
  const dome = (at: number) => top + ((at - x) / 21) ** 2 * 14;
  const hem = (at: number) =>
    top + 14 - (1 - Math.abs(at - x) / 21) * 3 + Math.abs(Math.sin(((at - x) / 7) * Math.PI)) * 2;
  slab(
    r,
    x - 22,
    x + 22,
    (at) => dome(at) - 1,
    (at) => hem(at) + 1,
    M.ink,
  );
  slab(r, x - 21, x + 21, dome, hem, shade(r, [x - 21, 0, x + 21, 0], [light, base, base, dark]));
  for (const rib of [-14, -7, 0, 7, 14])
    thread(
      r,
      along(8, (out) => [x + rib * out ** 0.7, between(top, hem(x + rib), out)]),
      0.6,
      M.goldLight + 'c0',
    );
  r(x - 1, top - 4, 3, 4, M.gold);
}
// A lantern that still waits for its paper.
function lanternFrame(r: Brush, x: number, ground: number) {
  r(x - 17, ground - 13, 34, 3, M.plankLight);
  r(x - 17, ground - 10, 34, 1, M.plankDark);
  for (const leg of [-14, 11]) r(x + leg, ground - 10, 3, 10, M.plankDark);
  disc(r, x, ground - 22, 9, 9, M.goldDark);
  disc(r, x, ground - 22, 7, 7, '#3b3350');
  for (const bulge of [-7.6, -3.8, 0, 3.8, 7.6])
    thread(
      r,
      along(12, (down) => [x + Math.sin(down * Math.PI) * bulge, ground - 30 + down * 17]),
      0.7,
      M.gold,
    );
  for (const at of [-4, 0, 4])
    r(x - Math.sqrt(64 - at * at), ground - 21.5 + at, Math.sqrt(64 - at * at) * 2, 0.7, M.gold);
  r(x + 11, ground - 17, 5, 4, M.redLight);
}
function vines(r: Brush) {
  for (const [x, length] of [
    [70, 26],
    [77, 15],
    [122, 12],
    [360, 13],
    [401, 17],
    [409, 30],
  ]) {
    const sway = (down: number) => x + Math.sin(down * 0.35 + x) * 1.6;
    const stem = along(length, (share) => [sway(share * length), 34 + share * length] as const);
    thread(r, stem, 0.8, M.pine);
    for (let k = 2; k < length; k += 4) {
      const side = k % 8 === 2 ? -1 : 1;
      r.ctx.fillStyle = k % 3 ? M.pineLight : '#6da275';
      r.ctx.beginPath();
      r.ctx.ellipse(sway(k) + side * 1.8, 34 + k, 2.2, 1.1, side * 0.6, 0, Math.PI * 2);
      r.ctx.fill();
    }
  }
}
function paintProps(r: Brush, district: number, count: number) {
  if (district === 0 || district === 3) vines(r);
  const free = count === 2 ? [198, 282] : count === 3 ? [305] : [];
  free.forEach((x, k) => {
    if (district === 1 && k === 0) umbrella(r, x, 222, ACCENTS[1]);
    else if (district === 2) lanternFrame(r, x, 222);
    else bonsai(r, x, 222, 0.8, x < CENTER ? -1 : 1);
  });
}

function paintGallery(r: Brush, count: number) {
  r(LEFT + 19, GALLERY - 2, RIGHT - LEFT - 38, 8, M.ink);
  r(LEFT + 19, GALLERY - 1, RIGHT - LEFT - 38, 5, M.plank);
  r(LEFT + 19, GALLERY - 1, RIGHT - LEFT - 38, 1, M.plankLight);
  r(LEFT + 19, GALLERY + 6, RIGHT - LEFT - 38, 2, M.redDark);
  if (count !== 4) {
    // A bamboo ladder leans between the lower doors.
    const lean = (y: number) =>
      between(LADDER.to, LADDER.from, (y - GALLERY + 16) / (224 - GALLERY + 16));
    for (const rail of [-7, 7]) {
      const line = [
        [lean(GALLERY - 16) + rail, GALLERY - 16],
        [lean(224) + rail, 224],
      ] as const;
      thread(r, line, 3.4, M.ink);
      thread(r, line, 1.8, '#b98f56');
    }
    for (let y = GALLERY + 4; y < 220; y += 9) {
      r(lean(y) - 7, y, 14, 3, M.ink);
      r(lean(y) - 6, y, 12, 1, M.plankLight);
    }
    return;
  }
  for (let x = CENTER - 66; x < CENTER + 24; x += 9) {
    r(x, GALLERY - 17, 3, 16, M.ink);
    r(x, GALLERY - 17, 2, 16, M.red);
  }
  r(CENTER - 70, GALLERY - 19, 96, 3, M.ink);
  r(CENTER - 70, GALLERY - 19, 96, 2, M.redLight);
  const steps = 13;
  for (let k = 0; k < steps; k++) {
    const x = STAIRS.from - 5 + (k * (STAIRS.to - STAIRS.from)) / steps;
    const y = 222 - k * 8;
    r(x, y - 8, 11, 9, M.ink);
    r(x, y - 8, 10, 3, M.plankLight);
    r(x, y - 5, 10, 5, '#8c574e');
    r(x, y, 10, 5, M.ink);
    r(x, y, 10, 3, M.redDark);
    r(x + 3, y - 26, 2, 18, M.ink);
    r(x + 3, y - 26, 1, 18, M.redLight);
    r(x - 1, y - 28, 11, 3, M.ink);
    r(x, y - 27, 10, 1, M.redLight);
  }
}

const lanternSpots = (count: number): readonly (readonly [number, number, number])[] =>
  count === 2
    ? [
        [75, 66, 34],
        [175, 58, 34],
        [305, 58, 34],
        [405, 66, 34],
      ]
    : count === 3
      ? [
          [84, 72, 34],
          [156, 84, 34],
          [324, 84, 34],
          [396, 72, 34],
        ]
      : [
          [177, count === 6 ? 52 : 62, 34],
          [303, count === 6 ? 52 : 62, 34],
          [count === 4 ? 175 : 145, 146, GALLERY + 7],
          [count === 4 ? 305 : 335, 146, GALLERY + 7],
        ];

function paintRoom(ctx: Context, district: number, count: number) {
  const r = brush(ctx);
  const view = viewOf(district);
  const accent = ACCENTS[district];
  const slots = doorSlots(count);
  const inside = RIGHT - LEFT;
  for (const y of [36, 250]) eave(r, CENTER, y, inside + 74, 26, { bells: true });
  r(LEFT, 18, inside, 206, M.ink);
  masonry(r, {
    x: LEFT + 10,
    y: 30,
    width: inside - 20,
    height: 166,
    color: mix('#4b4668', view.ridges[1], 0.18),
  });
  // Wainscot
  r(LEFT + 10, 196, inside - 20, 28, mix('#6b4152', view.night, 0.15));
  r(LEFT + 10, 195, inside - 20, 2, M.goldDark);
  for (let x = LEFT + 16; x < RIGHT - 14; x += 12) {
    r(x, 200, 8, 18, mix('#5a3548', view.night, 0.15));
    r(x, 200, 8, 1, '#87585c');
  }
  for (const circle of windowsOf(count)) paintWindow(ctx, circle);
  // The floor above, cut through, with its beam
  r(LEFT - 2, 0, inside + 4, 30, M.ink);
  r(LEFT, 0, inside, 13, M.stoneDark);
  for (let x = LEFT + 8; x < RIGHT; x += 22) r(x, 0, 1, 13, '#4a5276');
  r(LEFT, 14, inside, 2, '#7d86a6');
  r(LEFT, 16, inside, 8, M.stone);
  r(LEFT, 16, inside, 1, M.stoneLight);
  beam(r, LEFT + 10, 26, inside - 20, accent);
  for (let x = LEFT + 24; x < RIGHT - 20; x += 46) {
    r(x, 34, 8, 4, M.ink);
    r(x + 1, 34, 6, 3, M.red);
    r(x + 1, 34, 6, 1, M.redLight);
  }
  // Floor boards on a stone slab
  r(LEFT - 2, 222, inside + 4, 18, M.ink);
  r(LEFT, 222, inside, 8, M.plank);
  r(LEFT, 222, inside, 1, M.plankLight);
  for (let x = LEFT + 8; x < RIGHT; x += 26) r(x, 223, 1, 7, M.plankDark);
  r(LEFT, 230, inside, 10, M.stone);
  r(LEFT, 230, inside, 1, M.stoneLight);
  for (let x = LEFT + 14; x < RIGHT; x += 22) r(x, 231, 1, 9, M.stoneDark);
  for (const x of [LEFT, RIGHT - 10]) {
    r(x - 1, 24, 12, 200, M.ink);
    for (let k = 0; k < 18; k++) {
      r(x, 25 + k * 11, 10, 10, k % 2 ? M.stone : '#7d86a6');
      r(x, 25 + k * 11, 10, 1, M.stoneLight);
    }
  }
  for (const x of [LEFT + 11, RIGHT - 19]) pillar(r, x, 34, 188, 8);
  if (count >= 4) paintGallery(r, count);
  const lamps: Lamp[] = [{ x: CENTER, y: 210, radius: 110, strength: 0.5 }];
  for (const slot of slots) {
    paintDoor(r, slot, 'closed', 0);
    const [x, y, w, h] = slot;
    lamps.push({ x: x + w / 2, y: y + h * 0.24, radius: w * 0.9, strength: 0.7 });
  }
  paintProps(r, district, count);
  for (const [x, y, from] of lanternSpots(count)) {
    r(x, from, 1, y - from - 4, M.ink);
    hangingLantern(r, x, y, 1.3);
    lamps.push({ x, y, radius: 74, strength: 0.95 });
  }
  settleDusk(ctx, { night: view.night, amount: view.dusk, lamps });
  for (const [x, y] of lanternSpots(count)) glow(ctx, x, y, 34, M.flame, 0.42, 'source-atop');
}

function drawTrapdoor(ctx: Context, x: number, open: number) {
  const r = brush(ctx);
  if (open <= 0.02) {
    r(x - 14, 223, 28, 6, '#5e383e');
    r(x - 13, 224, 26, 4, '#8c574e');
    r(x - 13, 224, 26, 1, '#b97a4c');
    r(x - 2, 225, 4, 2, M.gold);
    return;
  }
  const lid = Math.round(18 * open);
  r(x - 15, 222 - lid, 30, lid + 1, M.ink);
  r(x - 14, 223 - lid, 28, lid, '#8c574e');
  r(x - 14, 223 - lid, 28, 1, M.plankLight);
  r(x - 15, 222, 30, 8, M.ink);
  r(x - 14, 223, 28, 6, '#c9763f');
  r(x - 11, 224, 22, 5, '#f3b765');
  glow(ctx, x, 222, 40, M.flame, 0.6 * open);
}

const moodOf = (s: WorldFrame): Mood =>
  s.result === 'success'
    ? 'happy'
    : s.result === 'wrong' && (s.elapsed > 0.5 || s.reduced)
      ? 'sad'
      : s.phase === 'listening' || s.phase === 'answering'
        ? 'listen'
        : 'calm';

export const STAIR_SECONDS = 1.1;
// Up through the floor, off the stairs of the storey below.
export function drawStairArrival(ctx: Context, x: number, age: number, pose: SproutPose) {
  const open = during(age, 0.3, 0.2) * (1 - during(age, 0.88, 0.16));
  const up = during(age, 0.42, 0.42);
  drawTrapdoor(ctx, x, open);
  if (up <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, open > 0.02 ? between(226, 236, up) : HEIGHT);
  ctx.clip();
  drawSprout(ctx, x, GROUND + (1 - up) * 44, { ...pose, walking: up < 1 });
  ctx.restore();
}

// Whoever hides behind a wrong door does not wait for the sprout to arrive.
const wrongReach = (path: readonly Point[]) => Math.min(1, 84 / pathLength(path));
function drawRoomSprout(ctx: Context, s: WorldFrame) {
  const time = s.time;
  const start = roomStart(s.count);
  const slot = doorSlots(s.count)[Math.max(0, s.selected ?? 0)];
  const pose = { time, reduced: s.reduced, mood: moodOf(s) };
  const arrival = s.arrival ?? Infinity;
  if (arrival < STAIR_SECONDS && !s.result) {
    drawStairArrival(ctx, start, arrival, pose);
    return;
  }
  drawTrapdoor(ctx, start, 0);
  if (s.ending === 'lost' && s.elapsed > LOST_SECONDS) return;
  const path = roomPath(s.count, Math.max(0, s.selected ?? 0));
  const wrong = s.result === 'wrong';
  const reach = wrong ? wrongReach(path) : 1;
  const walking = s.walk > 0.01 && s.walk < 0.985;
  if (isBowledOver(s)) {
    drawBowledOver(ctx, {
      from: alongPath(path, reach),
      to: path[0],
      elapsed: s.elapsed,
      pose,
    });
    return;
  }
  if (s.result !== 'success') {
    const { x, y, direction } = alongPath(path, s.walk * reach);
    drawSprout(ctx, x, y, { ...pose, walking, direction: s.walk > 0.01 ? direction : 1 });
    return;
  }
  // First to the door, then up the staircase behind it until the lintel hides the sprout.
  const inside = clamp((s.walk - 0.78) / 0.22);
  const { x, y, direction } = alongPath(path, clamp(s.walk / 0.8));
  if (inside >= 1) return;
  const cheer = s.elapsed < 0.3 ? Math.sin((s.elapsed / 0.3) * Math.PI) * 6 : 0;
  const [left, top, width, height] = slot;
  ctx.save();
  if (inside > 0) {
    ctx.beginPath();
    ctx.rect(left, top + 1, width, height + 12);
    ctx.clip();
  }
  drawSprout(ctx, x, y - inside * (y - top + 4), {
    ...pose,
    mood: walking ? 'calm' : 'happy',
    walking,
    direction,
    lift: s.reduced ? 0 : cheer,
  });
  ctx.restore();
}

export function drawRoom(ctx: Context, s: WorldFrame) {
  const floor = s.floor ?? s.progress;
  const district = districtOf(floor);
  const slots = doorSlots(s.count);
  stamp(
    ctx,
    cached(['room', district, s.count].join(), WIDTH, HEIGHT, (layer) =>
      paintRoom(layer, district, s.count),
    ),
    0,
    0,
  );
  const selected = s.selected ?? -1;
  const picked = slots[selected];
  const answer = s.phase === 'review' || s.result === 'wrong' ? slots[s.answer ?? -1] : undefined;
  if (answer) {
    drawActiveDoor(ctx, answer, 'answer', 0, district);
    glow(ctx, answer[0] + answer[2] / 2, answer[1] + answer[3] / 2, 70, '#ffc873', 0.4);
  }
  if (picked && s.open > 0 && picked !== answer) {
    const [x, y, w, h] = picked;
    const right = s.result === 'success';
    drawActiveDoor(ctx, picked, right ? 'stairs' : 'cupboard', s.open, district);
    if (right) glow(ctx, x + w / 2, y + h / 2, 84, '#ffb35c', 0.42 * s.open);
  }
  drawRoomSprout(ctx, s);
  if (picked && s.result === 'wrong' && !(s.ending === 'lost' && s.elapsed > COMPANY_SECONDS)) {
    const [x, y, w, h] = picked;
    const path = roomPath(s.count, selected);
    drawAmbush(ctx, {
      x: x + w / 2,
      y: y + h + 2,
      toward: alongPath(path, wrongReach(path)),
      elapsed: s.elapsed,
      reduced: s.reduced,
    });
  }
}
