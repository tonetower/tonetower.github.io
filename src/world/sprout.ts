import { cached, brush, stamp, type Context } from './paint.ts';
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
}

const SIZE = 64;
const CENTER = 32;
const FEET = 60;
const OUTLINE = '#1b2140';
const HEAD = { light: '#fff1cf', base: '#ffe3ac', shade: '#f3c884', edge: '#e6ae62' };
const COAT = ['#7bc4b0', '#5aa9a4', '#478e91', '#38757f'];

// Each part gets its own dark outline before it is laid over the parts behind it.
class Sprite {
  private readonly cells = new Array<string | undefined>(SIZE * SIZE);
  dot(x: number, y: number, color: string) {
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) this.cells[y * SIZE + x] = color;
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    for (let row = 0; row < h; row++)
      for (let column = 0; column < w; column++) this.dot(x + column, y + row, color);
  }
  part(draw: (part: Sprite) => void) {
    const part = new Sprite();
    draw(part);
    part.outline();
    part.cells.forEach((color, index) => {
      if (color) this.cells[index] = color;
    });
  }
  paint(ctx: Context, direction: number) {
    const r = brush(ctx);
    this.cells.forEach((color, index) => {
      if (!color) return;
      const x = index % SIZE;
      r(direction < 0 ? CENTER * 2 - x : x, Math.floor(index / SIZE), 1, 1, color);
    });
  }
  private outline() {
    const filled = this.cells.map(Boolean);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const at = y * SIZE + x;
        if (filled[at]) continue;
        const touches =
          (x > 0 && filled[at - 1]) ||
          (x < SIZE - 1 && filled[at + 1]) ||
          filled[at - SIZE] ||
          filled[at + SIZE];
        if (touches) this.cells[at] = OUTLINE;
      }
  }
}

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
}

function drawLegs(sprite: Sprite, { step, walking, seated }: Frame) {
  if (seated) {
    for (const x of [CENTER - 6, CENTER + 3])
      sprite.part((part) => {
        part.rect(x, FEET - 3, 5, 3, '#a5694f');
        part.rect(x, FEET - 3, 5, 1, HEAD.edge);
      });
    return;
  }
  for (const [side, offset] of [
    [-1, -step],
    [1, step],
  ])
    sprite.part((part) => {
      const x = CENTER + side * 3 - 2 + offset;
      const raised = walking && offset > 1 ? 1 : 0;
      part.rect(x, FEET - 4 - raised, 4, 2, '#5d4a5c');
      part.rect(x, FEET - 2 - raised, 5, 2, '#a5694f');
      part.rect(x, FEET - 2 - raised, 3, 1, HEAD.edge);
    });
}

function drawCoat(sprite: Sprite, y: number) {
  sprite.part((part) => {
    for (let row = 0; row < 11; row++) {
      const half = 5 + Math.round(row * 0.22);
      for (let x = -half; x <= half; x++) {
        const tone = x < -half * 0.45 ? 0 : x < half * 0.1 ? 1 : x < half * 0.7 ? 2 : 3;
        part.dot(CENTER + x, y - 14 + row, COAT[tone]);
      }
    }
    part.rect(CENTER - 7, y - 4, 15, 1, HEAD.base);
    part.rect(CENTER + 1, y - 11, 1, 6, COAT[3]);
    part.dot(CENTER + 2, y - 10, HEAD.edge);
    part.dot(CENTER + 2, y - 7, HEAD.edge);
    for (let k = 0; k <= 8; k++) part.dot(CENTER - 4 + k, y - 13 + Math.round(k * 0.75), '#8c574e');
  });
  // The satchel hangs at the hip.
  sprite.part((part) => {
    part.rect(CENTER + 4, y - 9, 6, 5, '#8c574e');
    part.rect(CENTER + 4, y - 9, 6, 2, '#c38363');
    part.dot(CENTER + 7, y - 7, HEAD.edge);
  });
}

function drawArms(sprite: Sprite, y: number, { mood, step }: Frame) {
  for (const side of [-1, 1])
    sprite.part((part) => {
      const x = CENTER + side * 7 - (side < 0 ? 2 : 0);
      const sleeve = side < 0 ? COAT[0] : COAT[mood === 'happy' ? 2 : 3];
      if (mood === 'happy') {
        const hand = CENTER + side * 9 - (side < 0 ? 1 : 0);
        part.rect(x, y - 15, 3, 4, sleeve);
        part.rect(hand, y - 19, 2, 4, sleeve);
        part.rect(hand, y - 21, 2, 2, HEAD.base);
        return;
      }
      const swing = Math.round((step * side) / 2);
      part.rect(x, y - 13 + swing, 3, 5, sleeve);
      part.rect(x, y - 8 + swing, 3, 2, HEAD.edge);
    });
}

