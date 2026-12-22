import { eave, pine, tinted } from './architecture.ts';
import { M } from './palette.ts';
import {
  HEIGHT,
  WIDTH,
  between,
  brush,
  cached,
  clamp,
  disc,
  glow,
  gradient,
  grain,
  mix,
  scatter,
  stamp,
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
  night: string;
  dusk: number;
}
// Dusk, rain, deep night, above the clouds, first light: one view for every twenty steps.
const VIEWS: readonly View[] = [
  {
    sky: ['#1d2745', '#2a3659', '#43466f', '#6f5a7e', '#b27a80', '#e9ab84'],
    ridges: ['#6d5f84', '#4b4c74', '#333f60', '#243150'],
    mist: '#c98c86',
    rim: '#e9ab84',
    night: '#121a36',
    dusk: 0.47,
  },
  {
    sky: ['#152238', '#1a3044', '#24464f', '#3a6664', '#5f8f82'],
    ridges: ['#3f6e6d', '#2f585d', '#22444f', '#183340'],
    mist: '#6d9d90',
    rim: '#8fc0ac',
    night: '#0c1c2e',
    dusk: 0.49,
  },
  {
    sky: ['#14162e', '#1d1b3d', '#30234a', '#4b2f54', '#74455a'],
    ridges: ['#4d3357', '#3a2a4e', '#292243', '#1c1a35'],
    mist: '#7c4a5c',
    rim: '#d08a62',
    night: '#120f28',
    dusk: 0.51,
  },
  {
    sky: ['#121a35', '#1a2850', '#274070', '#456799', '#7d9fbe'],
    ridges: ['#5d7ea8', '#415f8d', '#2d466f', '#1f3052'],
    mist: '#a9c4d2',
    rim: '#cfe2e2',
    night: '#0e1732',
    dusk: 0.47,
  },
  {
    sky: ['#12112c', '#1f1b45', '#3a2860', '#71406f', '#c36f74', '#ffbe88'],
    ridges: ['#96597a', '#6c4470', '#473460', '#2c274c'],
    mist: '#f0a184',
    rim: '#ffd0a0',
    night: '#15112f',
    dusk: 0.45,
  },
];
export const viewOf = (district: number) => VIEWS[clamp(Math.floor(district), 0, 4)];
export const skyColor = (district: number, y: number) => gradient(viewOf(district).sky, y / 176);
const RAIN = 1;

// Round heads, a flat foot and one quiet spiral, like the clouds on an old scroll.
function curledCloud(
  r: Brush,
  { x, y, width, seed }: { x: number; y: number; width: number; seed: number },
  { body, light, foot }: { body: string; light: string; foot: string },
) {
  const heads = Math.max(3, Math.round(width / 15));
  const head = (k: number) => {
    const at = (k + 0.5) / heads;
    const swell = 0.55 + Math.sin(at * Math.PI) * 0.75;
    return {
      cx: x + at * width,
      radius: (5 + scatter(seed + k) * 5) * swell * Math.min(1.25, 0.6 + width / 150),
    };
  };
  for (let k = 0; k < heads; k++) {
    const { cx, radius } = head(k);
    disc(r, cx, y - radius * 0.55, radius * 1.25, radius, light);
    disc(r, cx + 1, y - radius * 0.55 + 1.6, radius * 1.2, radius * 0.92, body);
  }
  for (let k = 0; k < 4; k++)
    r(x - 8 + k * 5, y + k * 2 - 1, width + 16 - k * 10, 2, k < 2 ? body : foot);
  for (let k = 0; k < heads; k += 2) {
    const { cx, radius } = head(k);
    const curl = radius * 0.62;
    if (curl <= 3) continue;
    for (let turn = 0; turn < 7.6; turn += 0.22) {
      const reach = curl * (1 - turn / 9.4);
      r(
        cx + Math.cos(turn + 2.6) * reach * 1.15,
        y - radius + Math.sin(turn + 2.6) * reach,
        1,
        1,
        light,
      );
    }
  }
}

