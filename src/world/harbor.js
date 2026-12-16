import { drawParkedTrain, seaPixel } from './sea-rail-art.js';
import { pixelBrush, pixelLine, drawSky, drawCloud, drawTree, drawRoof } from './pixel-art.js';
import { P } from './palette.js';
import { drawHomeRewards } from './home-rewards.js';
import { drawTraveler } from './traveler.js';
import { harborPose, towerQuayView } from './harbor-journey.ts';

const { dark: ink, wood: timber, brick: copper, gold: sand, cream: light } = P;

function portWindow(r, x, y, w, h, lit) {
  r(x, y + 2, w, h - 2, P.dark);
  r(x + 2, y, w - 4, h, P.dark);
  r(x + 2, y + 3, w - 4, h - 4, lit ? P.gold : P.deep);
  if (lit) r(x + 2, y + 4, 2, h - 6, P.cream);
  r(x - 1, y + h, w + 2, 2, P.edge);
}

export function drawQuayTower(ctx, progress) {
  const r = pixelBrush(ctx);
  // Four ledges carry the cat and dragon. The five stories each light twenty windows.
  for (let tier = 0; tier < 5; tier++) {
    const width = 49 + tier * 10,
      x = 103 - Math.floor(width / 2),
      y = 14 + tier * 36;
    r(x, y, width, 37, P.dark);
    r(x + 2, y, width - 4, 35, P.stone);
    r(x + 4, y, 4, 34, P.edge);
    r(x + width - 9, y, 6, 35, P.shade);
    r(x - 5, y + 29, width + 10, 5, P.shade);
    r(x - 6, y + 28, width + 12, 2, P.edge);
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 10; col++) {
        const wx = x + 9 + (col * (width - 19)) / 10,
          wy = y + 11 + row * 8;
        const lit = progress > (4 - tier) * 20 + (1 - row) * 10 + col;
        r(wx, wy, 2, 5, lit ? P.gold : P.deep);
        if (lit) r(wx, wy, 1, 4, P.cream);
      }
    drawRoof(ctx, x - 4, y - 8, width + 8, P);
  }
  r(84, 169, 38, 27, P.dark);
  r(88, 166, 30, 30, P.dark);
  r(90, 168, 26, 28, '#315952');
  r(92, 170, 22, 2, P.grass);
  r(102, 170, 2, 26, P.deep);
  r(96, 183, 3, 3, P.gold);
  r(107, 183, 3, 3, P.gold);
  r(79, 192, 48, 4, P.edge);
  r(76, 197, 54, 3, P.stone);
  // A single old vine winds around the stone and disappears behind every other ledge.
  for (let y = 16; y < 186; y += 2) {
    const turn = (y - 18) / 20;
    const x = 99 + Math.sin(turn) * (22 + y * 0.085);
    if (Math.cos(turn) < -0.5) continue;
    r(x - 4, y, 9, 4, P.deep);
    r(x - 3, y, 6, 3, P.grass);
    if (y % 14 === 2) {
      r(x - 7, y - 3, 6, 4, P.grass);
      r(x - 8, y - 4, 4, 2, P.leaf);
    }
  }
}

function pier(r, left, right, y) {
  r(left, y, right - left, 4, P.wood);
  r(left, y, right - left, 2, P.gold);
  r(left, y + 4, right - left, 4, P.deep);
  for (let x = left + 5; x < right - 2; x += 19) {
    r(x, y + 5, 4, 17, P.deep);
    r(x + 1, y + 6, 2, 13, P.wood);
    r(x - 2, y + 22, 9, 1, P.water);
  }
}

