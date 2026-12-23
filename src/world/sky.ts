import type { Point } from '../types.ts';
import { eave, pine, tinted } from './architecture.ts';
import { M, cloudTint } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  along,
  between,
  brush,
  cached,
  clamp,
  disc,
  drifting,
  ease,
  glow,
  gradient,
  grain,
  hold,
  mix,
  outline,
  scatter,
  shade,
  slab,
  stamp,
  thread,
  wrap,
  type Brush,
  type Context,
} from './paint.ts';
// A calm sky: stone peaks above a sea of clouds, floating isles, cranes and a moon that grows with you.

interface View {
  sky: readonly string[];
  ridges: readonly string[];
  mist: string;
  rim: string;
  halo: string;
  night: string;
  dusk: number;
}
// Dusk, rain, deep night, above the clouds, first light and the river of stars:
// one view for every twenty steps.
const VIEWS: readonly View[] = [
  {
    sky: ['#1d2745', '#2a3659', '#43466f', '#6f5a7e', '#b27a80', '#e9ab84'],
    ridges: ['#6d5f84', '#4b4c74', '#333f60', '#243150'],
    mist: '#c98c86',
    rim: '#e9ab84',
    halo: '#b0688c',
    night: '#121a36',
    dusk: 0.47,
  },
  {
    sky: ['#152238', '#1a3044', '#24464f', '#3a6664', '#5f8f82'],
    ridges: ['#3f6e6d', '#2f585d', '#22444f', '#183340'],
    mist: '#6d9d90',
    rim: '#8fc0ac',
    halo: '#5fa892',
    night: '#0c1c2e',
    dusk: 0.49,
  },
  {
    sky: ['#14162e', '#1d1b3d', '#30234a', '#4b2f54', '#74455a'],
    ridges: ['#4d3357', '#3a2a4e', '#292243', '#1c1a35'],
    mist: '#7c4a5c',
    rim: '#d08a62',
    halo: '#a14a70',
    night: '#120f28',
    dusk: 0.51,
  },
  {
    sky: ['#121a35', '#1a2850', '#274070', '#456799', '#7d9fbe'],
    ridges: ['#5d7ea8', '#415f8d', '#2d466f', '#1f3052'],
    mist: '#a9c4d2',
    rim: '#cfe2e2',
    halo: '#6d9ce0',
    night: '#0e1732',
    dusk: 0.47,
  },
  {
    sky: ['#12112c', '#1f1b45', '#3a2860', '#71406f', '#c36f74', '#ffbe88'],
    ridges: ['#96597a', '#6c4470', '#473460', '#2c274c'],
    mist: '#f0a184',
    rim: '#ffd0a0',
    halo: '#c8558e',
    night: '#15112f',
    dusk: 0.45,
  },
  {
    sky: ['#0b0f2c', '#121a48', '#1f2f72', '#37509b', '#6278c0', '#a9a4dc'],
    ridges: ['#5a6cae', '#3f4d8c', '#2b356b', '#1b2250'],
    mist: '#a3a4dc',
    rim: '#dfe4ff',
    halo: '#6f8cf0',
    night: '#0c1130',
    dusk: 0.47,
  },
];
export const viewOf = (district: number) => VIEWS[clamp(Math.floor(district), 0, VIEWS.length - 1)];
export const skyColor = (district: number, y: number) => gradient(viewOf(district).sky, y / 176);
export const RAIN = 1;
const RIVER = 5;
const SEA_TOP = 188;

// Round heads, a flat foot and one quiet spiral, like the clouds on an old scroll.
function curledCloud(
  r: Brush,
  { x, y, width, seed }: { x: number; y: number; width: number; seed: number },
  { body, light, foot }: { body: string; light: string; foot: string },
) {
  const heads = Math.max(3, Math.round(width / 17));
  const head = (k: number) => {
    const at = (k + 0.5) / heads;
    const swell = 0.55 + Math.sin(at * Math.PI) * 0.75;
    return {
      cx: x + at * width,
      radius: (5.6 + scatter(seed + k) * 5) * swell * Math.min(1.25, 0.6 + width / 150),
    };
  };
  const fill = shade(r, [0, y - 20, 0, y + 7], [mix(body, light, 0.45), body, foot]);
  // A soft edge of light, and under it the body in one piece.
  for (let k = 0; k < heads; k++) {
    const { cx, radius } = head(k);
    disc(r, cx, y - radius * 0.55, radius * 1.25, radius, light);
    disc(r, cx + 0.5, y - radius * 0.55 + 1.3, radius * 1.22, radius * 0.95, fill);
  }
  const { ctx } = r;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y, width / 2 + 10, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  for (let k = 0; k < heads; k += 2) {
    const { cx, radius } = head(k);
    const curl = radius * 0.6;
    if (curl <= 4) continue;
    thread(
      r,
      along(36, (share) => {
        const turn = 2.6 + share * 6.6,
          reach = curl * (1 - share * 0.8);
        return [cx + Math.cos(turn) * reach * 1.15, y - radius * 0.8 + Math.sin(turn) * reach];
      }),
      1,
      mix(body, light, 0.8),
    );
  }
  // Nobody sees where a cloud ends: its foot dissolves into the haze.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = shade(r, [0, y - 8, 0, y + 5], ['#00000000', '#000000']);
  ctx.fillRect(x - 40, y - 8, width + 80, 24);
  ctx.globalCompositeOperation = 'source-over';
}

