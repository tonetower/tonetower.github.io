// Drawing tools shared by every scene: a brush, smooth shapes, colour mixing, soft light and cached layers.
export type Context = CanvasRenderingContext2D;
export interface Brush {
  (x: number, y: number, w: number, h: number, color: string): void;
  readonly ctx: Context;
}

export const WIDTH = 480;
export const HEIGHT = 240;
// The stage is 480 units wide, and every unit is drawn this many times finer. A small screen
// cannot show the finest strokes, so there every picture costs less than half as many pixels.
const FINEST = 3;
export let FINE = FINEST;
export const fineFor = (cssWidth: number) => (cssWidth > 0 && cssWidth < 600 ? 2 : FINEST);
export function paintAt(fine: number) {
  FINE = fine;
}
// A picture that leaves the screen, such as a score card, is always painted in full.
export function paintFinest<T>(draw: () => T): T {
  const before = FINE;
  FINE = FINEST;
  try {
    return draw();
  } finally {
    FINE = before;
  }
}
export const snap = (n: number) => Math.round(n * FINE) / FINE;

const brushes = new WeakMap<Context, Brush>();
// Straight parts land exactly on the fine grid, so neighbours meet without a seam.
export function brush(ctx: Context): Brush {
  const known = brushes.get(ctx);
  if (known) return known;
  const paint = (x: number, y: number, w: number, h: number, color: string) => {
    if (w <= 0 || h <= 0) return;
    const left = snap(x),
      top = snap(y);
    ctx.fillStyle = color;
    ctx.fillRect(
      left,
      top,
      Math.max(1 / FINE, snap(x + w) - left),
      Math.max(1 / FINE, snap(y + h) - top),
    );
  };
  const made = Object.assign(paint, { ctx });
  brushes.set(ctx, made);
  return made;
}

export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));
export const ease = (n: number) => {
  const p = clamp(n);
  return p * p * (3 - 2 * p);
};
// Progress of a step that starts at one moment and lasts a while.
export const during = (time: number, start: number, length: number) =>
  ease((time - start) / length);
export const between = (from: number, to: number, share: number) => from + (to - from) * share;
export const wrap = (n: number, size: number) => ((n % size) + size) % size;
export const districtOf = (step: number) => clamp(Math.floor(step / 20), 0, 4);
// Skyrail goes on for one more district, across the river of stars.
export const regionOf = (step: number) => clamp(Math.floor(step / 20), 0, 5);

const channel = (color: string, at: number) => Number.parseInt(color.slice(at, at + 2), 16);
export const mix = (from: string, to: string, share: number) =>
  '#' +
  [1, 3, 5]
    .map((at) =>
      Math.round(between(channel(from, at), channel(to, at), share))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export function gradient(colors: readonly string[], share: number) {
  const at = clamp(share) * (colors.length - 1);
  const index = Math.min(colors.length - 2, Math.floor(at));
  return mix(colors[index], colors[index + 1], at - index);
}

// Repeatable scatter, so that a place looks the same every time it is drawn.
export const scatter = (n: number) => {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};
export const grain = (x: number, seed = 0) => {
  const cell = Math.floor(x);
  return between(scatter(cell + seed * 57), scatter(cell + 1 + seed * 57), ease(x - cell));
};

type Ink = string | CanvasGradient;
export function disc({ ctx }: Brush, x: number, y: number, rx: number, ry: number, color: Ink) {
  if (rx <= 0 || ry <= 0) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, rx, ry + 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
}
type Edge = (x: number) => number;
// The outline of everything between two curves, from left to right and back.
export function outline(ctx: Context, from: number, to: number, top: Edge, bottom: Edge) {
  const steps = Math.max(2, Math.ceil(to - from));
  const at = (k: number) => from + ((to - from) * k) / steps;
  ctx.beginPath();
  for (let k = 0; k <= steps; k++) ctx.lineTo(at(k), top(at(k)));
  for (let k = steps; k >= 0; k--) ctx.lineTo(at(k), bottom(at(k)));
  ctx.closePath();
}
export function slab(
  { ctx }: Brush,
  from: number,
  to: number,
  top: Edge,
  bottom: Edge,
  color: Ink,
) {
  if (to <= from) return;
  outline(ctx, from, to, top, bottom);
  ctx.fillStyle = color;
  ctx.fill();
}
// A thread through a row of points, with round ends.
export function thread(
  { ctx }: Brush,
  points: readonly (readonly [x: number, y: number])[],
  width: number,
  color: Ink,
) {
  if (!points.length) return;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
}
export const along = <T>(steps: number, place: (share: number) => T) =>
  Array.from({ length: steps + 1 }, (_, k) => place(k / steps));
export function shade(
  { ctx }: Brush,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  colors: readonly string[],
) {
  const fill = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, k) => fill.addColorStop(k / (colors.length - 1), color));
  return fill;
}

