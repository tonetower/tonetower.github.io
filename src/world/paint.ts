// Pixel tools shared by every scene: an integer brush, colour mixing, stepped light and cached layers.
export type Context = CanvasRenderingContext2D;
export type Brush = (x: number, y: number, w: number, h: number, color: string) => void;

export const WIDTH = 480;
export const HEIGHT = 240;

export function brush(ctx: Context): Brush {
  return (x, y, w, h, color) => {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(x),
      Math.round(y),
      Math.max(1, Math.round(w)),
      Math.max(1, Math.round(h)),
    );
  };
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

export function disc(r: Brush, x: number, y: number, rx: number, ry: number, color: string) {
  for (let row = -Math.ceil(ry); row <= ry; row++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (row / (ry + 0.35)) ** 2)));
    if (half > 0) r(x - half, y + row, half * 2, 1, color);
  }
}

// Still artwork is drawn once and reused. The oldest layers go first when space runs out.
const PIXEL_BUDGET = 14_000_000;
const layers = new Map<string, HTMLCanvasElement>();
let pixels = 0;
export function cached(
  key: string,
  width: number,
  height: number,
  paint: (ctx: Context) => void,
): HTMLCanvasElement {
  const known = layers.get(key);
  if (known) {
    layers.delete(key);
    layers.set(key, known);
    return known;
  }
  const { canvas, ctx } = createLayer(width, height);
  paint(ctx);
  layers.set(key, canvas);
  pixels += width * height;
  for (const [oldKey, old] of layers) {
    if (pixels <= PIXEL_BUDGET || oldKey === key) break;
    layers.delete(oldKey);
    pixels -= old.width * old.height;
  }
  return canvas;
}
function createLayer(width = WIDTH, height = HEIGHT) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}
export function stamp(ctx: Context, image: HTMLCanvasElement, x: number, y: number, alpha = 1) {
  if (alpha <= 0) return;
  const before = ctx.globalAlpha;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(image, Math.round(x), Math.round(y));
  ctx.globalAlpha = before;
}

const LIGHT_STEPS = 14;
function lightSprite(radius: number, color: string) {
  return cached(['light', radius, color].join(), radius * 2, radius * 2, (ctx) => {
    const image = ctx.createImageData(radius * 2, radius * 2);
    const rgb = [1, 3, 5].map((at) => channel(color, at));
    for (let y = 0; y < radius * 2; y++)
      for (let x = 0; x < radius * 2; x++) {
        const near = ease(1 - Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius);
        const at = (y * radius * 2 + x) * 4;
        image.data.set(rgb, at);
        image.data[at + 3] = (Math.round(near * LIGHT_STEPS) / LIGHT_STEPS) * 255;
      }
    ctx.putImageData(image, 0, 0);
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
  const size = Math.round(radius);
  const before = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = blend;
  stamp(ctx, lightSprite(size, color), Math.round(x) - size, Math.round(y) - size, clamp(alpha));
  ctx.globalCompositeOperation = before;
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
  const { width, height } = ctx.canvas;
  const dusk = createLayer(width, height);
  dusk.ctx.globalAlpha = amount;
  brush(dusk.ctx)(0, 0, width, height, night);
  dusk.ctx.globalAlpha = 1;
  for (const { x, y, radius, strength = 1 } of lamps)
    glow(dusk.ctx, x, y, radius, '#ffffff', strength, 'destination-out');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.drawImage(dusk.canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  for (const { x, y, radius, strength = 1, color = '#ffb765' } of lamps)
    glow(ctx, x, y, radius * 0.85, color, 0.3 * strength, 'source-atop');
}