const CLOUD_ROOM = 24;
// The rows further down lie a little more in shadow.
const shadeOf = (row: number) => 0.18 + row * 0.13;
export function drawCloud(
  ctx: Context,
  {
    x,
    y,
    width,
    seed,
    district,
    row = 0,
    alpha = 1,
  }: {
    x: number;
    y: number;
    width: number;
    seed: number;
    district: number;
    row?: number;
    alpha?: number;
  },
) {
  const wide = Math.round(width);
  const sprite = cached(['cloud', wide, seed, district, row].join(), wide + 48, 48, (layer) => {
    const { mist, rim, ridges } = viewOf(district);
    const tint = cloudTint(district, seed);
    const plain = mix(mix(mist, '#ffffff', 0.1), ridges[2], shadeOf(row));
    const body = tint ? mix(plain, tint, 0.34) : plain;
    curledCloud(
      brush(layer),
      { x: CLOUD_ROOM, y: 34, width: wide, seed },
      { body, light: mix(body, rim, 0.44 - row * 0.05), foot: mix(body, ridges[2], 0.3) },
    );
  });
  stamp(ctx, sprite, x - CLOUD_ROOM, y - 34, alpha);
}

// Rows of clouds that drift at their own pace, the near ones faster.
export function drawCloudSea(
  ctx: Context,
  {
    district,
    time,
    camera = 0,
    top = SEA_TOP,
    rows = 3,
    firstRow = 0,
    height = HEIGHT,
    alpha = 1,
  }: {
    district: number;
    time: number;
    camera?: number;
    top?: number;
    rows?: number;
    firstRow?: number;
    height?: number;
    alpha?: number;
  },
) {
  const { mist, ridges } = viewOf(district);
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  for (let row = firstRow; row < rows; row++) {
    const body = mix(mix(mist, '#ffffff', 0.1), ridges[2], shadeOf(row));
    const y = Math.round(top) + row * 17;
    const haze = mix(body, ridges[2], 0.3);
    ctx.fillStyle = shade(brush(ctx), [0, y - 8, 0, y + 12], [haze + '00', haze]);
    ctx.fillRect(0, y - 8, WIDTH, 20);
    brush(ctx)(0, y + 12, WIDTH, row < rows - 1 ? 17 : height - y - 12, haze);
    for (let k = 0; k < 7; k++) {
      const drift = time * (1.2 + row * 1.3) - camera * (0.07 + row * 0.1);
      drawCloud(ctx, {
        x: wrap(k * 104 + scatter(k + row * 17) * 60 + drift, 720) - 140,
        y: y + 6 + scatter(k + row * 5) * 7,
        width: 76 + scatter(k + row * 31) * 64,
        seed: k + row * 9,
        district,
        row,
      });
    }
  }
  ctx.globalAlpha = before;
}

const moonSize = (district: number) => 15 + Math.min(4, district) ** 1.7 * 3.6;
// Once the moon is close enough you can see who lives there: a small palace and a cassia tree.
const PALACE_FROM = 45;
function paintMoonPalace(r: Brush, x: number, y: number, radius: number) {
  const [wall, roof] = ['#ecd09a', '#d9b27c'];
  const u = radius / 60;
  const [left, foot] = [x - 6 * u, y + 40 * u];
  disc(r, x, y + radius * 1.02, radius * 0.95, radius * 0.4, '#f0d7a2');
  for (const [at, wide, tall, up] of [
    [0, 30, 9, 0],
    [0, 20, 7, 12],
    [-22, 10, 6, 0],
    [22, 10, 6, 0],
  ]) {
    const [cx, base] = [left + at * u, foot - up * u];
    r(cx - (wide / 2) * u, base - tall * u, wide * u, tall * u, wall);
    slab(
      r,
      cx - (wide / 2 + 5) * u,
      cx + (wide / 2 + 5) * u,
      (px) => base - (tall + 5 - (Math.abs(px - cx) / ((wide / 2 + 5) * u)) ** 0.7 * 5) * u,
      () => base - (tall - 1) * u,
      roof,
    );
  }
  const trunk = x + 30 * u;
  thread(
    r,
    [
      [trunk, foot + u],
      [trunk - 2 * u, foot - 12 * u],
      [trunk + 2 * u, foot - 20 * u],
    ],
    2 * u,
    roof,
  );
  for (const [dx, dy, size] of [
    [-6, -18, 6],
    [4, -24, 8],
    [10, -16, 5],
  ])
    disc(r, trunk + dx * u, foot + dy * u, size * u, size * 0.72 * u, roof);
}
function paintMoon(ctx: Context, x: number, y: number, radius: number, halo: string) {
  const r = brush(ctx);
  // The wide halo takes a color of the sky, since cream light over navy turns grey.
  glow(ctx, x, y, radius * 3.6 + 48, halo, 0.62);
  glow(ctx, x, y, radius * 1.6 + 10, '#ffd9a0', 0.5);
  disc(r, x, y, radius, radius, '#f3d8a4');
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, radius, radius + 0.25, 0, 0, Math.PI * 2);
  ctx.clip();
  disc(r, x - radius * 0.12, y - radius * 0.12, radius * 0.98, radius * 0.98, '#fff2d0');
  for (const [across, down, wide, tall] of [
    [-0.35, -0.3, 0.26, 0.17],
    [0.22, -0.48, 0.17, 0.1],
    [0.08, 0.2, 0.34, 0.2],
    [-0.5, 0.26, 0.13, 0.1],
    [0.5, 0.05, 0.14, 0.12],
  ])
    disc(r, x + across * radius, y + down * radius, wide * radius, tall * radius, '#f7e3b8');
  if (radius >= PALACE_FROM) paintMoonPalace(r, x, y, radius);
  ctx.restore();
}

