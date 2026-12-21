import { test, assert } from 'vitest';
import { required } from '../../src/ui/dom.ts';
import { required as present } from '../helpers/required.ts';
import { harness, fire, flush } from './controller-fixture.ts';

test('Tide starts after audio, replay never resets time, and timeout costs one life', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide', variant: 'spelling' });
  assert.strictEqual(h.controller.phase, 'listening');
  assert.match(required(h.app, '.rail-clock').textContent, /Time remaining/);
  assert.strictEqual(required(h.app, '#countdown').textContent, '15s');
  const mountedInput = required(h.app, '#transcription-answer');
  h.time.advance(30000);
  assert.strictEqual(h.controller.state.mistakes, 0);
  h.audio();
  await flush();
  assert.strictEqual(h.controller.phase, 'answering');
  assert.strictEqual(required(h.app, '#countdown').textContent, '15s');
  assert.strictEqual(required(h.app, '#transcription-answer'), mountedInput);
  assert.strictEqual(required(h.app, '#rail-message').textContent, '');
  assert.strictEqual(required(h.app, '.world-scene').dataset.phase, 'answering');
  h.time.advance(5000);
  h.click('#replay-word');
  h.time.advance(5000);
  h.audio();
  await flush();
  assert.strictEqual(required(h.app, '#countdown').textContent, '5s');
  h.time.advance(5000);
  assert.strictEqual(h.controller.phase, 'review');
  assert.strictEqual(h.controller.state.lives, 3);
  assert.strictEqual(h.controller.state.opened, 0);
  h.time.advance(60000);
  assert.strictEqual(h.controller.state.mistakes, 1);
  h.click('#continue-game');
  h.audio();
  await flush();
  assert.strictEqual(h.controller.phase, 'answering');
  assert.strictEqual(required(h.app, '#countdown').textContent, '15s');
  assert.strictEqual(required(h.app, '#transcription-answer').value, '');
  h.controller.dispose();
});

test('manual and hidden pauses keep typed text while the original deadline runs', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.time.advance(5000);
  required(h.app, '#transcription-answer').value = 'my answer';
  h.controller.pause();
  h.time.advance(4000);
  assert.strictEqual(h.controller.state.mistakes, 0);
  assert.strictEqual(required(h.app, '#transcription-answer').value, 'my answer');
  h.controller.resume();
  assert.strictEqual(required(h.app, '#countdown').textContent, '6s');
  Reflect.set(h.document, 'hidden', true);
  fire(h.document, 'visibilitychange');
  h.time.advance(30000);
  assert.strictEqual(h.controller.state.mistakes, 1);
  h.controller.resume();
  assert.ok(required(h.app, '#resume-game'));
  Reflect.set(h.document, 'hidden', false);
  h.controller.resume();
  h.time.advance(20000);
  assert.strictEqual(h.controller.state.mistakes, 1);
  assert.strictEqual(h.controller.state.lives, 3);
  assert.strictEqual(h.controller.phase, 'review');
  h.controller.dispose();
});

test('a prompt already expired when restored shows timeout feedback without a reload pause', () => {
  const h = harness();
  const run = h.controller.start({ challenge: 'tide' });
  const saved = { run: run.snapshot(), deadline: h.time.now() + run.timeLimit() };
  h.controller.dispose();
  h.time.advance(16000);
  const restored = h.controller.restore(saved, { paused: true });
  assert.strictEqual(h.controller.phase, 'review');
  assert.strictEqual(h.app.dataset.outcome, 'timeout');
  assert.strictEqual(h.app.querySelector('#resume-game'), null);
  assert.strictEqual(restored.lives, 3);
  assert.strictEqual(restored.mistakes, 1);
});

