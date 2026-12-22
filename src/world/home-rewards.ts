import type { Point, WorldFrame } from '../types.ts';
import { drawDragon } from './dragon.ts';
import { blossom } from './architecture.ts';
import { CENTER, FEET, INK, drawFigure } from './figure.ts';
import { M, P } from './palette.ts';
import { along, brush, disc, shade, thread, type Context } from './paint.ts';
import { drawCloud } from './sky.ts';
import { drawHeart } from './tower-details.ts';
// Coordinates are units of the shared stage; hit targets use these same positions.
export function homeFriendPositions(s: Partial<WorldFrame> = {}) {
  const time = s.reduced ? 0 : s.homeTime || 0;
  function patrol(left: number, right: number, y: number, offset = 0) {
    const phase = (time + offset) % 24;
    const fraction =
      phase < 7 ? 0 : phase < 12 ? (phase - 7) / 5 : phase < 19 ? 1 : 1 - (phase - 19) / 5;
    return {
      x: left + (right - left) * fraction,
      y,
      direction: phase < 19 ? 1 : -1,
      walking: (phase >= 7 && phase < 12) || phase >= 19,
    };
  }
  return {
    'tone-easy': { x: 145, y: 185 },
    'tone-normal': patrol(116, 168, 97),
    'tide-easy': { x: 337, y: 178 },
    'tide-normal': patrol(302, 360, 140, 4),
    'tide-hard': { x: 414, y: 105 },
    'tone-extreme': { x: 144, y: 13 },
    'tide-extreme': { x: 446, y: 178 },
  };
}