// One range of mountains. The first is a soft line far away, the others are pillars of rock.
function paintRidge(r: Brush, view: View, range: number, offset: number) {
  const { ctx } = r;
  const color = view.ridges[range];
  const base = 172 + range * 12;
  const tall = [40, 66, 62][range];
  const spread = [128, 58, 78][range];
  const shape = (x: number) => {
    const at = (x + offset) / spread + range * 0.37 + 40;
    let rise = 0,
      side = 1;
    for (let peak = Math.floor(at) - 1; peak <= Math.floor(at) + 1; peak++) {
      if (range && scatter(peak * 7 + range) < 0.34) continue;
      const center = peak + 0.2 + scatter(peak + range * 91) * 0.6;
      const wide = range ? 0.26 + scatter(peak + range * 13) * 0.2 : 0.7 + scatter(peak) * 0.4;
      const away = Math.abs(at - center) / wide;
      const swell = range ? clamp((1 - away) * 2.6) ** 0.5 : ease(1 - away);
      const top = tall * (0.35 + scatter(peak * 3 + range * 7) * 0.85) * swell;
      if (top > rise) {
        rise = top;
        side = (at - center) / wide;
      }
    }
    return { rise: rise + grain(at * (range ? 9 : 4), range + 5) * (range ? 5 : 3), side };
  };
  const top = (x: number) => base - shape(x).rise;
  const floor = () => base + 40;
  // Every range fades into the mist that lies in front of it.
  const tone = (from: string) =>
    shade(r, [0, base - tall, 0, base + 14], [from, mix(from, view.mist, 0.4)]);
  slab(r, -2, WIDTH + 2, top, floor, tone(color));
  if (!range) return;
  ctx.save();
  outline(ctx, -2, WIDTH + 2, top, floor);
  ctx.clip();
  // One lit face and one in shadow give each pillar its shape.
  for (const [darker, fill] of [
    [true, mix(color, view.night, 0.2)],
    [false, mix(color, view.rim, 0.12)],
  ] as const) {
    let from: number | undefined;
    for (let x = -2; x <= WIDTH + 4; x += 2) {
      const { rise, side } = shape(x);
      const inside = x < WIDTH + 4 && rise > 12 && (darker ? side > 0.2 : side < -0.35);
      if (inside) from ??= x;
      else if (from !== undefined) {
        const [left, right] = [from, x];
        slab(
          r,
          left,
          right,
          () => base - tall * 1.4,
          () => base,
          shade(r, [0, base - tall * 0.9, 0, base - 4], [fill, fill + '00']),
        );
        from = undefined;
      }
    }
  }
  ctx.restore();
  // Pines hold on where the rock is steep.
  for (let x = -10; x <= WIDTH + 10; x += 5) {
    const spot = Math.floor((x + offset) / 5);
    const { rise } = shape(x);
    if (rise < 24 || scatter(spot + range * 40) < 0.7) continue;
    const wide = 3 + scatter(spot * 3) * 3;
    disc(r, x, base - rise - 0.5, wide, 1.8, mix(M.pine, color, 0.55));
    disc(r, x - 0.6, base - rise - 1.4, wide * 0.6, 0.9, mix(M.pineLight, color, 0.6));
  }
}

// The river the twelve animals once raced across: a broad band of stars that rises from the horizon.
function paintStarRiver(r: Brush, horizon: number) {
  const { ctx } = r;
  const flow = (share: number) =>
    [
      between(-30, WIDTH + 30, share),
      between(horizon - 26, -6, share ** 0.8) + Math.sin(share * 5.4) * 17,
    ] as const;
  const colors = ['#5a7cf0', '#7a62d8', '#3f9ed8', '#b978d0'];
  for (let k = 0; k < 34; k++) {
    const [x, y] = flow(k / 33);
    glow(ctx, x, y, 38 + scatter(k) * 26, colors[k % 4], 0.34);
    if (k % 2) glow(ctx, x, y + 2, 17 + scatter(k + 9) * 10, '#dfe4ff', 0.3);
  }
  for (let k = 0; k < 460; k++) {
    const [x, y] = flow(scatter(k + 300));
    // Two throws of the dice keep most of the stars in the middle of the stream.
    const away = (scatter(k + 11) + scatter(k + 801) - 1) * 40;
    const size = 0.3 + scatter(k + 57) ** 3 * 0.8;
    ctx.globalAlpha = 0.45 + scatter(k + 5) * 0.55;
    disc(r, x + away * 0.5, y + away, size, size, k % 5 ? '#f4f1ff' : '#ffdcae');
  }
  ctx.globalAlpha = 1;
}
// Its water runs on between the clouds.
function drawStarWater(ctx: Context, time: number, camera: number, top: number) {
  const r = brush(ctx);
  const before = ctx.globalAlpha;
  for (let k = 0; k < 54; k++) {
    const depth = scatter(k + 21);
    const x =
      wrap(scatter(k) * 520 - time * (3 + depth * 5) - camera * (0.1 + depth * 0.2), 520) - 20;
    const y = top + 4 + depth * 44;
    const shine = 0.5 + 0.5 * Math.sin(time * (1.1 + scatter(k + 3)) + k * 2.4);
    ctx.globalAlpha = before * (0.25 + shine * 0.75);
    disc(r, x, y, 0.7 + depth * 0.7, 0.5 + depth * 0.5, k % 4 ? '#ffffff' : '#ffe2b0');
    if (k % 6) continue;
    const arm = 2 + shine * 3;
    r(x - arm, y - 1 / 6, arm * 2, 1 / 3, '#ffffff');
    r(x - 1 / 6, y - arm, 1 / 3, arm * 2, '#ffffff');
  }
  ctx.globalAlpha = before;
}

