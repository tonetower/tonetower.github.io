import type { GuestName } from '../types.ts';
import { drawGuestHead } from '../world/guests.ts';
import { paintFinest } from '../world/paint.ts';

const SHADOW = '#5b7780';
const VIEW = 35;
function portrait(guest: GuestName, label: string, shadow = false) {
  const canvas = document.createElement('canvas');
  canvas.className = 'guest-portrait';
  canvas.width = canvas.height = VIEW * 3;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(3, 3);
  paintFinest(() => drawGuestHead(ctx, guest, { x: VIEW / 2, y: VIEW / 2 + 4 }));
  if (!shadow) return canvas;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = SHADOW;
  ctx.fillRect(0, 0, VIEW, VIEW);
  return canvas;
}
// The animal that a level brings home. Until then only its shadow can be seen.
export const guestPortrait = (guest: GuestName, home: boolean) =>
  portrait(guest, home ? `The ${guest} is at home` : `Brings home the ${guest}`, !home);
// Whoever speaks at a stop
export const speakerPortrait = (guest: GuestName) => portrait(guest, `The ${guest}`);
