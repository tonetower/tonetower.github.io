import { CENTER, FEET, INK, drawFigure, type Figure } from './figure.ts';
import { M } from './palette.ts';
import { along, brush, disc, glow, thread, type Context } from './paint.ts';
import { drawCloud } from './sky.ts';
// The friends who move in at home once a game is won.

export interface FriendPose {
  x: number;
  y: number;
  time: number;
  // Somebody has just said hello.
  awake: boolean;
  direction?: number;
  walking?: boolean;
}
const BLUSH = '#ff9f9a';
const shadow = (ctx: Context, x: number, y: number, wide: number) =>
  disc(brush(ctx), x, y, wide, 1.5, 'rgba(10,17,34,.35)');
const blinks = (time: number, every: number) => time % every > every - 0.16;
function eyes(
  figure: Figure,
  [left, right]: readonly [number, number],
  y: number,
  state: 'open' | 'shut' | 'happy',
) {
  for (const x of [left, right]) {
    if (state === 'open') figure.rect(x, y - 1, 2, 3, INK);
    else {
      figure.rect(x, state === 'happy' ? y - 1 : y + 1, 2, 1, INK);
      for (const end of [-1, 2]) figure.dot(x + end, y, INK);
    }
  }
}

// The rabbit in the moon pounds rice for mooncakes, and has done so for a very long time.
export function drawMoonRabbit(ctx: Context, { x, y, time, awake }: FriendPose) {
  const [fur, light, dim] = ['#f4ecf4', '#ffffff', '#cfc3dc'];
  const beat = awake ? 0 : Math.floor(time * 2.4) % 4;
  const up = [5, 6, 2, 0][beat];
  const ear = Math.round(Math.sin(time * 1.3));
  const happy = awake;
  shadow(ctx, x + 4, y, 18);
  drawFigure(ctx, { key: ['rabbit', up, ear, happy].join(), x, y }, (figure) => {
    const cx = CENTER - 4;
    figure.part((part) => part.oval(cx - 10, FEET - 7, 3, 3, light));
    for (const [at, bend] of [
      [-4, -ear],
      [3, 0],
    ])
      figure.part((part) => {
        part.oval(cx + at + bend, FEET - 33, 2.4, 6.4, fur);
        part.rect(cx + at + bend, FEET - 37, 1, 8, BLUSH);
      });
    figure.part((part) => {
      part.oval(cx - 1, FEET - 8, 8.4, 7, fur);
      part.oval(cx, FEET - 7, 5, 5, light);
      part.oval(cx - 5, FEET - 2, 4, 1.6, light);
      part.oval(cx + 4, FEET - 2, 4, 1.6, light);
    });
    // A little red vest
    figure.rect(cx - 7, FEET - 13, 13, 4, M.red);
    figure.rect(cx - 7, FEET - 10, 13, 1, M.goldLight);
    figure.part((part) => {
      part.oval(cx, FEET - 21, 9.4, 7.2, fur);
      part.oval(cx, FEET - 23, 7, 4.4, light);
      part.oval(cx, FEET - 16, 6, 1.6, dim);
      part.oval(cx, FEET - 18, 7, 2.6, light);
    });
    eyes(figure, [cx - 4, cx + 4], FEET - 21, happy ? 'happy' : 'open');
    for (const at of [-7, 6]) figure.rect(cx + at, FEET - 18, 2, 2, BLUSH);
    figure.rect(cx, FEET - 18, 2, 1, '#e0697a');
    // The mortar, and the pestle that goes up and down in it
    figure.part((part) => {
      part.rect(CENTER + 11, FEET - 27 - up, 3, 21, '#c98d5c');
      part.rect(CENTER + 10, FEET - 28 - up, 5, 4, '#8f5a43');
      part.rect(CENTER + 10, FEET - 28 - up, 5, 1, M.goldLight);
    });
    figure.part((part) => {
      part.rect(CENTER + 5, FEET - 10, 15, 3, M.stoneLight);
      part.rect(CENTER + 6, FEET - 7, 13, 3, M.stone);
      part.rect(CENTER + 8, FEET - 4, 9, 3, M.stoneDark);
      part.rect(CENTER + 6, FEET - 1, 13, 1, M.stone);
      part.rect(CENTER + 8, FEET - 10, 9, 1, '#fff6dc');
    });
    figure.part((part) => {
      const hand = FEET - 13 - Math.round(up / 2);
      part.rect(cx + 5, FEET - 12, 5, 3, fur);
      part.rect(cx + 8, hand, 6, 3, fur);
      part.rect(cx + 13, hand - 1, 5, 4, light);
    });
  });
  if (!up && !awake) glow(ctx, x + 12, y - 11, 8, '#fff3cf', 0.6);
}