// Sky, stars and moon never change, so they are painted once for every view.
function drawBackdrop(
  ctx: Context,
  {
    district,
    moon,
    height,
    horizon,
    river,
  }: { district: number; moon: Moon; height: number; horizon: number; river: boolean },
) {
  const layer = cached(
    ['backdrop', district, ...moon, height, horizon, river].join(),
    WIDTH,
    height,
    (still) => {
      const r = brush(still);
      still.fillStyle = shade(r, [0, 0, 0, horizon - 12], viewOf(district).sky);
      still.fillRect(0, 0, WIDTH, height);
      if (river) paintStarRiver(r, horizon);
      for (let k = 0; k < 70 + district * 22; k++) {
        const y = 4 + scatter(k + 200) ** 1.4 * (horizon - 58);
        still.globalAlpha = clamp((1 - y / (horizon - 38)) * (district === RAIN ? 0.25 : 0.8));
        const size = 0.35 + scatter(k + 70) * 0.35;
        disc(r, scatter(k) * WIDTH, y, size, size - 0.25, '#f3ead2');
      }
      still.globalAlpha = 1;
      paintMoon(still, moon[0], moon[1], moon[2] ?? moonSize(district), viewOf(district).halo);
    },
  );
  stamp(ctx, layer, 0, 0);
}
// The mountains pass by slowly. They are painted one screen at a time.
const RIDGES = { top: 60, height: 180, speeds: [0.02, 0.05, 0.08] };
function drawRidges(ctx: Context, district: number, camera: number, sink: number) {
  RIDGES.speeds.forEach((speed, range) => {
    const offset = camera * speed;
    for (let tile = Math.floor(offset / WIDTH); tile * WIDTH < offset + WIDTH; tile++) {
      const key = ['ridge', district, range, tile].join();
      const layer = cached(key, WIDTH, RIDGES.height, (still) => {
        const view = viewOf(district);
        const r = brush(still);
        still.translate(0, -RIDGES.top);
        paintRidge(r, view, range, tile * WIDTH);
        // Mist hangs in front of every range.
        const from = 146 + range * 12;
        still.fillStyle = shade(r, [0, from, 0, from + 50], [view.mist + '00', view.mist + '55']);
        still.fillRect(0, from, WIDTH, RIDGES.height);
      });
      stamp(ctx, layer, tile * WIDTH - offset, RIDGES.top + sink);
    }
  });
}

function drawTwinkles(ctx: Context, district: number, time: number) {
  if (district === RAIN) return;
  const r = brush(ctx);
  for (let k = 0; k < 12; k++) {
    const shine = Math.sin(time * (0.5 + scatter(k + 9)) + k * 3);
    if (shine < 0.72) continue;
    const x = scatter(k * 13) * WIDTH,
      y = 6 + scatter(k * 13 + 200) ** 1.4 * 100;
    const size = 1 + (shine - 0.72) * 4;
    r(x - size, y - 1 / 6, size * 2, 1 / 3, '#f3ead2');
    r(x - 1 / 6, y - size, 1 / 3, size * 2, '#f3ead2');
    disc(r, x, y - 0.5, 0.6, 0.35, '#ffffff');
  }
}

interface Isle {
  x: number;
  y: number;
  width: number;
  seed: number;
  far?: number;
}
// Rock that tapers downwards, cut into a few clean faces.
function rockFace(
  r: Brush,
  {
    left,
    ground,
    width,
    depth,
    seed,
    tones,
  }: {
    left: number;
    ground: number;
    width: number;
    depth: (at: number) => number;
    seed: number;
    tones: readonly string[];
  },
) {
  const { ctx } = r;
  const [light, middle, dark] = tones;
  const right = left + width;
  const deepest = Math.max(...along(24, (share) => depth(share * width)));
  ctx.save();
  outline(
    ctx,
    left,
    right,
    () => ground,
    (at) => ground + depth(at - left),
  );
  ctx.clip();
  ctx.fillStyle = shade(r, [left, 0, right, 0], [light, middle, dark]);
  ctx.fillRect(left, ground, width, deepest + 4);
  const faces = Math.max(3, Math.round(width / 20));
  for (let k = 0; k < faces; k++) {
    const at = left + ((k + 0.25 + scatter(k + seed) * 0.5) / faces) * width;
    const wide = (width / faces) * (0.45 + scatter(k * 3 + seed) * 0.4);
    const lean = (left + width / 2 - at) * 0.3;
    ctx.beginPath();
    ctx.moveTo(at, ground);
    ctx.lineTo(at + wide, ground);
    ctx.lineTo(at + wide * 0.7 + lean, ground + deepest * (0.55 + scatter(k + seed * 5) * 0.4));
    ctx.lineTo(at + wide * 0.1 + lean, ground + deepest);
    ctx.closePath();
    ctx.fillStyle = (k + seed) % 2 ? dark + '80' : light + '55';
    ctx.fill();
  }
  ctx.fillStyle = shade(r, [0, ground, 0, ground + deepest], [dark + '00', dark + 'b0']);
  ctx.fillRect(left, ground, width, deepest + 4);
  ctx.restore();
}

