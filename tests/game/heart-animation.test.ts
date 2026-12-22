import { test, assert } from 'vitest';
import { P } from '../../src/world/palette.ts';
import { drawWorld } from '../../src/world/pixel-world.ts';
import { createRailJourney } from '../../src/world/rail-journey.ts';
import { heartOnLantern } from '../../src/world/tower-landing.ts';
import { doorSlots } from '../../src/world/worlds.ts';
import { required as present } from '../helpers/required.ts';
import { worldFrame } from '../helpers/world-frame.ts';

function recoveryCanvas(height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = height;
  const ctx = present(canvas.getContext('2d'));
  return {
    ctx,
    pixel: (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data.slice(0, 3).join(','),
  };
}
const recovered = worldFrame({
  phase: 'correct',
  result: 'success',
  lives: 3,
  maxLives: 4,
  recovered: 1,
  heartDrop: true,
});
const heartColor = [1, 3, 5].map((i) => Number.parseInt(P.red.slice(i, i + 2), 16)).join(',');

test.each([2, 3, 4, 5, 6])('a heart waits in a %i-door room before filling the meter', (count) => {
  const { ctx, pixel } = recoveryCanvas(240);
  const state = {
    ...recovered,
    scene: 'tone' as const,
    count,
    answer: count - 1,
    selected: count - 1,
    open: 1,
  };
  const [x, y, w, h] = present(doorSlots(count).at(-1));
  const source: [number, number] = [Math.round(x + w / 2), Math.round(y + h * 0.36)];
  drawWorld(ctx, { ...state, elapsed: 0.29 });
  assert.notEqual(pixel(...source), heartColor);
  const empty = pixel(132, 9);
  for (const elapsed of [0.3, 0.7, 1.09]) {
    drawWorld(ctx, { ...state, elapsed });
    assert.equal(pixel(...source), heartColor);
    assert.equal(pixel(132, 9), empty);
  }
  drawWorld(ctx, { ...state, elapsed: 1.45 });
  assert.notEqual(pixel(...source), heartColor);
  assert.notEqual(pixel(132, 9), empty);
  drawWorld(ctx, { ...state, elapsed: 0, reduced: true });
  assert.equal(pixel(...source), heartColor);
  assert.equal(pixel(132, 9), heartColor);
});

test('on a landing the heart moves with the lantern that carries it', () => {
  const { ctx, pixel } = recoveryCanvas(240);
  const state = { ...recovered, count: 6, floor: 74, answer: 1, selected: 1, open: 1 };
  const heartAt = (elapsed: number) => {
    const frame = { ...state, elapsed };
    drawWorld(ctx, frame);
    const { x, y } = present(heartOnLantern(frame, frame.answer));
    return { y, color: pixel(Math.round(x), Math.round(y)) };
  };
  const [early, landed] = [heartAt(0.35), heartAt(0.8)];
  assert.equal(early.color, heartColor);
  assert.equal(landed.color, heartColor);
  assert.isAbove(landed.y, early.y);
});

test('Skyrail’s heart follows the repaired span’s signal and fills the meter', () => {
  const { ctx, pixel } = recoveryCanvas(288);
  const journey = createRailJourney();
  journey.update({ phase: 'answering', progress: 0 });
  drawWorld(
    ctx,
    worldFrame({
      scene: 'rail',
      phase: 'answering',
      lives: 2,
      maxLives: 4,
      heartAhead: true,
      journey: journey.tick(0),
    }),
  );
  assert.equal(pixel(346, 118), heartColor);
  const empty = pixel(138, 10);
  journey.update({ phase: 'correct', progress: 1 });
  const render = (elapsed: number, dt: number, reduced = false) => {
    const frame = journey.tick(dt, { reduced });
    drawWorld(ctx, { ...recovered, scene: 'rail', progress: 1, elapsed, reduced, journey: frame });
    return Math.round(346 - frame.camera);
  };
  const before = render(0, 0);
  assert.equal(pixel(before, 118), heartColor);
  assert.equal(pixel(138, 10), empty);
  const near = render(0.35, 0.35);
  assert.equal(pixel(near, 118), heartColor);
  const atSignal = render(0.9, 0.55);
  assert.notEqual(near, atSignal);
  assert.equal(pixel(atSignal, 118), heartColor);
  assert.equal(pixel(138, 10), empty);
  render(1.45, 0.55);
  assert.notEqual(pixel(atSignal, 118), heartColor);
  assert.notEqual(pixel(138, 10), empty);
  render(0, 0, true);
  assert.equal(pixel(atSignal, 118), heartColor);
  assert.equal(pixel(138, 10), heartColor);
});
