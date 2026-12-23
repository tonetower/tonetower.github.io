import { blossom, hangingLantern } from './architecture.ts';
import { HOME } from './home-layout.ts';
import { M } from './palette.ts';
import { along, brush, glow, scatter, thread, wrap, type Brush, type Context } from './paint.ts';
// The home grows with the tower: every landing reached leaves something that stays.

export const GIFTS = { tree: 20, garland: 40, kite: 60, umbrellas: 80 };
export const giftNews: Record<number, string> = {
  [GIFTS.tree]: 'A plum tree blooms at home.',
  [GIFTS.garland]: 'Lanterns hang over the bridge at home.',
  [GIFTS.kite]: 'A swallow kite flies from the tower at home.',
  [GIFTS.umbrellas]: 'Paper umbrellas drift around the tower at home.',
};

const PETALS = ['#ffb7bd', '#ffd3d3', '#f58f9f'];
// An old plum tree, in bloom while the nights are still cold
export function plumTree(r: Brush, x: number, y: number) {
  const limbs = [
    {
      width: 7,
      points: [
        [0, 0],
        [-2, -12],
        [3, -24],
        [-1, -36],
      ],
    },
    {
      width: 4,
      points: [
        [2, -22],
        [13, -31],
        [16, -42],
      ],
    },
    {
      width: 4.4,
      points: [
        [-1, -34],
        [-12, -43],
        [-21, -44],
      ],
    },
    {
      width: 3.4,
      points: [
        [-1, -34],
        [3, -46],
        [0, -56],
      ],
    },
    {
      width: 3,
      points: [
        [-1, -16],
        [-13, -24],
        [-18, -31],
      ],
    },
  ] as const;
  for (const [grow, color] of [
    [2, M.ink],
    [0, '#7a4a4e'],
  ] as const)
    for (const { width, points } of limbs)
      thread(
        r,
        points.map(([px, py]) => [x + px, y + py] as const),
        width + grow,
        color,
      );
  for (const [px, py, count] of [
    [16, -43, 9],
    [-22, -45, 9],
    [0, -57, 11],
    [-18, -32, 7],
    [6, -38, 7],
    [-9, -50, 7],
  ])
    for (let k = 0; k < count; k++) {
      const turn = k * 2.4 + px,
        out = Math.sqrt(k / count) * 10;
      blossom(
        r,
        x + px + Math.cos(turn) * out * 1.2,
        y + py + Math.sin(turn) * out * 0.8,
        1.7 + scatter(k + px) * 0.6,
        PETALS[(k + count) % 3],
        M.goldLight,
      );
    }
}