const ISLE_TOP = 70;
const ISLE_ROOM = 30;
// Rock that tapers into the air, with a lit pavilion, pines and a stream that falls into the clouds.
export function drawIsle(
  ctx: Context,
  { x, y, width, seed, far = 0.35 }: Isle,
  district: number,
  time: number,
) {
  const wide = Math.round(width);
  const view = viewOf(district);
  const sprite = cached(
    ['isle', wide, seed, far.toFixed(2), district].join(),
    wide + ISLE_ROOM * 2,
    ISLE_TOP + 70,
    (layer) => {
      const r = brush(layer);
      const left = ISLE_ROOM,
        ground = ISLE_TOP;
      const rock = [
        mix('#6c7296', view.ridges[1], far),
        mix('#4b4f78', view.ridges[2], far),
        mix('#343760', view.ridges[3], far),
      ];
      const parts = tinted(mix(view.ridges[1], view.mist, 0.3), far);
      const grass = mix('#5f9a78', view.ridges[1], far),
        grassLight = mix('#a9d08c', view.rim, far * 0.8);
      rockFace(r, {
        left,
        ground: ground - 1,
        width: wide,
        depth: (at) =>
          Math.sin(clamp((at / wide) * 1.02) * Math.PI) ** 0.75 *
            wide *
            0.36 *
            (0.72 + grain(at * 0.09, seed) * 0.62) +
          grain(at * 0.35, seed + 2) * 3,
        seed,
        tones: rock,
      });
      const turf = (at: number) => {
        const out = (at - left) / (wide / 2) - 1;
        return ground - 3 - Math.sqrt(Math.max(0, 1 - out * out)) * 3.5;
      };
      slab(
        r,
        left - 1,
        left + wide + 1,
        turf,
        (at) => ground + 1.5 + grain((at - left) * 0.22, seed + 1) * 3.5,
        grass,
      );
      thread(
        r,
        along(20, (share) => [left + share * wide, turf(left + share * wide) + 0.5]),
        1.1,
        grassLight,
      );
      if (wide <= 46) {
        pine(
          r,
          left + wide * 0.45,
          ground - 4,
          clamp(wide / 60, 0.5),
          scatter(seed) > 0.5 ? 1 : -1,
          parts,
        );
        return;
      }
      const scale = clamp(wide / 90, 0.5);
      const house = left + wide * 0.4,
        floor = ground - 5;
      const roomWide = Math.round(30 * scale),
        roomTall = Math.round(15 * scale);
      const storeys = scatter(seed + 3) > 0.45 ? 2 : 1;
      for (let storey = 0; storey < storeys; storey++) {
        const bottom = floor - storey * (roomTall + 9 * scale);
        const w = roomWide - storey * 8 * scale;
        r(house - w / 2 - 1, bottom - roomTall, w + 2, roomTall + 1, parts.ink);
        r(house - w / 2, bottom - roomTall, w, roomTall, parts.redDark);
        r(house - w / 2 + 2, bottom - roomTall + 3, w - 4, roomTall - 4, '#ffc978');
        r(house - w / 2 + 2, bottom - roomTall + 3, w - 4, 3, M.paperLight);
        for (let post = 0; post <= 4; post++)
          r(house - w / 2 + (post * (w - 2)) / 4, bottom - roomTall, 2, roomTall, parts.red);
        eave(r, house, bottom - roomTall + 1, w + 14 * scale, 9 * scale + 2, { materials: parts });
      }
      pine(r, left + wide * 0.76, ground - 4, 0.9 * scale, 1, parts);
      if (wide > 70) pine(r, left + wide * 0.13, ground - 3, 0.7 * scale, -1, parts);
      glow(layer, house, floor - roomTall * 0.5, 30 * scale + 6, M.flame, 0.42, 'source-atop');
    },
  );
  const bob = Math.sin(time * 0.35 + seed) * 1.4;
  stamp(ctx, sprite, x - ISLE_ROOM, y + bob - ISLE_TOP);
  if (wide <= 46) return;
  // The stream: one pale thread with bright water running down inside it.
  const r = brush(ctx);
  const fall = x + wide * (0.66 + scatter(seed) * 0.12);
  const top = y + bob;
  const water = mix('#a9e0e4', view.mist, clamp(far * 0.7));
  const stream = (from: number, to: number, width: number, color: string | CanvasGradient) =>
    thread(
      r,
      along(6, (share) => [
        fall + 1 + Math.sin(between(from, to, share) * 0.09 + time * 1.4) * 0.5,
        top + between(from, to, share),
      ]),
      width,
      color,
    );
  stream(0, 56, 2.4, shade(r, [0, top, 0, top + 56], [water + 'e0', water + 'a0', water + '00']));
  for (let k = 0; k < 4; k++) {
    const from = wrap(time * 24 + k * 13, 52);
    const alpha = Math.round((1 - from / 52) * 170);
    stream(from, from + 5, 1, '#ffffff' + alpha.toString(16).padStart(2, '0'));
  }
}

// The ground you stand on: rock that hangs in the air, moss, grass and small flowers.
export function paintRock(
  r: Brush,
  {
    x,
    y,
    width,
    depth,
    seed,
    district,
  }: { x: number; y: number; width: number; depth: number; seed: number; district: number },
) {
  const { ridges } = viewOf(district);
  const [light, middle, dark] = [
    mix('#6c7296', ridges[1], 0.15),
    mix('#4b4f78', ridges[2], 0.15),
    mix('#343760', ridges[3], 0.15),
  ];
  rockFace(r, {
    left: x - 4,
    ground: y + 5,
    width: width + 8,
    depth: (at) =>
      Math.sin(clamp(at / (width + 8)) * Math.PI) ** 0.55 *
        depth *
        (0.72 + grain(at * 0.09, seed) * 0.6) +
      grain(at * 0.35, seed + 2) * 3,
    seed,
    tones: [light, middle, dark],
  });
  slab(
    r,
    x - 5,
    x + width + 5,
    () => y + 1,
    (at) => y + 7.5 + grain((at - x) * 0.2, seed + 1) * 5,
    '#4f8a72',
  );
  r(x - 5, y + 1, width + 10, 1.6, '#8fc08a');
  // A tuft of grass now and then, some of them in flower
  for (let k = 0; k < width / 22; k++) {
    const at = x + 6 + (k + scatter(k + seed * 31) * 0.8) * 22;
    if (at > x + width - 4) break;
    for (const lean of [-1.8, 0, 1.8])
      thread(
        r,
        [
          [at, y + 1.5],
          [at + lean, y - 2.4 + Math.abs(lean) * 0.6],
        ],
        0.8,
        '#8fc08a',
      );
    if (scatter(k * 3 + seed) > 0.5)
      disc(r, at, y - 3.6, 1.4, 1.1, scatter(k + seed) > 0.5 ? '#ffbeb0' : M.paperLight);
  }
}

