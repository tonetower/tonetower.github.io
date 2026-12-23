import { INK } from './palette.ts';
import type { GuestName } from '../types.ts';
import { FURS, HEADS, type Face } from './guest-heads.ts';
import {
  ball,
  flame,
  flat,
  pebble,
  polygon,
  solid,
  spot,
  stroke,
  tube,
  type Tones,
} from './guest-shapes.ts';
import { M } from './palette.ts';
import { brush, cached, disc, glow, stamp, type Context } from './paint.ts';
// The guests of the New Year: twelve zodiac animals in their best jackets, each with something
// for the feast. They all share one body, so a new animal needs a head, a tail and a gift.

type Place = readonly [x: number, y: number];
type Gift = (ctx: Context, look: Look) => void;
interface Look extends Face {
  running: boolean;
  step: number;
  bob: number;
}
interface Outfit {
  jacket: Tones;
  fur: Tones;
  size: number;
  tail?: Gift;
  // Held in the hand on the right
  gift: Gift;
  // Where the hand with the gift is
  hand: Place;
  shoes?: string;
}

const GOLD: Tones = [M.goldLight, '#f0bb52', '#b9772f'];
const RED: Tones = ['#ff9c84', '#d9483f', '#962b3a'];
const PAPER: Tones = ['#fffdf2', '#fff0cf', '#e0bf92'];
const WOOD: Tones = ['#e0a878', '#b0744c', '#7c4a3c'];
const cloth = (light: string, base: string, shade: string): Tones => [light, base, shade];

