import { M, materialsOf, type Materials } from './palette.ts';
import {
  along,
  between,
  clamp,
  disc,
  mix,
  outline,
  scatter,
  shade,
  slab,
  thread,
  type Brush,
} from './paint.ts';
// Building parts. Every tower, station and pavilion in the sky is put together from these.

// A tiled roof with swept corners, a ridge and, on the big ones, little bells.
export function eave(
  r: Brush,
  x: number,
  y: number,
  width: number,
  height: number,
  { bells = false, materials = M }: { bells?: boolean; materials?: Materials } = {},
) {
  const C = materials;
  const { ctx } = r;
  const half = width / 2;
  const sweep = Math.min(9, height * 0.62);
  const out = (at: number) => Math.abs(at - x) / half;
  const foot = (at: number) => y - out(at) ** 5 * sweep;
  const hip = (at: number) =>
    y - height + clamp((out(at) - 0.5) / 0.5) ** 0.85 * height * 0.8 - out(at) ** 5 * sweep;
  const [left, right] = [x - half, x + half];
  slab(
    r,
    left - 0.8,
    right + 0.8,
    (at) => hip(at) - 1,
    (at) => foot(at) + 2.4,
    C.ink,
  );
  ctx.save();
  outline(ctx, left, right, hip, foot);
  ctx.clip();
  ctx.fillStyle = shade(r, [0, y - height, 0, y], [C.tile, C.tile, C.tileDark, C.tileShade]);
  ctx.fillRect(left, y - height - sweep, width, height + sweep);
  // Rows of round tiles run down from the ridge and spread towards the eave.
  if (height >= 9) {
    const count = Math.round(half / 6);
    for (let k = -count; k <= count; k++) {
      const down = x + (k / count) * half;
      const up = x + (k / count) * half * 0.6;
      const row = (shift: number, wide: number, color: string) =>
        thread(
          r,
          along(6, (share) => [
            between(up, down, share) + shift,
            between(y - height, foot(down), share) - Math.sin(share * Math.PI) * -height * 0.05,
          ]),
          wide,
          color,
        );
      row(1.5, 1, C.tileShade + '70');
      row(0, 1.3, C.tileLight + '66');
    }
  }
  ctx.restore();
  thread(
    r,
    along(24, (share) => [between(left, right, share), hip(between(left, right, share)) + 0.4]),
    0.9,
    C.tileLight,
  );
  thread(
    r,
    along(24, (share) => [between(left, right, share), foot(between(left, right, share)) + 0.8]),
    1.5,
    C.gold,
  );
  // The ridge and all four corners end in a small curl.
  const curl = Math.min(1, height / 14);
  const flick = (fx: number, fy: number, side: number, size: number) => {
    const line = [
      [fx - side * size, fy + size * 0.35],
      [fx + side * size * 0.3, fy],
      [fx + side * size * 0.9, fy - size * 0.7],
      [fx + side * size * 0.7, fy - size * 1.6],
    ] as const;
    thread(r, line, 1.3 + 1.6 * curl, C.ink);
    thread(r, line, 0.6 + 0.8 * curl, C.gold);
    disc(r, line[3][0], line[3][1] - 0.5, 0.3 + 0.5 * curl, 0.15 + 0.45 * curl, C.goldLight);
  };
  const ridge = half * 0.52;
  r(x - ridge, y - height - 2, ridge * 2, 3, C.ink);
  r(x - ridge, y - height - 1, ridge * 2, 1, C.gold);
  for (const side of [-1, 1]) {
    flick(x + side * ridge, y - height - 0.8, side, 1.4 + 1.8 * curl);
    const tip = x + side * half;
    flick(tip, y - sweep + 0.4, side, 1.2 + 1.8 * curl);
    if (!bells) continue;
    r(tip - side * 2, y - sweep + 3, 1, 3, C.goldDark);
    disc(r, tip - side * 2 + 0.5, y - sweep + 7, 1.5, 1.5, C.gold);
    r(tip - side * 2, y - sweep + 9, 1, 2, C.red);
  }
}