function drawStation(ctx, time) {
  const r = pixelBrush(ctx);
  // A canal lock feeds the sea beside the station. Its piers and wheel meet the water.
  for (const [x, y, w, h] of [
    [288, 154, 192, 45],
    [310, 121, 119, 38],
    [343, 102, 62, 20],
  ]) {
    r(x, y, w, h, P.shade);
    r(x, y, w, 4, P.edge);
    r(x + 3, y + 4, w - 8, 4, P.stone);
    for (let left = x + 6; left < x + w - 16; left += 24)
      portWindow(r, left, y + 12, 13, Math.max(8, h - 12), false);
  }
  for (const [x, y] of [
    [312, 94],
    [346, 83],
    [403, 101],
  ]) {
    r(x, y + 9, 26, 17, P.brick);
    r(x + 2, y + 11, 21, 15, P.wood);
    drawRoof(ctx, x - 2, y, 30, P);
    r(x + 7, y + 16, 4, 5, P.gold);
    r(x + 16, y + 16, 4, 5, P.gold);
  }
  r(351, 53, 24, 40, P.stone);
  r(351, 53, 3, 40, P.edge);
  r(355, 61, 15, 12, P.deep);
  r(357, 62, 11, 9, P.cream);
  r(362, 63, 1, 4, P.wood);
  r(362, 66, 4, 1, P.wood);
  drawRoof(ctx, 347, 44, 32, P);
  const x = 309;
  r(x, 140, 11, 58, P.water);
  r(x + 1, 140, 2, 57, P.teal);
  for (let k = 0; k < 6; k++) {
    const y = 144 + ((Math.floor(time * 19) + k * 11) % 49);
    r(x + 2 + (k % 3) * 2, y, 2, 4, P.glass);
  }
  r(x - 4, 195, 20, 3, P.teal);
  r(326, 158, 78, 38, P.brick);
  r(328, 160, 74, 35, P.wood);
  drawRoof(ctx, 320, 149, 91, P);
  for (const wx of [334, 358, 383]) portWindow(r, wx, 169, 13, 25, true);
  // Timber shipyard crane in profile, with a pulley and a suspended hook.
  r(444, 70, 7, 125, P.deep);
  r(444, 72, 3, 121, P.wood);
  pixelLine(r, 411, 70, 469, 57, P.dark, 5);
  pixelLine(r, 411, 70, 469, 57, P.gold, 2);
  pixelLine(r, 446, 98, 469, 60, P.wood, 3);
  r(415, 73, 2, 38, P.wood);
  r(412, 109, 7, 3, P.gold);
  r(411, 106, 2, 5, P.gold);
  // The upper platform carries the same locomotive that departs on the sea route.
  r(328, 149, 152, 3, P.dark);
  r(328, 149, 152, 1, P.gold);
  drawParkedTrain(ctx, 341, 115);
  for (let i = 0; i < 4; i++) {
    const age = (time * 0.42 + i * 0.25) % 1;
    const px = 433 - age * 19,
      py = 115 - age * 22;
    r(px - 4 * age, py, 4 + age * 7, 3, age > 0.64 ? P.cloud : P.mist);
    r(px - 2 * age, py - 2, 2 + age * 5, 2, age > 0.64 ? P.cloud : P.mist);
  }
  pier(r, 289, 480, 199);
}

function sea(ctx, t) {
  const r = pixelBrush(ctx);
  r(0, 151, 480, 169, '#3a737f');
  r(0, 151, 480, 2, P.mist);
  r(0, 207, 480, 113, '#326577');
  r(0, 272, 480, 48, '#2c586e');
  for (let i = 0; i < 79; i++) {
    const y = 156 + ((i * 47) % 163);
    const x = ((i * 109 + i * i * 7 + Math.floor(t * (2 + (i % 4)))) % 523) - 38;
    const w = 5 + ((i * 13) % 27);
    r(x, y, w, 1, i % 3 ? P.water : '#488595');
    if (i % 5 === 0) {
      r(x + 3, y - 2, w * 0.46, 2, P.water);
      r(x + 3, y - 2, w * 0.25, 1, P.teal);
    }
  }
  // Broken, tapering reflections underneath the lit windows and the moon.
  for (const [center, length] of [
    [22, 7],
    [102, 9],
    [337, 5],
    [368, 7],
    [408, 15],
  ]) {
    for (let i = 0; i < length; i++) {
      const y = 224 + i * 5 + Math.round(Math.sin(center + i * 2) * 2);
      const x = center + Math.round(Math.sin(t * 1.6 + i * 2 + center) * 6);
      const w = 5 + ((i * 13 + center) % 17);
      r(x - w / 2, y, w, 2, i % 3 ? P.water : P.teal);
      if (i < 5 || (center === 408 && i % 4 === 0)) r(x - 3, y, 6, 1, i % 2 ? P.cream : P.gold);
    }
  }
}