test('a question whose recording changed is replaced with a fresh clock', async () => {
  const h = harness();
  const run = h.controller.start({ challenge: 'tide' });
  const saved = { run: run.snapshot(), deadline: h.time.now() + run.timeLimit() };
  saved.run.recordingSignature = 'before the correction';
  h.controller.dispose();
  h.time.advance(16000);
  const restored = h.controller.restore(saved);
  assert.strictEqual(restored.lives, 4);
  assert.strictEqual(restored.mistakes, 0);
  assert.strictEqual(h.controller.phase, 'listening');
  h.audio();
  await flush();
  assert.strictEqual(required(h.app, '#countdown').textContent, '15s');
});

test('completed Skyrail practice goes to results after reload without pausing', () => {
  const h = harness();
  const run = h.controller.start({ challenge: 'tide', practice: true, length: 10 });
  for (let i = 0; i < 10; i++) {
    run.answer(run.expected());
    if (run.status === 'playing') run.next();
  }
  assert.strictEqual(run.status, 'complete');
  Reflect.set(h.document, 'hidden', true);
  h.controller.restore({ run: run.snapshot(), deadline: null }, { paused: true });
  assert.strictEqual(h.app.querySelector('#resume-game'), null);
  h.time.advance(900);
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(h.finished[0].cleared, 10);
});

test('an initial recording failure can be replaced before the clock starts', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  present(h.requests.at(-1)).reject(Error('unavailable'));
  await flush();
  h.time.advance(60000);
  assert.strictEqual(h.controller.state.mistakes, 0);
  assert.strictEqual(required(h.app, '#countdown').textContent, '15s');
  assert.ok(required(h.app, '#replace-recording'));
  assert.match(required(h.app, '#audio-status').textContent, /Replay to retry/);
  h.click('#replace-recording');
  assert.strictEqual(h.controller.state.attempts, 0);
  assert.strictEqual(h.controller.state.opened, 0);
  h.audio();
  await flush();
  assert.strictEqual(required(h.app, '#countdown').textContent, '15s');
  h.controller.dispose();
});

test('timeout costs one life, stale audio cannot reactivate a disposed run, and practice can end', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  required(h.app, '#transcription-answer').value = 'partial';
  h.time.advance(15000);
  assert.strictEqual(h.controller.state.lives, 3);
  assert.strictEqual(h.controller.state.lastAnswer, 'partial');
  h.click('#replay-word');
  const pending = h.requests.at(-1);
  h.controller.dispose();
  present(pending).resolve();
  await flush();
  h.time.advance(60000);
  assert.strictEqual(h.controller.active, false);
  assert.strictEqual(h.controller.state.mistakes, 1);
  h.controller.start({ challenge: 'tone', practice: true, length: 'endless' });
  h.audio();
  await flush();
  h.click('#finish-practice');
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(h.finished[0].status, 'complete');
  assert.strictEqual(h.controller.active, false);
});

test('switching runs rejects delayed audio callbacks from the previous prompt', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  const previous = h.requests.at(-1);
  h.controller.start({ challenge: 'tone' });
  present(previous).resolve();
  await flush();
  assert.strictEqual(h.controller.phase, 'listening');
  assert.strictEqual(h.requests.length, 1, 'The old callback cannot start the new recording');
  assert.strictEqual(required(h.app, '[data-tone]').disabled, true);
  h.audio();
  await flush();
  assert.strictEqual(h.controller.phase, 'answering');
  assert.strictEqual(required(h.app, '[data-tone]').disabled, false);
  h.controller.dispose();
  assert.strictEqual(h.time.pending, 0);
});

