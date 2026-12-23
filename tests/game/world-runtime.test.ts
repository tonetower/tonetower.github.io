import { test } from 'vitest';
import { assert } from 'vitest';
import { FINE } from '../../src/world/paint.ts';
import { animateWorld } from '../../src/world/world-runtime.ts';

for (const height of [240, 400]) {
  test(`restarting a mounted ${height}px scene preserves its artwork scale`, (t) => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextId = 0;
    for (const [name, value] of Object.entries({
      requestAnimationFrame: (frame: FrameRequestCallback) => {
        frames.set(++nextId, frame);
        return nextId;
      },
      cancelAnimationFrame: (id: number) => frames.delete(id),
      matchMedia: () => ({ matches: false }),
    })) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
      Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
      t.onTestFinished(() => {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      });
    }
    const transforms: number[][] = [];
    let draws = 0;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = height;
    const parent = document.createElement('div');
    parent.append(canvas);
    document.body.append(parent);
    t.onTestFinished(() => parent.remove());
    const ctx = canvas.getContext('2d');
    assert.ok(ctx);
    ctx.setTransform = (...values: unknown[]) => {
      transforms.push(values.filter((v) => typeof v === 'number'));
    };
    ctx.fillRect = ctx.drawImage = () => {
      draws++;
    };
    for (let restart = 0; restart < 4; restart++) {
      const scene = animateWorld(canvas, {
        scene: height === 400 ? 'hub' : 'tone',
        phase: 'answering',
      });
      assert.equal(canvas.width, 480 * FINE, 'backing width must not grow again on retry');
      assert.equal(canvas.height, height * FINE);
      assert.deepEqual(transforms.at(-1), [FINE, 0, 0, FINE, 0, 0]);
      assert.equal(frames.size, 1);
      const [id, frame] = [...frames][0];
      frames.delete(id);
      const previousDraws = draws;
      frame(1000 + restart * 16);
      assert.ok(draws > previousDraws, 'the restarted scene still renders');
      scene.dispose();
      assert.equal(frames.size, 0, 'disposed scenes leave no animation running');
    }
  });
}
