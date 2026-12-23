import { INK } from './palette.ts';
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
import type { GuestName } from '../types.ts';
import type { Context } from './paint.ts';
// The faces of the twelve zodiac animals, seen from the front. The middle of the head is at 0, 0.

export interface Face {
  happy: boolean;
  blink: boolean;
  // A small movement of ears, tails and whatever else is never quite still: -1, 0 or 1
  sway: number;
}
type Head = (ctx: Context, face: Face) => void;

export const BLUSH = '#f0938c';
const WHITE: Tones = ['#ffffff', '#fbf1ea', '#d9c7d2'];
export const HORN: Tones = ['#fff6d8', '#f2d69a', '#c48f52'];
export const FURS = {
  rat: ['#c3cce0', '#98a4c2', '#6d7899'],
  ox: ['#c98f62', '#a96c48', '#7a4738'],
  buffalo: ['#9298ac', '#6d738c', '#4a4e68'],
  tiger: ['#ffc478', '#f39a45', '#c7682f'],
  rabbit: WHITE,
  cat: ['#fffaf0', '#f9e8cf', '#d9bba4'],
  dragon: ['#a8ece2', '#52b8bd', '#2c7a90'],
  snake: ['#c5e8a4', '#7fbf83', '#4b8b6c'],
  horse: ['#d98f5c', '#b4633f', '#823f35'],
  goat: ['#fff3dc', '#f3dcba', '#cfa988'],
  monkey: ['#d99a5f', '#b06f40', '#7d4833'],
  rooster: ['#fffdf4', '#fbeed3', '#dcc09c'],
  dog: ['#f8c98a', '#e5a35b', '#b87242'],
  pig: ['#ffd9d6', '#f8b3b0', '#d98590'],
} satisfies Record<string, Tones>;
const FACE_CREAM: Tones = ['#fff7ea', '#ffe6cb', '#e6bd9c'];