// A calico who looks after the roof, and sometimes sits down to look at the moon.
export function drawRoofCat(ctx: Context, pose: FriendPose) {
  const { x, y, time, awake, direction = 1, walking = false } = pose;
  const [fur, light, orange, dark] = ['#f6e7d2', '#fffaf0', '#e59a55', '#5b4660'];
  const step = walking ? Math.floor(time * 6) % 4 : 0;
  const flick = Math.round(Math.sin(time * 2) * 1.4);
  const state = awake ? 'happy' : blinks(time, 4.1) ? 'shut' : 'open';
  shadow(ctx, x, y, 13);
  const key = ['roof-cat', step, flick, state, walking].join();
  // Drawn looking to the left, so it is mirrored on its way to the right.
  drawFigure(ctx, { key, x, y, mirrored: direction > 0 }, (figure) => {
    const tail = CENTER + 11;
    figure.part((part) => {
      part.oval(tail, FEET - 8, 2.4, 3, fur);
      part.oval(tail + 3, FEET - 13, 1.8, 4, fur);
      part.oval(tail + 3 + flick, FEET - 19, 1.8, 3.4, orange);
      part.oval(tail + 1 + flick * 2, FEET - 23, 2, 1.8, dark);
    });
    if (walking) {
      for (const [at, phase] of [
        [-7, 0],
        [6, 2],
        [-2, 2],
        [10, 0],
      ])
        figure.part((part) => {
          const raised = (step + phase) % 4 === 1 ? 2 : 0;
          part.rect(CENTER + at - raised, FEET - 5, 4, 5 - raised, light);
        });
      figure.part((part) => {
        part.oval(CENTER + 2, FEET - 9, 11.4, 5, fur);
        part.oval(CENTER + 2, FEET - 7, 9, 2.6, light);
        part.oval(CENTER + 4, FEET - 12, 4, 2, orange);
        part.oval(CENTER + 10, FEET - 10, 3, 3, dark);
      });
    } else
      figure.part((part) => {
        part.oval(CENTER + 4, FEET - 6, 8, 6, fur);
        part.oval(CENTER - 1, FEET - 10, 5.4, 8, fur);
        part.oval(CENTER - 3, FEET - 9, 3.4, 6, light);
        part.oval(CENTER + 6, FEET - 9, 4, 3, orange);
        part.oval(CENTER + 10, FEET - 5, 2.6, 3.4, dark);
        for (const at of [-5, 0]) part.rect(CENTER + at, FEET - 4, 4, 4, light);
      });
    const [hx, hy] = [CENTER - 4, FEET - 20 + (walking ? 3 : 0)];
    figure.part((part) => {
      for (const [at, color] of [
        [-7, orange],
        [4, dark],
      ] as const)
        for (let k = 0; k < 6; k++)
          part.rect(
            hx + at + Math.floor(k / 2) - 1 + (at > 0 ? 1 : 0),
            hy - 6 - k,
            6 - k,
            1,
            color,
          );
      part.oval(hx, hy, 9, 6.6, fur);
      part.oval(hx - 5, hy - 4, 3.6, 2.4, orange);
      part.oval(hx + 5, hy - 4, 3, 2.4, dark);
      part.oval(hx, hy + 3, 6, 3, light);
    });
    eyes(figure, [hx - 5, hx + 3], hy, state);
    figure.rect(hx - 1, hy + 2, 2, 1, '#e0697a');
    for (const at of [-8, 6]) figure.rect(hx + at, hy + 3, 2, 1, BLUSH);
    // A red cord with a bell
    figure.rect(hx - 5, hy + 7, 11, 2, M.red);
    figure.rect(hx - 1, hy + 8, 2, 2, M.goldLight);
  });
}

