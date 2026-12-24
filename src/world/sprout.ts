import { INK } from './palette.ts';
import { BLUSH } from './guest-heads.ts';
import { ball, flat, pebble, solid, spot, stroke, tube, type Tones } from './guest-shapes.ts';
import { brush, cached, disc, stamp, type Context } from './paint.ts';
// The traveller: a small seed with a coat, a scarf, a satchel and two leaves that show the mood.
export type Mood = 'calm' | 'listen' | 'happy' | 'sad';
export interface SproutPose {
  time?: number;
  reduced?: boolean;
  mood?: Mood;
  walking?: boolean;
  seated?: boolean;
  direction?: number;
  lift?: number;
  // When the New Year comes, spring comes too: from 0 to 1 a small plum blossom grows between its leaves.
  bloom?: number;
}

const SEED: Tones = ['#fff1cf', '#ffe3ac', '#e6ae62'];
const COAT: Tones = ['#7bc4b0', '#52a09c', '#38757f'];
const SCARF: Tones = ['#ffbeb0', '#e88d83', '#c0606a'];
const LEATHER: Tones = ['#c38363', '#9c6450', '#714240'];
const LEAF: Tones = ['#c3dc98', '#86b57c', '#4f8468'];

interface Frame {
  mood: Mood;
  walking: boolean;
  seated: boolean;
  step: number;
  bob: number;
  scarf: number;
  scarfEnd: number;
  sway: number;
  blink: boolean;
  bloom: number;
}
type Box = readonly [x: number, y: number, width: number, height: number];
const box =
  ([x, y, width, height]: Box, round: number) =>
  (ctx: Context) =>
    ctx.roundRect(x, y, width, height, round);

function drawLegs(ctx: Context, { step, walking, seated }: Frame) {
  if (seated) {
    for (const x of [-6, 3]) solid(ctx, box([x, -3, 5, 3], 1.2), LEATHER, 0.7);
    return;
  }
  for (const [side, offset] of [
    [-1, -step],
    [1, step],
  ]) {
    const x = side * 3 - 2 + offset,
      y = walking && offset > 1 ? -1 : 0;
    solid(ctx, box([x, y - 5, 4, 3], 0.6), ['#7a6478', '#5d4a5c', '#433548'], 0.7);
    solid(ctx, box([x, y - 2.2, 5, 2.2], 1), LEATHER, 0.6);
  }
}

function drawCoat(ctx: Context) {
  const coat = (c: Context) => {
    c.moveTo(-4.6, -14);
    c.lineTo(5.4, -14);
    c.quadraticCurveTo(7.2, -9, 8, -3.8);
    c.quadraticCurveTo(8, -3, 7.2, -3);
    c.lineTo(-6.4, -3);
    c.quadraticCurveTo(-7.2, -3, -7.2, -3.8);
    c.quadraticCurveTo(-6.4, -9, -4.6, -14);
  };
  solid(ctx, coat, COAT, 1.6);
  ctx.save();
  ctx.beginPath();
  coat(ctx);
  ctx.clip();
  spot(ctx, [-5, -9], [2, 6], COAT[0], 0.1);
  flat(ctx, (c) => c.rect(-9, -4.3, 20, 1.3), SEED[1]);
  stroke(
    ctx,
    [
      [-4.4, -13],
      [5, -6.4],
    ],
    1.2,
    LEATHER[1],
  );
  ctx.restore();
  stroke(
    ctx,
    [
      [1.5, -11],
      [1.5, -5.4],
    ],
    0.7,
    COAT[2],
  );
  for (const y of [-11.4, -6]) spot(ctx, [2.7, y], [0.6, 0.6], SEED[1]);
  // The satchel hangs at the hip.
  solid(ctx, box([4, -9, 6, 5], 1), LEATHER, 0.8);
  flat(ctx, box([4, -9, 6, 2.2], 0.9), LEATHER[0]);
  spot(ctx, [7.2, -6.6], [0.6, 0.6], SEED[2]);
}

