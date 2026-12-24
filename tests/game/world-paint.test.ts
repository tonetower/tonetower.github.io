import { assert, test } from 'vitest';
import {
  FINE,
  cached,
  drifting,
  fineFor,
  hold,
  paintAt,
  paintFinest,
  rehearse,
} from '../../src/world/paint.ts';
import { drawWorld } from '../../src/world/pixel-world.ts';
import { drawSprout } from '../../src/world/sprout.ts';
import { worldFrame } from '../helpers/world-frame.ts';

const page = () => document.createElement('canvas').getContext('2d')!;
function countCanvases(run: () => void) {
  const create = document.createElement;
  let made = 0;
  document.createElement = ((name: string) => {
    if (name === 'canvas') made++;
    return create.call(document, name);
  }) as typeof document.createElement;
  try {
    run();
  } finally {
    document.createElement = create;
  }
  return made;
}

test('small screens get lighter pictures, and pictures that leave the screen are always full', () => {
  assert.equal(fineFor(380), 2);
  assert.equal(fineFor(900), 3);
  assert.equal(fineFor(0), 3, 'a canvas without a size yet is not a small one');
  paintAt(2);
  assert.equal(
    paintFinest(() => FINE),
    3,
  );
  assert.equal(FINE, 2);
  assert.throws(() =>
    paintFinest(() => {
      throw Error('failed picture');
    }),
  );
  assert.equal(FINE, 2);
  paintAt(3);
});

test('a held sheet is painted again only when its state changes', () => {
  const ctx = page();
  let painted = 0;
  const show = (time: number, camera: number) =>
    hold(ctx, 'test-sheet', [drifting(time), camera], () => painted++);
  for (let k = 0; k < 60; k++) show(k / 60, 0);
  assert.equal(painted, 12, 'scenery drifts twelve times in a second of sixty pictures');
  show(1, 40);
  show(1, 40);
  assert.equal(painted, 13);
});

test('a rehearsal makes one missing layer at a time and keeps no unfinished one', () => {
  const painted: string[] = [];
  const layer = (name: string) => cached('test-' + name, 4, 4, () => painted.push(name));
  const picture = () => {
    layer('sky');
    cached('test-tower', 4, 4, () => {
      layer('door');
      painted.push('tower');
    });
  };
  assert.isFalse(rehearse(picture));
  assert.deepEqual(painted, ['sky']);
  assert.isTrue(rehearse(picture), 'a layer brings the layers it is made of along');
  assert.deepEqual(painted, ['sky', 'door', 'tower']);
  picture();
  assert.equal(painted.length, 3);
});

test('a rehearsed stretch of both games is shown without painting new scenery', () => {
  for (const scene of ['rail', 'tone', 'tower-rest'] as const) {
    const next = worldFrame({ scene, progress: 40, phase: 'listening' });
    let rounds = 0;
    while (!rehearse((ctx) => drawWorld(ctx, next))) assert.isBelow(++rounds, 200);
    const made = countCanvases(() => drawWorld(page(), next));
    // The page of this test and the sheets that hold the finished scenery
    assert.isAtMost(made, 5, scene);
  }
});

test('the sprout moves in few enough poses to be drawn once each', () => {
  const ctx = page();
  const minute = (walking: boolean) =>
    countCanvases(() => {
      for (let k = 0; k < 60 * 60; k++) drawSprout(ctx, 100, 100, { time: k / 60, walking });
    });
  assert.isAtMost(minute(true), 12);
  assert.isAtMost(minute(false), 48);
});
