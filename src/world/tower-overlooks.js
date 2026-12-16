import { drawRoof, pixelBrush, pixelLine } from './pixel-art.js';
import { SUMMIT_BELL_SECONDS } from './world-motion.js';
import { drawTowerHearts } from './tower-details.js';
import { drawTraveler } from './traveler.js';
import { P } from './palette.js';

const skies = [
  { upper: '#70aeca', horizon: '#b9d7df', cloud: '#f4e5d1', shade: '#97bacb', far: '#7398ae' },
  { upper: '#a77c93', horizon: '#edb297', cloud: '#ffdec0', shade: '#cb9caa', far: '#9e8095' },
  { upper: '#71b5c4', horizon: '#bee1db', cloud: '#f3efd2', shade: '#a0c8cb', far: '#6dadaf' },
  { upper: '#394771', horizon: '#747d9d', cloud: '#bdc4d5', shade: '#7884a0', far: '#5c6288' },
  { upper: '#83b4cc', horizon: '#f7c4a5', cloud: '#ffebd2', shade: '#c1c7d5', far: '#9fa2bd' },
];
const slates = {
  sun: ['#f8dab0', '#d1a179', '#98756e', '#6b5661'],
  night: ['#d9bea2', '#a58681', '#735e75', '#50495e'],
};
const bark = P.grass;
const shoot = '#759a78';
const bud = P.leaf;
const haze = ['#98c5d5', '#c8929d', '#91c7c9', '#515e83', '#b8becb'];

function nativeBrush(ctx) {
  const pixel = pixelBrush(ctx);
  return (x, y, w, h, color) =>
    pixel(Math.round(x) * 2, Math.round(y) * 2, Math.round(w) * 2, Math.round(h) * 2, color);
}

function cloud(r, x, y, width, sky) {
  r(x, y + 5, width, 4, sky.shade);
  r(x + 7, y + 1, width - 9, 5, sky.cloud);
  r(x + 12, y - 1, width - 16, 3, sky.cloud);
  r(x + 17, y - 4, Math.round(width * 0.33), 4, sky.cloud);
  r(x + 22, y - 6, Math.round(width * 0.18), 2, sky.cloud);
  r(x + 7, y + 9, width - 16, 2, sky.shade);
}

function skyline(r, stage, t, height) {
  const sky = skies[stage];
  r(0, 0, 240, 120, sky.upper);
  r(0, height - 21, 240, 141 - height, haze[stage]);
  r(0, height - 6, 240, 126 - height, sky.horizon);
  const drift = Math.round(Math.sin(t * 0.17) * 7);
  cloud(r, 119 - drift, 31, 54, { cloud: haze[stage], shade: sky.upper });
  cloud(r, 190 - drift, 41, 68, { cloud: haze[stage], shade: sky.upper });
  for (const [x, y, w] of [
    [-11, 67, 69],
    [57, 83, 76],
    [141, 57, 58],
    [188, 80, 68],
  ]) {
    cloud(r, x + drift, y, w, sky);
  }
  for (const [x, y, w] of [
    [8, 54, 32],
    [133, 68, 29],
    [201, 65, 30],
  ]) {
    r(x, y, w, 3, sky.far);
    r(x + 4, y + 3, w - 9, 3, sky.far);
    r(x + 9, y + 6, w - 20, 3, sky.far);
    r(x + 3, y - 1, w - 7, 2, sky.shade);
  }
  // A low cloud bank softens the edge of the horizon below the stairs.
  r(103, 111, 137, 9, sky.shade);
  for (const [x, y, w] of [
    [94, 111, 76],
    [147, 106, 74],
    [211, 101, 53],
  ])
    cloud(r, x + drift * 2, y, w, sky);
}

