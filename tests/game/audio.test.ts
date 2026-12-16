import { vi, afterEach } from 'vitest';
afterEach(() => vi.unstubAllGlobals());
function emit(audio: HTMLAudioElement | null, event: 'ended' | 'error') {
  assert.ok(audio);
  if (event === 'ended') {
    assert.ok(audio.onended);
    audio.onended(new Event(event));
  } else {
    assert.ok(audio.onerror);
    audio.onerror(new Event(event));
  }
}
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { Player } from '../../src/audio/audio.ts';
test('replay interrupts the earlier clip and releases its pending promise', async () => {
  vi.stubGlobal(
    'Audio',
    class {
      src = '';
      currentTime = 0;
      paused = true;
      constructor(src: string) {
        this.src = src;
        this.currentTime = 0;
        this.paused = true;
      }
      load() {}
      play() {
        this.paused = false;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    },
  );
  const p = new Player();
  p.preload(['a', 'b']);
  const a = p.play('a');
  await Promise.resolve();
  const b = p.play('b');
  await a;
  assert.equal(p.cache.get('a')?.paused, true);
  assert.equal(p.cache.get('b')?.paused, false);
  p.stop();
  await b;
  assert.equal(p.cache.get('b')?.paused, true);
});
test('blocked playback and missing recordings reject cleanly and can be retried', async () => {
  let fail = true;
  vi.stubGlobal(
    'Audio',
    class {
      src = '';
      currentTime = 0;
      paused = true;
      constructor() {
        this.currentTime = 0;
      }
      load() {}
      pause() {}
      play() {
        if (fail) {
          const e = Error('Playback blocked');
          e.name = 'NotAllowedError';
          return Promise.reject(e);
        }
        return Promise.resolve();
      }
    },
  );
  const p = new Player();
  await assert.rejects(p.play('word'), { name: 'NotAllowedError' });
  fail = false;
  const retry = p.play('word');
  await Promise.resolve();
  emit(p.current, 'ended');
  await retry;
  const missing = p.play('missing');
  await Promise.resolve();
  const first = p.current;
  emit(first, 'error');
  await Promise.resolve();
  assert.notEqual(p.current, first);
  emit(p.current, 'error');
  await assert.rejects(missing, /Recording unavailable/);
  assert.equal(p.cache.has('missing'), false);
  const recovered = p.play('missing');
  emit(p.current, 'ended');
  await recovered;
  p.stop();
});

test('audio cache is bounded, releases evicted media, and protects the current recording', async () => {
  const released = [];
  vi.stubGlobal(
    'Audio',
    class {
      src = '';
      currentTime = 0;
      paused = true;
      constructor(src: string) {
        this.src = src;
        this.currentTime = 0;
      }
      load() {}
      pause() {}
      removeAttribute(name: string) {
        if (name === 'src') {
          released.push(this.src);
          this.src = '';
        }
      }
      play() {
        return Promise.resolve();
      }
    },
  );
  const player = new Player(8);
  const active = player.play('active');
  await Promise.resolve();
  player.preload(Array.from({ length: 20 }, (_, i) => 'word-' + i));
  assert.equal(player.cache.size, 8);
  assert.ok(player.cache.has('active'));
  assert.ok(released.length >= 13);
  assert.equal(player.current?.src, 'active');
  player.stop();
  await active;
  assert.equal(player.cache.size, 8);
});

test('a failed download retries once with fresh audio and respects cancellation', async () => {
  const plays: { src: string; onended?: () => void }[] = [];
  vi.stubGlobal(
    'Audio',
    class {
      src = '';
      currentTime = 0;
      paused = true;
      constructor(src: string) {
        this.src = src;
      }
      load() {}
      pause() {}
      play() {
        plays.push(this);
        return Promise.resolve();
      }
    },
  );
  const p = new Player();
  const playback = p.play('war');
  emit(p.current, 'error');
  await Promise.resolve();
  assert.equal(plays.length, 2);
  assert.notEqual(plays[0], plays[1]);
  assert.equal(plays[1].src, 'war');
  plays[1].onended?.();
  await playback;
  const interrupted = p.play('interrupted');
  emit(p.current, 'error');
  p.stop();
  await interrupted;
  assert.equal(plays.length, 3);
});
