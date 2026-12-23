import type { WorldFrame } from '../types.ts';
import { drawRailFinale } from './rail-finale.ts';
import { drawTowerFinale } from './tower-finale.ts';
import type { Context } from './paint.ts';
// The end of a finished run.

export function drawFinale(ctx: Context, s: WorldFrame) {
  const rail = s.scene === 'rail';
  const t = s.reduced ? STILL[rail ? 'rail' : 'tone'] : Math.max(0, s.elapsed || 0);
  if (rail) drawRailFinale(ctx, t, s);
  else drawTowerFinale(ctx, t, s);
}
// The moment that stands for the whole ending where nothing may move, and on score cards.
export const STILL = { tone: 11.4, rail: 10.2 };
