import { CENTER, FEET, INK, drawFigure, type Figure } from './figure.ts';
import { brush, disc, type Context } from './paint.ts';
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

const FUR = { light: '#b3a5ea', base: '#8d7fd0', shade: '#6a5cad' };
const MANE = ['#ff9a6c', '#ffc46c', '#ef6f5e'];
const HORN = ['#fff0b8', '#e9b25e'];
const MOUTH = '#7a2440';

interface Look {
  mood: NianMood;
  step: number;
  bob: number;
  flick: number;
  blink: boolean;
}

function drawTail(figure: Figure, { flick }: Look) {
  figure.part((part) => {
    part.oval(CENTER + 14, FEET - 8, 3, 3, FUR.shade);
    part.oval(CENTER + 17, FEET - 13 + flick, 3, 4, MANE[2]);
    part.oval(CENTER + 18, FEET - 18 + flick, 2, 3, MANE[1]);
  });
}
function drawBody(figure: Figure, { step }: Look) {
  figure.part((part) => {
    part.oval(CENTER, FEET - 8, 12, 6, FUR.base);
    part.oval(CENTER, FEET - 6, 7, 5, FUR.light);
  });
  for (const [side, raised] of [
    [-1, step > 0 ? 2 : 0],
    [1, step < 0 ? 2 : 0],
  ])
    figure.part((part) => {
      const x = CENTER + side * 8;
      part.oval(x, FEET - 3 - raised, 4, 2.6, FUR.base);
      part.rect(x - 3, FEET - 5 - raised, 6, 1, FUR.light);
      for (const claw of [-2, 0, 2]) part.dot(x + claw, FEET - 1 - raised, HORN[0]);
    });
}
// Curls of flame all the way around the head
function drawMane(figure: Figure, y: number, { flick }: Look) {
  const curls = 13;
  figure.part((part) => {
    for (let k = 0; k < curls; k++) {
      const turn = Math.PI * (0.86 + (k / (curls - 1)) * 1.28);
      const wave = k % 2 ? flick * 0.5 : 0;
      const [x, top] = [
        CENTER + Math.cos(turn) * (15 + wave),
        y + 1 + Math.sin(turn) * (11 + wave),
      ];
      part.oval(x, top, 4, 3.6, MANE[k % 3]);
      part.oval(x - 1, top - 1, 1.6, 1.4, MANE[(k + 1) % 3]);
    }
  });
}
function drawFace(figure: Figure, y: number, { mood, blink }: Look) {
  for (const side of [-1, 1])
    figure.part((part) => {
      const x = CENTER + side * 6;
      part.rect(x - 1, y - 14, 3, 6, HORN[1]);
      part.rect(x - 1, y - 14, 1, 6, HORN[0]);
      part.rect(x - 1 + side, y - 17, 2, 4, HORN[1]);
      part.dot(x - 1 + side, y - 17, HORN[0]);
    });
  const open = mood === 'roar';
  figure.part((part) => {
    part.oval(CENTER, y, 12, 9, FUR.base);
    part.oval(CENTER, y - 3, 9, 5, FUR.light);
    part.oval(CENTER, y - 1, 9, 5, FUR.base);
    part.oval(CENTER, y + 5, 8, open ? 6 : 4, FUR.light);
  });
  const angry = mood === 'roar' || mood === 'sneaky';
  for (const side of [-1, 1]) {
    const x = CENTER + side * 6 - (side < 0 ? 2 : 0);
    if (blink || mood === 'happy') {
      figure.rect(x, y - (mood === 'happy' ? 2 : 1), 3, 1, INK);
      if (mood === 'happy') for (const end of [-1, 3]) figure.dot(x + end, y - 1, INK);
    } else {
      figure.rect(x - 1, y - 4, 5, 5, '#fff6dc');
      figure.rect(x + (side < 0 ? 1 : 0), y - 3, 2, 4, INK);
      figure.dot(x + (side < 0 ? 1 : 0), y - 3, '#ffffff');
    }
    // Thick brows say what it is up to.
    for (let k = 0; k < 6; k++) {
      const slant = angry ? Math.floor(k / 2) : mood === 'sad' ? -Math.floor(k / 2) : 0;
      const at = side < 0 ? x - 2 + k : x + 4 - k;
      figure.rect(at, y - 7 + slant + (angry ? 0 : -1), 1, 2, MANE[1]);
    }
    figure.rect(CENTER + side * 9 - 1, y + 2, 3, 2, '#ff9f9a');
  }
  figure.rect(CENTER - 3, y + 1, 6, 2, MANE[2]);
  figure.rect(CENTER - 2, y + 1, 2, 1, '#ffc2bd');
  if (open) {
    figure.rect(CENTER - 6, y + 4, 12, 6, INK);
    figure.rect(CENTER - 5, y + 4, 10, 5, MOUTH);
    figure.rect(CENTER - 3, y + 7, 6, 2, '#ff8f8a');
    for (const x of [CENTER - 5, CENTER + 3]) {
      figure.rect(x, y + 4, 2, 2, '#fff6dc');
      figure.dot(x + (x < CENTER ? 0 : 1), y + 6, '#fff6dc');
    }
    return;
  }
  const smile = mood === 'sad' ? -1 : 1;
  figure.rect(CENTER - 4, y + 5, 8, 1, INK);
  for (const x of [CENTER - 5, CENTER + 4]) figure.dot(x, y + 5 - smile, INK);
  if (mood === 'happy') figure.rect(CENTER - 2, y + 6, 4, 2, MOUTH);
  if (mood === 'smug') figure.rect(CENTER, y + 6, 3, 3, '#ff8f8a');
  for (const x of [CENTER - 4, CENTER + 3]) figure.dot(x, y + 6, '#fff6dc');
}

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
  const key = ['nian', ...Object.values(look)].join();
  drawFigure(ctx, { key, x, y: y - lift, mirrored: direction > 0 }, (figure) => {
    const head = FEET - 19 + look.bob;
    drawTail(figure, look);
    drawBody(figure, look);
    drawMane(figure, head, look);
    drawFace(figure, head, look);
  });
}
