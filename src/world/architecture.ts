import { M, type Materials } from './palette.ts';
import { clamp, disc, mix, scatter, wrap, type Brush } from './paint.ts';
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
  const half = width / 2;
  const sweep = Math.min(9, height * 0.62);
  for (let at = -Math.round(half); at <= half; at++) {
    const out = Math.abs(at) / half;
    const lift = out ** 5 * sweep;
    const top = y - height + Math.max(0, (out - 0.5) / 0.5) ** 0.85 * height * 0.86 - lift;
    const bottom = y - lift;
    const deep = Math.max(2, bottom - top);
    const row = wrap(Math.round(at), 4);
    r(x + at, top - 1, 1, deep + 3, C.ink);
    r(x + at, top, 1, deep, row === 0 ? C.tileLight : row === 3 ? C.tileDark : C.tile);
    r(x + at, top, 1, 1, C.tileLight);
    r(x + at, top + deep * 0.62, 1, deep * 0.38, row === 3 ? C.tileShade : C.tileDark);
    if (row === 1) r(x + at, top + deep * 0.62, 1, 1, C.tile);
    r(x + at, bottom, 1, row === 1 ? 2 : 1, row === 1 ? C.goldLight : C.gold);
  }
  const ridge = half * 0.52;
  r(x - ridge, y - height - 2, ridge * 2, 3, C.ink);
  r(x - ridge, y - height - 1, ridge * 2, 1, C.gold);
  for (const side of [-1, 1]) {
    const end = x + side * ridge;
    r(end - 2, y - height - 5, 4, 5, C.ink);
    r(end - 1, y - height - 4, 2, 4, C.gold);
    r(end + side, y - height - 6, 1, 2, C.goldLight);
    const tip = x + side * half;
    r(tip - 1, y - sweep - 3, 3, 4, C.ink);
    r(tip, y - sweep - 4, 1, 4, C.goldLight);
    if (!bells) continue;
    r(tip - side * 2, y - sweep + 3, 1, 3, C.goldDark);
    r(tip - side * 2 - 1, y - sweep + 6, 3, 3, C.gold);
    r(tip - side * 2 - 1, y - sweep + 6, 1, 3, C.goldLight);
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

export function moonWindow(r: Brush, x: number, y: number, radius: number) {
  disc(r, x, y, radius + 3, radius + 3, M.ink);
  disc(r, x, y, radius + 2, radius + 2, M.gold);
  disc(r, x, y, radius, radius, M.paper);
  disc(r, x, y - radius * 0.2, radius * 0.84, radius * 0.68, M.paperLight);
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
  const wide = Math.round(4 * scale),
    tall = Math.round(5 * scale);
  r(x, y - tall - 3, 1, 3, M.ink);
  disc(r, x + 0.5, y, wide + 1, tall + 1, M.ink);
  disc(r, x + 0.5, y, wide, tall, shell);
  disc(r, x + 0.5, y, wide - 1, tall, body);
  disc(r, x, y, Math.max(1, wide - 2.4), tall - 1, heart);
  r(x - wide * 0.6, y - tall - 1, wide * 1.2 + 1, 2, M.gold);
  r(x - wide * 0.6, y + tall, wide * 1.2 + 1, 1, M.gold);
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
  for (let k = 0; k <= 26; k++) {
    const [tx, ty] = trunk(k / 26);
    r(
      tx - 1,
      ty,
      Math.max(1, (3.4 - (k / 26) * 2) * scale),
      2,
      k % 5 ? materials.redDark : materials.goldDark,
    );
  }
  for (const [up, reach, width] of [
    [0.45, 9, 9],
    [0.62, -9, 10],
    [0.8, 8, 10],
    [1, -1, 11],
  ]) {
    const [tx, ty] = trunk(up);
    const cx = tx + reach * scale * lean;
    r(Math.min(tx, cx), ty, Math.abs(cx - tx), 1, materials.redDark);
    disc(r, cx, ty, width * scale, 3.4 * scale, materials.pineDark);
    disc(r, cx - 1, ty - 1.4 * scale, (width - 1.5) * scale, 2.4 * scale, materials.pine);
    disc(
      r,
      cx - 2 * scale,
      ty - 2.4 * scale,
      (width - 4) * scale,
      1.2 * scale,
      materials.pineLight,
    );
  }
}

export function bonsai(r: Brush, x: number, y: number, scale: number, lean: number) {
  pine(r, x, y - 13, scale, lean);
  r(x - 11, y - 14, 22, 4, M.ink);
  r(x - 10, y - 13, 20, 2, '#e9eef4');
  for (let row = 0; row < 10; row++) {
    const half = 9 - Math.max(0, row - 5) * 0.8;
    r(x - half - 1, y - 11 + row, half * 2 + 2, 1, M.ink);
    r(x - half, y - 11 + row, half * 2, 1, '#dfe6f0');
    r(x - half, y - 11 + row, 3, 1, '#ffffff');
    r(x + half - 4, y - 11 + row, 4, 1, '#a9b4d0');
  }
  for (const at of [-5, 1]) {
    r(x + at, y - 8, 4, 1, '#4c7fae');
    r(x + at + 1, y - 9, 2, 3, '#4c7fae');
  }
  r(x - 8, y - 4, 15, 1, '#4c7fae');
  r(x - 7, y - 1, 14, 2, M.ink);
}

// A stone balustrade between two posts.
export function balusters(r: Brush, from: number, to: number, y: number, height: number) {
  if (to - from < 8) return;
  r(from - 1, y - 1, to - from + 2, 5, M.ink);
  r(from, y, to - from, 3, M.stone);
  r(from, y, to - from, 1, M.stoneLight);
  for (let x = from + 2; x < to - 5; x += 9) {
    r(x + 1, y + 4, 4, height - 5, M.stoneDark);
    r(x, y + 5, 6, 2, M.stone);
    r(x + 1, y + 4, 1, height - 5, M.stone);
    disc(r, x + 3, y + height * 0.55, 3, 2.4, M.stone);
    r(x + 1, y + height * 0.55 - 1, 2, 1, M.stoneLight);
  }
  for (const x of [from - 2, to - 4]) {
    r(x - 1, y - 6, 8, height + 7, M.ink);
    r(x, y - 3, 6, height + 3, M.stone);
    r(x, y - 3, 2, height + 3, M.stoneLight);
    disc(r, x + 3, y - 5, 3, 2.6, M.stone);
    r(x + 1, y - 7, 2, 1, M.stoneLight);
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
  accent?: readonly string[];
  door?: boolean;
}
// The Tone Tower from outside: five storeys, twenty windows each, one lit for every floor climbed.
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

export function pagoda(r: Brush, { x, ground, width, height, lit, door = true }: Pagoda) {
  const storey = height / 5;
  for (let tier = 4; tier >= 0; tier--) {
    const wide = width * (1 - tier * 0.11);
    const left = Math.round(x - wide / 2);
    const bottom = ground - tier * storey;
    const top = bottom - storey;
    const roof = Math.max(7, storey * 0.3);
    r(left - 1, top, wide + 2, storey + 1, M.ink);
    r(left, top, wide, storey, '#5d3a50');
    r(left, bottom - 3, wide, 3, M.stoneDark);
    r(left, bottom - 3, wide, 1, M.stone);
    const inner = wide - 14;
    const rows = 4;
    const space = (storey - roof - 5) / rows;
    if (width > 130)
      grandWindows(r, { left: left + 7, bottom, inner, tall: space * rows }, tier, lit);
    else
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < 5; column++) {
          const index = tier * 20 + row * 5 + column;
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
    eave(r, x, top + roof, wide + 18 + (5 - tier), roof + 1);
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

// Weathered brick, lighter and darker here and there.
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
  const light = mix(color, '#a6a0c8', 0.16),
    dark = mix(color, M.ink, 0.3);
  for (let row = 0; row * 7 < height; row++)
    for (let column = 0; column * 17 < width; column++) {
      const chance = scatter(column * 7 + row * 31);
      const left = x + column * 17 + (row % 2) * 8;
      if (left + 9 > x + width) continue;
      if (chance > 0.86) r(left, y + row * 7, 9, 1, light);
      else if (chance < 0.1) r(left, y + row * 7, 7, 1, dark);
    }
}

export const tinted = (color: string, share: number): Materials => {
  const amount = clamp(share);
  const result = { ...M };
  for (const [name, value] of Object.entries(M))
    Object.assign(result, { [name]: mix(value, color, amount) });
  return result;
};