const OUTFITS: Record<GuestName, Outfit> = {
  // First in every line, so it keeps the guest list.
  rat: {
    jacket: cloth('#c48ac6', '#93569f', '#623a78'),
    fur: FURS.rat,
    size: 0.9,
    hand: [8.6, -9.4],
    tail: (ctx, { sway }) =>
      tube(
        ctx,
        [
          [-4, -5],
          [-11, -3],
          [-14, -9 + sway],
          [-18, -13 + sway],
        ],
        1.7,
        ['#ffd3d3', '#eea6ae', '#c4788c'],
      ),
    gift(ctx) {
      solid(
        ctx,
        pebble([
          [6, -19],
          [15, -19],
          [15.4, -10],
          [14.6, 0],
          [18, 3],
          [8, 3],
          [6.6, -6],
        ]),
        PAPER,
        0.7,
      );
      for (let row = 0; row < 5; row++)
        stroke(
          ctx,
          [
            [8.4, -15.4 + row * 3],
            [12.8 - (row % 2) * 1.2, -15.4 + row * 3],
          ],
          0.8,
          '#8a6a74',
        );
      tube(
        ctx,
        [
          [5.4, -18.6],
          [15.8, -18.6],
        ],
        2.2,
        WOOD,
      );
      spot(ctx, [12.6, -0.4], [1.3, 1.2], '#d9483f');
    },
  },
  ox: {
    jacket: cloth('#ff9478', '#cf4a3f', '#8f2b3a'),
    fur: FURS.ox,
    size: 1.1,
    hand: [8.4, -11],
    tail: (ctx, { sway }) => {
      tube(
        ctx,
        [
          [-6, -7],
          [-12, -8],
          [-13 - sway, -2],
        ],
        1.7,
        FURS.ox,
      );
      ball(ctx, [-13 - sway, -1.4], [1.8, 2.2], ['#8b5a62', '#5f3646', '#402436'], { shine: 0 });
    },
    gift: drum,
  },
  buffalo: {
    jacket: cloth('#ff9478', '#cf4a3f', '#8f2b3a'),
    fur: FURS.buffalo,
    size: 1.1,
    hand: [8.4, -11],
    tail: (ctx, { sway }) =>
      tube(
        ctx,
        [
          [-6, -7],
          [-12, -8],
          [-13 - sway, -2],
        ],
        1.7,
        FURS.buffalo,
      ),
    gift: drum,
  },
  tiger: {
    jacket: cloth('#7ed0c0', '#358d92', '#1f5f72'),
    fur: FURS.tiger,
    size: 1.06,
    hand: [9.6, -12],
    tail(ctx, { sway }) {
      const line = [
        [-5, -6],
        [-13, -5],
        [-15 + sway, -13],
        [-12 + sway * 2, -19],
      ] as const;
      tube(ctx, line, 3, FURS.tiger);
      for (const [x, y] of [
        [-11.4, -6.4],
        [-14 + sway * 0.6, -10.4],
        [-13.6 + sway, -15],
      ])
        stroke(
          ctx,
          [
            [x - 1, y - 0.6],
            [x + 1, y + 0.6],
          ],
          1.1,
          '#5a2f3c',
        );
    },
    // Cymbals, because a tiger is allowed to be loud
    gift(ctx, { happy }) {
      const out = happy ? 2.4 : 0;
      for (const [x, y, turn] of [
        [12.4 + out, -13, 0.2],
        [16.4 + out * 1.6, -11.6, 0.2],
      ]) {
        ball(ctx, [x, y], [2.4, 5.4], GOLD, { turn, shine: 0.4 });
        spot(ctx, [x + 0.2, y], [1, 2], '#ffe7a0', turn);
      }
      stroke(
        ctx,
        [
          [16.6, -7],
          [17.6, -3.4],
        ],
        1,
        '#d9483f',
      );
    },
  },
  rabbit: {
    jacket: cloth('#ffb3bd', '#e8788e', '#ab4a6c'),
    fur: FURS.rabbit,
    size: 1,
    hand: [8.6, -9],
    tail: (ctx) => ball(ctx, [-8.4, -6], [3, 3], FURS.rabbit),
    // Mooncakes on a tray, still warm
    gift(ctx) {
      ball(ctx, [13, -8.4], [7.4, 2.2], WOOD, { shine: 0 });
      for (const [x, y] of [
        [9.6, -11],
        [15.8, -11],
        [12.7, -14],
      ]) {
        ball(ctx, [x, y], [3, 2.1], ['#ffdf9a', '#e9a953', '#b06f35'], { shine: 0 });
        spot(ctx, [x, y - 0.5], [1.5, 0.8], '#fff0b8');
      }
    },
  },
  cat: {
    jacket: cloth('#ffb3bd', '#e8788e', '#ab4a6c'),
    fur: FURS.cat,
    size: 1,
    hand: [8.6, -9],
    tail: (ctx, { sway }) =>
      tube(
        ctx,
        [
          [-5, -5],
          [-12, -4],
          [-14, -12],
          [-11 + sway * 1.6, -18],
        ],
        2.8,
        ['#8f7a92', '#5b4660', '#40304a'],
      ),
    // Bánh chưng, tied with red string
    gift(ctx) {
      solid(
        ctx,
        polygon([
          [8, -16],
          [18, -16],
          [18, -7],
          [8, -7],
        ]),
        ['#a4c784', '#5f9a63', '#3a6a50'],
        1,
      );
      stroke(
        ctx,
        [
          [13, -16],
          [13, -7],
        ],
        1.1,
        '#e5564c',
      );
      stroke(
        ctx,
        [
          [8, -11.5],
          [18, -11.5],
        ],
        1.1,
        '#e5564c',
      );
    },
  },
  // It has carried this pearl for as long as anyone can remember.
  dragon: {
    jacket: cloth('#f08fa2', '#b83f62', '#74284e'),
    fur: FURS.dragon,
    size: 1,
    hand: [9.4, -11],
    tail(ctx, { sway }) {
      const tip = [-16 + sway * 1.6, -17] as const;
      tube(ctx, [[-5, -5], [-13, -3], [-14 + sway, -10], tip], 3, FURS.dragon);
      for (const [turn, long] of [
        [-0.9, 5.4],
        [0.5, 5],
        [-0.2, 7],
      ])
        flame(ctx, tip, turn + sway * 0.1, long, ['#ffd98c', '#f7b03f', '#c4742f']);
    },
    gift(ctx, { bob }) {
      glow(ctx, 14, -15 + bob, 11, '#fff0c0', 0.75);
      ball(ctx, [14, -15 + bob], [3.4, 3.4], ['#ffffff', '#f6f0ff', '#b9b3dd']);
      flame(ctx, [14, -18.6 + bob], 0.2, 4.4, ['#ffd98c', '#f7b03f', '#c4742f']);
    },
  },
  snake: {
    jacket: cloth('#ffd98c', '#e39b3f', '#a0602c'),
    fur: FURS.snake,
    size: 1,
    hand: [0, 0],
    // It plays the flute with the end of its tail.
    gift(ctx, { sway }) {
      tube(
        ctx,
        [
          [8, -4],
          [15, -5],
          [15.6, -12],
          [12 + sway * 0.5, -17],
        ],
        2.6,
        FURS.snake,
      );
      tube(
        ctx,
        [
          [5, -17.6],
          [20, -20.6],
        ],
        2,
        ['#f8e3a8', '#cfa85a', '#8f6a3c'],
      );
      for (const at of [10, 13, 16])
        spot(ctx, [at, -18.9 - (at - 10) * 0.2], [0.45, 0.45], '#5a3a34');
      stroke(
        ctx,
        [
          [19.4, -19.6],
          [20.4 + sway * 0.6, -15.4],
        ],
        1,
        '#d9483f',
      );
    },
  },
  horse: {
    jacket: cloth('#8fbcf0', '#4a78c2', '#2f4c86'),
    fur: FURS.horse,
    size: 1.1,
    hand: [9, -10],
    tail: (ctx, { sway }) =>
      solid(
        ctx,
        pebble([
          [-5, -9],
          [-11, -12],
          [-16 - sway, -6],
          [-15 - sway * 2, 0],
          [-11, -3],
          [-7, -4],
        ]),
        ['#8b5a62', '#5f3646', '#402436'],
        1,
      ),
    // The herald's flag
    gift(ctx, { sway }) {
      const [top, wave] = [-36, sway * 0.9];
      solid(
        ctx,
        pebble([
          [13, top],
          [20, top + 1 + wave],
          [27, top - 0.6 - wave],
          [24.4, top + 5],
          [27, top + 10.6 - wave],
          [20, top + 9.4 + wave],
          [13, top + 10.6],
        ]),
        RED,
        1,
      );
      ball(ctx, [18.6, top + 5.2], [2.6, 2.6], GOLD, { shine: 0.4 });
      tube(
        ctx,
        [
          [12, -39],
          [12, 0],
        ],
        1.6,
        WOOD,
      );
      ball(ctx, [12, -40], [1.7, 1.7], GOLD, { shine: 0.4 });
    },
  },
  goat: {
    jacket: cloth('#a6a4e6', '#6b66b8', '#443f82'),
    fur: FURS.goat,
    size: 1,
    hand: [8.6, -10],
    tail: (ctx) => ball(ctx, [-8, -6.4], [2.8, 2.6], FURS.goat),
    // Whoever writes the wishes for the doors needs a large brush.
    gift(ctx) {
      tube(
        ctx,
        [
          [8.4, -3],
          [15.6, -23],
        ],
        1.9,
        ['#e8c088', '#c08a52', '#87573a'],
      );
      solid(
        ctx,
        pebble([
          [14, -22.6],
          [18, -21.2],
          [19.4, -26],
          [18.6, -31],
          [15, -27],
        ]),
        ['#6a6078', '#322c48', INK],
        0.8,
      );
      stroke(
        ctx,
        [
          [14.4, -22],
          [17.6, -20.8],
        ],
        1.8,
        '#f0bb52',
      );
    },
  },
  monkey: {
    jacket: cloth('#ffe28a', '#f0b440', '#b67a2c'),
    fur: FURS.monkey,
    size: 1,
    hand: [9.4, -11],
    tail: (ctx, { sway }) =>
      tube(
        ctx,
        [
          [-5, -5],
          [-14, -2],
          [-17, -10],
          [-12 + sway, -14],
          [-10.4 + sway, -10],
        ],
        2,
        FURS.monkey,
      ),
    // Peaches from the garden of heaven. Nobody asks how it got them.
    gift(ctx) {
      for (const [x, y] of [
        [16.4, -11],
        [12.4, -13.4],
      ]) {
        solid(
          ctx,
          pebble([
            [x - 3.6, y + 0.6],
            [x - 2.6, y - 3],
            [x + 0.6, y - 5],
            [x + 3.4, y - 2.4],
            [x + 3, y + 1.8],
            [x, y + 3.2],
          ]),
          ['#fff0d0', '#ffb39a', '#e86f72'],
          1.1,
        );
        spot(ctx, [x - 1, y - 0.8], [1.2, 1], '#fff0d0');
      }
      solid(
        ctx,
        pebble([
          [13, -17],
          [17, -21],
          [20, -19.6],
          [16.4, -17],
        ]),
        ['#a4c784', '#6da275', '#497969'],
        0.6,
      );
    },
  },
  rooster: {
    jacket: cloth('#ffc07c', '#e07b3c', '#9c4632'),
    fur: ['#ffd884', '#eaa03c', '#b06a30'],
    size: 1,
    hand: [9, -10],
    shoes: '#f0bb52',
    tail(ctx, { sway }) {
      for (const [color, light, far, high] of [
        ['#2f7f86', '#7ed0c0', -20, -17],
        ['#d9483f', '#ff9c84', -17, -24],
        ['#e9a53c', '#ffe39a', -12, -28],
      ] as const)
        tube(
          ctx,
          [
            [-4, -8],
            [far * 0.55, high + 1],
            [far + sway * 0.5, high - 1],
            [far - 2 + sway, high + 9],
          ],
          2.8,
          [light, color, color],
        );
    },
    // The gong for the first morning of the year
    gift(ctx, { happy }) {
      const swing = happy ? 1.4 : 0;
      stroke(
        ctx,
        [
          [10, -11],
          [16 + swing, -14],
        ],
        1,
        '#d9483f',
      );
      ball(ctx, [17 + swing, -8.6], [5.6, 5.8], GOLD, { shine: 0 });
      spot(ctx, [17 + swing, -8.2], [3.8, 4], '#ffdf90');
      spot(ctx, [17 + swing, -8.2], [1.6, 1.7], '#f0bb52');
    },
  },
  dog: {
    jacket: cloth('#a9d98c', '#5b9f62', '#38705a'),
    fur: FURS.dog,
    size: 1,
    hand: [9, -11],
    tail: (ctx, { sway }) =>
      tube(
        ctx,
        [
          [-5, -6],
          [-12, -7],
          [-14 + sway, -13],
          [-9.6 + sway, -14.6],
        ],
        3.8,
        FURS.dog,
      ),
    // Always the one who waits at the gate with a light
    gift(ctx, { sway }) {
      tube(
        ctx,
        [
          [8, -8],
          [18, -20],
        ],
        1.5,
        WOOD,
      );
      const x = 18.4 + sway * 0.5;
      stroke(
        ctx,
        [
          [18, -20],
          [x, -16.6],
        ],
        0.8,
        INK,
      );
      ball(ctx, [x, -12], [4.4, 4.6], ['#fff0b8', '#ff7a55', '#c93d45'], { shine: 0.6 });
      for (const y of [-16.4, -7.6])
        stroke(
          ctx,
          [
            [x - 1.9, y],
            [x + 1.9, y],
          ],
          1.5,
          '#f0bb52',
        );
      stroke(
        ctx,
        [
          [x, -6.8],
          [x, -3.6],
        ],
        1,
        '#f0bb52',
      );
    },
  },
  pig: {
    jacket: cloth('#ffd98c', '#eb9f45', '#a9632f'),
    fur: FURS.pig,
    size: 1.06,
    hand: [8.4, -8],
    tail: (ctx, { sway }) =>
      tube(
        ctx,
        [
          [-6, -7],
          [-11, -9],
          [-10.6, -5.4],
          [-13.4, -7 + sway * 0.5],
        ],
        1.4,
        FURS.pig,
      ),
    // Dumplings, and there were more of them this morning.
    gift(ctx) {
      for (const [x, y] of [
        [9.6, -12.6],
        [16.4, -12.6],
        [13, -14],
      ])
        ball(ctx, [x, y], [2.9, 2.3], ['#ffffff', '#fff3df', '#e2c7ae'], { shine: 0.4 });
      solid(
        ctx,
        polygon([
          [6, -12],
          [20, -12],
          [19, -5.4],
          [7, -5.4],
        ]),
        ['#f0cf98', '#d2a064', '#96653f'],
        1,
      );
      stroke(
        ctx,
        [
          [6.4, -10],
          [19.6, -10],
        ],
        0.8,
        '#96653f',
      );
      stroke(
        ctx,
        [
          [7, -7.6],
          [19.2, -7.6],
        ],
        0.8,
        '#96653f',
      );
    },
  },
};