function eyes(ctx: Context, apart: number, y: number, { happy, blink }: Face) {
  for (const side of [-1, 1]) {
    const x = side * apart;
    if (happy)
      stroke(
        ctx,
        [
          [x - 1.7, y + 0.6],
          [x, y - 1.6],
          [x + 1.7, y + 0.6],
        ],
        1.1,
        INK,
      );
    else if (blink)
      stroke(
        ctx,
        [
          [x - 1.4, y + 0.8],
          [x + 1.4, y + 0.8],
        ],
        1,
        INK,
      );
    else {
      spot(ctx, [x, y], [1.05, 1.65], INK);
      spot(ctx, [x - 0.3, y - 0.7], [0.4, 0.45], '#ffffff');
    }
  }
}
const blush = (ctx: Context, apart: number, y: number) => {
  for (const side of [-1, 1]) spot(ctx, [side * apart, y], [1.5, 0.9], BLUSH);
};
function smile(ctx: Context, y: number, { happy }: Face, wide = 1.6) {
  if (happy) {
    ctx.beginPath();
    ctx.arc(0, y, wide, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#9c3f4a';
    ctx.fill();
    return;
  }
  for (const side of [-1, 1])
    stroke(
      ctx,
      [
        [0, y],
        [side * wide * 0.5, y + 1],
        [side * wide, y + 0.2],
      ],
      0.7,
      INK,
    );
}

const rat: Head = (ctx, face) => {
  for (const side of [-1, 1]) {
    ball(ctx, [side * 8.4, -7.6], [5, 5], FURS.rat, { shine: 0 });
    spot(ctx, [side * 8.4 + 0.2, -7.2], [3.1, 3.2], '#f2b1b1');
  }
  ball(ctx, [0, 0], [9.2, 7.6], FURS.rat);
  spot(ctx, [0, 3.7], [5.4, 3.3], '#eef1f8');
  for (const side of [-1, 1])
    for (const [from, to] of [
      [3, 1.8],
      [4.4, 5],
    ])
      stroke(
        ctx,
        mirrored(side, [
          [5, from],
          [11, to],
        ]),
        0.5,
        '#f4f6ff',
      );
  eyes(ctx, 4, -0.2, face);
  blush(ctx, 6.6, 2.6);
  spot(ctx, [0, 2], [1.5, 1.1], '#e0697a');
  smile(ctx, 3.8, face, 1.7);
  flat(ctx, (c) => c.rect(-1.1, 4.7, 2.2, 1.6), '#ffffff');
};

function bovine(fur: Tones, horns: readonly (readonly [number, number])[], thick: number): Head {
  return (ctx, face) => {
    for (const side of [-1, 1]) {
      tube(ctx, mirrored(side, horns), thick, HORN);
      const ear = mirrored(side, [
        [7, -3],
        [12, -5 + face.sway * side * 0.6],
        [14, -2],
        [10, 0.6],
      ]);
      solid(ctx, pebble(ear), fur, 0.8);
      spot(ctx, [side * 11, -2.2], [1.7, 0.9], '#eab3a4', side * 0.2);
    }
    solid(
      ctx,
      pebble([
        [-9.4, -8],
        [0, -10],
        [9.4, -8],
        [9.2, 2],
        [7, 8.4],
        [0, 9.6],
        [-7, 8.4],
        [-9.2, 2],
      ]),
      fur,
    );
    spot(ctx, [-2.6, -5], [4, 1.8], fur[0]);
    // A curl on the forehead, tied with red for the feast
    solid(
      ctx,
      pebble([
        [-4, -9.4],
        [0, -11.4],
        [4.4, -9.4],
        [2, -5.4],
        [-0.6, -3.6],
        [-1.4, -6.4],
      ]),
      [fur[1], fur[2], INK],
      0.6,
    );
    ball(ctx, [0, 5.6], [6.8, 4.2], FACE_CREAM);
    for (const side of [-1, 1]) spot(ctx, [side * 2.6, 4.6], [0.9, 1.1], '#8c574e');
    eyes(ctx, 4.7, -1.4, face);
    blush(ctx, 7, 1.4);
    ctx.beginPath();
    ctx.arc(0, 6.4, 1.9, -0.3, Math.PI + 0.3);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#f2b43c';
    ctx.stroke();
  };
}
const ox = bovine(
  FURS.ox,
  [
    [5, -7],
    [9, -9],
    [10.4, -15],
  ],
  2.6,
);
const buffalo = bovine(
  FURS.buffalo,
  [
    [4, -7.6],
    [14, -7],
    [15.6, -13],
    [10.6, -17.6],
  ],
  3,
);

const stripes = (ctx: Context, color: string) => {
  for (const side of [-1, 1])
    for (const line of [
      [
        [9, -1.4],
        [6.8, -0.9],
      ],
      [
        [9, 1.6],
        [7.4, 1.8],
      ],
    ] as const)
      stroke(ctx, mirrored(side, line), 1.3, color);
};
const tiger: Head = (ctx, face) => {
  for (const side of [-1, 1]) {
    ball(ctx, [side * 7, -7], [3.8, 3.8], FURS.tiger, { shine: 0 });
    spot(ctx, [side * 7, -6.6], [2.1, 2.1], '#fff0dc');
  }
  ball(ctx, [0, 0], [10.2, 8.2], FURS.tiger);
  for (const side of [-1, 1]) spot(ctx, [side * 6.4, 3.4], [3.6, 3.2], '#fff6e6');
  // The character for king, as every tiger wears it
  const mark = '#5a2f3c';
  for (const [y, half] of [
    [-6.9, 1.9],
    [-5.2, 1.5],
    [-3.5, 1.9],
  ])
    stroke(
      ctx,
      [
        [-half, y],
        [half, y],
      ],
      0.9,
      mark,
    );
  stroke(
    ctx,
    [
      [0, -6.9],
      [0, -3.5],
    ],
    0.9,
    mark,
  );
  stripes(ctx, mark);
  spot(ctx, [0, 3.8], [3.8, 3], '#fff6e6');
  eyes(ctx, 4.6, -0.6, face);
  blush(ctx, 7.4, 3.6);
  spot(ctx, [0, 1.9], [1.7, 1.1], '#e0697a');
  smile(ctx, 3.4, face, 2);
};

const rabbit: Head = (ctx, face) => {
  // One ear is always listening, the other one is tired.
  for (const [side, bend] of [
    [-1, 0],
    [1, 3.4],
  ]) {
    const ear = mirrored(side, [
      [1.4, -5],
      [2 + face.sway * 0.5, -14],
      [4.6 + bend + face.sway * 0.5, -20 + bend],
      [7.6 + bend, -14 + bend],
      [6.6, -5],
    ]);
    solid(ctx, pebble(ear), WHITE);
    stroke(
      ctx,
      mirrored(side, [
        [4.2, -8],
        [4.4, -12],
        [5 + bend * 0.8, -15.4 + bend],
      ]),
      1.8,
      '#f5b5b8',
    );
  }
  ball(ctx, [0, 0], [9.4, 7.8], WHITE);
  eyes(ctx, 4.2, -0.4, face);
  blush(ctx, 6.6, 2.6);
  spot(ctx, [0, 2], [1.2, 0.9], '#e0697a');
  smile(ctx, 3.2, face);
};
const cat: Head = (ctx, face) => {
  for (const [side, tones] of [
    [-1, FURS.dog],
    [1, ['#8f7a92', '#5b4660', '#40304a']],
  ] as const) {
    solid(
      ctx,
      polygon(
        mirrored(side, [
          [2.6, -6],
          [7.4 + face.sway * 0.4, -13],
          [9.6, -3],
        ]),
      ),
      tones,
    );
    spot(ctx, [side * 6.9, -7.4], [1.2, 2], '#f5b5b8', side * 0.2);
  }
  ball(ctx, [0, 0], [10, 7.6], FURS.cat, { shine: 0 });
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 7.6, 0, 0, Math.PI * 2);
  ctx.clip();
  spot(ctx, [-7.6, -5.6], [5.6, 4.4], FURS.dog[1], 0.3);
  spot(ctx, [7.6, -5.8], [4.8, 4.2], '#5b4660', -0.3);
  ctx.restore();
  for (const side of [-1, 1])
    for (const [from, to] of [
      [2.6, 1.6],
      [4, 4.6],
    ])
      stroke(
        ctx,
        mirrored(side, [
          [7, from],
          [12.4, to],
        ]),
        0.5,
        '#fff6e6',
      );
  eyes(ctx, 4.4, -0.2, face);
  blush(ctx, 6.8, 2.8);
  spot(ctx, [0, 2], [1.2, 0.9], '#e0697a');
  smile(ctx, 3.2, face);
};

