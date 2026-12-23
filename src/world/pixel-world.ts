import type { WorldFrame } from '../types.ts';
import { HOME, STATION, TOWER } from './home-layout.ts';
import { drawHome } from './home-world.ts';
import { drawOpening } from './opening.ts';
import type { Context } from './paint.ts';
import { drawSkyrail } from './skyrail-world.ts';
import { drawTower, drawTowerEntry } from './tower-scene.ts';

export const destinations = {
  tone: { x: TOWER.x, y: HOME.ground },
  rail: { x: STATION.x, y: HOME.ground },
};
// One snapshot in, one picture out. Scenes never keep score and never decide what happens next.
export function drawWorld(ctx: Context, s: WorldFrame) {
  if (s.scene === 'hub' && s.story !== undefined) drawOpening(ctx, s);
  else if (s.scene === 'hub') drawHome(ctx, s);
  else if (s.scene === 'rail') drawSkyrail(ctx, s);
  else if (s.scene === 'tower-entry') drawTowerEntry(ctx, s);
  else drawTower(ctx, s);
}
