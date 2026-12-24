import { drawCloudSea } from './clouds.ts';
import { drawIsle, type Isle } from './isles.ts';
import {
  HEIGHT,
  WIDTH,
  between,
  brush,
  cached,
  clamp,
  disc,
  drifting,
  ease,
  glow,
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
import { M } from './palette.ts';
import { drawCrane, drawKoi } from './sky-animals.ts';
import { RAIN, RIVER, SEA_TOP, viewOf, type View } from './views.ts';
// A calm sky: stone peaks above a sea of clouds, floating isles, cranes and a moon that grows with you.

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

type Moon = readonly [x: number, y: number, radius?: number];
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
  // How much of the koi can be seen
  koi?: number;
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
    koi = 0,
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
  if (koi && swim > 0 && swim < 1) {
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * koi;
    const y = 82 + Math.sin(swim * 7) * 12 + (1 - koi) * 16;
    drawKoi(ctx, { x: -40 + swim * 620, y, time });
    ctx.globalAlpha = before;
  }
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