const EMBERS: readonly Tones[] = [
  ['#ffd98c', '#f7b03f', '#c4742f'],
  ['#ffb48c', '#f2744f', '#b8453e'],
];
const dragon: Head = (ctx, face) => {
  // A mane of small flames, then antlers, then the face
  for (const side of [-1, 1])
    for (let k = 0; k < 4; k++)
      flame(
        ctx,
        [side * (8 - k * 0.7), 4.6 - k * 3.6],
        side * (1.9 - k * 0.42) + face.sway * 0.05,
        7.4,
        EMBERS[k % 2],
        side * 0.4,
      );
  for (const side of [-1, 1]) {
    tube(
      ctx,
      mirrored(side, [
        [4.6, -9.4],
        [8, -12],
        [8.6, -15],
      ]),
      1.8,
      HORN,
    );
    tube(
      ctx,
      mirrored(side, [
        [3.4, -6],
        [4.2, -12],
        [3, -15],
        [4.4, -18.4],
      ]),
      2.2,
      HORN,
    );
  }
  ball(ctx, [0, 0], [9.4, 8], FURS.dragon);
  flame(ctx, [0, -5.4], face.sway * 0.08, 6.4, EMBERS[0]);
  // A broad snout, and whiskers that never hang still
  for (const side of [-1, 1])
    stroke(
      ctx,
      mirrored(side, [
        [5.4, 3.4],
        [10, 2.4 + face.sway * 0.5],
        [12.4, 5.6 + face.sway],
        [15, 4.6 - face.sway],
      ]),
      1.1,
      '#ffe9a8',
    );
  ball(ctx, [0, 3.7], [6.6, 4.1], ['#fffbe4', '#fbeec2', '#d8bf8c'], { shine: 0.3 });
  for (const side of [-1, 1]) spot(ctx, [side * 2.4, 2], [0.7, 0.5], '#b98a56');
  eyes(ctx, 4.7, -1.4, face);
  blush(ctx, 7.6, 1.8);
  smile(ctx, 4.4, face, 2);
};

