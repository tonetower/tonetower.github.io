import { M } from './palette.ts';
import { brush, disc, type Context } from './paint.ts';
// A long, wavy sky dragon. Two of them live at home once somebody has earned them.

const SCALES = {
  jade: { base: '#4fa88f', light: '#a3e0c0', dark: '#2b6a70', belly: '#f3e3b4', mane: '#ff9f8f' },
  gold: { base: '#e8a94f', light: '#ffe08f', dark: '#a9603a', belly: '#fff0c4', mane: '#e0564f' },
};
const LENGTH = 58;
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
  const spine = Array.from({ length: LENGTH }, (_, k) => {
    const along = k / (LENGTH - 1);
    return {
      x: x - 27 + k * 0.72,
      y: y - 3 - along ** 3 * 9 + Math.sin(k * 0.27 - time * 1.6) * (6.5 - along * 3.5),
      size: 1.2 + Math.sin(Math.min(1, along * 0.86 + 0.1) * Math.PI * 0.62) * 3.1,
    };
  });
  // The tail ends in a tuft of silk.
  const [tail] = spine;
  for (const [dx, dy, w] of [
    [-6, -3, 7],
    [-8, 0, 8],
    [-5, 3, 6],
  ])
    r(tail.x + dx, tail.y + dy, w, 2, mane);
  // Two short legs with claws
  for (const at of [17, 38]) {
    const from = spine[at];
    r(from.x - 1, from.y + 2, 5, 8, M.ink);
    r(from.x, from.y + 2, 3, 7, dark);
    r(from.x - 2, from.y + 8, 7, 3, M.ink);
    for (const claw of [-1, 1, 3]) r(from.x + claw, from.y + 9, 1, 2, M.goldLight);
  }
  for (const { x: at, y: middle, size } of spine)
    disc(r, at, middle, size + 1.2, size + 1.2, M.ink);
  spine.forEach(({ x: at, y: middle, size }, k) => {
    disc(r, at, middle, size, size, k % 4 === 1 ? dark : base);
    r(at - 1, middle - size + 1, 2, 1, light);
    r(at - 1, middle + size - 2, 2, 2, belly);
    if (k % 6 === 3 && k > 5) {
      r(at - 1, middle - size - 3, 3, 3, M.ink);
      r(at, middle - size - 3, 1, 3, M.goldLight);
    }
  });
  const { x: neck, y: top } = spine[LENGTH - 1];
  const hx = Math.round(neck) + 1,
    hy = Math.round(top) - 3;
  // Mane first, then antlers, so the face stays clear.
  for (let k = 0; k < 6; k++)
    r(
      hx - 9 + (k % 2) * 2,
      hy - 6 + k * 2.4 + Math.round(Math.sin(time * 2 + k) * 0.8),
      8,
      2,
      k % 2 ? mane : M.paperLight,
    );
  for (const [dx, tall] of [
    [-3, 9],
    [3, 8],
  ]) {
    r(hx + dx - 1, hy - 6 - tall, 3, tall + 1, M.ink);
    r(hx + dx, hy - 6 - tall, 1, tall + 1, M.paperLight);
    r(hx + dx - 3, hy - 3 - tall, 3, 2, M.ink);
    r(hx + dx - 2, hy - 3 - tall, 2, 1, M.paperLight);
  }
  r(hx - 6, hy - 7, 15, 13, M.ink);
  r(hx + 7, hy - 3, 11, 9, M.ink);
  r(hx - 5, hy - 6, 13, 11, base);
  r(hx - 5, hy - 6, 13, 2, light);
  r(hx + 7, hy - 2, 10, 5, base);
  r(hx + 7, hy - 2, 10, 1, light);
  r(hx + 6, hy + 3, 10, 2, belly);
  r(hx + 14, hy - 4, 3, 3, M.ink);
  r(hx + 14, hy - 3, 2, 2, light);
  r(hx + 15, hy - 1, 1, 1, M.ink);
  // Asleep the eye is a line. Awake it looks at whoever knocked.
  if (awake) {
    r(hx + 1, hy - 4, 5, 5, M.paperLight);
    r(hx + 3, hy - 3, 2, 3, M.ink);
  } else r(hx + 1, hy - 1, 5, 1, M.ink);
  r(hx + 1, hy - 5, 5, 1, dark);
  // Whiskers trail in the wind.
  for (const side of [0, 1])
    for (let k = 0; k < 13; k++)
      r(
        hx + 15 + k * 0.8,
        hy + side * 3 + Math.sin(k * 0.42 + time * 2 + side) * 2.2 + k * 0.25 * (side ? 1 : -1),
        1,
        1,
        M.paperLight,
      );
  if (!awake) return;
  // It breathes a small string of lights.
  for (let k = 0; k < 4; k++) {
    const age = (time * 0.9 + k / 4) % 1;
    disc(r, hx + 22 + age * 20, hy + 2 - age * 14, 1.6, 1.6, k % 2 ? M.goldLight : mane);
  }
}
