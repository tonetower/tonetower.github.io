import { INK } from './palette.ts';
import { BLUSH, HORN } from './guest-heads.ts';
import {
  ball,
  flame,
  flat,
  mirrored,
  pebble,
  polygon,
  solid,
  spot,
  stroke,
  tube,
  type Tones,
} from './guest-shapes.ts';
import { brush, cached, disc, stamp, type Context } from './paint.ts';
// A young Nian, the beast of the New Year tales. It hides from light and noise behind wrong doors,
// and by the time the whole tower shines it has learnt to dance.
export type NianMood = 'sneaky' | 'roar' | 'smug' | 'happy' | 'sad';
export interface NianPose {
  time?: number;
  reduced?: boolean;
  mood?: NianMood;
  direction?: number;
  walking?: boolean;
  lift?: number;
}

const FUR: Tones = ['#c4b7f4', '#9486d8', '#6657ac'];
const BELLY = '#cfc4f8';
const FLAMES: readonly Tones[] = [
  ['#ffc09a', '#ff8f62', '#d55f4c'],
  ['#fff0b0', '#ffc058', '#dd8a3e'],
  ['#ff9c8a', '#ec6055', '#ac3a4c'],
];
const MOUTH = '#7a2440';

interface Look {
  mood: NianMood;
  step: number;
  bob: number;
  flick: number;
  blink: boolean;
}

function drawTail(ctx: Context, { flick }: Look) {
  tube(
    ctx,
    [
      [10, -7],
      [16, -6],
      [18, -12 + flick * 0.5],
    ],
    3.4,
    FUR,
  );
  for (const [x, y, tones] of [
    [21, -15 + flick, FLAMES[2]],
    [15.6, -16.4 + flick, FLAMES[0]],
    [18.6, -19 + flick, FLAMES[1]],
  ] as const)
    flame(ctx, [x, y + 3], x > 20 ? 0.6 : x < 16 ? -0.5 : 0, 7, tones);
}
function drawBody(ctx: Context, { step }: Look) {
  ball(ctx, [0, -8], [12, 7], FUR, { shine: 0 });
  spot(ctx, [0, -6.4], [7, 5], BELLY);
  for (const side of [-1, 1]) {
    const y = -3.2 - (step * side < 0 ? 2 : 0);
    ball(ctx, [side * 8.4, y], [4.8, 3.2], FUR, { shine: 0.45 });
    for (const claw of [-2.4, 0, 2.4])
      solid(ctx, (c) => c.ellipse(side * 8.4 + claw, y + 2.4, 0.8, 1, 0, 0, Math.PI * 2), HORN, 0);
  }
}
// Curls of flame all the way around the head
function drawMane(ctx: Context, { flick, mood }: Look) {
  const wild = mood === 'roar' ? 2 : 0;
  for (const [curls, reach, long, first] of [
    [13, 1, 9, 0],
    [12, 0.84, 7.6, 1],
  ])
    for (let k = 0; k < curls; k++) {
      const share = k / (curls - 1);
      const turn = (share - 0.5) * Math.PI * 1.42;
      const wave = (k % 2 ? flick : -flick) * 0.07;
      flame(
        ctx,
        [Math.sin(turn) * 12.4 * reach, 1 - Math.cos(turn) * 8.6 * reach],
        turn * 0.92 + wave,
        long + wild,
        FLAMES[(k + first) % 3],
      );
    }
}