test('audio recovery clears unavailable and retry styling without resetting the remaining clock', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.time.advance(4000);
  const input = required(h.app, '#transcription-answer');
  input.value = 'zzz';
  fire(input, 'input');
  fire(required(h.app, '#typed-form'), 'submit');
  assert.match(required(h.app, '#input-status').textContent, /No life lost/);
  assert.strictEqual(required(h.app, '#rail-message').textContent, '');
  input.value = 'zz';
  fire(input, 'input');
  assert.strictEqual(required(h.app, '#input-status').textContent, '');
  h.click('#replay-word');
  present(h.requests.at(-1)).reject(Error('offline'));
  await flush();
  assert.strictEqual(h.app.dataset.outcome, 'unavailable');
  assert.match(h.app.innerHTML, /clock is still running/i);
  assert.strictEqual(h.app.querySelector('#replace-recording'), null);
  h.time.advance(3000);
  h.click('#replay-word');
  h.audio();
  await flush();
  assert.strictEqual(h.app.dataset.outcome, 'answering');
  assert.strictEqual(h.app.querySelector('#replace-recording'), null);
  assert.strictEqual(required(h.app, '#countdown').textContent, '8s');
  assert.strictEqual(required(h.app, '#transcription-answer').value, 'zz');
  assert.strictEqual(h.controller.state.lives, 4);
  h.controller.dispose();
});

test('an ongoing deadline expires even when replay audio is unavailable', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.time.advance(14000);
  h.click('#replay-word');
  present(h.requests.at(-1)).reject(Error('offline'));
  await flush();
  assert.strictEqual(h.app.dataset.outcome, 'unavailable');
  h.time.advance(20000);
  assert.strictEqual(h.controller.state.lives, 3);
  assert.strictEqual(h.controller.state.mistakes, 1);
  assert.strictEqual(h.app.dataset.outcome, 'timeout');
});

test('Tower audio failure uses the fixed notice and replacement never awards a floor', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone' });
  h.click('#replay-word');
  present(h.requests.at(-1)).reject(Error('offline'));
  await flush();
  assert.match(h.app.innerHTML, /Recording unavailable/);
  assert.strictEqual(h.app.querySelectorAll('#replace-recording').length, 1);
  const lives = h.controller.state.lives;
  h.click('#replace-recording');
  assert.strictEqual(h.controller.state.opened, 0);
  assert.strictEqual(h.controller.state.lives, lives);
  h.audio();
  await flush();
  assert.strictEqual(h.app.querySelector('#replace-recording'), null);
  assert.strictEqual(required(h.app, '#tower-message').textContent, '');
  h.controller.dispose();
});

test('Tower plays after the entrance and keeps the pace between floors', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone', variant: 'normal' });
  assert.strictEqual(h.controller.phase, 'listening');
  assert.strictEqual(required(h.app, '[data-tone]').disabled, true);
  assert.match(h.app.innerHTML, /Entering the tower/);
  h.time.advance(1999);
  assert.strictEqual(h.requests.length, 0);
  h.time.advance(1);
  assert.strictEqual(h.requests.length, 1);
  assert.strictEqual(h.requests[0].path, h.controller.state.word.audio);
  assert.notMatch(h.app.innerHTML, /Entering the tower/);
  h.audio();
  await flush();
  assert.strictEqual(h.controller.phase, 'answering');
  assert.strictEqual(required(h.app, '[data-tone]').disabled, false);
  fire(h.document, 'keydown', {
    key: String(h.controller.state.word.tone),
    target: h.document.body,
  });
  h.time.advance(1699);
  assert.strictEqual(h.controller.phase, 'correct');
  h.time.advance(1);
  assert.strictEqual(h.controller.phase, 'listening');
  assert.strictEqual(
    h.requests.length,
    2,
    'The next sound follows the door crossing automatically',
  );
  h.controller.dispose();
});

test('pausing or leaving the Tower entrance cancels its pending audio', () => {
  const h = harness();
  h.controller.start({ challenge: 'tone' });
  h.time.advance(1000);
  h.controller.pause();
  h.time.advance(60000);
  assert.strictEqual(h.requests.length, 0);
  h.controller.resume();
  h.time.advance(1999);
  assert.strictEqual(h.requests.length, 0);
  h.time.advance(1);
  assert.strictEqual(h.requests.length, 1);
  h.controller.start({ challenge: 'tone' });
  h.controller.dispose();
  h.time.advance(60000);
  assert.strictEqual(h.requests.length, 1);
  assert.strictEqual(h.time.pending, 0);
});