const CRANE = { width: 60, height: 44, x: 30, y: 22, poses: 16 };
function drawCrane(ctx: Context, x: number, y: number, size: number, beat: number) {
  const pose = Math.floor(wrap(beat / (Math.PI * 2), 1) * CRANE.poses);
  const sprite = cached(['crane', size, pose].join(), CRANE.width, CRANE.height, (layer) => {
    const r = brush(layer);
    const flap = Math.sin((pose / CRANE.poses) * Math.PI * 2);
    // It flies to the left, so everything is mirrored around its body.
    const across = (at: number) => CRANE.x - at * size;
    const stroke = (from: number[], to: number[], wide: number, color: string) =>
      thread(
        r,
        [from, to].map(([at, down]) => [across(at), CRANE.y + down * size] as const),
        wide,
        color,
      );
    stroke([-8, 1], [-17, 3], 1, '#3a3f66');
    stroke([6, 0], [13, -3], Math.ceil(1.4 * size), '#ffffff');
    stroke([13, -3], [17, -2], 1, M.gold);
    r(across(12), CRANE.y - 4 * size, 2, 1, '#e0564f');
    disc(r, CRANE.x, CRANE.y, 8 * size, 2.6 * size, '#ffffff');
    disc(r, across(-1), CRANE.y + 1, 7 * size, 1.4 * size, '#cdd3ea');
    // The near wing: white at the shoulder, dark at the tips
    const lift = (out: number) => -flap * 13 * out * (1.2 - out * 0.35);
    for (const [reach, wide, color] of [
      [1, 5.6, '#2c3158'],
      [0.74, 6, '#ffffff'],
    ] as const) {
      const { ctx: sketch } = r;
      sketch.beginPath();
      for (let k = 0; k <= 10; k++) {
        const out = (k / 10) * reach;
        sketch.lineTo(across(2 - out * 6), CRANE.y + (lift(out) - 0.6) * size);
      }
      for (let k = 10; k >= 0; k--) {
        const out = (k / 10) * reach;
        sketch.lineTo(
          across(2 - out * 6 - wide * (1 - out * 0.45)),
          CRANE.y + (lift(out) + 1.8) * size,
        );
      }
      sketch.closePath();
      sketch.fillStyle = color;
      sketch.fill();
    }
  });
  stamp(ctx, sprite, x - CRANE.x, y - CRANE.y);
}

// Every correct answer is one of these.
export function drawSkyLantern(ctx: Context, x: number, y: number, size: number, flicker = 1) {
  const sprite = cached(['sky-lantern', size].join(), 48, 48, (layer) => {
    const r = brush(layer);
    glow(layer, 24, 24, size * 6 + 4, '#ff9c4a', 0.55, 'source-over');
    // A paper bag of light, wider at the top
    const [half, tall] = [
      [1.1, 2.6],
      [2.4, 5.4],
      [4, 8.6],
    ][size - 1];
    const bag = (grow: number, color: string | CanvasGradient) => {
      layer.beginPath();
      layer.moveTo(24 - half - grow, 24 - tall / 2);
      layer.quadraticCurveTo(
        24,
        24 - tall / 2 - half * 0.7 - grow,
        24 + half + grow,
        24 - tall / 2,
      );
      layer.lineTo(24 + (half + grow) * 0.78, 24 + tall / 2 + grow * 0.4);
      layer.lineTo(24 - (half + grow) * 0.78, 24 + tall / 2 + grow * 0.4);
      layer.closePath();
      layer.fillStyle = color;
      layer.fill();
    };
    if (size > 1) bag(0.6, '#b9683a');
    bag(0, shade(r, [0, 24 - tall / 2 - 1, 0, 24 + tall / 2], ['#e8954a', '#ffc56e', '#fff0bd']));
  });
  stamp(ctx, sprite, x - 24, y - 24, flicker);
}

