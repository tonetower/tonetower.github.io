import type { GuestName } from '../types.ts';
import { drawGuest } from './guests.ts';
import {
  WIDTH,
  HEIGHT,
  between,
  brush,
  clamp,
  ease,
  glow,
  scatter,
  shade,
  wrap,
  type Context,
} from './paint.ts';
import { drawCloud } from './clouds.ts';
import { besideMoon, drawSkyLantern } from './sky.ts';
import { viewOf } from './views.ts';
// What both endings are made of.

export type Moon = readonly [x: number, y: number, radius: number];
export function drawFlash(ctx: Context, x: number, y: number, share: number) {
  const reach = 30 + share * 420;
  glow(ctx, x, y, 190, '#ffb45e', 0.7 * (1 - share));
  ctx.globalAlpha = (1 - share) ** 1.5 * 0.55;
  ctx.beginPath();
  ctx.arc(x, y, reach, 0, Math.PI * 2);
  ctx.lineWidth = 1 + 5 * (1 - share);
  ctx.strokeStyle = '#ffe9b8';
  ctx.stroke();
  ctx.globalAlpha = 1;
}
export function drawPetals(ctx: Context, time: number) {
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * clamp((time - 1) / 1.5);
  for (let k = 0; k < 30; k++) {
    const fall = 12 + scatter(k) * 12;
    const x = wrap(scatter(k + 40) * 520 + time * (9 + scatter(k + 7) * 10), 520) - 20;
    const y = wrap(scatter(k + 80) * 260 + time * fall, 260) - 10;
    ctx.fillStyle = k % 3 ? '#ffc2bd' : '#f79a9c';
    ctx.beginPath();
    ctx.ellipse(
      x + Math.sin(time * 1.4 + k) * 6,
      y,
      1.9,
      0.5 + Math.abs(Math.sin(time * 2 + k)),
      time * 0.8 + k,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = before;
}

// Lanterns let go from below, a few at a time, until the sky is full of them.
// They leave the moon alone, where their light would only be a smudge.
export function drawRelease(ctx: Context, t: number, moon: Moon, reduced: boolean) {
  for (let k = 0; k < 40; k++) {
    const age = reduced ? 0 : t - 0.4 - k * 0.07;
    if (age < 0) continue;
    const climb = reduced ? 20 + scatter(k) * 180 : age * (15 + (k % 5) * 4);
    const x = 12 + scatter(k * 3) * 456 + (reduced ? 0 : Math.sin(t * 0.5 + k) * 6);
    const y = 236 - (climb % 236);
    const clear = besideMoon(x, y, moon);
    drawSkyLantern(ctx, x, y, 1 + (k % 3), clamp(y / 26) * clear);
  }
}

// The guests of honour come in one after another, and then they dance to the same beat.
const BEAT = 4.4;
export const beatAt = (time: number) => Math.abs(Math.sin(time * BEAT));
export const turnAt = (time: number) => (Math.floor(time / (Math.PI / BEAT) / 2) % 2 ? -1 : 1);
interface Place {
  x: number;
  y: number;
  size?: number;
}
export function drawDancer(
  ctx: Context,
  guest: GuestName,
  {
    from,
    to,
    age,
    time,
    reduced,
    size = 1,
  }: { from: Place; to: Place; age: number; time: number; reduced: boolean; size?: number },
) {
  const come = reduced ? 1 : clamp(age / 0.7);
  if (come <= 0) return;
  const share = ease(come);
  const scale = between(from.size ?? 1, size, share);
  ctx.save();
  ctx.translate(
    between(from.x, to.x, share),
    between(from.y, to.y, share) - Math.sin(come * Math.PI) * 34,
  );
  ctx.scale(scale, scale);
  drawGuest(ctx, guest, {
    x: 0,
    y: 0,
    time,
    reduced,
    happy: true,
    direction: turnAt(time),
    lift: come < 1 || reduced ? 0 : beatAt(time) * 7,
  });
  ctx.restore();
}

// Between the last step and the ending the view passes through a bank of cloud.
// It is out of sight at -1 and at 1, and covers everything in between at 0.
export function drawCloudCurtain(
  ctx: Context,
  share: number,
  { district, rising }: { district: number; rising: boolean },
) {
  const [long, wide] = rising ? [HEIGHT, WIDTH] : [WIDTH, HEIGHT];
  const depth = long + 190;
  const start = (long - depth) / 2 + ((rising ? 1 : -1) * share * (long + depth)) / 2;
  const { mist, ridges } = viewOf(district);
  ctx.save();
  // The bank itself, soft at both ends
  const ends = rising ? [0, start, 0, start + depth] : [start, 0, start + depth, 0];
  const [x0, y0, x1, y1] = ends;
  const color = shade(brush(ctx), [x0, y0, x1, y1], [mist + '00', mist, mist, mist, mist + '00']);
  ctx.fillStyle = color;
  if (rising) ctx.fillRect(0, start, wide, depth);
  else ctx.fillRect(start, 0, depth, wide);
  const rows = Math.ceil(wide / (rising ? 74 : 30)) + 1;
  const columns = Math.ceil(depth / (rising ? 30 : 74)) + 1;
  for (let k = 0; k < rows * columns; k++) {
    const [along, across] = [k % columns, Math.floor(k / columns)];
    const at = start + (along + scatter(k) * 0.5 - 0.6) * (depth / columns);
    const side = (across + (along % 2) / 2 - 0.7) * (wide / (rows - 1));
    drawCloud(ctx, {
      x: rising ? side : at,
      y: (rising ? at : side) + 24,
      width: 118 + (k % 4) * 16,
      seed: k % 11,
      district,
      row: k % 3,
    });
  }
  glow(ctx, WIDTH / 2, HEIGHT / 2, 300, ridges[0], 0.25 * (1 - Math.abs(share)));
  ctx.restore();
}
