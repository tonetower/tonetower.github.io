import type { WorldFrame } from '../types.ts';
import { drawDragon, drawDragonHead } from './dragon.ts';
import {
  drawCloudMonkey,
  drawCrane,
  drawMoonRabbit,
  drawRedPanda,
  drawRoofCat,
} from './friends.ts';
import { drawNian } from './nian.ts';
import { M } from './palette.ts';
import { along, cached, clamp, stamp, type Context } from './paint.ts';
import { drawKoi } from './sky.ts';
import { drawHeart } from './tower-details.ts';
// Everybody who has moved in at home, one for each difficulty of each game.

const GROUND = 207;
// Friends are met at their middle, which is this far above their feet.
const WAIST = 16;

// Coordinates are units of the shared stage; hit targets use these same positions.
export function homeFriendPositions(s: Partial<WorldFrame> = {}) {
  const time = s.reduced ? 0 : s.homeTime || 0;
  function patrol(left: number, right: number, y: number, offset = 0) {
    const phase = (time + offset) % 24;
    const fraction =
      phase < 7 ? 0 : phase < 12 ? (phase - 7) / 5 : phase < 19 ? 1 : 1 - (phase - 19) / 5;
    return {
      x: left + (right - left) * fraction,
      y: y - WAIST,
      direction: phase < 19 ? 1 : -1,
      walking: (phase >= 7 && phase < 12) || phase >= 19,
    };
  }
  const round = time * 0.22 + 0.9;
  return {
    'tone-easy': { x: 104, y: GROUND - WAIST },
    'tone-normal': patrol(116, 168, 101),
    'tone-hard': { x: 186, y: GROUND - WAIST },
    'tone-extreme': { x: 186, y: 42 },
    'tide-easy': { x: 300, y: GROUND - WAIST },
    'tide-normal': patrol(306, 358, 140, 4),
    'tide-hard': { x: 428, y: 100 + Math.sin(time * 0.9) * 4 },
    'tide-extreme': {
      x: 356 + Math.sin(round) * 74,
      y: 44 - Math.cos(round) * 15,
      facing: clamp(Math.cos(round) * 3, -1, 1),
    },
  };
}

// The jade dragon winds up the tower and rests its head on the highest roof.
const COILS = { x: 145, foot: 196, climb: 64, from: 0.55, to: 4.77 * Math.PI };
const coilTurns = along(110, (share) => COILS.from + share * (COILS.to - COILS.from));
const coils = coilTurns.map((turn) => {
  const wide = 68 - (turn / COILS.to) * 20;
  return [
    COILS.x - Math.cos(turn) * wide,
    COILS.foot - (turn / (Math.PI * 2)) * COILS.climb + Math.sin(turn) * 7,
  ] as const;
});
function drawTowerDragon(ctx: Context, time: number, awake: boolean) {
  const dragon = { spine: coils, size: 5.5, colors: 'jade' as const };
  // It sleeps so soundly that the body needs painting only once.
  const body = cached('tower-dragon', 240, 220, (layer) =>
    drawDragon(layer, {
      ...dragon,
      time: 0,
      shown: (joint) => joint < coils.length - 1 && Math.sin(coilTurns[joint]) > 0.12,
      bends: true,
    }),
  );
  stamp(ctx, body, 0, 0);
  drawDragonHead(ctx, { ...dragon, time, awake });
}

// Permanent home decorations only consume the earned flags supplied by the app.
export function drawHomeRewards(ctx: Context, s: WorldFrame) {
  const rewards = s.rewards;
  if (!rewards) return;
  const friends = homeFriendPositions(s);
  const time = s.reduced ? 0 : s.homeTime || 0;
  const awake = (key: string) => s.rewardInteraction === key && (s.elapsed || 0) < 1.8;
  const pose = (key: keyof typeof friends) => {
    const place = friends[key];
    return { ...place, y: place.y + WAIST, time, awake: awake(key) };
  };
  const { tone, tide } = rewards;
  if (tide.extreme) {
    const { x, y, facing } = friends['tide-extreme'];
    // The eye is where the head is; a visitor meets the middle of the fish.
    drawKoi(ctx, {
      x: x + facing * 28,
      y,
      time: awake('tide-extreme') ? time * 2 : time,
      size: 0.95,
      facing,
    });
  }
  if (tone.extreme) drawTowerDragon(ctx, time, awake('tone-extreme'));
  if (tone.normal) drawRoofCat(ctx, pose('tone-normal'));
  if (tone.easy) drawMoonRabbit(ctx, pose('tone-easy'));
  if (tone.hard) {
    const { x, y } = pose('tone-hard');
    const greeting = awake('tone-hard');
    drawNian(ctx, x, y, {
      time,
      reduced: s.reduced,
      mood: greeting ? 'happy' : 'smug',
      direction: -1,
      lift: greeting && !s.reduced ? Math.abs(Math.sin((s.elapsed || 0) * 5)) * 8 : 0,
    });
  }
  if (tide.normal) drawCrane(ctx, pose('tide-normal'));
  if (tide.easy) drawRedPanda(ctx, pose('tide-easy'));
  if (tide.hard) drawCloudMonkey(ctx, pose('tide-hard'));
  // Whoever is visited shows a heart.
  for (const [key, { x, y }] of Object.entries(friends))
    if (awake(key)) {
      const rise = s.reduced ? 0 : (s.elapsed || 0) * 6;
      drawHeart(ctx, { x: x - 5, y: y - 34 - rise, size: 2, color: M.redLight });
    }
}
