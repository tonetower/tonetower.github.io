import { pixelBrush, pixelLine } from './pixel-art.js';
import { P } from './palette.js';

// Keep the accents legible against both the night sky and the light sea.
const { dark: ink, cream: bone, gold: ochre, water: teal, grass: darkTeal } = P;
const gold = '#ffce72';
const red = '#bc5852';
const redShade = '#813e47';
const orange = '#ea8956';
const rust = '#ad574a';
const navy = P.cloud;
const capStripe = P.glass;

const walkCycle = [
  [-4, 4, 1, 0, 0],
  [-3, 2, 3, 0, -1],
  [1, 0, 2, 0, -1],
  [4, -4, 0, 1, 0],
  [2, -3, 0, 3, -1],
  [0, 1, 0, 2, -1],
];
const runCycle = [
  [-6, 6, 2, 0, -1],
  [-4, 4, 5, 0, -2],
  [1, 1, 6, 1, -2],
  [6, -6, 0, 2, -1],
  [4, -4, 0, 5, -2],
  [1, 1, 1, 6, -2],
];

function brush(ctx, x, y, direction, size) {
  const pixel = pixelBrush(ctx);
  function rect(left, top, width, height, color) {
    const start = direction < 0 ? -left - width : left;
    const px = Math.round(start * size),
      py = Math.round(top * size);
    pixel(
      x + px,
      y + py,
      Math.round((start + width) * size) - px,
      Math.round((top + height) * size) - py,
      color,
    );
  }
  function line(points, width, color) {
    const inset = Math.floor(width / 2);
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1],
        [x1, y1] = points[i];
      pixelLine(rect, x0 - inset, y0 - inset, x1 - inset, y1 - inset, color, width);
    }
  }
  return { rect, line };
}

function drawBoot(p, hip, toe, sole, bob, far) {
  const leg = [
    [hip, -10 + bob],
    [hip + 1, -5 + bob],
    [toe, sole - 4],
  ];
  p.line(leg, 4, ink);
  p.line(leg, 2, bone);
  p.rect(toe - 3, sole - 6, 6, 6, ink);
  p.rect(toe - 2, sole - 5, 4, 4, far ? redShade : red);
  p.rect(toe - 2, sole - 2, 8, 3, ink);
  p.rect(toe, sole - 3, 4, 2, far ? redShade : red);
}

