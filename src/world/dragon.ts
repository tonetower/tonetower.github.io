import { INK } from './palette.ts';
import { BLUSH, HORN } from './guest-heads.ts';
import {
  ball,
  flame,
  pebble,
  polygon,
  solid,
  spot,
  stroke,
  tube,
  type Tones,
} from './guest-shapes.ts';
import { M } from './palette.ts';
import { brush, clamp, disc, glow, thread, type Context } from './paint.ts';
// A long sky dragon that follows any line it is given: around a tower, or around the moon.

const FIRE: readonly Tones[] = [
  ['#ff9c8a', '#ec5a50', '#ac3547'],
  ['#ffb98c', '#ff8a5c', '#cf5648'],
  ['#fff0b0', '#ffc058', '#dd8a3e'],
];
const SCALES = {
  jade: {
    base: '#55b094',
    light: '#a3e0c0',
    dark: '#2f7478',
    belly: '#f7e8bc',
    plate: '#d6b47c',
    fire: FIRE,
  },
  gold: {
    base: '#f3ac48',
    light: '#ffe28e',
    dark: '#c06a30',
    belly: '#fff6da',
    plate: '#e2b878',
    fire: FIRE,
  },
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
  const { base, light, dark, belly, plate, fire } = SCALES[colors];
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
      // The tail ends in a tuft of fire.
      const [x, y] = spine[0];
      const back = turnAt(0) - Math.PI / 2;
      for (const [spread, long, color] of [
        [-0.75, 2.6, fire[1]],
        [0.75, 2.6, fire[0]],
        [-0.3, 3.4, fire[0]],
        [0.3, 3.6, fire[2]],
      ] as const)
        flame(
          ctx,
          [x, y],
          back + spread + Math.sin(time * 2 + spread * 4) * 0.14,
          size * long,
          color,
          spread < 0 ? -0.24 : 0.24,
        );
    }
    const strip = (edges: (roll: number) => readonly [number, number], fill: string) => {
      const [one, other] = [0, 1].map((edge) => joints.map((k) => side(k, edges(rollAt(k))[edge])));
      shape([...one, ...other.reverse()], fill);
    };
    // One curl of the mane after the other, all the way down the back
    const crest = (ridge: boolean) => {
      for (const k of joints) {
        if (k % 2 || k < 2 || k > last - 2) continue;
        if (bends && (k - from < 3 || to - k < 3)) continue;
        const roll = rollAt(k);
        // Seen from above, the crest runs down the middle of the back.
        if (Math.abs(roll) < 0.8 !== ridge) continue;
        const lean = roll * (0.86 + Math.sin(time * 2.4 - k * 0.7) * 0.1);
        flame(
          ctx,
          side(k, -roll * 0.72),
          turnAt(k) + (roll < 0 ? Math.PI : 0) - lean,
          (thick(k) * 0.7 + size * 1.25) * Math.max(0.55, Math.abs(roll)),
          fire[(k / 2) % 3],
          roll < 0 ? -0.34 : 0.34,
        );
      }
    };
    crest(false);
    const edge = (across: number) => joints.map((k) => side(k, across));
    const ends = bends ? [from, to].filter((k) => k > 0 && k < last - 1) : [];
    for (const k of ends) disc(r, spine[k][0], spine[k][1], thick(k) + 1, thick(k) + 0.75, M.ink);
    // Only the long sides are inked, so a body cut in two by the moon shows no seam.
    for (const across of [-1, 1]) thread(r, edge(across), 2, M.ink);
    for (const k of ends) disc(r, spine[k][0], spine[k][1], thick(k), thick(k) - 0.25, base);
    shape([...edge(-1), ...edge(1).reverse()], base);
    const under = (roll: number) => (roll > 0 ? 1 - roll * 0.72 : -1 - roll * 0.72);
    strip((roll) => (roll > 0 ? [under(roll) - 0.3, 1] : [-1, under(roll) + 0.3]), dark);
    strip((roll) => (roll > 0 ? [under(roll), 1] : [-1, under(roll)]), belly);
    strip(
      (roll) => [clamp(-roll * 0.8 - 0.2, -0.98, 1), clamp(-roll * 0.8 + 0.1, -1, 0.98)],
      light,
    );
    const mark = (points: readonly Place[], width: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      ctx.quadraticCurveTo(...points[1], ...points[2]);
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    for (const k of joints) {
      if (k < 2 || k === last) continue;
      const roll = rollAt(k),
        facing = Math.sign(roll),
        next = Math.min(last, k + 1);
      if (Math.abs(roll) < 0.55) continue;
      // Scales lie in two rows on the back, and plates cross the belly.
      const row = k % 2 ? -0.42 : 0.02;
      mark(
        [side(k, facing * (row - 0.2)), side(next, facing * row), side(k, facing * (row + 0.2))],
        size * 0.13,
        dark,
      );
      if (k % 2)
        mark(
          [side(k, under(roll) + facing * 0.08), side(next, facing * 0.62), side(k, facing * 0.92)],
          size * 0.1,
          plate,
        );
    }
    crest(true);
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
      tube(ctx, [[x, y], knee, paw], size * 0.66, [light, base, dark]);
      for (const claw of [-0.75, 0, 0.75])
        ball(
          ctx,
          [
            paw[0] + Math.cos(bend + claw) * size * 0.42,
            paw[1] + Math.sin(bend + claw) * size * 0.42,
          ],
          [size * 0.2, size * 0.2],
          HORN,
          { shine: 0 },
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
  ctx.scale(size / 6.6, (size / 6.6) * (roll < 0 ? Math.min(roll, -0.7) : Math.max(roll, 0.7)));
  drawHead(ctx, { time, awake, colors });
  ctx.restore();
}

// The head looks along the x axis, with the neck at the origin.
function drawHead(
  ctx: Context,
  { time, awake, colors }: { time: number; awake: boolean; colors: keyof typeof SCALES },
) {
  const { base, light, dark, belly, plate, fire } = SCALES[colors];
  const skin: Tones = [light, base, dark];
  // Mane first, then antlers, so the face stays clear.
  for (let k = 0; k < 9; k++) {
    const turn = -0.35 - k * 0.29;
    const wave = Math.sin(time * 2.2 + k * 0.8) * 0.1;
    flame(
      ctx,
      [1 + Math.sin(turn) * 5, -0.5 - Math.cos(turn) * 7],
      turn + wave,
      15 + (k % 3) * 3,
      fire[k % 3],
      k > 4 ? -0.32 : 0.32,
    );
  }
  for (const [x, y] of [
    [8, -8],
    [2.4, -8],
  ]) {
    const antler = (points: readonly Place[]) =>
      tube(
        ctx,
        points.map(([px, py]) => [x + px, y + py] as const),
        1.9,
        HORN,
      );
    antler([
      [-2, -7],
      [1.4, -9],
      [2.4, -12.6],
    ]);
    antler([
      [0, 0],
      [-1.4, -6],
      [-5, -9.6],
      [-6, -13.4],
    ]);
  }
  solid(
    ctx,
    pebble([
      [0, -5],
      [-4, -12],
      [-9.4, -12.4],
      [-7, -6],
      [-3, -2],
    ]),
    skin,
    0.9,
  );
  // Jaw and beard
  for (const [x, turn, long] of [
    [6, 2.9, 7.6],
    [10.4, 2.7, 6.4],
  ])
    flame(ctx, [x, 7], -turn + Math.sin(time * 2 + x) * 0.1, long, fire[1]);
  solid(
    ctx,
    pebble([
      [1, 3],
      [12, 3.6],
      [22, 2],
      [22.6, 6],
      [15, 8.8],
      [4, 9],
    ]),
    [belly, belly, plate],
    0.8,
  );
  solid(
    ctx,
    pebble([
      [-7, 0],
      [-5, -8],
      [3, -11.6],
      [11, -9.4],
      [16, -5.6],
      [21, -8.2],
      [26.6, -6],
      [27, 0.4],
      [21, 3.8],
      [12, 4.6],
      [4, 8.4],
      [-5, 6.6],
    ]),
    skin,
    1.6,
  );
  spot(ctx, [0, -6.6], [4.4, 2], light, -0.4);
  spot(ctx, [22, -5.4], [2.6, 1.3], light, 0.1);
  spot(ctx, [24.8, -3.4], [0.9, 0.7], INK, 0.4);
  stroke(
    ctx,
    [
      [9, 5.4],
      [14, 3.6],
      [20, 3],
      [25.4, 0.8],
    ],
    1,
    INK,
  );
  solid(
    ctx,
    polygon([
      [19, 2.8],
      [21.8, 2.2],
      [20.8, 5.6],
    ]),
    ['#ffffff', '#fffaf0', '#fffaf0'],
    0,
  );
  spot(ctx, [5.4, 2.2], [2.4, 1.4], BLUSH);
  // Asleep the eye is a line. Awake it looks at whoever knocked.
  if (awake) {
    spot(ctx, [8.4, -3], [3.6, 3.7], INK);
    spot(ctx, [8.5, -2.9], [2.9, 3], '#fffaf0');
    spot(ctx, [9.4, -2.6], [1.7, 2.3], INK);
    spot(ctx, [8.8, -3.6], [0.65, 0.75], '#ffffff');
  } else
    stroke(
      ctx,
      [
        [5.4, -3],
        [8.4, -1.4],
        [11.4, -3],
      ],
      1.3,
      INK,
    );
  tube(
    ctx,
    [
      [4.4, -7],
      [8.6, -8.4],
      [13, -5.6],
    ],
    1.7,
    fire[1],
  );
  // Whiskers trail in the wind.
  const drift = Math.sin(time * 2) * 1.4;
  for (const whisker of [
    [
      [23, -5],
      [30, -9 + drift * 0.4],
      [24, -18 + drift * 0.7],
      [12, -20 + drift],
      [7, -26 + drift],
    ],
    [
      [23, 2],
      [30, 5 - drift * 0.4],
      [27, 13 - drift * 0.7],
      [16, 13.4 - drift],
      [11, 18 - drift],
    ],
  ] as const) {
    stroke(ctx, whisker, 2.6, INK);
    stroke(ctx, whisker, 1.2, '#fff0b8');
  }
}