const snake: Head = (ctx, face) => {
  if (!face.blink && face.sway > 0)
    for (const side of [-1, 1])
      stroke(
        ctx,
        [
          [0, 6],
          [0, 9],
          [side * 1.8, 11],
        ],
        0.9,
        '#e0485a',
      );
  solid(
    ctx,
    pebble([
      [-8.4, -5],
      [0, -9.4],
      [8.4, -5],
      [10, 1.6],
      [5, 7.4],
      [-5, 7.4],
      [-10, 1.6],
    ]),
    FURS.snake,
  );
  spot(ctx, [-3, -4], [3.6, 1.9], FURS.snake[0]);
  spot(ctx, [0, 4.2], [6.2, 2.4], '#eef3c4');
  // Scales like a small crown
  for (const [x, y] of [
    [0, -6.4],
    [-3.4, -5.4],
    [3.4, -5.4],
  ])
    spot(ctx, [x, y], [1.3, 1], '#e9b25e');
  eyes(ctx, 5, -0.4, face);
  blush(ctx, 7, 2.4);
  for (const side of [-1, 1]) spot(ctx, [side * 1.1, 2.4], [0.4, 0.5], FURS.snake[2]);
  smile(ctx, 3.8, face, 2.4);
};

const MANE: Tones = ['#8b5a62', '#5f3646', '#402436'];
const horse: Head = (ctx, face) => {
  solid(
    ctx,
    pebble([
      [-4, -13],
      [4, -13.4],
      [10.4, -9],
      [12 + face.sway * 0.7, 0],
      [11 + face.sway, 9],
      [7, 5],
      [6, -4],
      [-5, -7],
    ]),
    MANE,
  );
  for (const side of [-1, 1]) {
    solid(
      ctx,
      pebble(
        mirrored(side, [
          [3, -7],
          [4.4, -14.6],
          [7.4, -14],
          [8, -6],
        ]),
      ),
      FURS.horse,
      0.8,
    );
    spot(ctx, [side * 5.6, -10.4], [0.9, 2.2], '#eab3a4', side * 0.15);
  }
  solid(
    ctx,
    pebble([
      [-8.4, -8.4],
      [0, -10.4],
      [8.4, -8.4],
      [8, 0],
      [6.6, 9],
      [0, 11.4],
      [-6.6, 9],
      [-8, 0],
    ]),
    FURS.horse,
  );
  spot(ctx, [-4, -5], [2.6, 1.8], FURS.horse[0]);
  // The blaze runs down to a soft nose.
  flat(
    ctx,
    pebble([
      [-1.6, -8],
      [1.6, -8],
      [2.4, 1],
      [0, 4],
      [-2.4, 1],
    ]),
    '#fff0dc',
  );
  ball(ctx, [0, 6.6], [6, 4], FACE_CREAM);
  for (const side of [-1, 1]) spot(ctx, [side * 2.6, 5.6], [0.7, 1], '#8c574e');
  smile(ctx, 7.6, face, 1.8);
  solid(
    ctx,
    pebble([
      [-4, -12.6],
      [1, -13.8],
      [5, -11],
      [2, -7],
      [-0.6, -3.4],
      [-2, -7],
    ]),
    MANE,
    0.8,
  );
  eyes(ctx, 5, -1.8, face);
  blush(ctx, 6.8, 1.6);
};