function drawFerry(ctx, { ferry, sailing, direction }, time) {
  const pixel = seaPixel(ctx, ferry.x, ferry.y);
  const r = (x, y, w, h, color) => pixel(direction < 0 ? -x - w : x, y, w, h, color);
  if (sailing) {
    for (let i = 0; i < 4; i++) {
      const age = (Math.floor(time * 11) + i * 3) % 12;
      r(-22 - age, 12 + i * 2, 7 + (age % 5), 1, i % 2 === 0 ? '#cbe2d9' : '#83a7ae');
    }
  }
  r(-24, 10, 48, 2, '#6095a1');
  r(-19, 11, 39, 1, '#305b70');
  r(-21, 3, 47, 3, ink);
  r(-19, 6, 42, 3, timber);
  r(-14, 9, 32, 2, ink);
  r(21, 1, 6, 3, ink);
  r(20, 0, 8, 1, light);
  r(-20, 3, 43, 2, copper);
  r(-19, 3, 42, 1, '#e9a274');
  r(-15, 6, 33, 1, '#93605b');

  r(-21, 1, 44, 2, sand);
  r(-19, 1, 41, 1, light);
  r(-19, -3, 2, 4, timber);
  r(16, -3, 2, 4, timber);
  r(7, -2, 12, 2, '#54898a');
  r(8, -2, 6, 1, '#8eada3');
  r(-8, -26, 1, 27, timber);
  r(-7, -25, 1, 26, '#a87864');

  const wind = Math.floor(time * 5) % 3;
  r(-15 - wind, -26, 7 + wind, 2, copper);
  r(-14 - wind, -24, 6 + wind, 1, '#e2a37b');
  for (let row = 0; row < 17; row++) {
    const width = 2 + Math.floor(row * 0.68);
    r(-9 - width, -22 + row, width, 1, row < 13 ? '#ffe5b5' : '#d6a784');
    if (row > 4 && row < 13) r(-10 - Math.floor(width / 2), -22 + row, 1, 1, '#edc99e');
  }
  r(-16, -5, 10, 1, '#af806d');
  // A loose-footed ochre jib balances the cream mainsail across the mast.
  for (let row = 0; row < 17; row++) {
    const width = 1 + Math.floor(row * 0.94);
    r(-6, -23 + row, width, 1, row < 14 ? '#edbd78' : '#c48b5d');
    if (row > 5 && row < 12) r(-5, -23 + row, 2, 1, '#bf7050');
  }
  pixelLine(r, -7, -25, 18, 0, '#b89975');
  pixelLine(r, -7, -6, 9, -8, '#875e51');
  r(-10, 7, 18, 1, '#c18a65');
  for (const x of [-14, -4, 6, 16]) r(x, 4, 1, 1, '#ffe4ad');
  r(22, 1, 2, 2, '#f7dd9f');
}

function gangway(r, x, direction) {
  for (let i = 0; i < 10; i++) {
    const left = x + direction * i * 2;
    const top = 198 + i * 2;
    r(left - 5, top + 1, 10, 3, '#674d40');
    r(left - 5, top, 10, 1, i % 2 ? '#c59060' : '#e5b47a');
  }
}

export function drawHarbor(ctx, state, palette = P) {
  const time = state.reduced ? 0 : state.time || 0;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (state.hasRail === false) {
    ctx.scale(towerQuayView.zoom, towerQuayView.zoom);
    ctx.translate(0, -towerQuayView.top);
  }
  drawSky(ctx, { time, reduced: state.reduced, height: 320 }, P);
  drawCloud(ctx, 178 + Math.sin(time * 0.09) * 5, 57, 79, P);
  drawCloud(ctx, 391, 79, 72, P);
  sea(ctx, time);
  const r = pixelBrush(ctx);
  for (const [x, y, w, h] of [
    [0, 166, 56, 35],
    [35, 177, 49, 26],
    [4, 183, 38, 17],
  ]) {
    r(x, y, w, h, P.shade);
    r(x, y, w, 2, P.edge);
    drawRoof(ctx, x, y - 9, w, P);
    for (let xx = x + 7; xx < x + w - 4; xx += 13) r(xx, y + 10, 5, 7, P.gold);
  }
  drawTree(ctx, 53, 166, P);
  drawQuayTower(ctx, state.progress || 0);
  pier(r, 0, 189, 199);
  if (state.hasRail !== false) drawStation(ctx, time);
  gangway(r, 184, 1);
  if (state.hasRail !== false) gangway(r, 297, -1);
  drawHomeRewards(ctx, state, palette, 'gardens');
  const travel = state.harbor ?? harborPose();
  drawFerry(ctx, travel, time);
  if (state.hasRail !== false) {
    drawTraveler(ctx, 367, 191, {
      traveler: state.traveler === 'engineer' ? 'musician' : 'engineer',
      direction: -1,
      time,
      playing: state.traveler === 'engineer',
      reduced: state.reduced,
    });
  }
  drawHomeRewards(ctx, state, palette);
  drawTraveler(ctx, travel.actor.x, travel.actor.y, {
    traveler: state.traveler,
    time,
    direction: travel.direction,
    walking: travel.walking,
    action: travel.sailing ? 'brace' : '',
    playing: !travel.walking && !travel.sailing && state.traveler !== 'engineer',
    reduced: state.reduced,
  });
  ctx.restore();
}