// The conductor: cap, whistle, a green flag, and a striped tail that does not fit into the uniform.
export function drawRedPanda(ctx: Context, { x, y, time, awake }: FriendPose) {
  const [fur, light, dark, cream] = ['#d9673f', '#f08f55', '#5a2f3c', '#fff3df'];
  const wave = awake ? Math.floor(time * 6) % 2 : 0;
  const flick = Math.round(Math.sin(time * 1.8) * 1.3);
  const state = awake ? 'happy' : blinks(time, 3.4) ? 'shut' : 'open';
  shadow(ctx, x, y, 14);
  drawFigure(ctx, { key: ['red-panda', awake, wave, flick, state].join(), x, y }, (figure) => {
    figure.part((part) => {
      for (let k = 0; k < 6; k++)
        part.oval(
          CENTER + 10 + k * 1.5,
          FEET - 4 - k * 3.4 + (k > 3 ? flick : 0),
          3.6 - (k > 4 ? 1 : 0),
          2.6,
          k % 2 ? cream : k > 4 ? dark : fur,
        );
    });
    for (const at of [-6, 2])
      figure.part((part) => {
        part.rect(CENTER + at, FEET - 5, 5, 5, dark);
        part.rect(CENTER + at - 1, FEET - 2, 6, 2, dark);
      });
    // The uniform
    figure.part((part) => {
      part.oval(CENTER, FEET - 10, 8, 6, '#2f7f86');
      part.rect(CENTER - 7, FEET - 7, 15, 3, '#22616b');
      part.rect(CENTER - 1, FEET - 15, 2, 11, M.goldLight);
      for (const row of [-13, -10, -7]) part.dot(CENTER + 2, FEET + row, M.goldLight);
    });
    figure.part((part) => {
      part.rect(CENTER + 6, FEET - 13, 4, 7, '#2f7f86');
      part.rect(CENTER + 6, FEET - 7, 4, 3, dark);
    });
    const hy = FEET - 22;
    for (const side of [-1, 1])
      figure.part((part) => {
        part.oval(CENTER + side * 9, hy - 5, 3.4, 3.4, cream);
        part.oval(CENTER + side * 9, hy - 5, 1.6, 1.6, dark);
      });
    figure.part((part) => {
      part.oval(CENTER, hy, 11, 7.4, fur);
      part.oval(CENTER, hy - 3, 8, 3.6, light);
      for (const side of [-1, 1]) {
        part.oval(CENTER + side * 8, hy + 2, 2.8, 3.4, cream);
        part.oval(CENTER + side * 5, hy - 4, 2, 1, cream);
        part.rect(CENTER + side * 5 - (side < 0 ? 1 : 0), hy + 2, 2, 4, '#b04a34');
      }
      part.oval(CENTER, hy + 4, 3.8, 2.8, cream);
    });
    eyes(figure, [CENTER - 6, CENTER + 5], hy, state);
    figure.rect(CENTER - 1, hy + 2, 3, 2, INK);
    figure.rect(CENTER, hy + 5, 1, 1, INK);
    figure.part((part) => {
      part.rect(CENTER - 7, hy - 11, 14, 4, '#22616b');
      part.rect(CENTER - 6, hy - 12, 12, 2, '#2f7f86');
      part.rect(CENTER - 8, hy - 7, 16, 2, INK);
      part.rect(CENTER - 7, hy - 8, 14, 1, M.goldLight);
      part.rect(CENTER - 1, hy - 11, 3, 3, M.goldLight);
    });
    // The flag comes up when the way is clear.
    const lift = awake ? 10 + wave * 2 : 0;
    figure.part((part) => {
      part.rect(CENTER - 15, FEET - 25 - lift, 1, 19, '#c98d5c');
      part.rect(CENTER - 24, FEET - 25 - lift + wave, 9, 7, M.pineLight);
      part.rect(CENTER - 24, FEET - 25 - lift + wave, 9, 1, '#d7eec0');
    });
    figure.part((part) => {
      if (awake) {
        part.rect(CENTER - 12, FEET - 18, 4, 8, '#2f7f86');
        part.rect(CENTER - 16, FEET - 21, 4, 5, dark);
        part.rect(CENTER - 14, FEET - 19, 4, 3, '#2f7f86');
      } else {
        part.rect(CENTER - 11, FEET - 13, 5, 4, '#2f7f86');
        part.rect(CENTER - 16, FEET - 12, 5, 4, dark);
      }
    });
  });
}

