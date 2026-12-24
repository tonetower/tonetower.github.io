import { blossom } from './architecture.ts';
import { HOME } from './home-layout.ts';
import { M } from './palette.ts';
import { scatter, thread, type Brush, type Context } from './paint.ts';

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

// A few petals that drift down from the tree at home
export function drawFallingPetals(ctx: Context, time: number) {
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