function drum(ctx: Context, { happy }: Look) {
  solid(
    ctx,
    pebble([
      [4, -14],
      [18, -14],
      [19.4, -7],
      [17.6, -1],
      [4.6, -1],
      [3, -7],
    ]),
    RED,
    1.4,
  );
  ball(ctx, [11, -13.4], [7.4, 2.8], PAPER, { shine: 0.5 });
  for (let k = 0; k < 6; k++)
    spot(ctx, [4.8 + k * 2.5, -9.6 + Math.sin((k / 5) * Math.PI) * 1.4], [0.7, 0.7], '#ffd98c');
  const lift = happy ? 7 : 0;
  tube(
    ctx,
    [
      [8.6, -13 - lift],
      [15.6, -17 - lift * 0.4],
    ],
    1.3,
    WOOD,
  );
  spot(ctx, [15.8, -17 - lift * 0.4], [1.4, 1.4], '#fff0cf');
}

function drawLegs(ctx: Context, { step }: Look, shoes: string) {
  for (const side of [-1, 1]) {
    const x = side * 3.4 + side * step,
      raised = step * side > 1 ? 1.4 : 0;
    tube(
      ctx,
      [
        [side * 3, -6],
        [x, -2.6 - raised],
      ],
      3.2,
      ['#6d5a78', '#4d3f60', '#352b48'],
    );
    solid(
      ctx,
      (c) => c.ellipse(x + 0.4, -1.4 - raised, 3, 1.6, 0, 0, Math.PI * 2),
      [shoes, shoes, INK],
      0.5,
    );
  }
}
const COAT: readonly Place[] = [
  [-4.6, -18],
  [4.6, -18],
  [7.4, -14],
  [8.4, -7],
  [8, -3.6],
  [-8, -3.6],
  [-8.4, -7],
  [-7.4, -14],
];
function drawJacket(ctx: Context, tones: Tones) {
  solid(ctx, pebble(COAT), tones, 1.8);
  spot(ctx, [-4.2, -12.6], [1.6, 3], tones[0]);
  ctx.save();
  ctx.beginPath();
  pebble(COAT)(ctx);
  ctx.clip();
  // Gold along the hem and knots down the front
  flat(ctx, (c) => c.rect(-10, -5.8, 20, 1.2), '#ffd98c');
  ctx.restore();
  stroke(
    ctx,
    [
      [0, -16],
      [0, -6.4],
    ],
    0.8,
    tones[2],
  );
  for (const y of [-14, -11, -8]) {
    stroke(
      ctx,
      [
        [-2, y],
        [2, y],
      ],
      0.9,
      '#ffd98c',
    );
    spot(ctx, [0, y], [0.7, 0.7], '#fff0b8');
  }
}
function drawArm(ctx: Context, [x, y]: Place, side: number, { jacket, fur }: Outfit) {
  const elbow: Place = [side * Math.max(8.4, Math.abs(x) * 0.96), (-15 + y) / 2 + 1];
  tube(ctx, [[side * 6, -14.6], elbow, [x, y]], 4, jacket);
  ball(ctx, [x, y], [2.1, 2.1], fur, { shine: 0.4 });
}
// The snake has no use for a jacket, so it wears a scarf and sits on itself.
function drawCoils(ctx: Context, { sway }: Look) {
  for (const [y, wide, high] of [
    [-3.4, 12, 3.8],
    [-8.6, 9, 3.6],
  ]) {
    ball(ctx, [0.4, y], [wide, high], FURS.snake);
    for (let k = -2; k <= 2; k++)
      spot(ctx, [k * wide * 0.3, y + high * 0.45], [1.2, 0.7], FURS.snake[2]);
  }
  tube(
    ctx,
    [
      [2, -10],
      [-4, -14],
      [sway * 0.4, -22],
    ],
    6.4,
    FURS.snake,
  );
  stroke(
    ctx,
    [
      [-1.4, -13.4],
      [0.4, -20],
    ],
    2.2,
    '#eef3c4',
  );
  tube(
    ctx,
    [
      [-4, -18],
      [4, -17.4],
    ],
    2.6,
    RED,
  );
  tube(
    ctx,
    [
      [4, -17],
      [8 + sway, -14.6],
      [7 + sway, -11],
    ],
    2,
    RED,
  );
}