function drawArms(ctx: Context, { mood, step }: Frame) {
  for (const side of [-1, 1]) {
    const sleeve: Tones = side < 0 ? ['#a3dccb', COAT[0], COAT[1]] : [COAT[1], '#478e91', COAT[2]];
    if (mood === 'happy') {
      solid(ctx, box([side * 9.6 - 1.2, -21, 2.4, 3], 1.1), SEED, 0.5);
      tube(
        ctx,
        [
          [side * 7.4, -12.6],
          [side * 9.2, -14.6],
          [side * 9.6, -18],
        ],
        2.6,
        sleeve,
      );
      continue;
    }
    const swing = (step * side) / 2;
    const x = side < 0 ? -9 : 7;
    solid(ctx, box([x, -9 + swing, 3, 3.4], 1.2), [SEED[0], SEED[1], SEED[2]], 0.6);
    solid(ctx, box([x, -13 + swing, 3, 5.4], 1.1), sleeve, 0.8);
  }
}

function drawHead(ctx: Context, y: number, { mood, blink }: Frame) {
  const head = (c: Context) => c.roundRect(-7, y - 5, 14, 11, [3.8, 3.8, 2.8, 2.8]);
  solid(ctx, head, SEED, 1.7);
  ctx.save();
  ctx.beginPath();
  head(ctx);
  ctx.clip();
  spot(ctx, [-4, y - 2.6], [3.4, 2.2], SEED[0]);
  // A rim along the crown, where the leaves grow
  flat(ctx, (c) => c.rect(-7, y - 5, 14, 1.1), '#f3c884');
  ctx.restore();
  for (const x of [-2.5, 3.5]) {
    if (mood === 'happy')
      stroke(
        ctx,
        [
          [x - 1.3, y + 0.7],
          [x, y - 1.1],
          [x + 1.3, y + 0.7],
        ],
        1,
        INK,
      );
    else if (blink) flat(ctx, box([x - 1.2, y + 0.9, 2.4, 0.9], 0.4), INK);
    else flat(ctx, box([x - 0.6, y - 1, 1.2, 3], 0.6), INK);
  }
  for (const x of [-5, 5]) spot(ctx, [x, y + 2.6], [1.1, 0.7], BLUSH);
  if (mood === 'happy') flat(ctx, (c) => c.arc(0.5, y + 2.2, 1.6, 0, Math.PI), '#a34a4d');
  else
    stroke(
      ctx,
      [
        [-0.4, y + (mood === 'sad' ? 3.9 : 2.5)],
        [0.5, y + (mood === 'sad' ? 3.2 : 3)],
        [1.4, y + (mood === 'sad' ? 3.9 : 2.5)],
      ],
      0.8,
      '#b3734f',
    );
}

function drawScarf(ctx: Context, { walking, scarf, scarfEnd }: Frame) {
  const pull = walking ? 2 : 0;
  tube(
    ctx,
    [
      [-5, -14],
      [-8 - pull, -13.4 + scarf],
      [-11 - pull, -12.6 + (scarf + scarfEnd) / 2],
      [-13.4 - pull, -12 + scarfEnd],
    ],
    2.2,
    SCARF,
  );
  solid(ctx, box([-6, -15.4, 13, 2.6], 1.2), SCARF, 0.7);
  flat(ctx, box([-5.4, -15.2, 7, 0.9], 0.4), SCARF[0]);
}

// Leaves up to listen, down when an answer was wrong.
function drawLeaves(ctx: Context, y: number, { mood, sway }: Frame) {
  const rise = { calm: 0, listen: 2, happy: 1, sad: -2 }[mood];
  const [left, right] = [y - 11 - rise, y - 13 - rise];
  tube(
    ctx,
    [
      [1, y - 6],
      [1, y - 10.6],
    ],
    1.6,
    ['#6da275', '#497969', '#355a55'],
  );
  for (const [points, vein] of [
    [
      [
        [0.6, y - 9.6],
        [-2, left + 1.8],
        [-6 + sway, left + 1],
        [-6.4 + sway, left - 1.4],
        [-3 + sway, left - 2.4],
        [0, left],
      ],
      [
        [-0.4, y - 9.8],
        [-4.6 + sway, left - 0.6],
      ],
    ],
    [
      [
        [1.4, y - 10],
        [2.4, right - 0.6],
        [5 + sway, right - 2.8],
        [8.6 + sway, right - 1.6],
        [8 + sway, right + 1],
        [4.4 + sway, right + 2],
      ],
      [
        [2, y - 10.4],
        [6.8 + sway, right - 0.8],
      ],
    ],
  ] as const) {
    solid(ctx, pebble(points), LEAF, 0.9);
    stroke(ctx, vein, 0.5, LEAF[2]);
  }
}

