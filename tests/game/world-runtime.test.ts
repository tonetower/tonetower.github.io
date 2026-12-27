import { test, vi } from 'vitest';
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

test('a paused picture stands still until something but its clock changes', (t) => {
  let frame: FrameRequestCallback | null = null;
  let now = 1000;
  t.onTestFinished(() => {
    vi.restoreAllMocks();
  });
  vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((next) => {
    frame = next;
    return 1;
  });
  vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {
    frame = null;
  });
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const draw = () => {
    const next = frame;
    frame = null;
    next?.(now);
    return next !== null;
  };
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 240;
  const parent = document.createElement('div');
  parent.append(canvas);
  document.body.append(parent);
  t.onTestFinished(() => parent.remove());
  const state = { scene: 'rail', phase: 'answering', progress: 0, count: 0 } as const;
  const scene = animateWorld(canvas, { ...state, paused: false, remaining: 9 });
  t.onTestFinished(() => scene.dispose());
  assert.ok(draw());
  assert.ok(frame, 'a running picture asks for the next one');

  now += 20;
  scene.update({ ...state, paused: true, remaining: 8.9 });
  assert.ok(draw(), 'the pause itself is drawn');
  assert.equal(frame, null);
  now += 50;
  scene.update({ ...state, paused: true, remaining: 8.8 });
  assert.equal(frame, null, 'a tick of the clock draws nothing');
  now += 1000;
  scene.update({ ...state, paused: true, remaining: 7.8 });
  assert.ok(draw(), 'the clock on the picture is kept up to the second');
  assert.equal(frame, null);
  scene.update({ ...state, paused: false, remaining: 7.8 });
  now += 20;
  assert.ok(draw());
  assert.ok(frame, 'the journey goes on after the pause');
});

test('a paused picture is painted anew after the phone has emptied it', async (t) => {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 240;
  const parent = document.createElement('div');
  parent.append(canvas);
  document.body.append(parent);
  t.onTestFinished(() => parent.remove());
  const state = { scene: 'tone', phase: 'answering', progress: 0, floor: 0, count: 2 } as const;
  const scene = animateWorld(canvas, { ...state, paused: true });
  t.onTestFinished(() => scene.dispose());
  const ctx = canvas.getContext('2d');
  assert.ok(ctx);
  // Kept pictures are emptied too, so a repaint that reuses them would stay blank.
  const kept: HTMLCanvasElement[] = [];
  const { drawImage } = CanvasRenderingContext2D.prototype;
  const spy = vi
    .spyOn(CanvasRenderingContext2D.prototype, 'drawImage')
    .mockImplementation(function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      if (args[0] instanceof HTMLCanvasElement) kept.push(args[0]);
      Reflect.apply(drawImage, this, args);
    });
  t.onTestFinished(() => spy.mockRestore());
  const frames = async () => {
    for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done));
  };
  const picture = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data.join();
  const empty = () => {
    for (const each of [canvas, ...kept.splice(0)]) each.getContext('2d')?.reset();
  };
  scene.update({ ...state, paused: true, count: 3 });
  await frames();
  const before = picture();
  assert.ok(kept.length > 0);

  for (const comeBack of [
    () => document.dispatchEvent(new Event('visibilitychange')),
    () => canvas.dispatchEvent(new Event('contextrestored')),
  ]) {
    empty();
    assert.ok(picture() !== before);
    comeBack();
    await frames();
    assert.ok(picture() === before, 'the whole picture is back');
  }
});