// Still artwork is drawn once and reused. The oldest layers go first when space runs out.
const LAYER_BUDGET = 24_000_000;
const layers = new Map<string, HTMLCanvasElement>();
let pixels = 0;
export function cached(
  key: string,
  width: number,
  height: number,
  paint: (ctx: Context) => void,
): HTMLCanvasElement {
  const name = FINE + ' ' + key;
  const known = layers.get(name);
  if (known) {
    layers.delete(name);
    layers.set(name, known);
    return known;
  }
  const left = allowance;
  if (left < 1) {
    allowance--;
    return createLayer(1, 1).canvas;
  }
  const { canvas, ctx } = createLayer(width, height);
  // A layer that is made of other layers is made in one go.
  allowance = Infinity;
  paint(ctx);
  allowance = left - 1;
  layers.set(name, canvas);
  pixels += canvas.width * canvas.height;
  for (const [oldKey, old] of layers) {
    if (pixels <= LAYER_BUDGET || oldKey === name) break;
    layers.delete(oldKey);
    pixels -= old.width * old.height;
  }
  return canvas;
}
// Painting the layers of a new place takes longer than one picture may. A rehearsal goes through
// that picture unseen and makes one missing layer, until it returns true: nothing is missing.
let allowance = Infinity;
export function rehearse(draw: (ctx: Context) => void) {
  allowance = 1;
  try {
    draw(createLayer(1, 1).ctx);
    return allowance >= 0;
  } finally {
    allowance = Infinity;
  }
}
export function createLayer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * FINE);
  canvas.height = Math.ceil(height * FINE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(FINE, FINE);
  return { canvas, ctx };
}
export function stamp(ctx: Context, image: HTMLCanvasElement, x: number, y: number, alpha = 1) {
  if (alpha <= 0) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(image, snap(x), snap(y), image.width / FINE, image.height / FINE);
  ctx.globalAlpha = before;
}

// Scenery only drifts. It is painted on a sheet of its own a few times a second, or when its state
// changes, and copied in between.
const DRIFT = 12;
interface Drift {
  rate?: number | undefined;
  turn?: number;
}
// Sheets that lie above each other take turns, so that no single picture has to paint them all.
export const drifting = (time: number, { rate = DRIFT, turn = 0 }: Drift = {}) =>
  Math.floor(time * rate + turn) / rate;
interface Strip {
  top?: number;
  height?: number;
}
const SHEETS = 8;
const sheets = new Map<string, ReturnType<typeof createLayer> & { state: string }>();
export function hold(
  ctx: Context,
  name: string,
  state: readonly unknown[],
  paint: (ctx: Context) => void,
  { top = 0, height = HEIGHT }: Strip = {},
) {
  if (allowance < Infinity) return paint(ctx);
  const key = [FINE, name, height].join();
  const sheet = sheets.get(key) ?? { ...createLayer(WIDTH, height), state: '' };
  sheets.delete(key);
  sheets.set(key, sheet);
  for (const old of sheets.keys()) if (sheets.size > SHEETS) sheets.delete(old);
  const wanted = JSON.stringify(state);
  if (sheet.state !== wanted) {
    sheet.state = wanted;
    sheet.ctx.clearRect(0, 0, WIDTH, height);
    sheet.ctx.save();
    sheet.ctx.translate(0, -top);
    paint(sheet.ctx);
    sheet.ctx.restore();
  }
  stamp(ctx, sheet.canvas, 0, top);
}

// While the screen is off, a phone may take back the memory that holds pictures. They come back
// empty, so everything kept is painted anew after a break.
export function forgetPictures() {
  layers.clear();
  sheets.clear();
  pixels = 0;
}
globalThis.document?.addEventListener('visibilitychange', forgetPictures);

const LIGHT_SIZE = 64;
function lightSprite(color: string) {
  return cached(['light', color].join(), LIGHT_SIZE, LIGHT_SIZE, (ctx) => {
    const middle = LIGHT_SIZE / 2;
    const fill = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle);
    for (let k = 0; k <= 24; k++) {
      const alpha = Math.round(ease(1 - k / 24) * 255);
      fill.addColorStop(k / 24, color + alpha.toString(16).padStart(2, '0'));
    }
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, LIGHT_SIZE, LIGHT_SIZE);
  });
}
export function glow(
  ctx: Context,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
  blend: GlobalCompositeOperation = 'screen',
) {
  if (alpha <= 0.004 || radius < 1) return;
  const { globalCompositeOperation: blended, globalAlpha: before } = ctx;
  ctx.globalCompositeOperation = blend;
  ctx.globalAlpha = before * clamp(alpha);
  ctx.drawImage(lightSprite(color), x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = before;
  ctx.globalCompositeOperation = blended;
}

export interface Lamp {
  x: number;
  y: number;
  radius: number;
  strength?: number;
  color?: string;
}
// Dusk settles over a finished layer, and every lamp takes it away again around itself.
export function settleDusk(
  ctx: Context,
  { night, amount, lamps }: { night: string; amount: number; lamps: Lamp[] },
) {
  const width = ctx.canvas.width / FINE,
    height = ctx.canvas.height / FINE;
  const dusk = createLayer(width, height);
  dusk.ctx.globalAlpha = amount;
  brush(dusk.ctx)(0, 0, width, height, night);
  dusk.ctx.globalAlpha = 1;
  for (const { x, y, radius, strength = 1 } of lamps)
    glow(dusk.ctx, x, y, radius, '#ffffff', strength, 'destination-out');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.drawImage(dusk.canvas, 0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  for (const { x, y, radius, strength = 1, color = '#ffb765' } of lamps)
    glow(ctx, x, y, radius * 0.85, color, 0.3 * strength, 'source-atop');
}
