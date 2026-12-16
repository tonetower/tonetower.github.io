import { pixelBrush, drawRoof, drawSky } from './pixel-art.js';
import { drawTraveler } from './traveler.js';
import { P } from './palette.js';

const districts = [
  { wall: '#344852', light: P.teal, sky: '#87aaa6' },
  { wall: '#334b5b', light: P.glass, sky: '#86bbbf' },
  { wall: '#414956', light: P.gold, sky: '#a6babb' },
  { wall: '#374c49', light: P.leaf, sky: '#93b5a4' },
  { wall: '#383e59', light: P.gold, sky: P.sky },
];

function windowArch(r, x, y, w, h, sky) {
  r(x + 4, y, w - 8, h, P.dark);
  r(x, y + 5, w, h - 5, P.dark);
  r(x + 5, y + 3, w - 10, h - 6, sky);
  r(x + 3, y + 8, w - 6, h - 11, sky);
  r(x + w / 2 - 1, y + 3, 2, h - 5, P.shade);
  r(x + 3, y + h * 0.63, w - 6, 2, P.shade);
  r(x - 3, y + h, w + 6, 3, P.edge);
  r(x - 1, y + h + 3, w + 2, 3, P.shade);
}
export function drawStoneRoom(ctx, level, { time = 0, reduced = false } = {}) {
  const r = pixelBrush(ctx),
    zone = districts[level];
  r(0, 0, 480, 240, zone.wall);
  for (let row = 0; row < 8; row++) {
    const y = 18 + row * 27;
    r(0, y, 480, 1, P.deep);
    for (let x = row % 2 ? 7 : 39; x < 480; x += 73) r(x, y + 1, 1, 25, P.deep);
  }
  for (const x of [38, 222, 406]) {
    windowArch(r, x, 34, 35, 48, zone.sky);
    if (level === 4) {
      r(x + 8, 43, 3, 3, P.cream);
      r(x + 25, 59, 2, 2, P.gold);
    }
  }
  for (const x of [15, 454]) {
    r(x, 5, 12, 217, P.deep);
    r(x + 2, 5, 8, 217, P.stone);
    r(x + 2, 5, 2, 217, P.edge);
    for (const y of [15, 85, 155, 216]) {
      r(x - 3, y, 18, 4, P.shade);
      r(x - 3, y, 18, 1, P.edge);
    }
  }
  // District details sit at the side of the room outside the active door faces.
  for (const x of [48, 426]) {
    if (level === 0 || level === 3)
      for (let y = 10; y < 145; y += 5) {
        const bend = Math.round(Math.sin(y / 15) * 5);
        r(x + bend, y, 3, 6, P.grass);
        if (y % 20 === 10) r(x + bend - 4, y, 5, 2, P.leaf);
      }
    if (level === 1) {
      r(x, 105, 4, 109, P.water);
      for (let i = 0; i < 5; i++)
        r(x + 1, 108 + (((reduced ? 0 : time * 14) + i * 21) % 100), 1, 5, P.teal);
    }
    r(x - 3, 136, 9, 2, P.dark);
    r(x, 130, 3, 6, zone.light);
    r(x - 1, 132, 5, 3, P.gold);
  }
  r(0, 220, 480, 20, P.deep);
  r(0, 221, 480, 4, P.stone);
  r(0, 222, 480, 1, P.edge);
  for (let x = 8; x < 480; x += 41) {
    r(x, 226, 2, 11, P.shade);
    r(x + 3, 232, 18, 1, P.shade);
  }
}

function stairLandings(slots) {
  const levels = [...new Set(slots.map(([, y, , h]) => y + h + 5))];
  return [
    { x: 49, y: 229 },
    ...levels
      .filter((y) => y < 221)
      .sort((a, b) => b - a)
      .map((y, i) => ({ x: i % 2 ? 49 : 116, y })),
  ];
}

// The open doorway and the walk animation use the very same seven treads.
function stairStep([x, y, w, h], step) {
  return {
    x: x + 5 + Math.round((step * (w - 10)) / 7),
    y: y + h - (step + 1) * Math.round((h * 0.54) / 7),
  };
}