const PETAL: Tones = ['#fff0f0', '#ffb9c4', '#e0708c'];
// It grows out between the leaves on a stalk of its own.
function drawBlossom(ctx: Context, y: number, { bloom, sway }: Frame) {
  if (!bloom) return;
  const [cx, cy] = [1.2 + sway * 0.8, y - 11 - bloom * 9];
  tube(
    ctx,
    [
      [1, y - 9.6],
      [0.6, (y - 10 + cy) / 2],
      [cx, cy],
    ],
    1.3,
    ['#8fbf86', '#6da275', '#497969'],
  );
  const size = 1 + bloom * 1.5;
  for (let k = 0; k < 5; k++) {
    const turn = (k / 5) * Math.PI * 2 - Math.PI / 2;
    const place = [cx + Math.cos(turn) * size, cy + Math.sin(turn) * size] as const;
    ball(ctx, place, [size * 0.8, size * 0.8], PETAL, { shine: 0.5 });
  }
  spot(ctx, [cx, cy], [size * 0.5, size * 0.5], '#f7c14f');
}

const SHEET = { width: 48, height: 56, x: 24, y: 48 };
export function drawSprout(
  ctx: Context,
  x: number,
  y: number,
  {
    time = 0,
    reduced = false,
    mood = 'calm',
    walking = false,
    seated = false,
    direction = 1,
    lift = 0,
    bloom = 0,
  }: SproutPose = {},
) {
  const t = reduced ? 0 : time;
  const strides = walking && !reduced;
  const beat = strides ? Math.floor(t * 10) % 6 : 0;
  // Coat, scarf and leaves move in one round, so that a few drawings are enough for all of it.
  const turn = ((strides ? beat / 6 : Math.floor(t * 8) / 24) % 1) * Math.PI * 2;
  const frame: Frame = {
    mood,
    walking: strides,
    seated,
    step: strides ? [-3, -1, 1, 3, 1, -1][beat] : 0,
    bob: strides ? [0, -1, -2, 0, -1, -2][beat] : Math.sin(turn) > 0.3 ? -1 : 0,
    scarf: Math.round(Math.sin(turn)),
    scarfEnd: Math.round(Math.sin(turn - 1.1) * 1.6),
    sway: Math.round(Math.sin(turn + 0.8) * 0.9),
    blink: t % 4.3 > 4.14,
    bloom: Math.round(bloom * 6) / 6,
  };
  if (!seated) {
    // The shadow stays on the ground while a hop lifts the body.
    disc(brush(ctx), x, y, 12, 1.6, 'rgba(10,17,34,.35)');
  }
  const side = direction < 0 ? -1 : 1;
  const sprite = cached(
    ['sprout', side, ...Object.values(frame)].join(),
    SHEET.width,
    SHEET.height,
    (layer) => {
      layer.translate(SHEET.x, SHEET.y);
      layer.scale(side, 1);
      drawLegs(layer, frame);
      layer.translate(0, frame.bob);
      drawCoat(layer);
      drawArms(layer, frame);
      const head = -21 + (mood === 'sad' ? 1 : 0);
      drawHead(layer, head, frame);
      drawScarf(layer, frame);
      drawLeaves(layer, head, frame);
      drawBlossom(layer, head, frame);
    },
  );
  stamp(ctx, sprite, x - SHEET.x, y - SHEET.y - lift);
}