function leaf(r, x, y, sign, size) {
  const height = Math.round(size * 0.16);
  for (let i = 0; i < size; i += 2) {
    const reach = i / size;
    const arch = y - Math.round(Math.sin(reach * Math.PI * 0.59) * height);
    const half = Math.max(1, Math.round(Math.sin(reach * Math.PI) * height));
    const left = x + sign * i - (sign < 0 ? 1 : 0);
    r(left, arch - half, 2, half * 2 + 2, bark);
    r(left, arch - half, 2, half, shoot);
    if (i >= 3 && i < size - 3) r(left, arch, 2, 1, bud);
  }
}

function vine(r, anchor, thickness, time, from = 0, to = 120) {
  for (let y = from; y < to; y += 2) {
    const x = anchor + Math.round(Math.sin(y / 12) * 13 + Math.sin(y / 24) * 8);
    r(x - thickness, y, thickness * 2 + 2, 4, bark);
    r(x - thickness, y, thickness + 2, 3, shoot);
    const sheen = x - thickness + 2 + Math.round(Math.sin(y / 15) * 2);
    r(sheen, y, y % 13 > 7 ? 2 : 3, 2, '#8fa56f');
    if (y % 20 === 12) {
      const side = (y + 8) % 40 ? 1 : -1;
      const sway = Math.round(Math.sin(time * 0.8 + y) * 1.5);
      leaf(r, x + side * thickness, y - 2 + sway, side, 15 + (y % 7));
    }
  }
}

function stones(r, x, y, width, height, palette) {
  const [lit, sand, shade, recess] = palette;
  r(x, y, width, height, sand);
  r(x, y, width, 1, lit);
  r(x + width - 3, y + 1, 3, height - 1, recess);
  for (let row = 6; row < height; row += 7) {
    r(x, y + row, width - 3, 1, shade);
    const seam = (row % 2 ? 0.34 : 0.6) * width;
    r(x + seam, y + row - 5, 1, 5, shade);
    r(x + 2, y + row + 1, width - 7, 1, lit);
  }
}

function lookout(r, palette, reach = 141) {
  const [lit, sand, shade, recess] = palette;
  r(0, 94, reach, 4, lit);
  r(0, 98, reach - 3, 2, shade);
  r(0, 100, reach - 9, 8, sand);
  r(0, 108, reach - 14, 4, recess);
  r(0, 112, reach - 22, 8, shade);
  for (let x = 13; x < reach - 12; x += 18) {
    r(x, 101, 1, 7, shade);
    r(x + 1, 103, 7, 1, lit);
  }
  for (let x = 24; x < reach - 28; x += 27) {
    r(x, 108, 8, 3, sand);
    r(x + 1, 111, 5, 4, recess);
    r(x + 2, 112, 2, 2, shade);
  }
  r(reach - 14, 92, 7, 2, shade);
  r(reach - 10, 83, 3, 9, sand);
  r(reach - 12, 82, 7, 2, lit);
}

function lantern(r, x, y, lit = true) {
  r(x + 2, y - 3, 1, 3, '#765b61');
  r(x - 1, y, 7, 1, '#8b605c');
  r(x, y + 1, 5, 5, lit ? '#df9667' : '#85636a');
  r(x + 2, y + 1, 2, 4, lit ? '#fff0b8' : '#a67c73');
  r(x - 1, y + 6, 7, 1, '#8b605c');
}

function workshop(r, t, reduced) {
  vine(r, 8, 8, t);
  stones(r, 6, -3, 43, 101, slates.sun);
  r(14, 32, 23, 63, '#684e5a');
  r(15, 29, 20, 4, '#a7796c');
  r(19, 28, 13, 3, '#ffe2b1');
  r(36, 36, 4, 59, '#bd8b70');
  r(47, 25, 48, 2, '#8d6261');
  r(47, 23, 45, 2, '#e9b381');
  for (const [i, x] of [54, 67, 81].entries()) {
    const y = 33 + i * 7;
    r(x + 2, 26, 1, y - 26, '#7a6165');
    lantern(r, x, y, reduced || (Math.floor(t * 1.5) + i) % 5 !== 4);
  }
  r(14, 30, 4, 13, '#d3a27e');
  r(36, 31, 4, 11, '#d3a27e');
  r(21, 76, 39, 4, '#92625a');
  r(22, 75, 38, 2, '#e6ad7c');
  r(24, 80, 3, 12, '#78555c');
  r(55, 80, 3, 12, '#78555c');
  lantern(r, 40, 68);
  r(29, 68, 6, 7, '#a66c62');
  r(29, 68, 6, 1, '#ffc590');
  r(49, 70, 5, 5, '#c88765');
  r(50, 69, 3, 1, '#ecab7a');
  // The workshop opens directly onto the lookout.
  lookout(r, slates.sun, 144);
  vine(r, -6, 6, t, 32, 120);
}