function drawEye(ctx: Context, side: number, { mood, blink }: Look) {
  const x = side * 5.4,
    y = -1.4;
  if (blink || mood === 'happy') {
    const up = mood === 'happy' ? -1.6 : 0.4;
    stroke(
      ctx,
      [
        [x - 2.4, y + 0.8],
        [x, y + up],
        [x + 2.4, y + 0.8],
      ],
      1.2,
      INK,
    );
  } else {
    spot(ctx, [x, y], [2.9, 3.1], INK);
    spot(ctx, [x, y + 0.1], [2.3, 2.5], '#fffaf0');
    const near = side * -0.5;
    spot(ctx, [x + near, y + 0.4], [1.4, 1.9], INK);
    spot(ctx, [x + near - 0.4, y - 0.4], [0.5, 0.6], '#ffffff');
  }
  // Thick brows say what it is up to.
  const angry = mood === 'roar' || mood === 'sneaky';
  const slant = angry ? 1.7 : mood === 'sad' ? -1.6 : -0.4;
  tube(
    ctx,
    mirrored(side, [
      [2.6, -5.6 + slant],
      [5.6, -6.6],
      [8.6, -5.6 - slant * 0.6],
    ]),
    1.6,
    FLAMES[1],
  );
}
function drawFace(ctx: Context, look: Look) {
  const { mood } = look;
  const open = mood === 'roar';
  for (const side of [-1, 1])
    tube(
      ctx,
      mirrored(side, [
        [4.4, -8],
        [6, -13],
        [9, -17],
      ]),
      2.6,
      HORN,
    );
  ball(ctx, [0, 0], [11.6, 9.4], FUR, { shine: 0 });
  spot(ctx, [-3.4, -5], [4.6, 2.4], FUR[0]);
  // A muzzle like that of a lion at the gate
  ball(ctx, [0, open ? 6 : 5], [7.4, open ? 5.6 : 4], [BELLY, BELLY, '#a396e2'], { shine: 0 });
  for (const side of [-1, 1]) {
    drawEye(ctx, side, look);
    spot(ctx, [side * 8.8, 2.8], [1.8, 1.1], BLUSH);
  }
  solid(
    ctx,
    pebble([
      [-3, 0.8],
      [0, 0],
      [3, 0.8],
      [2, 3],
      [0, 3.6],
      [-2, 3],
    ]),
    FLAMES[2],
    0.6,
  );
  const tooth = (x: number, y: number) =>
    solid(
      ctx,
      polygon([
        [x - 1, y],
        [x + 1, y],
        [x, y + 2.4],
      ]),
      ['#ffffff', '#fffaf0', '#fffaf0'],
      0,
    );
  if (open) {
    solid(
      ctx,
      pebble([
        [-5.4, 4.6],
        [0, 4],
        [5.4, 4.6],
        [4.8, 9.6],
        [0, 11.4],
        [-4.8, 9.6],
      ]),
      [MOUTH, MOUTH, MOUTH],
      0,
    );
    spot(ctx, [0, 9], [3, 1.7], '#ff8f8a');
    for (const x of [-3.4, 3.4]) tooth(x, 4.8);
    return;
  }
  const smile = mood === 'sad' ? -1.5 : 1.5;
  if (mood === 'happy') {
    flat(ctx, (c) => c.arc(0, 5.2, 3.4, 0, Math.PI), MOUTH);
    spot(ctx, [0, 7.4], [1.7, 1], '#ff8f8a');
  }
  stroke(
    ctx,
    [
      [-4.6, 5.6 - smile * 0.4],
      [-2, 5.4 + smile * 0.5],
      [2, 5.4 + smile * 0.5],
      [4.6, 5.6 - smile * 0.4],
    ],
    1,
    INK,
  );
  if (mood === 'smug') {
    solid(
      ctx,
      pebble([
        [0.6, 6],
        [3.4, 5.8],
        [3.4, 9.4],
        [1, 9.4],
      ]),
      ['#ffb6b0', '#ff8f8a', '#d9626c'],
      0.5,
    );
  }
  if (mood !== 'sad') for (const x of [-3.4, 3.4]) tooth(x, 5.8);
}

const SHEET = { width: 72, height: 60, x: 36, y: 54 };
export function drawNian(
  ctx: Context,
  x: number,
  y: number,
  {
    time = 0,
    reduced = false,
    mood = 'sneaky',
    direction = 1,
    walking = false,
    lift = 0,
  }: NianPose = {},
) {
  const t = reduced ? 0 : time;
  const beat = walking && !reduced ? Math.floor(t * 8) % 4 : 0;
  const look: Look = {
    mood,
    step: [0, 1, 0, -1][beat],
    bob: beat % 2 ? -1 : !walking && Math.sin(t * 2.4) > 0.4 ? 1 : 0,
    flick: Math.round(Math.sin(t * (mood === 'roar' ? 16 : 3.2)) * 1.4),
    blink: t % 3.7 > 3.55,
  };
  disc(brush(ctx), x, y, 16, 1.8, 'rgba(10,17,34,.35)');
  // Painted looking to the left
  const side = direction > 0 ? -1 : 1;
  const sprite = cached(
    ['nian', side, ...Object.values(look)].join(),
    SHEET.width,
    SHEET.height,
    (layer) => {
      layer.translate(SHEET.x, SHEET.y);
      layer.scale(side, 1);
      drawTail(layer, look);
      drawBody(layer, look);
      layer.translate(0, look.bob - 19);
      drawMane(layer, look);
      drawFace(layer, look);
    },
  );
  stamp(ctx, sprite, x - SHEET.x, y - SHEET.y - lift);
}
