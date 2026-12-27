import type { GuestName } from '../types.ts';
import { drawGuestHead } from '../world/guests.ts';
import { forgetPictures, paintFinest } from '../world/paint.ts';
import { drawSprout } from '../world/sprout.ts';

const SHADOW = '#5b7780';
const VIEW = 35;
export type Speaker = GuestName | 'sprout';
function portrait(speaker: Speaker, label: string, shadow = false) {
  const canvas = document.createElement('canvas');
  canvas.className = 'guest-portrait';
  canvas.width = canvas.height = VIEW * 3;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const paint = () => {
    ctx.scale(3, 3);
    paintFinest(() => {
      if (speaker === 'sprout') {
        // As near as the heads of the animals, so only the upper half fits.
        ctx.scale(1.2, 1.2);
        drawSprout(ctx, 15.5, 37.5, { mood: 'happy' });
      } else drawGuestHead(ctx, speaker, { x: VIEW / 2, y: VIEW / 2 + 4 });
    });
    if (!shadow) return;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = SHADOW;
    ctx.fillRect(0, 0, VIEW, VIEW);
  };
  paint();
  // A canvas that the phone has emptied comes back blank and with its first settings.
  canvas.addEventListener('contextrestored', () => {
    forgetPictures();
    paint();
  });
  return canvas;
}
// The animal that a level brings home. Until then only its shadow can be seen.
export const guestPortrait = (guest: GuestName, home: boolean) =>
  portrait(guest, home ? `The ${guest} is at home` : `Brings home the ${guest}`, !home);
// Whoever speaks at a stop
export const speakerPortrait = (speaker: Speaker) => portrait(speaker, `The ${speaker}`);