function conservatory(r, t) {
  vine(r, 193, 9, t, 0);
  leaf(r, 190, 37, -1, 48);
  leaf(r, 187, 55, 1, 39);
  leaf(r, 196, 13, -1, 39);
  leaf(r, 196, 84, 1, 31);
  cloud(r, 162, 94, 87, skies[2]);
  stones(r, -5, 21, 45, 86, slates.sun);
  const glass = '#75aeb2',
    framing = '#be906e';
  r(36, 52, 91, 31, glass);
  r(36, 47, 88, 5, '#dbb78c');
  r(44, 42, 72, 5, '#d6ae87');
  r(52, 39, 58, 3, '#eac698');
  r(56, 37, 50, 2, '#ffe0ad');
  r(45, 45, 74, 2, '#879f8d');
  r(43, 53, 80, 17, '#a9d6cf');
  r(46, 58, 71, 13, glass);
  for (const x of [39, 64, 89, 114]) {
    r(x, 52, 3, 38, framing);
    r(x, 51, 1, 38, '#f2d4a7');
    const pot = x + 8;
    r(pot, 75, 9, 7, '#975e60');
    r(pot - 1, 75, 11, 2, '#cd8d71');
    r(pot + 4, 66, 1, 10, bark);
    leaf(r, pot + 4, 70, x % 2 ? 1 : -1, 13);
    leaf(r, pot + 4, 67, x % 2 ? -1 : 1, 9);
  }
  r(41, 60, 85, 1, '#b5cbbb');
  r(33, 86, 108, 4, '#d2a480');
  r(38, 90, 99, 4, '#9a7774');
  lookout(r, slates.sun, 162);
  vine(r, 4, 8, t, 36, 120);
  leaf(r, 22, 104, 1, 34);
}

function disc(r, x, y, radius, color) {
  for (let dy = -radius; dy <= radius; dy++) {
    const width = Math.floor(Math.sqrt(radius * radius - dy * dy));
    r(x - width, y + dy, width * 2 + 1, 1, color);
  }
}

function instrument(r, x, y) {
  const bronze = '#c79369',
    gold = '#ebc688';
  r(x - 6, y + 17, 13, 4, '#745967');
  r(x - 2, y + 6, 5, 14, bronze);
  r(x - 8, y + 20, 17, 2, gold);
  for (let i = 0; i < 24; i++) {
    const turn = (i * Math.PI) / 12;
    const dx = Math.cos(turn) * 16;
    const dy = Math.sin(turn) * 10;
    r(x + dx - 2, y + dy, 4, 2, i < 12 ? bronze : gold);
    r(x + dx * 0.54 + dy * 0.31, y + dy * 1.2, 2, 2, '#ad8f8c');
  }
  r(x - 2, y - 2, 5, 5, gold);
  r(x - 1, y - 1, 2, 2, '#fff0c6');
}

function observatory(r, t) {
  disc(r, 197, 31, 14, '#a9aec5');
  disc(r, 197, 31, 11, '#f1e4cf');
  for (const [x, y] of [
    [31, 16],
    [50, 35],
    [78, 12],
    [100, 27],
    [123, 19],
    [139, 38],
    [159, 13],
    [218, 22],
    [227, 45],
  ])
    r(x, y, 1, 1, '#f9e8c0');
  stones(r, -4, 12, 54, 87, slates.night);
  r(14, 22, 21, 44, '#4f455c');
  r(17, 20, 15, 4, '#c0a193');
  r(18, 46, 2, 16, '#938091');
  lantern(r, 10, 72);
  instrument(r, 88, 71);
  lookout(r, slates.night, 140);
  vine(r, 0, 6, t, 41, 120);
}