const goat: Head = (ctx, face) => {
  for (const side of [-1, 1]) {
    // Horns that have made one whole turn
    tube(
      ctx,
      mirrored(side, [
        [3, -8],
        [8, -15],
        [15, -11],
        [14, -4],
        [9.6, -4.4],
      ]),
      3.4,
      ['#f5d9a0', '#cfa06a', '#94643f'],
    );
    solid(
      ctx,
      pebble(
        mirrored(side, [
          [7, -1.6],
          [12.6, 0.4 + face.sway * side * 0.5],
          [12, 4],
          [7.6, 2.4],
        ]),
      ),
      FURS.goat,
      0.6,
    );
  }
  solid(
    ctx,
    pebble([
      [-2.6, 6],
      [2.6, 6],
      [1.6, 11.6],
      [0, 13.4],
      [-1.6, 11.6],
    ]),
    WHITE,
    0.6,
  );
  ball(ctx, [0, 1], [8.4, 8], FURS.goat);
  // Wool
  for (const [x, y, size] of [
    [-6, -6, 3.2],
    [6, -6, 3.2],
    [-2.6, -8.4, 3.8],
    [3, -8.4, 3.6],
  ])
    ball(ctx, [x, y], [size, size * 0.9], WHITE, { shine: 0.4 });
  for (const [x, y, size] of [
    [-5, -5.8, 2.2],
    [5, -5.8, 2.2],
    [0, -6.6, 3.2],
  ])
    spot(ctx, [x, y], [size, size * 0.8], WHITE[1]);
  eyes(ctx, 4, 1.4, face);
  blush(ctx, 6, 4);
  spot(ctx, [0, 4], [1.4, 0.9], '#b8716a');
  smile(ctx, 5.2, face);
};

const monkey: Head = (ctx, face) => {
  for (const side of [-1, 1]) {
    ball(ctx, [side * 10, 0.4], [3.6, 3.8], FURS.monkey, { shine: 0 });
    spot(ctx, [side * 10, 0.8], [1.9, 2.2], FACE_CREAM[1]);
  }
  solid(
    ctx,
    pebble([
      [-9.6, -3],
      [-6, -9.4],
      [-1.4, -9.8],
      [0.6, -13],
      [2.4, -9.6],
      [6, -9.4],
      [9.6, -3],
      [8.8, 6],
      [0, 9],
      [-8.8, 6],
    ]),
    FURS.monkey,
  );
  spot(ctx, [-3.6, -6.8], [3, 1.4], FURS.monkey[0]);
  for (const side of [-1, 1]) spot(ctx, [side * 3.7, -0.6], [4.4, 4.2], FACE_CREAM[1]);
  spot(ctx, [0, 3.8], [6.4, 3.8], FACE_CREAM[1]);
  spot(ctx, [-2, 3], [3.4, 2], FACE_CREAM[0]);
  // The golden headband of the Monkey King
  stroke(
    ctx,
    [
      [-9, -4.4],
      [0, -6.6],
      [9, -4.4],
    ],
    3,
    INK,
  );
  stroke(
    ctx,
    [
      [-9, -4.4],
      [0, -6.6],
      [9, -4.4],
    ],
    1.6,
    '#f6c455',
  );
  ball(ctx, [0, -5.8], [1.7, 1.7], ['#ffb1a0', '#e8564c', '#a8323c'], { shine: 0.4 });
  eyes(ctx, 4, -0.4, face);
  blush(ctx, 6.6, 3);
  for (const side of [-1, 1]) spot(ctx, [side * 0.8, 2.2], [0.4, 0.5], '#8c574e');
  smile(ctx, 3.8, face, 2.4);
};