// The stationmaster: a crane with a red crown who has never been late.
export function drawCrane(ctx: Context, pose: FriendPose) {
  const { x, y, time, awake, direction = 1, walking = false } = pose;
  const r = brush(ctx);
  const [white, grey, dark] = ['#fffaf2', '#cfd0e0', '#2b2c4a'];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  const stride = walking ? Math.sin(time * 5) * 4 : 0;
  const bow = awake ? 0.5 - 0.5 * Math.cos(Math.min(1, (time % 1.8) / 1.8) * Math.PI * 2) : 0;
  const legs: (readonly (readonly [x: number, y: number])[])[] = [
    [
      [-1, -15],
      [-2 + stride * 0.6, -7],
      [-1 + stride, 0],
      [2.4 + stride, 0],
    ],
    walking
      ? [
          [2, -15],
          [2 - stride * 0.6, -7],
          [1 - stride, 0],
          [4.4 - stride, 0],
        ]
      : [
          // At rest one leg is enough.
          [2, -15],
          [6, -9],
          [0, -7],
        ],
  ];
  for (const leg of legs) thread(r, leg, 2.6, INK);
  for (const leg of legs) thread(r, leg, 1.1, '#8a7a96');
  const neck = along(16, (up) => {
    const bend = Math.sin(up * Math.PI * 1.25) * 3.4;
    return [7 + bend + up * (2 + bow * 9), -20 - up * (20 - bow * 9)] as const;
  });
  const [hx, hy] = neck[16];
  const beak = [
    [hx + 2, hy - 0.4],
    [hx + 11, hy + 1.6 + bow * 2],
  ] as const;
  const body = (grow: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, -18, 11.5 + grow, 6 + grow, -0.18, 0, Math.PI * 2);
    ctx.fill();
  };
  // The dark tail feathers hang over the back like a coat.
  const tail = (grow: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-3, -23 - grow);
    ctx.quadraticCurveTo(-16 - grow, -21 - grow, -18 - grow, -8 + grow);
    ctx.quadraticCurveTo(-13, -12 + grow, -10, -9 + grow);
    ctx.quadraticCurveTo(-8, -13 + grow, -3, -12 + grow);
    ctx.fill();
  };
  thread(r, neck, 6, INK);
  disc(r, hx + 0.8, hy, 3.8, 3.2, INK);
  body(1, INK);
  tail(1, INK);
  thread(r, beak, 3.2, INK);
  thread(r, beak, 1.5, '#e9b25e');
  tail(0, dark);
  body(0, white);
  ctx.fillStyle = grey;
  ctx.beginPath();
  ctx.ellipse(-1, -15.4, 9, 2.6, -0.14, 0, Math.PI * 2);
  ctx.fill();
  thread(r, neck, 4, dark);
  thread(r, neck.slice(0, 4), 4.4, white);
  thread(r, neck.slice(13), 4, white);
  disc(r, hx + 0.8, hy, 2.9, 2.3, white);
  disc(r, hx + 0.5, hy - 1.7, 2.2, 1.1, '#e0483f');
  disc(r, hx + 1.4, hy + 0.2, 0.75, 0.9, INK);
  ctx.restore();
}