function drawMusician(p, pose) {
  const { rect, line } = p;
  const { bob, lean, beat, step, action, hurt, blink, playing } = pose;
  const listen = action === 'listen',
    wave = action === 'wave';
  const up = listen || hurt;
  const tap = playing && !pose.seated ? [0, 1, 3, 5, 3, 1][beat] : 0;
  drawBoot(p, -4, -4 + step[0], 3 - step[2], bob, true);
  drawBoot(p, 2, 3 + step[1] + tap, 3 - step[3] - tap, bob, false);

  const r = (x, y, w, h, color) => rect(x + lean, y + bob, w, h, color);
  // A single windward coat-tail, with the collar and button on its facing edge.
  r(-6, -21, 12, 14, ink);
  r(-8, -15, 13, 9, ink);
  r(-10, -9, 10, 4, ink);
  r(-5, -20, 10, 12, teal);
  r(-7, -14, 8, 7, teal);
  r(-9, -8, 8, 2, darkTeal);
  r(0, -18, 5, 10, darkTeal);
  r(2, -9, 2, 2, gold);
  r(-7, -22, 13, 5, ink);
  r(-5, -21, 10, 3, red);
  r(-10, -21, 6, 3, red);
  r(-14, -20, 5, 3, red);
  r(-12, -18, 3, 2, redShade);
  r(-6, -21, 4, 2, P.red);

  const headY = playing && (beat === 2 || beat === 3) ? -1 : 0;
  const h = (x, y, w, height, color) => r(x, y + headY, w, height, color);
  // Both eye sockets and the notches in the jaw survive at the cab's smaller scale.
  h(-9, -32, 19, 9, ink);
  h(-7, -25, 16, 4, ink);
  h(-4, -23, 12, 4, ink);
  h(-8, -31, 17, 7, bone);
  h(-6, -25, 14, 3, bone);
  h(-3, -23, 10, 3, bone);
  for (const x of [-1, 2, 5]) h(x, -21, 1, 2, ink);
  h(2, -25, 2, 2, ink);
  h(-7, -26, 2, 1, ochre);
  if (blink || hurt) {
    h(-4, -27, 5, 1, ink);
    h(5, -27, 3, 1, ink);
    if (hurt) {
      h(-4, -28, 2, 1, ink);
      h(7, -28, 1, 1, ink);
    }
  } else {
    h(-3, -30, 4, 5, ink);
    h(-4, -29, 5, 3, ink);
    h(5, -30, 3, 5, ink);
    h(0, -29, 1, 1, bone);
    h(7, -29, 1, 1, bone);
  }
  // Soft, folded cap with a dropped tail and one little brass pin.
  h(-9, -40, 11, 3, ink);
  h(-12, -38, 18, 5, ink);
  h(-14, -36, 7, 7, ink);
  h(-10, -35, 19, 4, ink);
  h(-8, -39, 9, 2, ochre);
  h(-11, -37, 16, 3, ochre);
  h(-13, -35, 4, 5, ochre);
  h(-10, -34, 18, 2, gold);
  h(-7, -35, 3, 4, P.wood);
  h(-6, -34, 2, 2, bone);

  // The bellows open in front of the ribs. Fingers travel with each wooden end.
  const length = playing ? [7, 9, 12, 15, 12, 9][beat] : 9;
  const left = lean - 4 - Math.floor((length - 7) / 2),
    top = -16 + bob + (up ? 1 : 0);
  const farHand = wave ? [lean + 15 + pose.gesture, -28 + bob] : [left + length + 4, top + 3];
  const farElbow = [lean + (wave ? 13 : 10), (wave ? -18 : -16) + bob];
  line([[lean + 4, -18 + bob], farElbow, farHand], 4, ink);
  line([farElbow, farHand], 2, bone);
  if (wave) {
    line([[lean + 5, -18 + bob], farElbow], 2, teal);
    rect(farHand[0] - 3, farHand[1] - 3, 6, 5, ink);
    rect(farHand[0] - 2, farHand[1] - 2, 4, 4, bone);
    rect(farHand[0] - 3, farHand[1], 2, 1, bone);
    rect(farHand[0] - 1, farHand[1] - 2, 1, 2, ink);
  }
  rect(left - 1, top - 1, length + 7, 8, ink);
  rect(left + 2, top, length + 1, 5, red);
  for (let fold = 1; fold < 5; fold++) {
    rect(left + 2 + Math.floor((length * fold) / 5), top, 1, 5, redShade);
  }
  for (const end of [left, left + length + 2]) {
    rect(end, top - 2, 4, 9, ink);
    rect(end + 1, top - 1, 2, 7, ochre);
    rect(end + 1, top, 1, 2, gold);
  }
  if (!wave) rect(farHand[0] + 1, top + 1, 2, 4, bone);
  const hand = listen ? [lean - 9, -27 + bob] : hurt ? [lean - 6, -22 + bob] : [left, top + 3];
  const elbow = [lean - (up ? 12 : 9), (listen ? -18 : -13) + bob];
  line([[lean - 4, -18 + bob], elbow, hand], 4, ink);
  line([elbow, hand], 2, bone);
  line([[lean - 4, -18 + bob], elbow], 3, teal);
  rect(hand[0] - 1, hand[1] - 1, 3, 3, bone);
  if (playing && pose.noteFrame < 6) {
    const nx = left - 12,
      ny = top - 3 - pose.noteFrame;
    rect(nx, ny, 1, 4, gold);
    rect(nx + 1, ny, 2, 1, gold);
    rect(nx - 2, ny + 3, 3, 2, gold);
  }
}

function tentacle(p, points, width, far = false) {
  p.line(points, width, ink);
  p.line(points, width - 2, far ? rust : orange);
  if (!far) {
    const [x, y] = points.at(-1);
    p.rect(x - 1, y, 2, 1, bone);
  }
}