// Permanent home decorations only consume the earned flags supplied by the app.
export function drawHomeRewards(ctx: Context, s: WorldFrame, layer: 'gardens' | 'ornaments') {
  const rewards = s.rewards;
  if (!rewards) return;
  const r = brush(ctx);
  const friends = homeFriendPositions(s);
  const time = s.reduced ? 0 : s.homeTime || 0;
  const reacting = (key: string) => s.rewardInteraction === key && (s.elapsed || 0) < 1.8;
  function flowers(x: number, y: number, box = false) {
    if (box) {
      r(x - 4, y + 1, 33, 8, P.wood);
      r(x - 5, y, 35, 3, P.gold);
      r(x - 2, y + 5, 29, 2, P.brick);
    }
    for (let i = 0; i < 5; i++) {
      const xx = x + i * 6 + 0.5,
        yy = y - (i % 2) * 3;
      const petal = i % 2 ? P.red : P.glass;
      thread(
        r,
        [
          [xx, yy - 5],
          [xx, yy + 2],
        ],
        0.8,
        P.grass,
      );
      disc(r, xx - 1.2, yy - 0.5, 1.4, 0.6, P.leaf);
      blossom(r, xx, yy - 5.5, 1.5, petal, P.gold);
    }
  }
  function butterflies(key: 'tone-easy' | 'tide-easy') {
    const { x, y } = friends[key];
    const flutter = reacting(key);
    for (let k = 0; k < 3; k++) {
      const phase = time * 0.8 + k * 2.1;
      const xx = x + Math.sin(phase) * 24;
      const yy = y + Math.cos(phase * 1.3) * 9;
      const open = s.reduced ? 0.8 : 0.25 + Math.abs(Math.sin(time * 6 + k)) * 0.75;
      for (const side of [-1, 1]) {
        const wing = side < 0 ? (k % 2 ? P.red : P.teal) : k % 2 ? P.gold : P.glass;
        for (const [down, long, tilt] of [
          [-0.9, 2.7, -0.55],
          [1.3, 1.9, 0.6],
        ]) {
          ctx.fillStyle = wing;
          ctx.beginPath();
          ctx.ellipse(
            xx + side * long * 0.75 * open,
            yy + down,
            long * open,
            1.5,
            tilt * side,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
      disc(r, xx, yy - 0.3, 0.5, 1.8, P.deep);
      if (flutter) {
        const rise = s.reduced ? 0 : (s.elapsed || 0) * 5;
        disc(r, xx + 3, yy - 6 - rise, 0.9, 0.7, P.gold);
      }
    }
  }
  function cat(key: 'tone-normal' | 'tide-normal', sleepy = false) {
    const awake = reacting(key),
      stretch = awake && !s.reduced;
    const { x, y, direction, walking } = friends[key];
    const step = walking && !s.reduced ? Math.floor(time * 7) % 2 : 0;
    const swish = s.reduced ? 0 : Math.round(Math.sin(time * 1.7 + (sleepy ? 2 : 0)));
    const [fur, light, stripe] = sleepy
      ? [P.brick, '#dba583', P.wood]
      : [P.cream, '#fff3d6', P.gold];
    disc(r, x, y + 4, 13, 1.3, 'rgba(10,17,34,.35)');
    const cat = ['cat', sleepy, awake, stretch, step, swish].join();
    // Drawn looking to the left, so it is mirrored on its way to the right.
    drawFigure(ctx, { key: cat, x, y: y + 4, mirrored: direction > 0 }, (figure) => {
      const left = CENTER - 10,
        ground = FEET - 4;
      figure.part((part) => {
        part.rect(left + 14, ground - 5, 8, 3, fur);
        part.rect(left + 20 + swish, ground - 13, 3, 9, fur);
        part.rect(left + 20 + swish, ground - 13, 3, 2, stripe);
      });
      figure.part((part) => {
        part.rect(left, ground - 8, stretch ? 21 : 16, 10, fur);
        part.rect(left, ground - 8, stretch ? 21 : 16, 2, light);
        for (const at of [7, 10, 13]) part.rect(left + at, ground - 8, 1, 4, stripe);
        for (const [at, raised] of [
          [1, step],
          [5, 1 - step],
          [11, step],
          [stretch ? 18 : 14, 1 - step],
        ])
          part.rect(left + at, ground + 1, 2, 3 - (walking ? raised : 0), fur);
      });
      figure.part((part) => {
        for (const at of [-4, 5]) {
          part.rect(left + at, ground - 19, 3, 5, fur);
          part.rect(left + at + 1, ground - 17, 1, 3, P.red);
        }
        part.rect(left - 4, ground - 16, 12, 10, fur);
        part.rect(left - 3, ground - 16, 8, 2, light);
        for (const at of [1, 3]) part.rect(left + at, ground - 16, 1, 2, stripe);
      });
      const shut = sleepy && !awake;
      for (const eye of [-2, 4])
        figure.rect(left + eye, ground - (shut ? 11 : 12), shut ? 2 : 1, shut ? 1 : 3, INK);
      figure.rect(left + 1, ground - 9, 2, 1, P.red);
    });
    if (awake) drawHeart(ctx, { x: x - 5, y: y - 30, size: 2, color: P.red });
  }
  if (layer === 'gardens') {
    if (rewards.tone.easy) {
      flowers(101, 205);
      flowers(164, 205);
      butterflies('tone-easy');
    }
    if (rewards.tide.easy) {
      flowers(297, 196, true);
      flowers(357, 196, true);
      butterflies('tide-easy');
    }
    return;
  }
  if (rewards.tone.hard) {
    // A silk pennant with a lotus knot
    const swing = (down: number) => Math.sin(time * 1.3 + down * 2) * down * 1.6;
    r(192, 67, 2, 62, P.gold);
    disc(r, 193, 66, 2, 2, M.goldLight);
    r(192, 69, 23, 1.6, P.gold);
    const side = (across: number) =>
      along(10, (down) => [across + swing(down), 71 + down * 35] as const);
    ctx.beginPath();
    for (const [px, py] of side(195)) ctx.lineTo(px, py);
    for (const [px, py] of [
      [195, 111],
      [200, 106],
      [204, 111],
      [208, 106],
      [213, 111],
    ])
      ctx.lineTo(px + swing(1.1), py);
    for (const [px, py] of side(213).reverse()) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = shade(r, [195, 0, 213, 0], [M.redLight, M.red, M.red, M.redDark]);
    ctx.fill();
    for (const across of [196.5, 211.5]) thread(r, side(across), 0.7, M.goldLight);
    const middle = 204 + swing(0.4);
    blossom(r, middle, 85.5, 2.8, M.goldLight, M.red);
  }
  if (rewards.tide.hard) {
    const { x, y } = friends['tide-hard'];
    const spread = reacting('tide-hard') ? 13 : 5 + Math.sin(time * 1.4) * 2;
    drawCloud(ctx, {
      x: x - 22,
      y: y + 25 + Math.sin(time * 0.6),
      width: 48,
      seed: 4,
      district: 0,
    });
    // A moon heron: long legs, a crescent crest and a slow fan of feathers.
    const oval = (
      at: Point,
      [long, high]: readonly [number, number],
      turn: number,
      ink: string,
    ) => {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, long, high, turn, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const leg of [-1, 5]) {
      const line = [
        [x + leg, y + 8],
        [x + leg + 1.4, y + 15],
        [x + leg, y + 23],
        [x + leg + 4, y + 23],
      ] as const;
      thread(r, line, 1.1, P.gold);
    }
    for (let k = 0; k < 5; k++) {
      const long = 9 + spread * (1 - k * 0.12);
      const turn = -0.42 + k * 0.17;
      const at = { x: x - 4 - Math.cos(turn) * long * 0.7, y: y + 2 - Math.sin(turn) * long * 0.7 };
      oval(at, [long, 2], turn, [P.water, P.teal, P.glass, P.teal, P.water][k]);
    }
    oval({ x: x + 2, y: y + 3 }, [11, 6.6], -0.22, P.glass);
    oval({ x: x + 1, y: y + 1 }, [8, 3.6], -0.22, '#e9f7e6');
    const neck = along(
      12,
      (up) => [x + 9 + Math.sin(up * Math.PI * 1.5) * 3.4, y - 1 - up * 17] as const,
    );
    thread(r, neck, 4, P.cream);
    oval({ x: x + 8, y: y - 19 }, [4.6, 3.6], 0.1, P.glass);
    thread(
      r,
      [
        [x + 11, y - 19],
        [x + 23, y - 17],
      ],
      1.5,
      P.gold,
    );
    disc(r, x + 9.5, y - 20.4, 0.8, 0.6, P.dark);
    ctx.strokeStyle = M.goldLight;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + 9, y - 27, 5, 2.1, 4.6);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const rise = (time * 7 + k * 11) % 30;
      ctx.globalAlpha = 1 - rise / 30;
      disc(r, x - 13 + k * 8, y - 9 - rise, 0.9, 0.7, M.goldLight);
    }
    ctx.globalAlpha = 1;
  }
  if (rewards.tone.normal) cat('tone-normal');
  if (rewards.tide.normal) cat('tide-normal', true);
  for (const [key, earned, colors] of [
    ['tone-extreme', rewards.tone.extreme, 'jade'],
    ['tide-extreme', rewards.tide.extreme, 'gold'],
  ] as const)
    if (earned) drawDragon(ctx, { ...friends[key], time, awake: reacting(key), colors });
}
