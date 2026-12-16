import { pixelBrush, pixelLine } from './pixel-art.js';
import { P } from './palette.js';
import { drawCabTraveler } from './traveler.js';

const navy = '#1b344b';
const tar = '#293548';
const timber = '#694a49';
const copper = '#b75b48';
const amber = '#e18a59';
const gold = '#edb877';
const cream = '#ffe6b6';
const stone = '#c39275';
const softStone = '#e7bc91';

const coastColors = [
  {
    sky: '#73bddb',
    high: '#5099c7',
    cloud: '#e5edf0',
    shade: '#bad4e2',
    isle: '#508ba3',
    land: '#376f74',
    sea: '#3e9cb1',
    deep: '#297890',
    wake: '#a5dada',
  },
  {
    sky: '#83d0d5',
    high: '#64aeca',
    cloud: '#f1efd7',
    shade: '#b9dfda',
    isle: '#609d94',
    land: '#408b7d',
    sea: '#50b6ae',
    deep: '#2b8790',
    wake: '#bde7d5',
  },
  {
    sky: '#e3ad98',
    high: '#bd91a0',
    cloud: '#f7d6a4',
    shade: '#d4a6a3',
    isle: '#896c8b',
    land: '#625e7d',
    sea: '#777b9c',
    deep: '#515d83',
    wake: '#dac0bd',
  },
  {
    sky: '#66829f',
    high: '#495d82',
    cloud: '#a4afc3',
    shade: '#7a8da9',
    isle: '#506985',
    land: '#365470',
    sea: '#467d9d',
    deep: '#2c5275',
    wake: '#a4bfce',
  },
  {
    sky: '#8a94b4',
    high: '#56678f',
    cloud: '#d1c5c8',
    shade: '#a69ab6',
    isle: '#5a7398',
    land: '#405479',
    sea: '#547a99',
    deep: '#344f77',
    wake: '#b9b8d2',
  },
];

export function seaPixel(ctx, originX = 0, originY = 0) {
  const pixel = pixelBrush(ctx);
  const x = Math.round(originX / 2) * 2;
  const y = Math.round(originY / 2) * 2;
  return (left, top, width, height, color) =>
    pixel(
      x + Math.round(left) * 2,
      y + Math.round(top) * 2,
      Math.round(width) * 2,
      Math.round(height) * 2,
      color,
    );
}

function cloud(r, x, y, w, colors) {
  r(x + 2, y + 6, w - 4, 3, colors.shade);
  r(x + 8, y + 4, w - 18, 3, colors.cloud);
  r(x + 14, y + 2, 12, 5, colors.cloud);
  r(x + 17, y - 1, 7, 4, colors.cloud);
  r(x + 25, y + 3, 12, 3, colors.cloud);
  r(x + w - 21, y + 2, 9, 4, colors.cloud);
  r(x + w - 18, y, 4, 3, colors.cloud);
}

function island(r, x, y, w, colors) {
  r(x, y - 3, w, 4, colors.isle);
  r(x + 4, y - 7, w - 9, 5, colors.isle);
  r(x + 11, y - 11, w - 23, 5, colors.isle);
  r(x + 20, y - 15, 12, 6, colors.isle);
  r(x + 15, y - 5, w - 29, 5, colors.land);
  r(x + 3, y + 2, w - 7, 1, colors.wake);
}

function house(r, x, y, w, h, roof = copper) {
  r(x + 2, y + 1, w - 4, h, stone);
  r(x + 3, y + 2, w - 8, h - 2, softStone);
  r(x, y, w, 3, roof);
  r(x + 2, y - 2, w - 5, 2, roof);
  r(x + 4, y - 2, w - 9, 1, amber);
  for (let i = 5; i < w - 6; i += 8) {
    r(x + i, y + 6, 3, 4, timber);
    r(x + i, y + 6, 1, 2, gold);
  }
}

function quay(r, x, y, w, colors) {
  r(x, y, w, 3, gold);
  r(x, y + 3, w, 3, timber);
  for (let i = 3; i < w - 3; i += 12) {
    r(x + i, y + 6, 2, 9, colors.land);
    r(x + i + 2, y + 12, 6, 1, colors.isle);
  }
}