const COMB: Tones = ['#ff9a86', '#e5493f', '#a92c3b'];
const rooster: Head = (ctx, face) => {
  solid(
    ctx,
    pebble([
      [-5, -6],
      [-7.4, -12.6],
      [-3.4, -10.6],
      [-1.6, -16],
      [1.4, -10.8],
      [5.4, -14],
      [5.4, -6],
    ]),
    COMB,
    1,
  );
  ball(ctx, [0, 0], [8.6, 8.2], FURS.rooster);
  for (const side of [-1, 1])
    solid(
      ctx,
      pebble([
        [side * 0.2, 4.6],
        [side * 3.4, 4.8],
        [side * 3, 10],
        [side * 0.8, 9.4],
      ]),
      COMB,
      0.6,
    );
  eyes(ctx, 4.6, -1, face);
  blush(ctx, 6.4, 2);
  // The beak opens for the wake-up call.
  if (face.happy)
    solid(
      ctx,
      polygon([
        [-2.6, 2.6],
        [2.6, 2.6],
        [0, 7.4],
      ]),
      ['#ffb1a0', '#a93a48', '#a93a48'],
      0,
    );
  solid(
    ctx,
    pebble([
      [-3.4, 1.6],
      [0, -1],
      [3.4, 1.6],
      [1, 4.4],
      [0, 5.6],
      [-1, 4.4],
    ]),
    ['#ffe39a', '#f6b445', '#c97b30'],
    0.8,
  );
};

const dog: Head = (ctx, face) => {
  solid(
    ctx,
    polygon([
      [-9.4, -2],
      [-8.4, -13],
      [-2.4, -7],
    ]),
    FURS.dog,
  );
  spot(ctx, [-6.9, -7.4], [1.3, 2.6], '#f2b7a0', 0.3);
  // This ear has never stood up.
  ball(ctx, [0, 0], [9.8, 8], FURS.dog);
  solid(
    ctx,
    pebble([
      [2.6, -8.4],
      [8, -11],
      [12, -5 + face.sway * 0.6],
      [10.4, 0.6 + face.sway * 0.6],
      [7.4, -3.4],
    ]),
    [FURS.dog[1], '#c98347', FURS.dog[2]],
    0.8,
  );
  for (const side of [-1, 1]) {
    spot(ctx, [side * 6, 3.8], [3.8, 3.4], '#fff3df');
    spot(ctx, [side * 4.2, -4.4], [1.5, 0.9], '#fff3df', side * -0.3);
  }
  spot(ctx, [0, 4.2], [4.4, 3.2], '#fff3df');
  eyes(ctx, 4.6, -0.8, face);
  blush(ctx, 7.2, 3.2);
  spot(ctx, [0, 1.9], [1.8, 1.2], INK);
  smile(ctx, 3.6, face, 2);
  if (face.happy) spot(ctx, [0.2, 5.6], [1.1, 1.4], '#ff8f8a');
};

const pig: Head = (ctx, face) => {
  for (const side of [-1, 1])
    solid(
      ctx,
      pebble(
        mirrored(side, [
          [2.6, -7],
          [6.4, -12.6],
          [11, -11],
          [11.4 + face.sway * 0.5, -3.6],
          [8, -4.6],
        ]),
      ),
      ['#ffc4c2', '#ef9aa0', '#c96f80'],
      0.8,
    );
  ball(ctx, [0, 0], [10.4, 8.2], FURS.pig);
  eyes(ctx, 5.2, -1, face);
  blush(ctx, 8, 2.4);
  smile(ctx, 5.4, face, 1.8);
  ball(ctx, [0, 2.4], [4, 2.8], ['#ffc4c2', '#ef929a', '#c96f80'], { shine: 0.4 });
  for (const side of [-1, 1]) spot(ctx, [side * 1.4, 2.4], [0.7, 1], '#a84a60');
};

export const HEADS: Record<GuestName, Head> = {
  rat,
  ox,
  buffalo,
  tiger,
  rabbit,
  cat,
  dragon,
  snake,
  horse,
  goat,
  monkey,
  rooster,
  dog,
  pig,
};