export function climbThroughDoor(ctx, slot, progress, state) {
  const step = Math.min(6, Math.floor(progress * 7));
  const tread = stairStep(slot, step);
  drawTraveler(ctx, tread.x + Math.round((slot[2] - 10) / 14), tread.y, {
    traveler: state.traveler,
    direction: 1,
    time: state.time,
    walking: true,
    reduced: state.reduced,
  });
}

export function vaultApproach(slots, slot, start, climbing) {
  const [x, y, w, h] = slot;
  const target = { x: climbing ? x + 9 : x + w / 2, y: y + h + 2 };
  const landings = stairLandings(slots);
  const flight = landings.findIndex((point) => point.y === y + h + 5);
  return flight < 1
    ? [start, target]
    : [start, ...landings.slice(0, flight + 1), { x: target.x, y: y + h + 5 }, target];
}

function drawGallery(r, landings, slots) {
  for (let i = 1; i < landings.length; i++) {
    const from = landings[i - 1];
    const to = landings[i];
    const row = slots.filter(([, y, , h]) => y + h + 5 === to.y);
    const right = Math.max(...row.map(([x, , w]) => x + w)) + 23;
    const left = Math.min(to.x - 8, row[0][0] - 18);
    // Both sides of the flight grow out of the landing, including the return flight.
    r(left, to.y, right - left, 7, P.shade);
    r(left, to.y, right - left, 2, P.edge);
    r(left, to.y + 2, right - left, 2, '#b8a18a');
    for (let xx = left + 10; xx < right - 5; xx += 18) {
      r(xx, to.y, 1, 2, '#9d8771');
      r(xx, to.y + 4, 8, 2, '#a38a73');
    }
    for (let xx = left + 3; xx <= right - 8; xx += 45) {
      r(xx, to.y + 7, 10, 4, '#9b8472');
      r(xx, to.y + 11, 6, 3, '#796a63');
    }
    const steps = Math.ceil((from.y - to.y) / 5);
    for (let step = steps; step >= 0; step--) {
      const t = step / steps;
      const x = Math.round(from.x + t * (to.x - from.x));
      const y = Math.round(from.y + t * (to.y - from.y));
      r(x - 7, y + 1, 15, 10, P.deep);
      r(x - 7, y + 1, 12, 4, P.stone);
      r(x - 8, y, 15, 2, P.edge);
      r(x + 3, y + 1, 3, 3, '#c8ad8b');
    }
  }
}

export function drawVaultArchitecture(ctx, slots) {
  if (slots.length >= 4) drawGallery(pixelBrush(ctx), stairLandings(slots), slots);
}

export function drawVaultFloorJoint(ctx, y) {
  const r = pixelBrush(ctx);
  r(0, y - 4, 480, 9, P.deep);
  r(0, y - 4, 480, 2, P.edge);
  r(0, y - 2, 480, 3, P.stone);
  for (let x = 16; x < 480; x += 49) r(x, y - 2, 2, 3, P.shade);
}