function shipyard(r, x, y, colors, time) {
  for (const [left, top, width] of [
    [0, 0, 132],
    [1, -15, 111],
    [12, -29, 80],
  ]) {
    r(x + left, y + top - 9, width, 17, stone);
    r(x + left, y + top - 10, width, 3, softStone);
    for (let i = 3; i < width - 12; i += 15) {
      const height = 6 + ((Math.floor(i / 15) + left) % 3) * 2;
      const roof = (i + left) % 2 ? copper : '#9b5356';
      house(r, x + left + i, y + top - 9 - height, 14, height, roof);
      r(x + left + i + 2, y + top, 8, 8, '#997975');
      r(x + left + i + 3, y + top - 2, 6, 3, '#997975');
      r(x + left + i + 3, y + top + 1, 4, 6, colors.land);
    }
  }
  r(x + 37, y - 39, 13, 29, colors.sea);
  r(x + 30, y - 12, 20, 15, colors.sea);
  r(x + 36, y - 38, 2, 31, colors.wake);
  for (let i = 0; i < 8; i++) {
    const drop = Math.floor(time * 14 + i * 7) % 34;
    r(x + 38 + ((i * 5) % 9), y - 36 + drop, 1, 3, colors.wake);
  }
  r(x + 29, y, 21, 3, colors.cloud);
  r(x + 30, y + 3, 18, 1, colors.wake);
  r(x + 36, y + 5, 9, 1, colors.wake);
  quay(r, x + 50, y + 3, 85, colors);
  // A half-built hull and a long, square-jointed yard crane read against the sky.
  for (let i = 0; i < 6; i++) {
    r(x + 61 + 7 * i, y - 10 - Math.abs(i - 2), 2, 10, timber);
    r(x + 59 + 7 * i, y - 12 - Math.abs(i - 2), 4, 2, timber);
  }
  r(x + 59, y - 3, 41, 3, timber);
  r(x + 64, y, 34, 2, copper);
  r(x + 113, y - 39, 4, 40, timber);
  r(x + 115, y - 40, 2, 39, gold);
  for (let i = 0; i < 6; i++) r(x + 115 - i * 5, y - 40 + i, 6, 3, timber);
  r(x + 94, y - 35, 1, 16, tar);
  r(x + 90, y - 20, 9, 4, stone);
}

function reef(r, x, y, colors) {
  const bands = [
    [0, -8, 8, 9],
    [1, -17, 7, 10],
    [3, -25, 7, 9],
    [6, -32, 7, 8],
    [10, -38, 8, 8],
    [15, -43, 10, 8],
    [22, -46, 14, 7],
  ];
  for (let i = 3; i >= 0; i--) {
    const left = x + i * 17;
    const top = y - i * 2;
    const lit = i < 2 ? cream : '#dfc8a8';
    // The back half is shaded, with the nearest ivory rib wrapping over the platform.
    for (const [dx, dy, w, h] of bands) {
      r(left + 56 - dx - w, top + dy + 3, w, h, '#a88d80');
      r(left + 56 - dx - w, top + dy + 3, 3, h - 1, '#d4b59b');
    }
    for (const [dx, dy, w, h] of bands) {
      r(left + dx, top + dy, w, h, '#bca58c');
      r(left + dx, top + dy, w - 3, h - 1, lit);
    }
    r(left + 3, top - 13, 2, 2, '#b39785');
  }
  quay(r, x - 5, y - 2, 103, colors);
  house(r, x + 24, y - 18, 41, 16);
  r(x + 35, y - 11, 8, 9, timber);
  r(x + 37, y - 10, 5, 5, gold);
  for (const offset of [10, 76]) {
    r(x + offset, y - 9, 9, 7, copper);
    r(x + offset + 1, y - 9, 7, 1, gold);
    r(x + offset + 2, y - 6, 5, 1, timber);
  }
  r(x + 8, y - 22, 2, 19, timber);
  r(x + 9, y - 22, 13, 3, copper);
  r(x + 9, y - 20, 9, 1, amber);
  r(x + 73, y - 14, 16, 3, '#cf7956');
  r(x + 75, y - 11, 12, 1, gold);
}

function salvage(r, x, y, colors) {
  quay(r, x, y, 118, colors);
  for (const [dx, h, w] of [
    [4, 16, 23],
    [25, 24, 30],
    [57, 18, 26],
    [83, 23, 26],
  ]) {
    house(r, x + dx, y - h, w, h, '#855764');
  }
  for (const [dx, h] of [
    [11, 44],
    [53, 35],
    [81, 42],
    [111, 31],
  ]) {
    r(x + dx, y - h, 2, h - 3, colors.land);
    r(x + dx - 5, y - h + 6, 12, 2, colors.land);
    r(x + dx + 2, y - h, 8, 3, copper);
  }
  r(x + 20, y + 7, 33, 2, timber);
  r(x + 24, y + 9, 25, 3, navy);
  r(x + 33, y - 2, 1, 9, timber);
}