const CLOUD_ROOM = 24;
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
    const body = mix(mix(mist, '#ffffff', 0.1), ridges[2], 0.18 + row * 0.2);
    curledCloud(
      brush(layer),
      { x: CLOUD_ROOM, y: 34, width: wide, seed },
      { body, light: mix(body, rim, 0.55), foot: mix(body, ridges[2], 0.3) },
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
    top = 188,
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
    const body = mix(mix(mist, '#ffffff', 0.1), ridges[2], 0.18 + row * 0.2);
    const y = top + row * 17;
    brush(ctx)(0, y + 7, WIDTH, height - y - 7, mix(body, ridges[2], 0.3));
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

const moonSize = (district: number) => 15 + district ** 1.7 * 3.6;
function paintMoon(ctx: Context, x: number, y: number, radius: number) {
  const r = brush(ctx);
  glow(ctx, x, y, radius * 2.6 + 34, '#ffe2ac', 0.42);
  glow(ctx, x, y, radius * 1.5 + 8, '#fff0cc', 0.3);
  disc(r, x, y, radius, radius, '#f3d8a4');
  for (let row = -Math.ceil(radius); row <= radius; row++) {
    const edge = Math.sqrt(Math.max(0, radius ** 2 - row ** 2));
    const lit = Math.sqrt(Math.max(0, (radius * 0.97) ** 2 - (row + radius * 0.14) ** 2));
    const from = Math.max(-edge, -lit - radius * 0.14),
      to = Math.min(edge, lit - radius * 0.14);
    r(x + from, y + row, to - from, 1, '#fff2d0');
  }
  for (const [across, down, wide, tall] of [
    [-0.35, -0.3, 0.26, 0.17],
    [0.22, -0.48, 0.17, 0.1],
    [0.08, 0.2, 0.34, 0.2],
    [-0.5, 0.26, 0.13, 0.1],
    [0.5, 0.05, 0.14, 0.12],
  ])
    disc(r, x + across * radius, y + down * radius, wide * radius, tall * radius, '#f5dfb0');
}

// One range of mountains. The first is a soft line far away, the others are pillars of rock.
function paintRidge(r: Brush, view: View, range: number, offset: number, height: number) {
  const color = view.ridges[range];
  const base = 172 + range * 12;
  const tall = [40, 66, 62][range];
  const spread = [128, 58, 78][range];
  for (let x = 0; x < WIDTH; x += 2) {
    const at = (x + offset) / spread + range * 0.37 + 40;
    let rise = 0,
      side = 1;
    for (let peak = Math.floor(at) - 1; peak <= Math.floor(at) + 1; peak++) {
      if (range && scatter(peak * 7 + range) < 0.34) continue;
      const center = peak + 0.2 + scatter(peak + range * 91) * 0.6;
      const wide = range ? 0.26 + scatter(peak + range * 13) * 0.2 : 0.7 + scatter(peak) * 0.4;
      const away = Math.abs(at - center) / wide;
      const shape = range ? clamp((1 - away) * 2.6) ** 0.5 : Math.max(0, 1 - away) ** 1.2;
      const top = tall * (0.35 + scatter(peak * 3 + range * 7) * 0.85) * shape;
      if (top > rise) {
        rise = top;
        side = (at - center) / wide;
      }
    }
    rise += grain(at * 9, range + 5) * 6;
    const top = Math.round(base - rise);
    r(x, top, 2, height - top, range && side > 0.25 ? mix(color, view.night, 0.2) : color);
    r(x, top, 2, 1, mix(color, view.rim, 0.42));
    if (!range) continue;
    if (side < -0.3 && rise > 16) r(x, top + 2, 2, rise * 0.7, mix(color, view.rim, 0.14));
    if (rise > 22 && grain(at * 14, range + 2) > 0.55) {
      r(x - 1, top - 2, 4, 3, mix(M.pine, color, 0.42));
      r(x, top - 3, 2, 1, mix(M.pineLight, color, 0.42));
    }
    if (rise > 26 && grain(at * 20, range + 12) > 0.72)
      r(x, top + 8 + grain(at * 7, 3) * 16, 3, 2, mix(M.pine, color, 0.5));
  }
}

// Sky, stars, moon and mountains hardly change, so they are painted once for every view.
function backdrop(
  district: number,
  moon: readonly [x: number, y: number, radius?: number],
  camera: number,
  height: number,
) {
  const offsets = [0.02, 0.05, 0.08].map((speed) => Math.round((camera * speed) / 2) * 2);
  const view = viewOf(district);
  return cached(
    ['backdrop', district, ...moon, ...offsets, height].join(),
    WIDTH,
    height,
    (ctx) => {
      const r = brush(ctx);
      for (let y = 0; y < height; y += 3) r(0, y, WIDTH, 3, gradient(view.sky, y / 176));
      for (let k = 0; k < 70 + district * 22; k++) {
        const y = 4 + scatter(k + 200) ** 1.4 * 130;
        ctx.globalAlpha = clamp((1 - y / 150) * (district === RAIN ? 0.25 : 0.8));
        r(scatter(k) * WIDTH, y, 1, 1, '#f3ead2');
      }
      ctx.globalAlpha = 1;
      paintMoon(ctx, moon[0], moon[1], moon[2] ?? moonSize(district));
      for (const range of [0, 1, 2]) {
        paintRidge(r, view, range, offsets[range], height);
        const base = 172 + range * 12;
        for (let band = 0; band < 7; band++) {
          ctx.globalAlpha = 0.05 + band * 0.035;
          r(0, base - 14 + band * 5, WIDTH, 5, view.mist);
        }
        ctx.globalAlpha = 1;
      }
    },
  );
}

function drawTwinkles(ctx: Context, district: number, time: number) {
  if (district === RAIN) return;
  const r = brush(ctx);
  for (let k = 0; k < 12; k++) {
    const shine = Math.sin(time * (0.5 + scatter(k + 9)) + k * 3);
    if (shine < 0.72) continue;
    const x = scatter(k * 13) * WIDTH,
      y = 6 + scatter(k * 13 + 200) ** 1.4 * 100;
    r(x - 1, y, 3, 1, '#f3ead2');
    r(x, y - 1, 1, 3, '#f3ead2');
  }
}

interface Isle {
  x: number;
  y: number;
  width: number;
  seed: number;
  far?: number;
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
      for (let at = 0; at < wide; at += 2) {
        const along = at / wide;
        const deep =
          Math.sin(clamp(along * 1.04) * Math.PI) ** 0.75 *
            wide *
            0.36 *
            (0.72 + grain(at * 0.09, seed) * 0.62) +
          grain(at * 0.5, seed + 2) * 4;
        for (let down = 0; down < deep; down += 2) {
          const face =
            grain(at * 0.13 + down * 0.02, seed + 5) * 0.75 - along * 0.55 + 0.32 - down / 260;
          r(left + at, ground + down, 2, 2, rock[face > 0.46 ? 0 : face > 0.16 ? 1 : 2]);
        }
      }
      for (let at = 0; at <= wide; at++) {
        const out = at / (wide / 2) - 1;
        const rise =
          3 + Math.sqrt(Math.max(0, 1 - out * out)) * 3 + grain((at - wide / 2) * 0.2, seed) * 1.5;
        r(left + at, ground - rise, 1, rise + 2 + grain(at * 0.35, seed + 1) * 3, grass);
        r(left + at, ground - rise, 1, 1, grassLight);
      }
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
  const bob = Math.round(Math.sin(time * 0.35 + seed) * 1.4);
  const r = brush(ctx);
  const fall = x + wide * (0.66 + scatter(seed) * 0.12);
  stamp(ctx, sprite, x - ISLE_ROOM, y + bob - ISLE_TOP);
  if (wide <= 46) return;
  for (let down = 0; down < 60; down += 2) {
    const thin = 1 - down / 60;
    const bright = wrap(down * 3 - Math.floor(time * 26), 9) < 3;
    r(
      fall + Math.sin(down * 0.2 + time * 3) * 0.6,
      y + bob + 1 + down,
      3 * thin + 0.6,
      2,
      mix(bright ? '#ffffff' : '#a9e0e4', view.mist, clamp(far * 0.7 + (1 - thin) * 0.5)),
    );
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
  for (let at = -4; at < width + 4; at += 2) {
    const along = (at + 4) / (width + 8);
    const deep =
      Math.sin(clamp(along) * Math.PI) ** 0.55 * depth * (0.72 + grain(at * 0.09, seed) * 0.6) +
      grain(at * 0.5, seed + 2) * 4;
    for (let down = 0; down < deep; down += 2) {
      const face =
        grain(at * 0.13 + down * 0.02, seed + 5) * 0.75 - along * 0.4 + 0.3 - down / (depth * 6);
      r(x + at, y + 6 + down, 2, 2, face > 0.46 ? light : face > 0.18 ? middle : dark);
    }
  }
  for (let at = -5; at < width + 5; at++) {
    r(x + at, y + 1, 1, 7 + grain(at * 0.3, seed + 1) * 5, '#4f8a72');
    r(x + at, y + 1, 1, 2, '#8fc08a');
    if (scatter(at + seed * 31) < 0.86) continue;
    const blade = 2 + scatter(at) * 4;
    r(x + at, y + 1 - blade, 1, blade, '#8fc08a');
    if (scatter(at * 3 + seed) > 0.55)
      r(x + at - 1, y - blade, 3, 2, scatter(at) > 0.5 ? '#ffbeb0' : M.paperLight);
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
    const stroke = (from: number[], to: number[], wide: number, color: string) => {
      const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * size);
      for (let k = 0; k <= steps; k++)
        r(
          across(between(from[0], to[0], k / steps)),
          CRANE.y + between(from[1], to[1], k / steps) * size,
          wide,
          wide,
          color,
        );
    };
    stroke([-8, 1], [-17, 3], 1, '#3a3f66');
    stroke([6, 0], [13, -3], Math.ceil(1.4 * size), '#ffffff');
    stroke([13, -3], [17, -2], 1, M.gold);
    r(across(12), CRANE.y - 4 * size, 2, 1, '#e0564f');
    disc(r, CRANE.x, CRANE.y, 8 * size, 2.6 * size, '#ffffff');
    disc(r, across(-1), CRANE.y + 1, 7 * size, 1.4 * size, '#cdd3ea');
    for (let k = 0; k < 15; k++) {
      const out = k / 14;
      const lift = -flap * 13 * out * (1.2 - out * 0.35);
      for (let feather = 0; feather < 6 - out * 2; feather++) {
        const dark = out > 0.72 || (feather > 3 && out > 0.3);
        r(
          across(2 - out * 6 - feather),
          CRANE.y + (lift + (feather > 3 ? 1 : 0)) * size,
          1,
          2 * size,
          dark ? '#2c3158' : out < 0.35 ? '#ffffff' : '#eef0fa',
        );
      }
    }
  });
  stamp(ctx, sprite, x - CRANE.x, y - CRANE.y);
}