export function pillar(r: Brush, x: number, y: number, height: number, width = 9, foot = true) {
  r(x - 1, y, width + 2, height, M.ink);
  r(x, y, width, height, M.red);
  r(x, y, 2, height, M.redLight);
  r(x + width - 3, y, 3, height, M.redDark);
  r(x, y + 3, width, 2, M.gold);
  r(x, y + 3, 2, 1, M.goldLight);
  r(x, y + 6, width, 1, M.goldDark);
  if (!foot) return;
  r(x - 2, y + height - 5, width + 4, 5, M.ink);
  r(x - 1, y + height - 5, width + 2, 4, M.stone);
  r(x - 1, y + height - 5, width + 2, 1, M.stoneLight);
}

// The painted beam under a roof, in the colours of its district.
export function beam(r: Brush, x: number, y: number, width: number, accent: readonly string[]) {
  r(x - 1, y - 1, width + 2, 9, M.ink);
  r(x, y, width, 7, accent[2]);
  r(x, y, width, 1, M.gold);
  r(x, y + 6, width, 1, M.goldDark);
  for (let k = 6; k < width - 6; k += 14) {
    r(x + k, y + 2, 7, 3, accent[0]);
    r(x + k + 1, y + 2, 5, 1, accent[1]);
    r(x + k + 3, y + 3, 1, 1, M.goldLight);
    r(x + k + 10, y + 3, 1, 1, M.gold);
  }
}

// Paper behind wooden bars, with the light of the room showing through.
export function lattice(
  r: Brush,
  x: number,
  y: number,
  width: number,
  height: number,
  columns: number,
) {
  r(x - 1, y - 1, width + 2, height + 2, M.ink);
  r(x, y, width, height, '#e9a55e');
  r(x, y, width, height * 0.62, M.paper);
  r(x, y, width, height * 0.24, M.paperLight);
  for (let k = 1; k < columns; k++) r(x + (k * width) / columns, y, 1, height, '#6d3540');
  r(x, y + height * 0.36, width, 1, '#6d3540');
  r(x, y + height * 0.7, width, 1, '#6d3540');
}

// Light that falls through paper or out of an open door, brightest in the middle.
export function warmLight({ ctx }: Brush, x: number, y: number, radius: number) {
  const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
  [M.paperLight, '#ffe2a6', M.paper, '#e59a50', '#b8663f'].forEach((color, k) =>
    fill.addColorStop([0, 0.3, 0.55, 0.82, 1][k], color),
  );
  return fill;
}
// An open door with nothing but light behind it.
export function litDoor(r: Brush, x: number, y: number, width: number, height: number) {
  r(x - 5, y - 5, width + 10, height + 5, M.ink);
  r(x - 4, y - 4, width + 8, height + 4, M.gold);
  r(x - 2, y - 2, width + 4, height + 2, M.redDark);
  r.ctx.fillStyle = warmLight(r, x + width / 2, y + height * 0.68, height * 0.8);
  r.ctx.fillRect(x, y, width, height);
}
export function moonGate(r: Brush, x: number, y: number, radius: number) {
  disc(r, x, y, radius + 4, radius + 4, M.ink);
  disc(r, x, y, radius + 3, radius + 3, M.gold);
  disc(r, x, y, radius, radius, warmLight(r, x, y + radius * 0.2, radius * 1.3));
}
export function moonWindow(r: Brush, x: number, y: number, radius: number) {
  disc(r, x, y, radius + 3, radius + 3, M.ink);
  disc(r, x, y, radius + 2, radius + 2, M.gold);
  disc(r, x, y, radius, radius, warmLight(r, x, y, radius * 1.7));
  const bar = Math.max(3, Math.round(radius * 0.36));
  for (const at of [-bar, bar - 1]) {
    r(x + at, y - radius + 1, 1, radius * 2 - 1, '#8a4a3c');
    r(x - radius, y + at, radius * 2, 1, '#8a4a3c');
  }
}

