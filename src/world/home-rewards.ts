import type { GuestName, Point, WorldFrame } from '../types.ts';
import { hangingLantern } from './architecture.ts';
import { drawFirework } from './fireworks.ts';
import { drawGuest } from './guests.ts';
import { HOME } from './home-layout.ts';
import { drawNian } from './nian.ts';
import { M } from './palette.ts';
import { along, brush, glow, thread, wrap, type Context } from './paint.ts';
import { drawCloud } from './clouds.ts';
import { drawHeart } from './tower-details.ts';
// Everybody who has moved in at home, and how festive it looks there.

const GROUND = HOME.ground;
export const GOAT_ISLE = { x: 32, y: 246 };
// Every third animal makes the festival a little bigger.
export const FESTIVAL = { lanterns: 1, fireworks: 2, roofs: 3, river: 4 };
const SIZE = 0.82;
// Visitors meet a guest at its middle, which is this far above its feet.
const WAIST = 15;

interface Seat extends Point {
  // Who stands where nothing could carry them has a cloud of their own.
  cloud?: number;
  direction?: number;
}
const drift = (time: number, seed: number): Point => ({
  x: Math.sin(time * 0.23 + seed) * 9,
  y: Math.sin(time * 0.7 + seed * 2) * 2.5,
});
const SEATS: Record<GuestName, Seat> = {
  tiger: { x: 50, y: GROUND },
  rabbit: { x: 82, y: GROUND },
  rat: { x: 112, y: GROUND },
  snake: { x: 241, y: GROUND, direction: -1 },
  pig: { x: 302, y: GROUND },
  dog: { x: 368, y: GROUND, direction: -1 },
  ox: { x: 404, y: GROUND, direction: -1 },
  horse: { x: 440, y: GROUND, direction: -1 },
  rooster: { x: 145, y: 82 },
  goat: GOAT_ISLE,
  monkey: { x: 234, y: 178, cloud: 40 },
  dragon: { x: 424, y: 112, cloud: 46, direction: -1 },
  buffalo: { x: 404, y: GROUND, direction: -1 },
  cat: { x: 82, y: GROUND },
};
// The animal of the year sits in the middle of the sky, right in front of the moon.
const HONOUR: Seat = { x: 322, y: 128, cloud: 58 };
const NIAN: Seat = { x: 184, y: GROUND, direction: -1 };

export type HomeFriend = GuestName | 'nian' | 'sprout';
function residents({ rewards, reduced, homeTime = 0 }: Partial<WorldFrame>) {
  if (!rewards) return [];
  const time = reduced ? 0 : homeTime;
  const everybody: [Exclude<HomeFriend, 'sprout'>, Seat][] = rewards.guests.map((guest) => [
    guest,
    guest === rewards.host ? HONOUR : SEATS[guest],
  ]);
  if (rewards.nian) everybody.push(['nian', NIAN]);
  return everybody.map(([name, seat], k) => {
    const sway = seat.cloud ? drift(time, k) : { x: 0, y: 0 };
    return { ...seat, name, time, x: seat.x + sway.x, y: seat.y + sway.y };
  });
}
// Coordinates are units of the shared stage; the buttons over the picture use the same places.
export const homePlaces = (s: Partial<WorldFrame>): Partial<Record<HomeFriend, Point>> => ({
  ...Object.fromEntries(residents(s).map(({ name, x, y }) => [name, { x, y: y - WAIST }])),
  ...(s.actor && { sprout: { x: s.actor.x, y: s.actor.y - WAIST } }),
});

// Permanent home decorations only consume the earned rewards supplied by the app.
export function drawHomeRewards(ctx: Context, s: WorldFrame) {
  for (const { name, x, y, time, cloud, direction = 1 } of residents(s)) {
    const awake = isGreeting(s, name);
    const lift = awake && !s.reduced ? Math.abs(Math.sin(s.elapsed * 5)) * 7 : 0;
    if (cloud) drawCloud(ctx, { x: x - cloud / 2, y: y + 5, width: cloud, seed: 3, district: 0 });
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(SIZE, SIZE);
    if (name === 'nian')
      drawNian(ctx, 0, 0, {
        time,
        reduced: s.reduced,
        mood: awake ? 'happy' : 'smug',
        direction,
        lift,
      });
    else
      drawGuest(ctx, name, { x: 0, y: 0, time, reduced: s.reduced, happy: awake, direction, lift });
    ctx.restore();
    if (awake) drawGreeting(ctx, { x, y }, s.reduced ? 0 : s.elapsed);
  }
}
// Whoever is visited shows a heart.
const GREETING = 1.8;
export const isGreeting = (s: WorldFrame, name: HomeFriend) =>
  s.rewardInteraction === name && s.elapsed < GREETING;
export function drawGreeting(ctx: Context, { x, y }: Point, age: number) {
  drawHeart(ctx, { x: x - 5, y: y - 46 - age * 6, size: 2, color: M.redLight });
}

// Strings of lanterns from the tower across the sky
export function drawFestoons(ctx: Context, time: number) {
  const r = brush(ctx);
  for (const [from, to, sag, count] of [
    [[178, 118], [262, 252], 16, 6],
    [[112, 118], [30, 218], 14, 5],
  ] as const) {
    const cord = (share: number) =>
      [
        from[0] + share * (to[0] - from[0]),
        from[1] +
          share * (to[1] - from[1]) +
          Math.sin(share * Math.PI) * sag +
          Math.sin(time * 0.7 + share * 4) * 0.7,
      ] as const;
    thread(r, along(24, cord), 0.9, M.goldDark);
    for (let k = 1; k <= count; k++) {
      const [x, y] = cord(k / (count + 1));
      glow(ctx, x, y + 5, 14, M.flame, 0.4);
      hangingLantern(r, x, y + 5, 0.8);
    }
  }
}
// Now and then somebody lets off three rockets, and then it is quiet again.
const ROCKETS = [
  { x: 236, y: 58, reach: 30, colors: [M.goldLight, '#ff9f8f'], kind: 'peony' },
  { x: 404, y: 46, reach: 34, colors: ['#9fe0d0', M.goldLight], kind: 'willow' },
  { x: 56, y: 82, reach: 26, colors: ['#ffb3a0', M.paperLight], kind: 'ring' },
] as const;
export function drawHomeFireworks(ctx: Context, time: number) {
  ROCKETS.forEach((rocket, k) => drawFirework(ctx, { ...rocket, age: wrap(time - k * 1.1, 13) }));
}
