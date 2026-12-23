import { guestsAfter } from '../game/new-year.ts';
import type { Challenge } from '../types.ts';
import { HEIGHT, WIDTH, regionOf } from './paint.ts';
import { DRIVER, seatAt } from './skyrail-tram.ts';
import { RAIL, TRAM_X } from './skyrail-world.ts';
import { TEA_SEAT, VISITORS } from './tower-rest.ts';
// Who talks at a stop, and where in the picture: the two who have just arrived and the sprout.

interface Speaker {
  // In the order of arrival. The sprout has no number.
  guest?: number;
  // Shares of the picture, from the left and from the bottom
  left: number;
  up: number;
}
const at = (x: number, y: number, guest?: number): Speaker => ({
  guest,
  left: x / WIDTH,
  up: 1 - y / HEIGHT,
});
export function speakersAt(world: Challenge, step: number): Speaker[] {
  const newest = guestsAfter(step) - 1;
  if (world === 'tone')
    return [
      at(VISITORS[1], 184, newest - 1),
      at(VISITORS[0], 184, newest),
      at(TEA_SEAT.x, TEA_SEAT.y - 36),
    ];
  const level = regionOf(step);
  const guests = [newest - 1, newest].map((guest) => {
    const { x, y, inside } = seatAt(guest, TRAM_X, RAIL - 1, level);
    return at(x, y - (inside ? 8 : 24), guest);
  });
  // Whoever sits further left starts, so that the bubbles read like a line of text.
  guests.sort((one, other) => one.left - other.left);
  return [...guests, at(TRAM_X + DRIVER.x, RAIL - 1 + DRIVER.y - 24)];
}
