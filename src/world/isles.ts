import { eave, pine, tinted } from './architecture.ts';
import {
  along,
  between,
  brush,
  cached,
  clamp,
  disc,
  glow,
  grain,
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
import { viewOf } from './views.ts';
// Isles of rock that hang in the air, far away and under your feet.

export interface Isle {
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