function drawHead(sprite: Sprite, y: number, { mood, blink }: Frame) {
  const halves = [5, 7, 7, 7, 7, 7, 7, 7, 7, 6, 5];
  sprite.part((part) => {
    halves.forEach((half, index) => {
      const row = index - 5;
      for (let x = -half; x < half; x++) {
        const lit = x < -2 && row < -1;
        const rim = row <= -4 || x >= half - 2;
        const color = rim
          ? row <= -4 && x < 0
            ? HEAD.shade
            : HEAD.edge
          : row > 3 && x > 0
            ? HEAD.shade
            : lit
              ? HEAD.light
              : HEAD.base;
        part.dot(CENTER + x, y + row, color);
      }
    });
  });
  for (const x of [CENTER - 3, CENTER + 3]) {
    if (mood === 'happy') {
      sprite.dot(x - 1, y, OUTLINE);
      sprite.dot(x, y - 1, OUTLINE);
      sprite.dot(x + 1, y, OUTLINE);
    } else if (blink) sprite.rect(x - 1, y + 1, 2, 1, OUTLINE);
    else sprite.rect(x, y - 1, 1, 3, OUTLINE);
  }
  sprite.rect(CENTER - 6, y + 2, 2, 1, '#e88d83');
  sprite.rect(CENTER + 4, y + 2, 2, 1, '#e88d83');
  if (mood === 'happy') {
    sprite.rect(CENTER - 1, y + 2, 3, 1, '#a34a4d');
    sprite.dot(CENTER, y + 3, '#a34a4d');
  } else if (mood === 'sad') sprite.rect(CENTER, y + 3, 2, 1, '#a5694f');
  else sprite.rect(CENTER, y + 2, 2, 1, '#c38363');
}

function drawScarf(sprite: Sprite, y: number, { walking, scarf, scarfEnd }: Frame) {
  const pull = walking ? 2 : 0;
  sprite.part((part) => {
    part.rect(CENTER - 11 - pull, y - 14 + scarf, 6, 2, '#e88d83');
    part.rect(CENTER - 14 - pull, y - 13 + scarfEnd, 4, 2, '#cf6f74');
  });
  sprite.part((part) => {
    part.rect(CENTER - 6, y - 15, 13, 2, '#e88d83');
    part.rect(CENTER - 6, y - 15, 8, 1, '#ffbeb0');
  });
}

// Leaves up to listen, down when an answer was wrong.
function drawLeaves(sprite: Sprite, y: number, { mood, sway }: Frame) {
  const rise = { calm: 0, listen: 2, happy: 1, sad: -2 }[mood];
  sprite.part((part) => part.rect(CENTER, y - 11, 2, 5, '#497969'));
  sprite.part((part) => {
    part.rect(CENTER - 6 + sway, y - 12 - rise, 6, 3, '#6da275');
    part.rect(CENTER - 5 + sway, y - 13 - rise, 4, 2, '#a4c784');
    part.dot(CENTER - 1, y - 10, '#497969');
  });
  sprite.part((part) => {
    part.rect(CENTER + 2 + sway, y - 14 - rise, 6, 3, '#6da275');
    part.rect(CENTER + 3 + sway, y - 15 - rise, 5, 2, '#a4c784');
    part.dot(CENTER + 2, y - 11, '#497969');
  });
}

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
  }: SproutPose = {},
) {
  const t = reduced ? 0 : time;
  const strides = walking && !reduced;
  const beat = strides ? Math.floor(t * 10) % 6 : 0;
  const wind = strides ? 9 : 2.2;
  const frame: Frame = {
    mood,
    walking: strides,
    seated,
    step: strides ? [-3, -1, 1, 3, 1, -1][beat] : 0,
    bob: strides ? [0, -1, -2, 0, -1, -2][beat] : Math.sin(t * 2) > 0.3 ? -1 : 0,
    scarf: Math.round(Math.sin(t * wind)),
    scarfEnd: Math.round(Math.sin(t * wind - 1.1) * 1.6),
    sway: strides ? Math.round(Math.sin(t * wind)) : Math.round(Math.sin(t * 1.6) * 0.9),
    blink: t % 4.3 > 4.14,
  };
  const sprite = cached(
    ['sprout', direction < 0, ...Object.values(frame)].join(),
    SIZE + 1,
    SIZE,
    (layer) => {
      const grid = new Sprite();
      const body = FEET + frame.bob;
      const head = body - 21 + (mood === 'sad' ? 1 : 0);
      drawLegs(grid, frame);
      drawCoat(grid, body);
      drawArms(grid, body, frame);
      drawHead(grid, head, frame);
      drawScarf(grid, body, frame);
      drawLeaves(grid, head, frame);
      grid.paint(layer, direction);
    },
  );
  const left = Math.round(x),
    ground = Math.round(y);
  if (!seated) {
    // The shadow stays on the ground while a hop lifts the body.
    const r = brush(ctx);
    for (const [row, half] of [
      [0, 9],
      [1, 12],
      [2, 9],
    ])
      r(left - half, ground - 1 + row, half * 2, 1, 'rgba(10,17,34,.35)');
  }
  stamp(ctx, sprite, left - CENTER, ground - FEET - Math.round(lift));
}
