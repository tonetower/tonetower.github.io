import logoURL from '../../assets/brand/favicon.svg';
import type { Point, ToneDefinition } from '../types.ts';
import { paintFinest } from '../world/paint.ts';
import { P } from '../world/palette.ts';
import { BLANK_MARK_PATH } from './tone-presentation.ts';

// What the pictures of a score and of the statistics have in common, and how they are shared.
export const PICTURE_WIDTH = 480;
const IMAGE_TYPE = 'image/png';

export interface Shared {
  /** The text that goes along with the picture, with the link in it */
  message: string;
  /** The text where the picture can't go along, if it should say more */
  messageAlone?: string;
  filename: string;
}

export function drawToneSymbol(
  ctx: CanvasRenderingContext2D,
  tone: ToneDefinition,
  { x, y, size, color }: Point & { size: number; color: string },
) {
  ctx.save();
  ctx.translate(x, y);
  if (tone.markPath === undefined) {
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(tone.symbol || tone.label, 0, 1);
  } else {
    ctx.scale(size / 30, size / 30);
    ctx.translate(-20, -20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(tone.markPath || BLANK_MARK_PATH));
  }
  ctx.restore();
}

// The same lockup as the site header: logo, wordmark and right-aligned language.
export function drawLogo(
  ctx: CanvasRenderingContext2D,
  logo: CanvasImageSource,
  language: string,
  { plaque = false } = {},
) {
  ctx.font = 'bold 32px DM, sans-serif';
  ctx.letterSpacing = '-1.4px';
  const width = ctx.measureText('Tone Tower').width;
  const left = plaque ? Math.round(PICTURE_WIDTH - width - 48 - 28) : 16;
  if (plaque) {
    // A plaque, like the game's own signs, keeps the moon and clouds away from the letters.
    ctx.fillStyle = P.stone;
    ctx.fillRect(left - 15, 12, PICTURE_WIDTH - left + 3, 66);
    ctx.fillStyle = P.night;
    ctx.fillRect(left - 12, 15, PICTURE_WIDTH - left - 3, 60);
  }
  ctx.drawImage(logo, left - 4, 21, 44, 44);
  ctx.fillStyle = P.cream;
  ctx.fillText('Tone Tower', left + 48, 45);
  ctx.font = 'bold 12px DM, sans-serif';
  ctx.letterSpacing = '2.2px';
  ctx.textAlign = 'right';
  ctx.fillStyle = P.glass;
  ctx.fillText(language.toUpperCase(), left + 48 + width, 63);
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';
}

export async function pictureOf(
  [width, height]: readonly [number, number],
  textLanguage: string,
  draw: (ctx: CanvasRenderingContext2D, logo: CanvasImageSource) => void,
) {
  const logo = new Image();
  logo.src = logoURL;
  await logo.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  // Browsers pick regional character shapes from the language of a canvas on the page.
  canvas.lang = textLanguage;
  canvas.hidden = true;
  document.body.append(canvas);
  return new Promise<Blob>((resolve, reject) => {
    const fail = () => reject(new Error('No picture to share'));
    const ctx = canvas.getContext('2d');
    ctx?.scale(2, 2);
    if (ctx) paintFinest(() => draw(ctx, logo));
    canvas.remove();
    if (!ctx) return fail();
    canvas.toBlob((blob) => (blob ? resolve(blob) : fail()), IMAGE_TYPE);
  });
}

// Returns false where the browser has no share menu or refuses to open it.
async function openShareMenu(
  { message, messageAlone = message, filename }: Shared,
  image: Promise<Blob>,
) {
  if (!navigator.share) return false;
  // The link travels inside the text: a separate URL makes some apps drop the picture.
  let data: ShareData = { text: messageAlone };
  try {
    const files = [new File([await image], filename, { type: IMAGE_TYPE })];
    const together = { text: message, files };
    if (navigator.canShare?.(together)) data = together;
  } catch {
    // The numbers and the link are still worth sharing without a picture.
  }
  try {
    await navigator.share(data);
    return true;
  } catch (error) {
    // The player closed the menu, or it is already open.
    return error instanceof DOMException && /^(Abort|InvalidState)Error$/.test(error.name);
  }
}

// One paste gives a chat the picture and a text field the message and link.
async function copy({ message, messageAlone = message }: Shared, image: Promise<Blob>) {
  try {
    const text = new Blob([message], { type: 'text/plain' });
    await navigator.clipboard.write([
      new ClipboardItem({ 'text/plain': text, [IMAGE_TYPE]: image }),
    ]);
  } catch {
    await navigator.clipboard.writeText(messageAlone);
  }
}

// Touch devices have a useful share menu. Computers copy, which works in every app.
export async function sharePicture(shared: Shared, image: Promise<Blob>, button: HTMLElement) {
  image.catch(() => {});
  if (matchMedia('(pointer: coarse)').matches && (await openShareMenu(shared, image))) return;
  try {
    await copy(shared, image);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Couldn’t copy';
  }
  setTimeout(() => (button.textContent = 'Share'), 2500);
}