// Every correct answer is one of these.
export function drawSkyLantern(ctx: Context, x: number, y: number, size: number, flicker = 1) {
  const sprite = cached(['sky-lantern', size].join(), 48, 48, (layer) => {
    const r = brush(layer);
    glow(layer, 24, 24, size * 5 + 3, '#ff9c4a', 0.5, 'source-over');
    if (size >= 3) {
      r(21, 19, 7, 1, '#c9763f');
      r(20, 20, 9, 8, '#e89a4c');
      r(21, 21, 7, 6, '#ffc56e');
      r(23, 23, 3, 5, '#fff0bd');
      r(21, 28, 7, 1, '#9c5638');
    } else if (size === 2) {
      r(22, 21, 5, 6, '#e89a4c');
      r(23, 22, 3, 4, '#ffd684');
      r(24, 24, 1, 2, '#fff3c8');
    } else {
      r(23, 23, 2, 3, '#ffb95f');
      r(23, 23, 1, 1, '#fff0bd');
    }
  });
  stamp(ctx, sprite, x - 24, y - 24, flicker);
}

// A koi that has mistaken the clouds for its pond.
export function drawKoi(ctx: Context, x: number, y: number, time: number) {
  const r = brush(ctx);
  const [white, cream, orange, blush, rust] = [
    '#fff8ee',
    '#f6e6dc',
    '#ef6a48',
    '#ffc9b4',
    '#c7443c',
  ];
  const spine = (along: number): [number, number] => [
    x - along * 66,
    y + Math.sin(along * 4.2 - time * 1.6) * (1.5 + along * 9),
  ];
  const fin = (
    [fx, fy]: readonly [number, number],
    {
      angle,
      length,
      spread,
      rays,
      phase,
    }: Record<'angle' | 'length' | 'spread' | 'rays' | 'phase', number>,
  ) => {
    for (let ray = 0; ray < rays; ray++)
      for (let at = 0; at < length; at++) {
        const out = at / length;
        const turn =
          angle +
          (ray / (rays - 1) - 0.5) * spread * (0.5 + out * 0.7) +
          Math.sin(time * 1.6 - out * 2.6 + phase) * 0.24 * out;
        const color = out > 0.75 ? white : ray % 3 === 1 ? orange : blush;
        r(fx + Math.cos(turn) * at, fy + Math.sin(turn) * at, 2, 2, color);
      }
  };
  glow(ctx, x - 28, y, 64, '#ffc9a0', 0.34);
  const tail = spine(0.97),
    before = spine(0.84);
  const trail = Math.atan2(tail[1] - before[1], tail[0] - before[0]);
  fin(tail, { angle: trail - 0.42, length: 30, spread: 0.7, rays: 8, phase: 0 });
  fin(tail, { angle: trail + 0.42, length: 27, spread: 0.7, rays: 8, phase: 1 });
  const back = spine(0.36),
    breast = spine(0.27),
    belly = spine(0.62);
  fin([back[0], back[1] - 7], {
    angle: Math.PI + 0.62,
    length: 15,
    spread: 0.9,
    rays: 7,
    phase: 2,
  });
  fin([breast[0], breast[1] + 5], {
    angle: Math.PI - 0.85,
    length: 19,
    spread: 0.7,
    rays: 7,
    phase: 3,
  });
  fin([belly[0], belly[1] + 3], {
    angle: Math.PI - 0.7,
    length: 11,
    spread: 0.7,
    rays: 5,
    phase: 4,
  });
  for (let k = 84; k >= 0; k--) {
    const along = k / 84;
    const [cx, cy] = spine(along);
    const half =
      along < 0.3
        ? 9.2 * Math.sqrt(1 - ((0.3 - along) / 0.31) ** 2) + 0.4
        : 9.4 * (1 - (along - 0.3) / 0.74) ** 0.8 + 0.9;
    r(cx - 1, cy - half, 2, half * 2, cream);
    r(cx - 1, cy - half, 2, half * 0.9, white);
    r(cx - 1, cy + half * 0.72, 2, half * 0.28, '#e2c3c0');
    const patch = Math.sqrt(
      Math.max(
        0,
        1 - Math.abs(along - 0.1) / 0.09,
        1 - Math.abs(along - 0.36) / 0.13,
        1 - Math.abs(along - 0.66) / 0.12,
      ),
    );
    if (patch > 0.1) {
      r(cx - 1, cy - half, 2, half * 1.45 * patch, orange);
      r(cx - 1, cy - half, 2, half * 0.3 * patch, rust);
    }
  }
  const [ex, ey] = spine(0.085);
  disc(r, ex, ey - 0.5, 2, 2, white);
  r(ex - 1, ey - 1, 2, 2, M.ink);
}