// Whoever runs leans forward.
const LEAN = 0.13;
function paintGuest(ctx: Context, name: GuestName, look: Look) {
  const outfit = OUTFITS[name];
  const { size, tail, gift, hand, fur, shoes = '#a5694f' } = outfit;
  ctx.scale(size, size);
  if (look.running) ctx.rotate(LEAN);
  const body = () => ctx.translate(0, look.bob);
  ctx.save();
  body();
  tail?.(ctx, look);
  ctx.restore();
  if (name === 'snake') {
    ctx.save();
    drawCoils(ctx, look);
    ctx.restore();
  } else drawLegs(ctx, look, shoes);
  ctx.save();
  body();
  if (name !== 'snake') {
    drawArm(ctx, look.happy ? [-11.6, -23] : [-10, -7.4 + look.step * 0.5], -1, outfit);
    drawJacket(ctx, outfit.jacket);
  }
  ctx.save();
  ctx.translate(look.running ? 1.6 : 0, -26);
  HEADS[name](ctx, look);
  ctx.restore();
  gift(ctx, look);
  if (name !== 'snake') drawArm(ctx, hand, 1, { ...outfit, fur });
  ctx.restore();
}

export interface GuestPose {
  x: number;
  y: number;
  time?: number;
  reduced?: boolean;
  happy?: boolean;
  asleep?: boolean;
  walking?: boolean;
  direction?: number;
  lift?: number;
}
const SHEET = { width: 84, height: 66, x: 38, y: 60 };
export function drawGuest(
  ctx: Context,
  name: GuestName,
  {
    x,
    y,
    time = 0,
    reduced = false,
    happy = false,
    asleep = false,
    walking = false,
    direction = 1,
    lift = 0,
  }: GuestPose,
) {
  const t = reduced ? 0 : time;
  const beat = walking && !reduced ? Math.floor(t * 10) % 6 : 0;
  const turn = ((walking ? beat / 6 : happy ? t : Math.floor(t * 8) / 24) % 1) * Math.PI * 2;
  const look: Look = {
    happy,
    blink: asleep || t % 3.9 > 3.74,
    sway: Math.round(Math.sin(turn) * 1.2),
    running: walking,
    step: [0, 2, 0, 0, -2, 0][beat],
    bob: walking ? [0, -0.67, -1.33, 0, -0.67, -1.33][beat] : Math.sin(turn) > 0.3 ? -0.67 : 0,
  };
  disc(brush(ctx), x, y, 11 * OUTFITS[name].size, 1.7, 'rgba(10,17,34,.35)');
  const side = direction < 0 ? -1 : 1;
  const sprite = cached(
    ['guest', name, side, ...Object.values(look)].join(),
    SHEET.width,
    SHEET.height,
    (layer) => {
      layer.translate(side < 0 ? SHEET.width - SHEET.x : SHEET.x, SHEET.y);
      layer.scale(side, 1);
      paintGuest(layer, name, look);
    },
  );
  const left = side < 0 ? SHEET.width - SHEET.x : SHEET.x;
  stamp(ctx, sprite, x - left, y - SHEET.y - lift);
}
// Only the head, for a window of the tram or a seat on a sign.
export function drawGuestHead(
  ctx: Context,
  name: GuestName,
  { x, y, size = 1, happy = false, time = 0 }: GuestPose & { size?: number },
) {
  const face: Face = {
    happy,
    blink: time % 3.9 > 3.74,
    sway: Math.round(Math.sin(time * 1.9) * 1.2),
  };
  const sprite = cached(
    ['guest-head', name, size, ...Object.values(face)].join(),
    44,
    44,
    (layer) => {
      layer.translate(22, 26);
      layer.scale(size, size);
      HEADS[name](layer, face);
    },
  );
  stamp(ctx, sprite, x - 22, y - 26);
}
// The face of the animal of the year, painted on the moon in the colours of the moon
export function drawGuestOnMoon(
  ctx: Context,
  name: GuestName,
  { x, y, radius, alpha }: { x: number; y: number; radius: number; alpha: number },
) {
  if (alpha <= 0) return;
  const room = Math.ceil(radius * 2);
  const sprite = cached(['guest-moon', name, room].join(), room, room, (layer) => {
    layer.translate(room / 2, room / 2 + radius * 0.12);
    layer.scale(radius / 19, radius / 19);
    HEADS[name](layer, { happy: true, blink: false, sway: 0 });
    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.globalCompositeOperation = 'source-atop';
    layer.fillStyle = '#ffeec4a6';
    layer.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
  });
  stamp(ctx, sprite, x - room / 2, y - room / 2, alpha);
}
