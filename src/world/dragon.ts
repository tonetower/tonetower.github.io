import { M } from './palette.ts';
import { along, brush, disc, shade, thread, type Context } from './paint.ts';
// A long, wavy sky dragon. Two of them live at home once somebody has earned them.

const SCALES = {
  jade: { base: '#4fa88f', light: '#a3e0c0', dark: '#2b6a70', belly: '#f3e3b4', mane: '#ff9f8f' },
  gold: { base: '#e8a94f', light: '#ffe08f', dark: '#a9603a', belly: '#fff0c4', mane: '#e0564f' },
};
const LENGTH = 48;
type Place = readonly [x: number, y: number];
export function drawDragon(
  ctx: Context,
  {
    x,
    y,
    time,
    awake,
    colors,
  }: { x: number; y: number; time: number; awake: boolean; colors: keyof typeof SCALES },
) {
  const r = brush(ctx);
  const { base, light, dark, belly, mane } = SCALES[colors];
  const spine = along(LENGTH, (share) => ({
    x: x - 28 + share * 42,
    y: y - 3 - share ** 3 * 9 + Math.sin(share * 12.5 - time * 1.6) * (6.5 - share * 3.5),
    size: 0.9 + Math.sin(Math.min(1, share * 0.86 + 0.1) * Math.PI * 0.62) * 3.3,
  }));
  // A line along the body: -1 follows the back, 1 the belly.
  const follow = (side: number): Place[] =>
    spine.map(({ x: at, y: middle, size }, k) => {
      const before = spine[Math.max(0, k - 1)],
        after = spine[Math.min(LENGTH, k + 1)];
      const turn = Math.atan2(after.y - before.y, after.x - before.x);
      return [at - Math.sin(turn) * size * side, middle + Math.cos(turn) * size * side];
    });
  const shape = (points: readonly Place[], fill: string | CanvasGradient, rim = 0) => {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.closePath();
    if (rim) {
      ctx.lineWidth = rim * 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = M.ink;
      ctx.stroke();
    }
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const [back, front] = [follow(-1), follow(1)];
  // The tail ends in a tuft of silk.
  const [tail] = spine;
  for (const [dx, dy] of [
    [-9, -4],
    [-11, 0],
    [-8, 4],
  ])
    shape(
      [
        [tail.x + 1, tail.y - 1.6],
        [tail.x + dx, tail.y + dy + Math.sin(time * 2 + dy) * 0.8],
        [tail.x + 1, tail.y + 1.6],
      ],
      mane,
      0.6,
    );
  // Two short legs with claws
  for (const at of [14, 32]) {
    const from = spine[at];
    const leg = [
      [from.x + 1, from.y + 2],
      [from.x - 0.5, from.y + 7],
      [from.x + 2.5, from.y + 10],
    ] as const;
    thread(r, leg, 4.6, M.ink);
    thread(r, leg, 2.9, dark);
    for (const claw of [0.6, 2.6, 4.6])
      thread(
        r,
        [
          [from.x + claw, from.y + 10],
          [from.x + claw + 0.8, from.y + 11.6],
        ],
        0.9,
        M.goldLight,
      );
  }
  for (let k = 5; k < LENGTH - 2; k += 4) {
    const [px, py] = back[k];
    shape(
      [
        [px - 1.8, py + 1],
        [px - 0.8, py - 3.2],
        [px + 1.8, py + 1],
      ],
      M.goldLight,
      0.7,
    );
  }
  shape([...back, ...[...front].reverse()], base, 1);
  shape([...follow(0.35), ...[...front].reverse()], belly);
  for (let k = 3; k < LENGTH - 1; k += 3) {
    const [from, over] = [follow(-0.7)[k], follow(0.3)[k]];
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.quadraticCurveTo(from[0] + 2, (from[1] + over[1]) / 2, over[0], over[1]);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = dark;
    ctx.stroke();
  }
  thread(r, follow(-0.72), 0.8, light);

  const neck = spine[LENGTH];
  const hx = neck.x + 1,
    hy = neck.y - 3;
  // Mane first, then antlers, so the face stays clear.
  for (let k = 0; k < 6; k++) {
    const root = hy - 6 + k * 2.2;
    const wave = Math.sin(time * 2 + k) * 1.2;
    shape(
      [
        [hx - 1, root - 1.3],
        [hx - 7, root - 1 + wave * 0.5],
        [hx - 12 + (k % 2) * 2.5, root + 1.4 + wave],
        [hx - 6, root + 1.2 + wave * 0.5],
        [hx - 1, root + 1.5],
      ],
      k % 2 ? mane : M.paperLight,
      0.5,
    );
  }
  for (const [dx, tall] of [
    [-2.5, 9],
    [3, 8],
  ]) {
    const horn = [
      [hx + dx, hy - 5],
      [hx + dx - 1.6, hy - 5 - tall * 0.5],
      [hx + dx - 0.6, hy - 5 - tall],
    ] as const;
    const branch = [
      [hx + dx - 1.4, hy - 5 - tall * 0.5],
      [hx + dx - 4, hy - 5 - tall * 0.8],
    ] as const;
    for (const [wide, color] of [
      [2.6, M.ink],
      [1.2, M.paperLight],
    ] as const) {
      thread(r, horn, wide, color);
      thread(r, branch, wide, color);
    }
  }
  const head = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(hx - 5 - grow, hy);
    ctx.bezierCurveTo(hx - 6 - grow, hy - 8 - grow, hx + 5, hy - 8 - grow, hx + 8, hy - 3 - grow);
    ctx.bezierCurveTo(hx + 11, hy - 2.4 - grow, hx + 13, hy - 4 - grow, hx + 16, hy - 3 - grow);
    ctx.bezierCurveTo(
      hx + 19 + grow,
      hy - 2,
      hx + 18 + grow,
      hy + 4 + grow,
      hx + 15,
      hy + 4 + grow,
    );
    ctx.bezierCurveTo(hx + 10, hy + 5 + grow, hx, hy + 7 + grow, hx - 5 - grow, hy);
    ctx.closePath();
  };
  head(1);
  ctx.fillStyle = M.ink;
  ctx.fill();
  head(0);
  ctx.fillStyle = shade(r, [0, hy - 6, 0, hy + 5], [light, base, base, belly]);
  ctx.fill();
  thread(
    r,
    [
      [hx + 6, hy + 2.4],
      [hx + 11, hy + 1.8],
      [hx + 16, hy + 2.2],
    ],
    0.7,
    dark,
  );
  disc(r, hx + 15.4, hy - 1.6, 0.7, 0.45, M.ink);
  // Asleep the eye is a line. Awake it looks at whoever knocked.
  if (awake) {
    disc(r, hx + 3.4, hy - 2.4, 2.5, 2.3, M.paperLight);
    disc(r, hx + 4.2, hy - 2.2, 1.1, 1.4, M.ink);
  } else
    thread(
      r,
      [
        [hx + 1, hy - 1.6],
        [hx + 3.2, hy - 0.8],
        [hx + 5.4, hy - 1.6],
      ],
      0.9,
      M.ink,
    );
  // Whiskers trail in the wind.
  for (const side of [-1, 1])
    thread(
      r,
      along(12, (out) => [
        hx + 15 + out * 11,
        hy + (side < 0 ? 0 : 3) + Math.sin(out * 5 + time * 2 + side) * 2 * out + out * 3 * side,
      ]),
      0.7,
      M.paperLight,
    );
  if (!awake) return;
  // It breathes a small string of lights.
  for (let k = 0; k < 4; k++) {
    const age = (time * 0.9 + k / 4) % 1;
    disc(r, hx + 22 + age * 20, hy + 2 - age * 14, 1.6, 1.35, k % 2 ? M.goldLight : mane);
  }
}