function stormShelter(r, x, y, colors) {
  quay(r, x - 6, y, 113, colors);
  r(x + 5, y - 25, 65, 25, '#756b7e');
  r(x + 8, y - 25, 61, 2, '#b29490');
  for (const [left, top, width] of [
    [0, -26, 74],
    [4, -29, 67],
    [10, -31, 55],
  ]) {
    r(x + left, y + top, width, 3, navy);
    r(x + left + 2, y + top, width - 5, 1, '#8f859b');
  }
  for (const left of [14, 34, 54]) {
    r(x + left, y - 19, 11, 14, '#4a485e');
    r(x + left + 2, y - 17, 7, 11, '#a17269');
    r(x + left + 3, y - 16, 5, 7, gold);
    r(x + left + 4, y - 16, 2, 5, cream);
  }
  r(x + 85, y - 35, 4, 37, navy);
  r(x + 85, y - 36, 19, 3, '#8a727e');
  r(x + 96, y - 33, 2, 8, timber);
  r(x + 94, y - 26, 6, 5, amber);
  r(x + 96, y - 26, 2, 3, cream);
}

function lanternPort(r, x, y, colors) {
  quay(r, x, y, 126, colors);
  for (let i = 0; i < 4; i++) {
    const left = x + 4 + i * 30;
    house(r, left, y - 20 - (i % 2) * 9, 28, 20 + (i % 2) * 9, '#6f5f83');
    r(left + 7, y - 10, 4, 7, timber);
    r(left + 13, y - 10, 5, 5, gold);
    r(left + 15, y - 10, 1, 3, cream);
  }
  r(x + 52, y - 48, 17, 19, stone);
  r(x + 49, y - 50, 23, 3, copper);
  r(x + 56, y - 52, 9, 2, amber);
  r(x + 58, y - 45, 5, 5, cream);
}

export function drawSeaLandscape(ctx, district, camera, time, landmarkX = null) {
  const r = seaPixel(ctx);
  const colors = coastColors[district];
  r(0, 0, 240, 120, colors.sky);
  r(0, 0, 240, 28, colors.high);
  if (district !== 3) {
    r(195, 36, 11, 9, district < 2 ? cream : gold);
    r(197, 34, 6, 13, district < 2 ? cream : gold);
  }
  const skyline = Math.floor(camera * 0.045) % 116;
  for (let i = -1; i < 3; i++) cloud(r, i * 116 + 22 - skyline, 42 + (i % 2) * 9, 60, colors);
  r(0, 64, 240, 56, colors.sea);
  for (let i = -1; i < 4; i++)
    island(r, i * 77 + 14 - (Math.floor(camera * 0.06) % 77), 64, 55, colors);
  r(0, 93, 240, 27, colors.deep);
  // Two quiet layers of longer bands make the ocean feel continuous across the missing track.
  const waves = Math.floor(camera * 0.16 + time * 2);
  for (let i = 0; i < 27; i++) {
    const x = ((((i * 43 + i * i * 3 - waves) % 252) + 252) % 252) - 6;
    const y = 69 + ((i * 13) % 50);
    r(x, y, 4 + ((i * 7) % 15), 1, i % 4 ? colors.sea : colors.wake);
    if (i % 5 === 0) r(x + 3, y + 1, 8, 1, colors.sea);
  }
  const drift = Math.floor(camera * 0.12);
  const near = landmarkX ?? 165 - (drift % 240);
  if (district === 0) shipyard(r, landmarkX ?? 133 - (drift % 360), 74, colors, time);
  if (district === 1) reef(r, near, 78, colors);
  if (district === 2) salvage(r, near, 77, colors);
  if (district === 3) {
    const wall = 120 - (drift % 35);
    for (const [x, y, w, h] of [
      [0, 77, 128, 9],
      [20, 72, 112, 7],
      [42, 66, 96, 7],
      [57, 59, 81, 8],
      [71, 54, 71, 7],
      [86, 51, 44, 5],
    ]) {
      r(wall + x, y, w, h, colors.deep);
      r(wall + x, y, Math.floor(w * 0.7), 2, colors.sea);
      r(wall + x + 5, y - 1, 7, 1, colors.wake);
    }
    for (const x of [46 - (drift % 74), 122 - (drift % 74), 200 - (drift % 74)]) {
      r(x, 77, 2, 14, navy);
      r(x - 2, 78, 6, 3, copper);
      r(x - 1, 76, 4, 2, cream);
      r(x - 5, 90, 11, 2, colors.wake);
    }
    for (let i = 0; i < 18; i++) {
      const x = (i * 47 + Math.floor(time * 23)) % 246;
      const y = (i * 23 + Math.floor(time * 33)) % 94;
      r(x, y, 1, 3, colors.shade);
    }
    if (landmarkX !== null) stormShelter(r, near, 88, colors);
  }
  if (district === 4) lanternPort(r, near, 74, colors);
}