export function hangingLantern(
  r: Brush,
  x: number,
  y: number,
  scale = 1,
  [shell, body, heart]: readonly string[] = [M.red, '#ff9a5c', '#ffe3a0'],
) {
  const wide = 4 * scale,
    tall = 5 * scale;
  r(x, y - tall - 3, 1, 3, M.ink);
  disc(r, x + 0.5, y, wide + 1, tall + 1, M.ink);
  disc(r, x + 0.5, y, wide, tall, shell);
  disc(r, x + 0.5, y, wide * 0.78, tall, body);
  disc(r, x + 0.5, y, wide * 0.42, tall * 0.88, heart);
  r(x + 0.5 - wide * 0.6, y - tall - 0.8, wide * 1.2, 1.6, M.gold);
  r(x + 0.5 - wide * 0.6, y + tall, wide * 1.2, 1.4, M.gold);
  r(x, y + tall + 1, 1, 4 * scale, M.red);
}

// A pine trained by the wind: a bent trunk and four flat cushions of needles.
export function pine(
  r: Brush,
  x: number,
  y: number,
  scale: number,
  lean = 1,
  materials: Materials = M,
) {
  const trunk = (up: number): [number, number] => [
    x + lean * (Math.sin(up * 2.4) * 7 + up * 5) * scale,
    y - up * 25 * scale,
  ];
  const { ctx } = r;
  // The trunk is thick at the root and thin where it carries the crown.
  const bark = (shift: number, narrow: number, color: string) => {
    ctx.beginPath();
    for (let k = 0; k <= 12; k++) {
      const [tx, ty] = trunk(k / 12);
      ctx.lineTo(tx + shift - ((2.2 - k * 0.12) * scale) / narrow, ty);
    }
    for (let k = 12; k >= 0; k--) {
      const [tx, ty] = trunk(k / 12);
      ctx.lineTo(tx + shift + ((2.2 - k * 0.12) * scale) / narrow, ty);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  bark(0, 1, materials.redDark);
  bark(-0.6 * scale, 2.6, materials.goldDark);
  for (const [up, reach, width] of [
    [0.45, 9, 9],
    [0.62, -9, 10],
    [0.8, 8, 10],
    [1, -1, 11],
  ]) {
    const [tx, ty] = trunk(up);
    const cx = tx + reach * scale * lean;
    thread(
      r,
      [
        [tx, ty + 1.5 * scale],
        [cx, ty],
      ],
      1.2 * scale,
      materials.redDark,
    );
    disc(r, cx, ty, width * scale, 3.4 * scale, materials.pineDark);
    disc(r, cx - 0.4 * scale, ty - 1 * scale, (width - 1) * scale, 2.8 * scale, materials.pine);
    disc(
      r,
      cx - 1.6 * scale,
      ty - 2 * scale,
      (width - 4) * scale,
      1.3 * scale,
      materials.pineLight,
    );
  }
}

export function bonsai(r: Brush, x: number, y: number, scale: number, lean: number) {
  pine(r, x, y - 13, scale, lean);
  const { ctx } = r;
  const bowl = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(x - 9 - grow, y - 12);
    ctx.lineTo(x + 9 + grow, y - 12);
    ctx.quadraticCurveTo(x + 9 + grow, y - 4, x + 5.5 + grow, y - 1 + grow);
    ctx.lineTo(x - 5.5 - grow, y - 1 + grow);
    ctx.quadraticCurveTo(x - 9 - grow, y - 4, x - 9 - grow, y - 12);
  };
  bowl(1);
  ctx.fillStyle = M.ink;
  ctx.fill();
  bowl(0);
  ctx.fillStyle = shade(r, [x - 9, 0, x + 9, 0], ['#ffffff', '#dfe6f0', '#dfe6f0', '#a9b4d0']);
  ctx.fill();
  r(x - 11, y - 14, 22, 4, M.ink);
  r(x - 10, y - 13, 20, 2, '#e9eef4');
  for (const at of [-5, 1]) {
    r(x + at, y - 8, 4, 1, '#4c7fae');
    r(x + at + 1, y - 9, 2, 3, '#4c7fae');
  }
  r(x - 8, y - 4, 15, 1, '#4c7fae');
  r(x - 7, y - 1, 14, 2, M.ink);
}

export function blossom(r: Brush, x: number, y: number, size: number, petal: string, eye: string) {
  for (let k = 0; k < 5; k++) {
    const turn = (k / 5) * Math.PI * 2 - Math.PI / 2;
    const [px, py] = [x + Math.cos(turn) * size, y - 0.5 + Math.sin(turn) * size];
    disc(r, px, py, size * 0.85, size * 0.85 - 0.25, petal);
  }
  disc(r, x, y - 0.5, size * 0.5, size * 0.5 - 0.25, eye);
}
// A stone balustrade between two posts.
export function balusters(
  r: Brush,
  from: number,
  to: number,
  y: number,
  height: number,
  { stone, stoneLight, stoneDark }: Materials = M,
) {
  if (to - from < 8) return;
  r(from - 1, y - 1, to - from + 2, 5, M.ink);
  r(from, y, to - from, 3, stone);
  r(from, y, to - from, 1, stoneLight);
  for (let x = from + 2; x < to - 5; x += 9) {
    r(x + 1, y + 4, 4, height - 5, stoneDark);
    r(x, y + 5, 6, 2, stone);
    r(x + 1, y + 4, 1, height - 5, stone);
    disc(r, x + 3, y + height * 0.55, 3, 2.4, stone);
    r(x + 1, y + height * 0.55 - 1, 2, 1, stoneLight);
  }
  for (const x of [from - 2, to - 4]) {
    r(x - 1, y - 6, 8, height + 7, M.ink);
    r(x, y - 3, 6, height + 3, stone);
    r(x, y - 3, 2, height + 3, stoneLight);
    disc(r, x + 3, y - 5, 3, 2.6, stone);
    r(x + 1, y - 7, 2, 1, stoneLight);
  }
}

// Planks laid across the picture, light on their front edge.
export function planks(r: Brush, x: number, y: number, width: number) {
  r(x, y - 1, width, 13, M.ink);
  r(x, y, width, 5, M.plank);
  r(x, y, width, 1, M.plankLight);
  for (let at = 8; at < width; at += 13) r(x + at, y + 1, 1, 4, '#8c574e');
  r(x, y + 5, width, 6, M.plankDark);
  r(x, y + 5, width, 1, '#5e383e');
}

interface Pagoda {
  x: number;
  ground: number;
  width: number;
  height: number;
  lit: number;
  door?: boolean;
  golden?: boolean;
  // Storeys: five from close by, ten where the whole tower is in the picture
  tiers?: 5 | 10;
}
// The Tone Tower from outside: a hundred windows, one lit for every floor climbed.
// Its top fifth reaches into heaven, so there the roofs are golden.
// Close up, the four small windows of a column become one with a wooden lattice.
function grandWindows(
  r: Brush,
  { left, bottom, inner, tall }: { left: number; bottom: number; inner: number; tall: number },
  tier: number,
  lit: number,
) {
  const step = inner / 5,
    wide = Math.round(step - 8);
  for (let column = 0; column < 5; column++) {
    const x = Math.round(left + column * step + 4),
      y = Math.round(bottom - 6 - tall * 0.86),
      height = Math.round(tall * 0.78);
    if (tier * 20 + column * 4 < lit) {
      lattice(r, x, y, wide, height, 3);
      continue;
    }
    r(x - 1, y - 1, wide + 2, height + 2, M.ink);
    r(x, y, wide, height, '#38294a');
    for (const k of [1, 2]) r(x + (k * wide) / 3, y, 1, height, '#543750');
    for (const at of [0.36, 0.7]) r(x, y + height * at, wide, 1, '#543750');
  }
}

export function pagoda(
  r: Brush,
  { x, ground, width, height, lit, door = true, golden = false, tiers = 5 }: Pagoda,
) {
  const storey = height / tiers;
  const rows = 20 / tiers;
  const taper = tiers === 5 ? 0.11 : 0.062;
  for (let tier = tiers - 1; tier >= 0; tier--) {
    const materials = materialsOf(golden ? 4 : (tier / tiers) * 5);
    const wide = width * (1 - tier * taper);
    const left = Math.round(x - wide / 2);
    const bottom = ground - tier * storey;
    const top = bottom - storey;
    const roof = Math.max(7, storey * 0.3);
    r(left - 1, top, wide + 2, storey + 1, M.ink);
    r(left, top, wide, storey, golden ? '#8a3440' : '#5d3a50');
    r(left, bottom - 3, wide, 3, materials.stoneDark);
    r(left, bottom - 3, wide, 1, materials.stone);
    const inner = wide - 14;
    const space = (storey - roof - 5) / rows;
    if (width > 130)
      grandWindows(r, { left: left + 7, bottom, inner, tall: space * rows }, tier, lit);
    else
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < 5; column++) {
          const index = (tier * rows + row) * 5 + column;
          const wx = left + 7 + ((column + 0.5) * inner) / 5 - 1;
          const wy = bottom - 4 - (row + 1) * space;
          const size = Math.max(2, space - 2);
          if (door && tier === 0 && row < 2 && column === 2) continue;
          r(wx, wy, 3, size, index < lit ? M.paper : '#38294a');
          if (index < lit) r(wx, wy, 3, 1, M.paperLight);
        }
    for (const post of [left, left + wide - 4]) {
      r(post, top, 4, storey, M.red);
      r(post, top, 1, storey, M.redLight);
    }
    eave(r, x, top + roof, wide + 18 + (5 - (tier / tiers) * 5), roof + 1, { materials });
  }
  const peak = ground - height - 1;
  r(x - 1, peak - 12, 3, 12, M.ink);
  r(x, peak - 12, 1, 12, M.gold);
  for (const [up, size] of [
    [4, 3],
    [8, 2],
  ])
    disc(r, x + 0.5, peak - up, size, 1.4, M.gold);
  disc(r, x + 0.5, peak - 13, 2, 2, lit >= 100 ? M.paperLight : M.goldLight);
  if (!door) return;
  const wide = Math.max(12, width * 0.17),
    tall = Math.max(16, storey * 0.52);
  r(x - wide / 2 - 2, ground - tall - 2, wide + 4, tall + 2, M.ink);
  r(x - wide / 2 - 1, ground - tall - 1, wide + 2, tall + 1, M.gold);
  r(x - wide / 2, ground - tall, wide, tall, '#d98a48');
  r(x - wide / 2 + 2, ground - tall + 3, wide - 4, tall - 3, M.paper);
  r(x - wide / 2 + 4, ground - tall + 7, wide - 8, tall - 7, M.paperLight);
}

// A plastered wall.
export function masonry(
  r: Brush,
  {
    x,
    y,
    width,
    height,
    color,
  }: { x: number; y: number; width: number; height: number; color: string },
) {
  r(x, y, width, height, color);
  // A few bricks show through the plaster, never enough to draw the eye.
  const light = mix(color, '#a6a0c8', 0.07),
    dark = mix(color, M.ink, 0.12);
  for (let row = 0; row * 9 < height - 8; row++)
    for (let column = 0; column * 22 < width; column++) {
      const chance = scatter(column * 7 + row * 31);
      const left = x + column * 22 + (row % 2) * 11;
      if (left + 20 > x + width) continue;
      if (chance > 0.84) r(left, y + row * 9 + 1, 20, 7, light);
      else if (chance < 0.12) r(left, y + row * 9 + 1, 20, 7, dark);
    }
}

export const tinted = (color: string, share: number): Materials => {
  const amount = clamp(share);
  const result = { ...M };
  for (const [name, value] of Object.entries(M))
    Object.assign(result, { [name]: mix(value, color, amount) });
  return result;
};
