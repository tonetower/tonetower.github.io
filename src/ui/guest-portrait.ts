import type { GuestName } from '../types.ts';
import { drawGuestHead } from '../world/guests.ts';
// The animal that a level brings home. Until then only its shadow can be seen.

const SHADOW = '#5b7780';
const VIEW = 35;
export function guestPortrait(guest: GuestName, home: boolean) {
  const canvas = document.createElement('canvas');
  canvas.className = 'guest-portrait';
  canvas.width = canvas.height = VIEW * 3;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', home ? `The ${guest} is at home` : `Brings home the ${guest}`);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(3, 3);
  drawGuestHead(ctx, guest, { x: VIEW / 2, y: VIEW / 2 + 4 });
  if (home) return canvas;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = SHADOW;
  ctx.fillRect(0, 0, VIEW, VIEW);
  return canvas;
}
