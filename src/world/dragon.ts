import { M } from './palette.ts';
import { along, brush, clamp, disc, glow, shade, thread, type Context } from './paint.ts';
// A long sky dragon that follows any line it is given: around a tower, or around the moon.

const SCALES = {
  jade: { base: '#4fa88f', light: '#a3e0c0', dark: '#2b6a70', belly: '#f3e3b4', mane: '#ff9f8f' },
  gold: { base: '#f0a548', light: '#ffe9a8', dark: '#b0562f', belly: '#fff3cf', mane: '#ef5f52' },
};
type Place = readonly [x: number, y: number];
export interface Dragon {
  // From the tail to the neck
  spine: readonly Place[];
  size: number;
  time: number;
  colors: keyof typeof SCALES;
  awake?: boolean;
  glowing?: boolean;
  // Which joints of the spine are in view, for a body that winds around something.
  shown?: (joint: number) => boolean;
  // Where the body goes out of view around a corner, it ends in a bend and not in a cut.
  bends?: boolean;
}

const rollOf = (turn: number) => clamp(Math.cos(turn) * 1.7, -1, 1);

export function drawDragon(
  ctx: Context,
  {
    spine,
    size,
    time,
    colors,
    awake = true,
    glowing = false,
    shown = () => true,
    bends = false,
  }: Dragon,
) {
  const r = brush(ctx);
  const { base, light, dark, belly, mane } = SCALES[colors];
  const last = spine.length - 1;
  const turnAt = (k: number) => {
    const before = spine[Math.max(0, k - 1)],
      after = spine[Math.min(last, k + 1)];
    return Math.atan2(after[1] - before[1], after[0] - before[0]);
  };
  // The belly stays below, whichever way the dragon flies. In a bend the body rolls over,
  // so 1 is flying right, -1 is flying left, and at 0 only the back is in view.
  const rollAt = (k: number) => rollOf(turnAt(k));
  const thick = (k: number) =>
    size * (0.24 + 0.86 * Math.sin(Math.min(1, (k / last) * 0.86 + 0.08) * Math.PI * 0.62));
  const side = (k: number, across: number): Place => {
    const turn = turnAt(k),
      out = thick(k) * across;
    return [spine[k][0] - Math.sin(turn) * out, spine[k][1] + Math.cos(turn) * out];
  };
  const shape = (points: readonly Place[], fill: string) => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  // A lick of silk: it leaves the body steeply and bends back with the wind.
  const flame = (a: Place, tip: Place, c: Place, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo((a[0] + tip[0]) / 2, (a[1] + tip[1]) / 2, tip[0], tip[1]);
    ctx.quadraticCurveTo(c[0], c[1] * 0.5 + tip[1] * 0.5, c[0], c[1]);
    ctx.closePath();
    ctx.lineWidth = 1.3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = M.ink;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const runs: [from: number, to: number][] = [];
  for (let k = 0; k <= last; k++) {
    if (!shown(k)) continue;
    const run = runs.at(-1);
    if (run && run[1] === k - 1) run[1] = k;
    else runs.push([k, k]);
  }
  for (const [from, to] of runs) {
    if (to === from) continue;
    const joints = Array.from({ length: to - from + 1 }, (_, k) => from + k);
    if (glowing)
      for (const k of joints)
        if (k % 9 === 0) glow(ctx, spine[k][0], spine[k][1], size * 8, '#ff9c4a', 0.4);
    if (from === 0) {
      // The tail ends in a tuft of silk.
      const [x, y] = spine[0];
      const turn = turnAt(0) + Math.PI;
      for (const [spread, long] of [
        [-0.5, 2.3],
        [0, 2.9],
        [0.5, 2.2],
      ]) {
        const sway = turn + spread + Math.sin(time * 2 + spread * 4) * 0.14;
        const tip: Place = [x + Math.cos(sway) * size * long, y + Math.sin(sway) * size * long];
        flame(side(0, -1.4), tip, side(0, 1.4), mane);
      }
    }
    const strip = (edges: (roll: number) => readonly [number, number], fill: string) => {
      const [one, other] = [0, 1].map((edge) => joints.map((k) => side(k, edges(rollAt(k))[edge])));
      shape([...one, ...other.reverse()], fill);
    };
    const spikes = (ridge: boolean) => {
      for (const k of joints) {
        if (k % 4 || k < 4 || k > last - 2) continue;
        if (bends && (k - from < 3 || to - k < 3)) continue;
        const roll = rollAt(k);
        // Seen from above, the crest runs down the middle of the back.
        if (Math.abs(roll) < 0.8 !== ridge) continue;
        const [a, c] = [side(k - 1, -roll * 0.8), side(Math.min(last, k + 1), -roll * 0.8)];
        const turn = turnAt(k),
          tall = (thick(k) + size * 0.85) * roll;
        const tip: Place = [
          spine[k][0] + Math.sin(turn) * tall - Math.cos(turn) * size * 1.1,
          spine[k][1] - Math.cos(turn) * tall - Math.sin(turn) * size * 1.1,
        ];
        flame(a, tip, c, k % 8 ? M.goldLight : mane);
      }
    };
    spikes(false);
    const edge = (across: number) => joints.map((k) => side(k, across));
    const ends = bends ? [from, to].filter((k) => k > 0 && k < last - 1) : [];
    for (const k of ends) disc(r, spine[k][0], spine[k][1], thick(k) + 1, thick(k) + 0.75, M.ink);
    // Only the long sides are inked, so a body cut in two by the moon shows no seam.
    for (const across of [-1, 1]) thread(r, edge(across), 2, M.ink);
    for (const k of ends) disc(r, spine[k][0], spine[k][1], thick(k), thick(k) - 0.25, base);
    shape([...edge(-1), ...edge(1).reverse()], base);
    strip((roll) => (roll > 0 ? [1 - roll * 0.7, 1] : [-1, -1 - roll * 0.7]), belly);
    strip((roll) => [clamp(-roll - 0.24, -0.98, 1), clamp(-roll + 0.24, -1, 0.98)], light + 'b0');
    for (const k of joints) {
      if (k % 2 || k < 2 || k === last) continue;
      const roll = rollAt(k);
      const [top, foot] = [
        side(k, clamp(-roll, -0.55, 0.55) - 0.42 * (1 - Math.abs(roll))),
        side(k, roll * 0.3 + 0.42 * (1 - Math.abs(roll))),
      ];
      const [mx, my] = side(Math.min(last, k + 1), -roll * 0.1);
      ctx.beginPath();
      ctx.moveTo(top[0], top[1]);
      ctx.quadraticCurveTo(mx, my, foot[0], foot[1]);
      ctx.lineWidth = size * 0.17;
      ctx.lineCap = 'round';
      ctx.strokeStyle = dark + 'b0';
      ctx.stroke();
    }
    spikes(true);
    // Two pairs of short legs, held close in flight
    for (const share of [0.36, 0.78]) {
      const k = Math.round(share * last);
      if (k < from || k > to) continue;
      const roll = rollAt(k);
      if (Math.abs(roll) < 0.35) continue;
      const long = size * Math.abs(roll),
        down = Math.sign(roll);
      const [x, y] = side(k, 0.6 * roll);
      const turn = turnAt(k) + down * (2.1 + Math.sin(time * 1.6 + k) * 0.12);
      const knee: Place = [x + Math.cos(turn) * long * 1.2, y + Math.sin(turn) * long * 1.2];
      const bend = turn - down * 1.1;
      const paw: Place = [knee[0] + Math.cos(bend) * long, knee[1] + Math.sin(bend) * long];
      thread(r, [[x, y], knee, paw], size * 0.95, M.ink);
      thread(r, [[x, y], knee, paw], size * 0.6, base);
      for (const claw of [-0.7, 0, 0.7])
        thread(
          r,
          [
            paw,
            [
              paw[0] + Math.cos(bend + claw) * size * 0.6,
              paw[1] + Math.sin(bend + claw) * size * 0.6,
            ],
          ],
          size * 0.2,
          M.goldLight,
        );
    }
  }
  if (shown(last)) drawDragonHead(ctx, { spine, size, time, colors, awake });
}

// On its own for a dragon who lies still and only looks around
export function drawDragonHead(
  ctx: Context,
  { spine, size, time, colors, awake = true }: Omit<Dragon, 'glowing' | 'shown' | 'bends'>,
) {
  const last = spine.length - 1;
  const [[fromX, fromY], [x, y]] = [spine[last - 1], spine[last]];
  const turn = Math.atan2(y - fromY, x - fromX);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const roll = rollOf(turn);
  ctx.scale(size / 4.2, (size / 4.2) * (roll < 0 ? Math.min(roll, -0.7) : Math.max(roll, 0.7)));
  drawHead(ctx, { time, awake, colors });
  ctx.restore();
}

// The head looks along the x axis, with the neck at the origin.
function drawHead(
  ctx: Context,
  { time, awake, colors }: { time: number; awake: boolean; colors: keyof typeof SCALES },
) {
  const r = brush(ctx);
  const { base, light, dark, belly, mane } = SCALES[colors];
  // Mane first, then antlers, so the face stays clear.
  for (let k = 0; k < 8; k++) {
    const root = -7.4 + k * 1.95;
    const wave = Math.sin(time * 2.2 + k * 0.8) * 1.6;
    const long = 15 + (k % 3) * 3.4 - Math.abs(k - 3.5) * 1.1;
    ctx.beginPath();
    ctx.moveTo(1, root - 1.9);
    ctx.quadraticCurveTo(-long * 0.55, root - 3.6 + wave, -long, root + 1.5 - wave);
    ctx.quadraticCurveTo(-long * 0.5, root + 1.2 + wave * 0.6, 1, root + 2);
    ctx.closePath();
    ctx.lineWidth = 1.1;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = M.ink;
    ctx.stroke();
    ctx.fillStyle = k % 2 ? mane : M.paperLight;
    ctx.fill();
  }
  for (const [x, tall] of [
    [-2.5, 10],
    [3, 9],
  ]) {
    const horn = [
      [x, -5],
      [x - 3, -5 - tall * 0.5],
      [x - 4, -5 - tall],
    ] as const;
    const branch = [
      [x - 3, -5 - tall * 0.5],
      [x - 6.5, -5 - tall * 0.7],
    ] as const;
    for (const [wide, color] of [
      [2.8, M.ink],
      [1.4, M.paperLight],
    ] as const) {
      thread(r, horn, wide, color);
      thread(r, branch, wide, color);
    }
  }
  const head = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(-5 - grow, 0);
    ctx.bezierCurveTo(-6 - grow, -8 - grow, 5, -8 - grow, 8, -3 - grow);
    ctx.bezierCurveTo(11, -2.4 - grow, 13, -4 - grow, 16, -3 - grow);
    ctx.bezierCurveTo(19 + grow, -2, 18 + grow, 4 + grow, 15, 4 + grow);
    ctx.bezierCurveTo(10, 5 + grow, 0, 7 + grow, -5 - grow, 0);
    ctx.closePath();
  };
  head(1);
  ctx.fillStyle = M.ink;
  ctx.fill();
  head(0);
  ctx.fillStyle = shade(r, [0, -6, 0, 5], [light, base, base, belly]);
  ctx.fill();
  thread(
    r,
    [
      [6, 2.4],
      [11, 1.8],
      [16, 2.2],
    ],
    0.8,
    dark,
  );
  disc(r, 15.4, -1.6, 0.7, 0.45, M.ink);
  // Asleep the eye is a line. Awake it looks at whoever knocked.
  if (awake) {
    disc(r, 3.4, -2.4, 2.5, 2.3, M.paperLight);
    disc(r, 4.2, -2.2, 1.1, 1.4, M.ink);
  } else
    thread(
      r,
      [
        [1, -1.6],
        [3.2, -0.8],
        [5.4, -1.6],
      ],
      0.9,
      M.ink,
    );
  // Whiskers trail in the wind.
  for (const side of [-1, 1])
    thread(
      r,
      along(12, (out) => [
        15 - Math.sin(out * 2.6) * -4 - out * 16,
        (side < 0 ? -2 : 4) + Math.sin(out * 5 + time * 2 + side) * 2.2 * out + out * 7 * side,
      ]),
      0.8,
      M.paperLight,
    );
}