function drawEngineer(p, pose) {
  const { rect } = p;
  const { bob, lean, beat, step, action, hurt, blink } = pose;
  const listen = action === 'listen',
    wave = action === 'wave',
    brace = action === 'brace';
  // The far arm curls toward the back, the two lower arms take alternating steps.
  const rear = -13 - Math.floor(Math.abs(step[0]) / 2);
  tentacle(
    p,
    [
      [-5, -8 + bob],
      [rear + 3, -3],
      [rear, -5],
      [rear, -9],
      [rear + 2, -10],
    ],
    5,
    true,
  );
  for (const [i, hip] of [-4, 3].entries()) {
    const toe = hip + step[i] + (i ? 2 : -1),
      sole = 2 - step[i + 2];
    tentacle(
      p,
      [
        [hip, -9 + bob],
        [toe, sole - 1],
        [toe + 3, sole],
        [toe + 5, sole - 2],
      ],
      5,
      i === 0,
    );
  }
  const r = (x, y, w, h, color) => rect(x + lean, y + bob, w, h, color);
  r(-9, -18, 17, 13, ink);
  r(-7, -8, 13, 5, ink);
  r(-8, -17, 15, 10, navy);
  r(-6, -9, 11, 5, navy);
  for (const x of [-5, 3]) {
    r(x, -17, 2, 5, capStripe);
    r(x, -14, 2, 2, ochre);
  }
  r(-3, -11, 6, 4, P.far);
  r(-3, -11, 6, 1, capStripe);

  // A rounded mantle, two watchful eyes and a short hollow siphon.
  r(-11, -31, 19, 12, ink);
  r(-13, -28, 23, 7, ink);
  r(-9, -22, 17, 4, ink);
  r(-6, -19, 12, 3, ink);
  r(-10, -30, 17, 10, orange);
  r(-12, -27, 21, 5, orange);
  r(-8, -22, 15, 3, orange);
  r(-5, -19, 10, 2, orange);
  r(-10, -23, 4, 2, rust);
  r(-10, -27, 2, 2, P.gold);
  for (const x of [-5, 3]) {
    if (blink || hurt) {
      r(x, -25, 4, 1, ink);
      if (hurt) r(x < 0 ? x : x + 2, -26, 2, 1, ink);
    } else {
      r(x, -28, 5, 5, bone);
      r(x + 2, -28, 2, 4, ink);
    }
  }
  r(1, -22, 7, 5, rust);
  r(2, -23, 5, 7, rust);
  r(3, -22, 4, 5, ochre);
  r(4, -21, 2, 3, ink);

  // Striped crown and a long peaked visor distinguish the railway uniform.
  r(-9, -38, 13, 3, ink);
  r(-12, -36, 19, 6, ink);
  r(-10, -32, 22, 3, ink);
  r(-8, -37, 11, 2, navy);
  r(-11, -35, 17, 4, navy);
  for (const x of [-7, -3]) r(x, -36, 2, 5, capStripe);
  r(2, -35, 3, 3, ochre);
  r(4, -31, 7, 1, capStripe);

  const backArm = listen
    ? [
        [-6, -17],
        [-13, -19],
        [-13, -24],
        [-10, -26],
      ]
    : [
        [-6, -17],
        [-12, -16],
        [-13, -12],
        [-10, -10],
        [-8, -12],
      ];
  tentacle(
    p,
    backArm.map(([x, y]) => [x + lean, y + bob]),
    5,
  );
  const gripX = lean + (brace ? 12 : 16) + (wave ? pose.gesture : 0);
  const gripY =
    bob + (brace ? -13 : wave ? -30 : -21) - (pose.playing ? [0, 2, 4, 3, 1, 0][beat] : 0);
  tentacle(
    p,
    [
      [lean + 5, -14 + bob],
      [lean + 10, -12 + bob],
      [gripX, gripY + 3],
      [gripX, gripY],
    ],
    5,
  );
  // Keep the open spanner clear of the visor, even at the top of a wave.
  const jawX = gripX + (brace ? 4 : 2);
  const shaft = [
    [gripX - 1, gripY + 2],
    [jawX, gripY - 8],
  ];
  p.line(shaft, 4, ink);
  p.line(shaft, 2, ochre);
  const wrench = (x, y, w, h, color) => rect(jawX + x, gripY + y, w, h, color);
  wrench(-4, -10, 9, 5, ink);
  wrench(-3, -9, 7, 3, gold);
  for (const x of [-4, 2]) {
    wrench(x, -13, 3, 5, ink);
    wrench(x + 1, -12, 1, 4, gold);
  }
  rect(gripX - 2, gripY - 1, 4, 3, orange);
  rect(gripX - 1, gripY + 1, 2, 1, bone);
}