function risingCurrent(r, t) {
  // The hull is silhouetted against a continuous column of moving water.
  r(0, 62, 240, 58, '#477e91');
  r(0, 62, 240, 2, P.teal);
  for (let i = 0; i < 26; i++) {
    const x = ((i * 41 + Math.floor(t * 2)) % 250) - 5;
    r(x, 66 + ((i * 7) % 54), 4 + (i % 8), 1, i % 4 ? P.water : P.glass);
  }
  for (let y = 0; y < 91; y++) {
    const x = 184 + Math.round(9 * Math.sin(y / 29));
    const radius = 7 + Math.round((y / 91) ** 4 * 13);
    r(x - radius, y, radius * 2, 1, P.water);
    r(x - radius + 2, y, 4, 1, P.teal);
    const crest = Math.round(Math.sin((y + t * 10) / 8) * radius * 0.76);
    r(x + crest - 2, y, 4, 1, P.glass);
  }
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.42 + i / 3) % 1;
    r(165 - age * 12, 93 + age * 3, 45 + age * 25, 1, P.teal);
  }
  const lift = Math.min(1, t / 4.5),
    y = 86 - 104 * lift,
    x = 184 + 9 * Math.sin(y / 29);
  r(x - 7, y, 16, 2, P.dark);
  r(x - 5, y + 2, 11, 2, P.wood);
  r(x - 2, y - 9, 1, 9, P.wood);
  for (let i = 0; i < 7; i++) r(x - 1, y - 9 + i, i + 1, 1, P.cream);
}

function cloudGate(r, t) {
  const foam = skies[1];
  // Freestanding arch and the broken causeway share one side elevation.
  for (const [x, y, w] of [
    [137, 68, 31],
    [164, 59, 25],
    [189, 51, 46],
  ]) {
    r(x, y, w, 3, slates.sun[0]);
    r(x + 1, y + 3, w - 2, 4, slates.sun[2]);
    for (let i = 0; i < w - 7; i += 11) r(x + i + 4, y + 7, 4, 8, slates.sun[3]);
  }
  for (const x of [193, 220]) {
    stones(r, x, 26, 6, 24, slates.sun);
    r(x - 2, 48, 10, 3, slates.sun[0]);
    r(x, 18, 6, 9, slates.sun[1]);
  }
  r(196, 15, 27, 5, slates.sun[2]);
  r(197, 13, 25, 4, slates.sun[0]);
  r(200, 10, 19, 3, slates.sun[1]);
  r(203, 8, 13, 2, slates.sun[0]);
  r(205, 14, 9, 3, P.teal);
  r(208, 14, 3, 2, P.glass);
  cloud(r, 148 + Math.sin(t * 0.2) * 4, 75, 61, foam);
}

export function drawTowerOverlook(ctx, state, palette = P) {
  const stage = Math.min(3, Math.max(0, Math.floor((state.progress || 20) / 20) - 1));
  const time = state.reduced ? 0 : state.restTime || 0;
  const r = nativeBrush(ctx);
  skyline(r, stage, time, [58, 54, 49, 60][stage]);
  if (stage < 2) {
    if (stage === 0) risingCurrent(r, state.reduced ? 1.8 : time);
    else cloudGate(r, time);
    workshop(r, time, state.reduced);
  } else if (stage === 2) conservatory(r, time);
  else observatory(r, time);
  const approach = state.reduced ? 1 : Math.min(1, time / 0.9);
  drawTraveler(ctx, (stage === 2 ? 277 : 242) - (1 - approach) * 32, 185, {
    traveler: state.traveler,
    time,
    walking: approach < 1,
    playing: approach === 1,
    reduced: state.reduced,
  });
  drawTowerHearts(ctx, state, palette, { x: 18, y: 19, scale: 2 });
}

