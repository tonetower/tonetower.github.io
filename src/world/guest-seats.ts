import type { GuestName } from '../types.ts';
import { drawGuestHead } from './guests.ts';
import { M, P } from './palette.ts';
import { brush, clamp, disc, glow, type Context } from './paint.ts';
// Twelve seats in the corner of the picture say how far the journey has come.

const PITCH = 13.4;
// To the right of a full row of hearts
const LEFT = 154;
export function drawGuestSeats(
  ctx: Context,
  guests: readonly GuestName[],
  {
    taken,
    time,
    top = 0,
    // Seconds since the last guest sat down
    fresh = Infinity,
  }: { taken: number; time: number; top?: number; fresh?: number },
) {
  const r = brush(ctx);
  const width = guests.length * PITCH + 4;
  r(LEFT, top + 1, width, 16, P.dark);
  r(LEFT, top + 1, width, 1, P.stone);
  r(LEFT, top + 16, width, 1, P.shade);
  guests.forEach((guest, k) => {
    const x = LEFT + 2 + (k + 0.5) * PITCH,
      y = top + 9;
    // The last seat is the seat of honour, for the animal that brings the year.
    const host = k === guests.length - 1;
    disc(r, x, y, 6, 6, host ? M.gold : P.shade);
    disc(r, x, y, 5.1, 5.1, k < taken ? '#ffe0a6' : '#1a2440');
    if (k >= taken) {
      if (host) disc(r, x, y, 1.6, 1.6, M.gold);
      return;
    }
    const greeting = k === taken - 1 && fresh < 1.2;
    if (greeting) glow(ctx, x, y, 22, '#ffe3a0', 0.9 * clamp(1 - fresh / 1.2));
    drawGuestHead(ctx, guest, { x, y: y + 1, size: 0.5, happy: greeting, time: time + k * 1.3 });
  });
}