// Side elevation. The flared pilot, high funnel and paired driving wheels give
// the engine its silhouette even when only a sliver of rail shows above water.
const engineInk = P.dark,
  runningGear = P.deep,
  brass = P.gold,
  brassLight = P.cream,
  copperShade = P.wood;
const enamel = '#356854',
  brightEnamel = '#579879',
  red = '#a34e49';
function paintCarBody(r, district) {
  // Amber saloon with a continuous belt of windows and a shallow clerestory.
  r(1, 24, 80, 30, engineInk);
  r(3, 25, 76, 26, '#c89558');
  r(4, 26, 74, 3, brass);
  r(2, 22, 79, 4, engineInk);
  r(5, 20, 73, 3, P.grass);
  r(11, 17, 60, 4, engineInk);
  r(14, 17, 54, 1, P.teal);
  for (let x = 8; x < 69; x += 11) {
    r(x, 29, 9, 13, P.wood);
    r(x + 1, 30, 7, 10, '#486479');
    r(x + 1, 30, 3, 9, P.glass);
  }
  r(4, 44, 74, 2, brassLight);
  r(3, 48, 75, 5, red);
  r(5, 53, 72, 5, engineInk);
  r(77, 51, 17, 4, runningGear);
  if (district === 1 || district === 3) {
    r(16, 14, 41, 3, P.wood);
    for (const x of [19, 49]) r(x, 12, 3, 5, brass);
  }
  if (district === 2 || district === 4) {
    r(12, 13, 44, 4, enamel);
    r(17, 11, 34, 2, brass);
  }
  // Green cab and the heavy red running board.
  r(90, 16, 36, 37, engineInk);
  r(92, 18, 31, 34, enamel);
  r(95, 21, 22, 15, engineInk);
  r(96, 22, 20, 12, '#829a9b');
  r(96, 22, 4, 12, P.glass);
  r(116, 20, 3, 17, brass);
  r(88, 15, 39, 4, engineInk);
  r(90, 13, 34, 3, red);
  r(92, 13, 30, 1, P.red);
  r(95, 38, 25, 3, brass);
  r(96, 43, 20, 3, brightEnamel);
  // Long round-topped boiler in broad flat bands, brass hoops, domed valve.
  r(122, 22, 78, 27, engineInk);
  r(125, 20, 69, 32, engineInk);
  r(124, 24, 72, 23, enamel);
  r(126, 22, 66, 5, brightEnamel);
  r(126, 44, 68, 4, '#264e49');
  for (const x of [130, 157, 184]) {
    r(x, 22, 3, 26, brass);
    r(x, 22, 3, 3, brassLight);
  }
  r(143, 15, 11, 7, P.wood);
  r(145, 11, 7, 5, brass);
  r(146, 11, 4, 2, brassLight);
  // Flared spark arrestor centered over the front axle.
  r(176, 1, 16, 3, engineInk);
  r(174, 4, 20, 4, engineInk);
  r(176, 8, 16, 4, P.wood);
  r(179, 12, 10, 9, engineInk);
  r(181, 12, 3, 9, P.stone);
  r(177, 20, 14, 3, brass);
  r(128, 36, 59, 2, brass);
  r(124, 39, 5, 2, P.gold);
  r(194, 21, 12, 3, engineInk);
  r(196, 24, 14, 23, engineInk);
  r(194, 47, 12, 4, engineInk);
  r(195, 24, 3, 23, brass);
  r(201, 26, 6, 18, P.shade);
  r(204, 30, 4, 10, P.stone);
  r(198, 16, 11, 7, engineInk);
  r(202, 17, 6, 5, brassLight);
  r(93, 50, 116, 7, red);
  r(94, 50, 114, 2, P.red);
  // Upturned wave-cutting pilot, with three slotted ribs.
  for (let row = 0; row < 14; row++) {
    const length = 13 + row;
    r(200, 53 + row, length, 1, engineInk);
    if (row < 12) r(202, 53 + row, length - 3, 1, red);
  }
  for (const dx of [0, 6, 12]) pixelLine(r, 200 + dx, 55, 206 + dx, 65, P.gold);
  r(178, 53, 19, 6, engineInk);
  r(181, 54, 14, 3, P.stone);
}
// Cache only the static hull. Each district's livery uses one small native sprite.
const trainBodies = new WeakMap();
function drawCarBody(ctx, left, top, district) {
  const doc = ctx.canvas?.ownerDocument;
  if (!doc) {
    const pixel = pixelBrush(ctx);
    paintCarBody((x, y, w, h, color) => pixel(left + x, top + y, w, h, color), district);
    return;
  }
  if (!trainBodies.has(doc)) trainBodies.set(doc, []);
  const bodies = trainBodies.get(doc);
  if (!bodies[district]) {
    const body = doc.createElement('canvas');
    body.width = 230;
    body.height = 76;
    paintCarBody(pixelBrush(body.getContext('2d')), district);
    bodies[district] = body;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bodies[district], left, top);
}