function drawBellEcho(r, age) {
  for (let wave = 0; wave < 2; wave++) {
    const t = age - wave * 0.38;
    if (t <= 0 || t >= 1.65) continue;
    const radius = 46 + t * 80;
    const color = 'rgba(255,230,149,' + ((1 - t / 1.65) * 0.65).toFixed(2) + ')';
    for (const side of [-1, 1]) {
      for (let angle = -0.5; angle < 0.5; angle += 0.019) {
        const x = 335 + side * radius * Math.cos(angle);
        const y = 145 + radius * Math.sin(angle) * 0.63;
        r(x, y, 1, 1, color);
      }
    }
  }
}

function drawSummitBell(r, swing) {
  // Each horizontal strip shifts by its distance from the suspension pin.
  // This keeps the swinging contour on the pixel grid.
  const metal = (x, y, w, h, color) => {
    for (let row = 0; row < h; row += 2) {
      const offset = Math.round(((y + row) * swing) / 2) * 2;
      r(335 + x + offset, 79 + y + row, w, Math.min(2, h - row), color);
    }
  };
  metal(-6, -9, 12, 4, P.dark);
  metal(-7, -6, 4, 11, P.gold);
  metal(3, -6, 4, 11, P.brick);
  metal(-5, 3, 10, 5, P.gold);
  const shoulders = [
    [7, 11, 5],
    [12, 17, 5],
    [17, 22, 6],
    [23, 25, 9],
    [32, 27, 12],
    [44, 29, 13],
    [57, 33, 10],
    [67, 37, 8],
    [75, 41, 5],
  ];
  for (const [y, half, h] of shoulders) {
    metal(-half, y, half * 2, h, P.dark);
    metal(2 - half, y, half * 2 - 4, h, P.brick);
    metal(3 - half, y, half * 2 - 12, h, '#f3b942');
    metal(6 - half, y, Math.round(half * 0.56), h, '#ffda70');
    metal(8 - half, y, 4, h, P.cream);
  }
  for (const [y, w] of [
    [19, 42],
    [29, 48],
    [61, 64],
    [77, 84],
  ]) {
    metal(-w / 2, y, w, 4, P.wood);
    metal(1 - w / 2, y, w - 3, 2, P.cream);
  }
  // Sunrise and waves cast in relief, the same emblem as the pavilion's lintel.
  metal(-9, 44, 18, 9, P.wood);
  metal(-6, 41, 12, 4, P.wood);
  metal(-6, 45, 12, 6, '#ffe491');
  metal(-4, 43, 8, 2, P.cream);
  for (const [x, y] of [
    [-16, 45],
    [-12, 39],
    [-2, 35],
    [9, 39],
    [13, 45],
  ])
    metal(x, y, 4, 3, P.wood);
  for (const x of [-21, -13, -5, 3, 11]) {
    metal(x, 54, 5, 2, P.wood);
    metal(x + 4, 52, 4, 2, P.wood);
  }
  metal(-42, 80, 84, 5, P.dark);
  metal(-39, 80, 77, 2, P.gold);
  metal(-4, 84, 8, 6, P.wood);
  metal(-6, 88, 12, 7, P.wood);
  metal(-4, 88, 8, 5, P.gold);
  metal(-3, 89, 3, 2, P.cream);
}