function drawFallingPetals(ctx: Context, time: number) {
  for (let k = 0; k < 7; k++) {
    const fall = (time * 0.11 + scatter(k)) % 1;
    ctx.fillStyle = PETALS[k % 3];
    ctx.beginPath();
    ctx.ellipse(
      56 + scatter(k + 9) * 34 + fall * 26 + Math.sin(time * 1.3 + k) * 3,
      HOME.ground - 47 + fall * 58,
      1.5,
      0.5 + Math.abs(Math.sin(time * 1.8 + k)) * 0.7,
      time + k,
      0,
      Math.PI * 2,
    );
    ctx.globalAlpha = Math.min(1, (1 - fall) * 4);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// A string of lanterns from the tower to the station
function drawGarland(ctx: Context, time: number) {
  const r = brush(ctx);
  const [from, to] = [203, 263];
  const cord = (share: number) =>
    [
      from + share * (to - from) + Math.sin(time * 0.8 + share * 3) * 0.6,
      248 + Math.sin(share * Math.PI) * 12 + share * 14,
    ] as const;
  thread(r, along(20, cord), 0.9, M.goldDark);
  for (let k = 1; k <= 4; k++) {
    const [x, y] = cord(k / 5);
    glow(ctx, x, y + 5, 12, M.flame, 0.4);
    hangingLantern(r, x, y + 5, 0.8);
  }
}
// A swallow kite, as they fly over the old gates in spring
function drawKite(ctx: Context, time: number) {
  const r = brush(ctx);
  const x = 46 + Math.sin(time * 0.5) * 9,
    y = 118 + Math.sin(time * 0.8 + 1) * 5;
  thread(
    r,
    along(18, (share) => [
      x + share * (106 - x),
      y + 6 + share * (190 - y) + Math.sin(share * Math.PI) * 9,
    ]),
    0.6,
    '#ffe9c4a0',
  );
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.25 + Math.sin(time * 0.9) * 0.12);
  const half = (side: number, grow: number) => {
    ctx.beginPath();
    ctx.moveTo(0, -11 - grow);
    ctx.quadraticCurveTo(side * 6, -11 - grow, side * 7, -5 - grow * 0.4);
    ctx.quadraticCurveTo(side * (20 + grow), -12 - grow * 2, side * (25 + grow), 1);
    ctx.quadraticCurveTo(side * 17, 4 + grow, side * 6, 3 + grow * 0.6);
    ctx.lineTo(side * (14 + grow), 20 + grow);
    ctx.lineTo(side * (5 - grow), 20 + grow);
    ctx.lineTo(0, 6);
    ctx.closePath();
  };
  for (const side of [-1, 1]) {
    half(side, 1);
    ctx.fillStyle = M.ink;
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    half(side, 0);
    ctx.fillStyle = '#2f7f86';
    ctx.fill();
    for (const [cx, cy, wide, high, color] of [
      [17, -1.6, 5, 2.4, M.goldLight],
      [18, -1.6, 2.2, 1.2, M.red],
      [3, -4, 2.2, 2.6, '#fff6dc'],
      [3, -4, 1, 1.4, M.ink],
      [8.6, 15, 2.4, 1.6, M.goldLight],
    ] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(side * cx, cy, wide, high, side * -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  thread(
    r,
    [
      [-2.4, 0.6],
      [0, 1.8],
      [2.4, 0.6],
    ],
    1.2,
    M.red,
  );
  ctx.restore();
}
const UMBRELLAS = [
  { x: 226, y: 78, size: 0.9, colors: ['#e2564c', '#ff9a7c'] },
  { x: 30, y: 58, size: 0.8, colors: ['#e9b25e', '#ffe0a0'] },
  { x: 84, y: 26, size: 0.72, colors: ['#4fa88f', '#a3e0c0'] },
] as const;
// Paper umbrellas that caught an updraught, and liked it
function drawUmbrellas(ctx: Context, time: number) {
  const r = brush(ctx);
  UMBRELLAS.forEach(({ x, y, size, colors: [paper, light] }, k) => {
    const rise = wrap(time * 0.05 + scatter(k + 5), 1);
    ctx.save();
    ctx.translate(
      x + Math.sin(time * 0.5 + k * 2) * 8,
      y + Math.sin(rise * Math.PI * 2) * 7 + Math.sin(time * 0.9 + k) * 2,
    );
    ctx.rotate(Math.sin(time * 0.6 + k * 1.7) * 0.22);
    ctx.scale(size, size);
    thread(
      r,
      along(1, (down) => [0, -12 + down * 27] as const),
      2.6,
      M.ink,
    );
    thread(
      r,
      along(1, (down) => [0, -12 + down * 27] as const),
      1.2,
      M.plankLight,
    );
    const canopy = (from: number, to: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(from * 0.7, -9, from, 0);
      ctx.quadraticCurveTo((from + to) / 2, 1.8, to, 0);
      ctx.quadraticCurveTo(to * 0.7, -9, 0, -12);
      ctx.closePath();
    };
    canopy(-18, 18);
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = M.ink;
    ctx.stroke();
    const ribs = [-18, -12.5, -5, 5, 12.5, 18];
    for (let panel = 0; panel < 5; panel++) {
      canopy(ribs[panel], ribs[panel + 1]);
      ctx.fillStyle = panel % 2 ? light : paper;
      ctx.fill();
    }
    ctx.restore();
  });
}

export function drawHomeGifts(ctx: Context, reached: number, time: number) {
  if (reached >= GIFTS.tree) drawFallingPetals(ctx, time);
  if (reached >= GIFTS.garland) drawGarland(ctx, time);
  if (reached >= GIFTS.kite) drawKite(ctx, time);
  if (reached >= GIFTS.umbrellas) drawUmbrellas(ctx, time);
}