// A koi that has mistaken the clouds for its pond.
export function drawKoi(
  ctx: Context,
  {
    x: headX,
    y: headY,
    time,
    size = 1,
    turn = 0,
    facing = 1,
  }: Point & {
    time: number;
    size?: number;
    turn?: number;
    // From 1, swimming right, to -1, swimming left
    facing?: number;
  },
) {
  const r = brush(ctx);
  const [x, y] = [0, 0];
  ctx.save();
  ctx.translate(headX, headY);
  ctx.scale(size * facing, size);
  ctx.rotate(turn);
  const [white, cream, orange, blush, rust] = [
    '#fff8ee',
    '#f6e6dc',
    '#ef6a48',
    '#ffc9b4',
    '#c7443c',
  ];
  const spine = (share: number): [number, number] => [
    x - share * 66,
    y + Math.sin(share * 4.2 - time * 1.6) * (1.5 + share * 9),
  ];
  // A fin is a fan of silk: pale at the hem, with a few fine rays.
  const fin = (
    [fx, fy]: readonly [number, number],
    { angle, length, spread, phase }: Record<'angle' | 'length' | 'spread' | 'phase', number>,
  ) => {
    const ray = (side: number) =>
      along(8, (out) => {
        const turn =
          angle +
          side * spread * (0.5 + out * 0.7) +
          Math.sin(time * 1.6 - out * 2.6 + phase) * 0.24 * out;
        const reach = out * length * (1 - Math.abs(side) * 0.16);
        return [fx + Math.cos(turn) * reach, fy + Math.sin(turn) * reach] as const;
      });
    const silk = ctx.createRadialGradient(fx, fy, 0, fx, fy, length);
    silk.addColorStop(0, orange);
    silk.addColorStop(0.45, blush);
    silk.addColorStop(1, white + 'd0');
    const hem = along(8, (k) => ray(k - 0.5)[8]);
    ctx.beginPath();
    for (const [px, py] of [...ray(-0.5), ...hem, ...ray(0.5).reverse()]) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = silk;
    ctx.fill();
    for (const side of [-0.3, -0.1, 0.1, 0.3]) thread(r, ray(side), 0.6, orange + '80');
  };
  glow(ctx, x - 28, y, 64, '#ffc9a0', 0.34);
  const tail = spine(0.97),
    before = spine(0.84);
  const trail = Math.atan2(tail[1] - before[1], tail[0] - before[0]);
  fin(tail, { angle: trail - 0.42, length: 30, spread: 0.7, phase: 0 });
  fin(tail, { angle: trail + 0.42, length: 27, spread: 0.7, phase: 1 });
  const [top, breast, hip] = [spine(0.36), spine(0.27), spine(0.62)];
  fin([top[0], top[1] - 7], {
    angle: Math.PI + 0.62,
    length: 15,
    spread: 0.9,
    phase: 2,
  });
  fin([breast[0], breast[1] + 5], {
    angle: Math.PI - 0.85,
    length: 19,
    spread: 0.7,
    phase: 3,
  });
  fin([hip[0], hip[1] + 3], {
    angle: Math.PI - 0.7,
    length: 11,
    spread: 0.7,
    phase: 4,
  });
  const shareAt = (at: number) => (x - at) / 66;
  const middle = (at: number) => spine(shareAt(at))[1];
  const half = (at: number) => {
    const share = shareAt(at);
    return share < 0.3
      ? 9.2 * Math.sqrt(Math.max(0, 1 - ((0.3 - share) / 0.3) ** 2)) + 0.05
      : 9.4 * (1 - (share - 0.3) / 0.74) ** 0.8 + 0.6;
  };
  const back = (at: number) => middle(at) - half(at),
    belly = (at: number) => middle(at) + half(at);
  slab(
    r,
    x - 66,
    x,
    back,
    belly,
    shade(r, [0, y - 9, 0, y + 10], [white, white, cream, '#e2c3c0']),
  );
  ctx.save();
  outline(ctx, x - 66, x, back, belly);
  ctx.clip();
  for (const [at, wide] of [
    [0.1, 0.09],
    [0.36, 0.13],
    [0.66, 0.12],
  ]) {
    const patch = (px: number) =>
      Math.sqrt(Math.max(0, 1 - ((shareAt(px) - at) / wide) ** 2)) * half(px);
    const [from, to] = [x - (at + wide) * 66, x - (at - wide) * 66];
    slab(
      r,
      from,
      to,
      (px) => back(px) - 1,
      (px) => back(px) + patch(px) * 1.45,
      orange,
    );
    slab(
      r,
      from,
      to,
      (px) => back(px) - 1,
      (px) => back(px) + patch(px) * 0.34,
      rust,
    );
  }
  ctx.restore();
  const [ex, ey] = spine(0.085);
  disc(r, ex, ey - 0.5, 2, 1.75, white);
  disc(r, ex + 0.3, ey - 0.4, 1.1, 0.95, M.ink);
  disc(r, ex + 0.7, ey - 1, 0.35, 0.1, white);
  // Two barbels feel the way ahead.
  for (const [down, long] of [
    [2.4, 6],
    [4, 4.6],
  ])
    thread(
      r,
      along(8, (out) => [
        x - 1 + Math.sin(out * 2.4) * long * 0.6,
        spine(0.01)[1] + down + out * long + Math.sin(time * 2 - out * 3) * out,
      ]),
      0.6,
      blush,
    );
  ctx.restore();
}

export type Moon = readonly [x: number, y: number, radius?: number];
export type LanternPlace = (index: number, time: number) => { x: number; y: number; size: number };
export interface Heaven {
  district: number;
  time: number;
  // Two skies in one picture need names of their own.
  view?: string;
  camera?: number;
  height?: number;
  moon?: Moon;
  isles?: readonly Isle[];
  lanterns?: number;
  place?: LanternPlace;
  seaTop?: number;
  koi?: boolean;
  river?: boolean;
  // While the camera travels, nothing far away stays as it is.
  moving?: boolean;
}
const openSky: LanternPlace = (index, time) => ({
  x: 40 + ((index * 0.618034 + 0.13) % 1) * 400 + Math.sin(time * 0.16 + index * 2.1) * 6,
  y: 40 + scatter(index + 3) * 92 + Math.sin(time * 0.42 + index) * 3,
  size: 3 - (index % 3),
});
// In front of the moon a lantern would only be a smudge, so there it dims.
export const besideMoon = (x: number, y: number, [mx, my, radius = 0]: Moon) =>
  clamp((Math.hypot(x - mx, y - my) - radius - 6) / 16);