export function drawTowerSummit(ctx, state) {
  const t = state.reduced ? SUMMIT_BELL_SECONDS : Math.max(0, state.elapsed || 0);
  const age = Math.max(0, t - SUMMIT_BELL_SECONDS);
  const backdrop = nativeBrush(ctx),
    r = pixelBrush(ctx);
  skyline(backdrop, 4, t, 62);
  disc(backdrop, 54, 43, 17, P.gold);
  disc(backdrop, 54, 43, 14, P.cream);
  cloud(backdrop, 16, 52, 80, skies[4]);
  for (const [x, y, w] of [
    [-8, 72, 80],
    [47, 86, 66],
    [118, 69, 55],
    [193, 72, 70],
  ])
    cloud(backdrop, x, y, w, skies[4]);
  for (const x of [125, 205]) {
    stones(backdrop, x, 24, 11, 74, slates.sun);
    backdrop(x - 3, 91, 17, 6, P.shade);
    backdrop(x - 4, 90, 19, 3, P.edge);
    backdrop(x + 2, 35, 3, 46, P.water);
    backdrop(x + 2, 35, 1, 36, P.teal);
    backdrop(x - 3, 27, 17, 4, slates.sun[2]);
    backdrop(x - 2, 26, 15, 2, P.cream);
  }
  backdrop(123, 21, 96, 7, P.deep);
  backdrop(124, 21, 94, 3, P.brick);
  backdrop(126, 19, 90, 3, P.gold);
  drawRoof(ctx, 235, 26, 213, P);
  r(337, 15, 7, 12, P.wood);
  r(335, 14, 11, 6, P.gold);
  r(338, 10, 5, 5, P.cream);
  backdrop(134, 35, 70, 4, P.wood);
  backdrop(136, 35, 66, 2, P.gold);
  for (let i = 0; i < 5; i++) {
    backdrop(130 + i * 2, 28 + i * 2, 13 - i * 2, 2, P.wood);
    backdrop(198 + i * 2, 36 - i * 2, 6 + i * 2, 2, P.wood);
  }
  for (const x of [117, 223]) {
    backdrop(x, 20, 1, 13, P.wood);
    backdrop(x - 4, 30, 9, 12, '#b45449');
    backdrop(x - 4, 30, 9, 1, P.gold);
    backdrop(x - 2, 33, 5, 4, P.gold);
    backdrop(x - 1, 32, 3, 6, P.cream);
    backdrop(x - 4, 42, 3, 3, '#b45449');
    backdrop(x + 2, 42, 3, 3, '#b45449');
  }
  lookout(backdrop, slates.sun, 249);
  vine(backdrop, 3, 6, t, 58, 120);
  if (!state.reduced) drawBellEcho(r, age);
  const swing = state.reduced ? 0 : Math.sin(age * 5.2) * Math.exp(-age * 0.98) * 0.099;
  drawSummitBell(r, swing);
  // The traveler pulls back the timber ram. Its rounded brass cap meets the lip.
  const windup = Math.max(0, Math.min(1, (t - 1.06) / 0.38));
  const release = Math.max(0, Math.min(1, (t - 1.44) / (SUMMIT_BELL_SECONDS - 1.44)));
  const ramX = state.reduced
    ? 280
    : age > 0
      ? 278 + Math.cos(age * 5.7) * Math.exp(-age * 1.8) * 6
      : 278 - 8 * windup + 14 * release * release;
  for (const [pivot, end] of [
    [278, ramX - 11],
    [298, ramX + 8],
  ]) {
    pixelLine(r, pivot, 76, end, 156, '#765737');
    pixelLine(r, pivot + 1, 76, end + 1, 156, '#cda76b');
  }
  r(ramX - 17, 155, 33, 5, '#6d4932');
  r(ramX - 16, 155, 32, 1, '#d6a168');
  r(ramX - 13, 154, 3, 7, '#ac894b');
  r(ramX + 9, 154, 4, 7, '#e4b460');
  r(ramX + 14, 155, 2, 4, '#ffe49a');
  const approach = Math.min(1, t / 1.1);
  const actorX = 180 + approach * 87;
  const pulling = !state.reduced && t >= 1.1 && age < 0.35;
  pixelLine(r, ramX - 12, 160, pulling ? actorX + 8 : 269, pulling ? 172 : 180, '#876341');
  drawTraveler(ctx, actorX, 194, {
    traveler: state.traveler,
    time: t,
    direction: 1,
    walking: approach < 1,
    action: pulling ? 'brace' : age > 0.35 && age < 1.3 ? 'wave' : '',
    playing: age >= 1.3 || state.reduced,
    reduced: state.reduced,
  });
}