export type LanternPlace = (index: number, time: number) => { x: number; y: number; size: number };
export interface Heaven {
  district: number;
  time: number;
  camera?: number;
  height?: number;
  moon?: readonly [x: number, y: number, radius?: number];
  isles?: readonly Isle[];
  lanterns?: number;
  place?: LanternPlace;
  seaTop?: number;
  koi?: boolean;
}
const openSky: LanternPlace = (index, time) => ({
  x: 40 + ((index * 0.618034 + 0.13) % 1) * 400 + Math.sin(time * 0.16 + index * 2.1) * 6,
  y: 40 + scatter(index + 3) * 92 + Math.sin(time * 0.42 + index) * 3,
  size: 3 - (index % 3),
});
function drawLanterns(ctx: Context, count: number, place: LanternPlace, time: number) {
  for (let k = Math.min(20, count) - 1; k >= 0; k--) {
    const { x, y, size } = place(k, time);
    drawSkyLantern(ctx, x, y, size, 0.88 + 0.12 * Math.sin(time * 2.3 + k * 1.9));
  }
}

export function drawHeaven(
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
    seaTop = 188,
    koi = false,
  }: Heaven,
) {
  stamp(ctx, backdrop(district, moon, camera, height), 0, 0);
  drawTwinkles(ctx, district, time);
  for (const isle of isles) drawIsle(ctx, isle, district, time);
  const swim = wrap(time / 90, 1) / 0.3;
  if (koi && swim > 0 && swim < 1)
    drawKoi(ctx, -40 + swim * 620, 82 + Math.sin(swim * 7) * 12, time);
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
  drawLanterns(ctx, lanterns, place, time);
  drawCloudSea(ctx, { district, time, camera, top: seaTop, height });
  if (district === RAIN) drawRain(ctx, time, camera, height);
}

function drawRain(ctx: Context, time: number, camera: number, height: number) {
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
