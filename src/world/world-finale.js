import { drawSeaRailFinale } from './skyrail-world.js';
import { drawTowerSummit } from './tower-overlooks.js';

export function drawFinale(ctx, state) {
  if (state.scene === 'rail') drawSeaRailFinale(ctx, state);
  else drawTowerSummit(ctx, state);
}