// A 20 × 15 cab window needs its own bust. Scaling down the walking sprite
// would lose the one-pixel outlines and put its boots through the window sill.
export function drawCabTraveler(ctx, x, y, traveler, action) {
  const { rect } = brush(ctx, x, y, 1, 1);
  const engineer = traveler === 'engineer';
  const face = engineer ? orange : bone;
  const coat = engineer ? navy : teal;
  const brace = action === 'brace';
  const top = brace ? -12 : -15;
  rect(-6, -6, 11, 6, ink);
  rect(-5, -5, 9, 5, coat);
  rect(-4, -4, 7, 2, engineer ? capStripe : red);
  rect(-5, top + 2, 10, 8, ink);
  rect(-4, top + 4, 8, 5, face);
  rect(-2, top + 9, 5, 1, face);
  for (const eye of [-2, 2]) {
    if (engineer) rect(eye - 1, top + 5, 3, 2, bone);
    rect(eye, top + 5, engineer ? 1 : 2, brace ? 1 : 2, ink);
  }
  rect(0, top + 8, 1, engineer ? 2 : 1, ink);
  rect(-5, top, 8, 4, ink);
  rect(-6, top + 1, 11, 3, ink);
  rect(-5, top + 1, 8, 2, engineer ? navy : ochre);
  if (engineer) {
    for (const stripe of [-4, -2]) rect(stripe, top + 1, 1, 2, capStripe);
    rect(2, top + 3, 5, 1, ink);
  } else {
    rect(-6, top + 2, 10, 1, gold);
    rect(-6, top + 3, 2, 2, ochre);
  }
  const hand = action === 'signal' ? -9 : -4;
  rect(4, hand, 4, -hand, ink);
  rect(5, hand + 1, 2, 2, face);
  rect(5, hand + 3, 2, -hand - 3, coat);
}

export function drawTraveler(ctx, x, y, pose = {}) {
  const {
    traveler = 'musician',
    time = 0,
    walking = false,
    direction = 1,
    hurt = false,
    seated = false,
    playing = false,
    reduced = false,
    size = 1,
    action = '',
  } = pose;
  const t = reduced ? 0 : time;
  const run = action === 'run';
  const gait = run ? runCycle : walkCycle;
  const step =
    walking && !reduced ? gait[Math.floor(t * (run ? 15 : 10)) % gait.length] : [0, 0, 0, 0, 0];
  const performing = playing && !action;
  const p = brush(ctx, Math.round(x), Math.round(y), direction, size);
  if (!seated) p.rect(-10, 4, 20, 2, '#1b243b66');
  const draw = traveler === 'engineer' ? drawEngineer : drawMusician;
  draw(p, {
    step,
    hurt,
    seated,
    action,
    playing: performing,
    beat: performing ? Math.floor(t * 6) % 6 : 0,
    noteFrame: reduced ? 6 : Math.floor(t * 8) % 16,
    blink: !hurt && t % 4.7 > 4.54,
    gesture: Math.round(Math.sin(t * 7) * 2),
    bob: (seated ? 8 : 0) + (hurt || action === 'brace' ? 3 : 0) + step[4],
    lean: hurt ? -2 : run ? 3 : action === 'listen' ? 1 : 0,
  });
}