// A young monkey who has learnt one trick from the Monkey King: how to ride a cloud.
export function drawCloudMonkey(ctx: Context, { x, y, time, awake }: FriendPose) {
  const [fur, light, face, dark] = ['#c98246', '#e8a963', '#ffe0bd', '#8a5230'];
  const flick = Math.round(Math.sin(time * 2.2) * 2);
  const state = awake ? 'happy' : blinks(time, 2.9) ? 'shut' : 'open';
  const r = brush(ctx);
  const spin = awake ? time * 9 : -0.5 + Math.sin(time * 1.4) * 0.08;
  drawCloud(ctx, { x: x - 34, y: y + 1, width: 68, seed: 4, district: 0 });
  // The golden staff turns faster than the eye.
  const [sx, sy] = [x + 13, y - 14];
  for (const [wide, color] of [
    [4.6, INK],
    [2.8, M.red],
  ] as const)
    thread(
      r,
      [-1, 1].map((end) => [sx + Math.sin(spin) * 19 * end, sy - Math.cos(spin) * 19 * end]),
      wide,
      color,
    );
  for (const end of [-1, 1])
    thread(
      r,
      [13, 19].map((far) => [sx + Math.sin(spin) * far * end, sy - Math.cos(spin) * far * end]),
      2.8,
      M.goldLight,
    );
  drawFigure(ctx, { key: ['monkey', flick, state].join(), x, y: y + 4 }, (figure) => {
    figure.part((part) => {
      for (let k = 0; k < 7; k++)
        part.oval(
          CENTER - 9 - Math.sin(k * 0.55) * 7,
          FEET - 4 - k * 3 + (k > 3 ? flick * 0.5 : 0),
          1.6,
          1.8,
          k > 4 ? light : fur,
        );
    });
    for (const at of [-7, 3])
      figure.part((part) => {
        part.rect(CENTER + at, FEET - 5, 5, 4, M.red);
        part.rect(CENTER + at - 1, FEET - 2, 7, 2, INK);
      });
    // Tiger skin over the trousers, a yellow jacket above
    figure.part((part) => {
      part.oval(CENTER, FEET - 11, 7, 5.4, '#f2c14e');
      part.rect(CENTER - 7, FEET - 9, 14, 4, '#e8843f');
      for (const at of [-5, -1, 3]) part.rect(CENTER + at, FEET - 9, 1, 3, dark);
      part.rect(CENTER - 7, FEET - 10, 14, 1, M.red);
      part.rect(CENTER - 1, FEET - 16, 2, 6, M.red);
    });
    const hy = FEET - 23;
    for (const side of [-1, 1])
      figure.part((part) => {
        part.oval(CENTER + side * 11, hy + 1, 3.4, 3.4, fur);
        part.oval(CENTER + side * 11, hy + 1, 1.8, 2, face);
      });
    figure.part((part) => {
      part.oval(CENTER, hy, 10, 8, fur);
      part.oval(CENTER, hy - 5, 6, 2.4, light);
      part.rect(CENTER - 2, hy - 10, 1, 3, fur);
      part.rect(CENTER + 1, hy - 11, 1, 4, fur);
      for (const side of [-1, 1]) part.oval(CENTER + side * 3.6, hy, 4, 3.8, face);
      part.oval(CENTER, hy + 4, 6, 3.2, face);
    });
    figure.rect(CENTER - 9, hy - 5, 19, 2, M.goldLight);
    figure.rect(CENTER - 1, hy - 7, 3, 3, M.gold);
    eyes(figure, [CENTER - 5, CENTER + 4], hy, state);
    figure.rect(CENTER, hy + 2, 1, 1, dark);
    figure.rect(CENTER - 3, hy + 4, 7, 1, dark);
    figure.dot(CENTER - 4, hy + 3, dark);
    figure.dot(CENTER + 4, hy + 3, dark);
    for (const at of [-8, 7]) figure.rect(CENTER + at, hy + 3, 2, 1, BLUSH);
    figure.part((part) => {
      part.rect(CENTER + 7, FEET - 16, 5, 3, '#f2c14e');
      part.oval(CENTER + 12, FEET - 16, 2, 2, face);
    });
    figure.part((part) => {
      part.rect(CENTER - 10, FEET - 13, 4, 5, '#f2c14e');
      part.oval(CENTER - 8, FEET - 7, 2, 1.8, face);
    });
  });
}