export function drawStoneDoor(
  ctx,
  slot,
  { success = false, bad = false, solution = false, open = 0, level = 0 } = {},
) {
  const r = pixelBrush(ctx),
    [x, y, w, h] = slot,
    bottom = y + h;
  const jamb = w < 65 ? 4 : 6;
  // Jambs and lintel stay still as the two inset wooden leaves slide sideways.
  r(x - jamb - 2, y - 5, w + jamb * 2 + 4, h + 10, P.dark);
  r(x - jamb, y - 4, w + jamb * 2, h + 6, P.stone);
  r(x - jamb, y - 4, jamb, h + 5, P.edge);
  r(x + w, y - 4, jamb, h + 6, P.shade);
  r(x - jamb - 3, y - 8, w + jamb * 2 + 6, 5, P.shade);
  r(x - jamb - 3, y - 9, w + jamb * 2 + 6, 2, P.edge);
  r(x + 2, y - 6, w - 4, 2, districts[level].light);
  for (const yy of [y + 8, y + Math.round(h * 0.57), bottom - 7])
    for (const xx of [x - jamb, x + w]) r(xx, yy, jamb, 2, P.deep);
  r(x, y, w, h, P.dark);
  const half = Math.floor(w / 2),
    gap = success ? Math.round(half * open) : 0;
  if (gap) {
    // A cutaway staircase reads in profile. The lit upper exit is at the head of the steps.
    const top = stairStep(slot, 6).y;
    const exitHeight = Math.round(h * 0.25);
    r(x + w - 17, top - exitHeight, 14, exitHeight, P.wood);
    r(x + w - 15, top - exitHeight + 2, 10, exitHeight - 2, P.gold);
    r(x + w - 13, top - exitHeight + 4, 6, exitHeight - 4, P.cream);
    for (let i = 0; i < 7; i++) {
      const { x: sx, y: sy } = stairStep(slot, i);
      r(sx, sy, x + w - 3 - sx, bottom - sy, P.shade);
      r(sx, sy, x + w - 3 - sx, 2, P.edge);
    }
  }
  const face = bad ? '#713e46' : solution ? '#446851' : '#315952';
  for (const side of [-1, 1]) {
    const width = side < 0 ? half - gap : w - half - gap;
    if (width <= 0) continue;
    const edge = side < 0 ? x : x + w - width;
    r(edge, y, width, h, face);
    const trim = Math.min(3, width),
      outer = side < 0 ? edge : edge + width - trim;
    r(outer, y, trim, h, P.deep);
    const band = bad ? P.red : solution ? P.leaf : P.grass;
    r(edge, y + 4, width, 3, band);
    r(edge, bottom - 9, width, 3, band);
    // Rivets slide out with the leaves and vanish behind the stone.
    if (width > 8 && h >= 90) {
      const lock = side < 0 ? edge + width - 6 : edge + 3;
      r(lock, bottom - 15, 3, 4, P.gold);
    }
  }
  if (!gap) {
    r(x + half - 1, y, 2, h, '#274c49');
  }
  const trim = bad ? P.red : solution ? P.leaf : success ? P.gold : P.edge;
  r(x - jamb - 2, bottom, w + jamb * 2 + 4, 3, trim);
  r(x - jamb, bottom + 3, w + jamb * 2, 3, P.shade);
}

export function drawStoneEntrance(ctx, state) {
  const r = pixelBrush(ctx),
    entry = Math.min(1, state.entry || 0);
  drawSky(ctx, { time: state.time, reduced: state.reduced, height: 288 }, P);
  r(102, 0, 275, 262, P.shade);
  r(111, 0, 255, 262, P.stone);
  for (let y = 12; y < 261; y += 25) {
    r(113, y, 248, 2, P.shade);
    for (let x = 115 + (y % 2) * 30; x < 356; x += 58) r(x, y + 2, 2, 23, P.shade);
  }
  for (const y of [40, 82]) drawRoof(ctx, 100, y, 277, P);
  for (let y = 0; y < 259; y += 3) {
    const x = 350 + Math.round(14 * Math.sin(y / 23));
    r(x, y, 9, 5, P.grass);
    if (y % 21 === 0) {
      r(x + 5, y - 4, 9, 5, P.leaf);
      r(x + 11, y - 6, 5, 3, P.leaf);
    }
  }
  r(0, 259, 480, 29, P.stone);
  r(0, 259, 480, 3, P.edge);
  const gate = [198, 111, 84, 147];
  drawStoneDoor(ctx, gate, { success: true, open: Math.min(1, Math.max(0, (entry - 0.2) / 0.38)) });
  if (entry < 0.55) {
    drawTraveler(ctx, 171 + entry * 68, 259, {
      traveler: state.traveler,
      direction: 1,
      time: state.time,
      walking: true,
      reduced: state.reduced,
    });
  } else if (entry < 0.97) climbThroughDoor(ctx, gate, (entry - 0.55) / 0.42, state);
}