function trainWheel(r, x, radius, turn, driver) {
  const y = 68 - radius;
  for (let row = -radius; row <= radius; row++) {
    const half = Math.floor(Math.sqrt(radius * radius - row * row));
    r(x - half, y + row, half * 2 + 1, 1, row === radius ? '#9b9d92' : engineInk);
  }
  for (let row = 1 - radius; row < radius; row++) {
    const half = Math.floor(Math.sqrt((radius - 1) ** 2 - row * row));
    r(x - half, y + row, half * 2 + 1, 1, row < -radius / 2 ? '#c1ab8b' : '#687577');
  }
  for (let row = 2 - radius; row < radius - 1; row++) {
    const half = Math.floor(Math.sqrt((radius - 2) ** 2 - row * row));
    r(x - half, y + row, half * 2 + 1, 1, driver ? '#744a49' : '#384957');
  }
  for (let i = 0; i < (driver ? 6 : 4); i++) {
    const angle = turn + (i * Math.PI) / (driver ? 3 : 2);
    pixelLine(
      r,
      x,
      y,
      x + Math.cos(angle) * (radius - 2),
      y + Math.sin(angle) * (radius - 2),
      driver ? '#d38c63' : '#8d9490',
    );
  }
  r(x - 2, y - 2, 4, 4, copperShade);
  r(x - 1, y - 1, 2, 2, brassLight);
}

// Quantize the parked engine to the harbor grid, keeping even the thin brass trim visible.
export function drawParkedTrain(ctx, x, y) {
  const pixel = pixelBrush(ctx);
  const r = (left, top, w, h, color) =>
    pixel(x + left / 2, y + top / 2, Math.max(1, w / 2), Math.max(1, h / 2), color);
  for (const axle of [15, 26, 64, 75, 112, 193, 207]) trainWheel(r, axle, 6, 0, false);
  paintCarBody(r, 0);
  for (const axle of [135, 164]) trainWheel(r, axle, 12, 0, true);
  r(135, 56, 30, 3, brass);
}

export function drawSeaTrain(ctx, x, y, district, wheelPhase, traveler = 'musician', action = '') {
  const left = Math.round(x) - 133,
    top = Math.round(y) - 70;
  const px = pixelBrush(ctx),
    r = (dx, dy, w, h, c) => px(left + dx, top + dy, w, h, c);
  const angle = (wheelPhase * Math.PI) / 4;
  for (const [axle, radius] of [
    [15, 5],
    [26, 5],
    [64, 5],
    [75, 5],
    [112, 7],
    [193, 6],
    [207, 6],
  ]) {
    trainWheel(r, axle, radius, (angle * 10) / radius, false);
  }
  drawCarBody(ctx, left, top, district);
  for (const axle of [135, 164]) trainWheel(r, axle, 12, (angle * 10) / 12, true);
  for (const axle of [15, 64]) r(axle - 1, 59, 15, 3, runningGear);
  const dx = Math.round(Math.cos(angle) * 5),
    dy = Math.round(Math.sin(angle) * 5);
  r(135 + dx, 56 + dy, 30, 3, engineInk);
  r(136 + dx, 56 + dy, 29, 1, brassLight);
  pixelLine(r, 164 + dx, 56 + dy, 183 + dx, 55, P.edge, 2);
  if (traveler) {
    drawCabTraveler(ctx, left + 107, top + 36, traveler, action);
    r(94, 36, 24, 3, enamel);
    r(94, 36, 24, 1, brass);
  }
}