function drawLanterns(
  ctx: Context,
  { count, place, time, moon }: { count: number; place: LanternPlace; time: number; moon: Moon },
) {
  for (let k = Math.min(20, count) - 1; k >= 0; k--) {
    const { x, y, size } = place(k, time);
    const flicker = 0.88 + 0.12 * Math.sin(time * 2.3 + k * 1.9);
    drawSkyLantern(ctx, x, y, size, flicker * besideMoon(x, y, moon));
  }
}

// The sky as a whole changes slowly. Only rain falls too fast for that.
export function drawHeaven(ctx: Context, heaven: Heaven) {
  const { district, time, camera = 0, height = HEIGHT, view = '', place = openSky } = heaven;
  const { isles, lanterns, moon, seaTop, koi, river } = heaven;
  const now = drifting(time);
  hold(
    ctx,
    ['sky', district, view].join(),
    [now, camera, isles, lanterns, moon, seaTop, koi, river, place(1, 0), place(3, 0)],
    (layer) => paintHeaven(layer, { ...heaven, time: now }),
    { height },
  );
  if (district === RAIN) drawRain(ctx, time, camera, height);
}
export function paintHeaven(
  ctx: Context,
  {
    district,
    time,
    camera = 0,
    height = HEIGHT,
    moon = [392, 66],
    isles = [],
    lanterns = 0,
    place = openSky,
    seaTop = SEA_TOP,
    koi = false,
    river = district === RIVER,
    view = '',
    moving = false,
  }: Heaven,
) {
  const far = (layer: Context) => {
    drawBackdrop(layer, { district, moon, height, horizon: seaTop, river });
    drawRidges(layer, district, camera, seaTop - SEA_TOP);
  };
  if (moving) far(ctx);
  else hold(ctx, ['far', district, view].join(), [camera, moon, seaTop, river], far, { height });
  drawTwinkles(ctx, district, time);
  for (const isle of isles) drawIsle(ctx, isle, district, time);
  const swim = wrap(time / 90, 1) / 0.3;
  if (koi && swim > 0 && swim < 1)
    drawKoi(ctx, { x: -40 + swim * 620, y: 82 + Math.sin(swim * 7) * 12, time });
  // A few cranes cross the picture, then leave it empty for a while.
  for (let k = 0; k < 3; k++) {
    const flight = wrap(time * 0.01 + scatter(k + 2) * 0.06 + k * 0.022, 1);
    drawCrane(
      ctx,
      520 - flight * 1160 + k * 6,
      74 + k * 11 + Math.sin(time * 0.5 + k) * 4,
      k % 2 ? 0.76 : 0.62,
      time * 3.2 + k * 1.3,
    );
  }
  drawLanterns(ctx, {
    count: lanterns,
    place,
    time,
    moon: [moon[0], moon[1], moon[2] ?? moonSize(district)],
  });
  drawCloudSea(ctx, { district, time, camera, top: seaTop, height });
  if (district === RIVER) drawStarWater(ctx, time, camera, seaTop);
}

// More of the same sky, for a scene that is taller than its picture. Lanterns rise through it.
const RISING = 9;
export function drawHeadroom(ctx: Context, district: number, height: number, time: number) {
  const [zenith] = viewOf(district).sky;
  const layer = cached(['headroom', district, height].join(), WIDTH, height, (still) => {
    const r = brush(still);
    still.fillStyle = shade(r, [0, 0, 0, height], [mix(zenith, '#070b18', 0.45), zenith]);
    still.fillRect(0, 0, WIDTH, height);
    still.globalAlpha = district === RAIN ? 0.25 : 0.8;
    for (let k = 0; k < (height / 240) * (70 + district * 22); k++) {
      const size = 0.35 + scatter(k + 430) * 0.35;
      disc(r, scatter(k + 310) * WIDTH, scatter(k + 570) * height, size, size - 0.25, '#f3ead2');
    }
  });
  stamp(ctx, layer, 0, -height);
  drawLanterns(ctx, {
    count: RISING,
    place: (k, now) => ({
      x: 24 + ((k * 0.618034 + 0.12) % 1) * 432 + Math.sin(now * 0.2 + k * 1.7) * 6,
      y: -height - 20 + wrap(scatter(k + 640) * (height + 40) - now * (3 + (k % 3)), height + 40),
      size: 3 - (k % 3),
    }),
    time,
    moon: [-200, 0, 0],
  });
  if (district !== RAIN) return;
  ctx.save();
  ctx.translate(0, -height);
  drawRain(ctx, time, 0, height);
  ctx.restore();
}

// Moonlight and glowing clouds reach the upper edge of a picture. Here they fade out below it.
const SEAM = 46;
export function drawHeadroomSeam(ctx: Context, district: number) {
  const [zenith] = viewOf(district).sky;
  ctx.fillStyle = shade(brush(ctx), [0, 0, 0, SEAM], [zenith, zenith + '00']);
  ctx.fillRect(0, 0, WIDTH, SEAM);
}

export function drawRain(ctx: Context, time: number, camera: number, height = HEIGHT) {
  const r = brush(ctx);
  for (let k = 0; k < 80; k++) {
    const speed = 150 + scatter(k) * 90;
    r(
      wrap(scatter(k + 11) * 520 - time * speed * 0.16 - camera * 0.4, 500) - 10,
      wrap(scatter(k + 5) * (height + 20) + time * speed, height + 20) - 12,
      1,
      7 + scatter(k + 2) * 6,
      'rgba(197,236,226,.3)',
    );
  }
}
