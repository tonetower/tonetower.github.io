import { cantonese } from '../../src/languages/profiles.ts';
import { test, assert } from 'vitest';
import { required } from '../../src/ui/dom.ts';
import { required as present } from '../helpers/required.ts';
import { harness, fire, flush, words } from './controller-fixture.ts';

const spokenAt = (app: HTMLElement) =>
  Array.from(app.querySelectorAll('.stop-line'), (line) => [
    line.querySelector('canvas')?.getAttribute('aria-label'),
    line.textContent,
  ]);

test('a terminal mistake records once and offers retry in the same scene after its animation', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone', variant: 'extreme' });
  h.audio();
  await flush();
  const miss = () => {
    const wrong = h.controller.state.choices.find((tone) => tone !== h.controller.state.word.tone);
    fire(h.document, 'keydown', { key: String(wrong), target: h.document.body });
  };
  miss();
  h.click('#continue-game');
  h.audio();
  await flush();
  miss();
  assert.strictEqual(h.controller.state.status, 'lost');
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(h.controller.active, true);
  assert.ok(required(h.app, '.run-conclusion'));
  assert.strictEqual(h.app.querySelector('#continue-game'), null);
  assert.strictEqual(required(h.app, '#retry-run').disabled, true);
  h.time.advance(2800);
  assert.strictEqual(required(h.app, '#retry-run').disabled, false);
  assert.strictEqual(h.app.querySelectorAll('.scene-frame').length, 1);
  fire(h.document, 'keydown', { key: 'Enter', target: h.document.body });
  h.time.advance(60000);
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(h.controller.active, true);
  h.controller.dispose();
});

test.each(['click', 'Enter'])(
  'Skyrail checkpoints depart on the first %s without a Tower delay',
  async (action) => {
    const recordings = Array.from({ length: 120 }, (_, i) => ({
      ...words[i % words.length],
      id: 'checkpoint-' + i,
    }));
    const h = harness({}, recordings);
    h.controller.start({ challenge: 'tide', variant: 'spelling' });
    for (let span = 1; span <= 20; span++) {
      h.audio();
      await flush();
      const input = required(h.app, '#transcription-answer');
      input.value = h.controller.state.expectedParts().map(cantonese.withoutTones).join(' ');
      fire(input, 'input');
      if (span < 20) h.time.advance(900);
    }
    assert.strictEqual(h.controller.phase, 'landing');
    const depart = required(h.app, '#continue-game');
    assert.strictEqual(depart.disabled, false);
    const requests = h.requests.length;
    if (action === 'click') depart.click();
    else {
      // This Enter was meant for the answer, which had already been taken.
      fire(h.document.body, 'keydown', { key: 'Enter' });
      assert.strictEqual(h.controller.phase, 'landing');
      h.time.advance(700);
      fire(h.document.body, 'keydown', { key: 'Enter' });
    }
    assert.strictEqual(h.controller.phase, 'listening');
    assert.strictEqual(h.controller.state.opened, 20);
    assert.strictEqual(h.requests.length, requests + 1);
    assert.strictEqual(h.app.querySelector('#continue-game'), null);
  },
);

test('Skyrail landings and progress describe spans', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide', practice: true, format: 'rehearsal', start: 20 });
  h.audio();
  await flush();
  const input = required(h.app, '#transcription-answer');
  input.value = h.controller.state.expected();
  fire(input, 'input');
  assert.strictEqual(h.controller.phase, 'landing');
  assert.match(h.app.innerHTML, /20 bridges built/);
  assert.match(h.app.innerHTML, /There’s room for everyone/);
  assert.notMatch(h.app.innerHTML, /Continue the ascent/);
  h.controller.dispose();
});

test('Skyrail gives each crossing 900ms, keeps typing enabled, and leaves checkpoints deliberate', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide', practice: true, length: 10 });
  h.audio();
  await flush();
  const oldId = h.controller.state.word.id,
    input = required(h.app, '#transcription-answer');
  input.value = h.controller.state.expected();
  fire(input, 'input');
  assert.strictEqual(h.controller.phase, 'correct');
  assert.strictEqual(required(h.app, '#transcription-answer').disabled, false);
  h.time.advance(899);
  assert.strictEqual(h.controller.phase, 'correct');
  h.time.advance(1);
  assert.strictEqual(h.controller.phase, 'listening');
  assert.notStrictEqual(h.controller.state.word.id, oldId);
  assert.strictEqual(required(h.app, '#transcription-answer').value, '');
  h.audio();
  await flush();
  assert.strictEqual(h.controller.phase, 'answering');
  h.controller.dispose();
  h.controller.start({ challenge: 'tide', practice: true, format: 'rehearsal', start: 20 });
  h.audio();
  await flush();
  required(h.app, '#transcription-answer').value = h.controller.state.expected();
  fire(required(h.app, '#typed-form'), 'submit');
  assert.strictEqual(h.controller.phase, 'landing');
  assert.deepEqual(spokenAt(h.app), [
    ['The goat', 'Is this the last train home?'],
    ['The monkey', 'The last before New Year.'],
    ['The sprout', 'There’s room for everyone.'],
  ]);
  assert.match(required(h.app, '#typed-form #continue-game').textContent, /Continue/);
  h.time.advance(10000);
  assert.strictEqual(h.controller.phase, 'landing');
  h.click('#continue-game');
  assert.strictEqual(h.controller.phase, 'listening');
  h.controller.dispose();
});

test('Tower checkpoints let the guests talk, restore lives and wait for Continue', async () => {
  const h = harness();
  h.controller.start({
    challenge: 'tone',
    practice: true,
    format: 'rehearsal',
    start: 20,
    lives: 'standard',
  });
  h.audio();
  await flush();
  h.controller.state.lives = 1;
  fire(h.document, 'keydown', {
    key: String(h.controller.state.word.tone),
    target: h.document.body,
  });
  assert.strictEqual(h.controller.phase, 'landing');
  assert.strictEqual(h.controller.state.lives, h.controller.state.maxLives);
  const talk = required(h.app, '.scene-question .stop-talk');
  assert.deepEqual(spokenAt(h.app), [
    ['The goat', 'We saw your light from below.'],
    ['The monkey', 'It’s the only one left.'],
    ['The sprout', 'Then let’s light more.'],
  ]);
  assert.match(required(h.app, '.scene-review-action #continue-game').textContent, /Continue/);
  assert.strictEqual(required(h.app, '#continue-game').disabled, true);
  h.click('#continue-game');
  assert.strictEqual(h.controller.phase, 'landing');
  assert.strictEqual(h.app.querySelectorAll('#continue-game').length, 1);
  h.time.advance(10000);
  assert.strictEqual(h.controller.phase, 'landing');
  assert.strictEqual(required(h.app, '#continue-game').disabled, false);
  assert.strictEqual(h.app.querySelector('.stop-talk'), talk);
  h.click('#continue-game');
  assert.strictEqual(h.controller.state.choices.length, 3);
  assert.strictEqual(h.controller.state.opened, 20);
  h.controller.dispose();
});

test.each([false, true])(
  'the room advances after the door walk (practice: %s)',
  async (practice) => {
    const updates: Partial<import('../../src/types.ts').WorldState>[] = [],
      h = harness({
        animateWorld: (canvas) => ({
          canvas,
          update: (state) => updates.push({ ...state }),
          dispose() {},
        }),
      });
    h.controller.start({ challenge: 'tone', practice });
    h.audio();
    await flush();
    fire(h.document, 'keydown', {
      key: String(h.controller.state.word.tone),
      target: h.document.body,
    });
    const finalTick = updates.find((s) => s.phase === 'answering' && s.progress === 1);
    assert.ok(finalTick);
    assert.strictEqual(finalTick.floor, 0);
    assert.ok(updates.filter((s) => s.phase === 'correct').every((s) => s.floor === 0));
    h.time.advance(1699);
    assert.strictEqual(h.controller.phase, 'correct');
    h.time.advance(1);
    assert.strictEqual(h.controller.phase, 'listening');
    assert.strictEqual(present(updates.at(-1)).floor, 1);
    h.controller.dispose();
  },
);

test('a restored heart has one mounted status update and clears after automatic advance', async () => {
  const scenes: Partial<import('../../src/types.ts').WorldState>[] = [];
  const h = harness({
    heartRandom: () => 0,
    animateWorld: (canvas) => ({ canvas, update: (scene) => scenes.push(scene), dispose() {} }),
  });
  h.controller.start({ challenge: 'tone' });
  h.audio();
  await flush();
  const status = required(h.app, '#audio-status');
  const press = (tone: import('../../src/types.ts').Tone | undefined) =>
    fire(h.document, 'keydown', { key: String(tone), target: h.document.body });
  press(h.controller.state.choices.find((tone) => tone !== h.controller.state.word.tone));
  h.click('#continue-game');
  h.audio();
  await flush();
  const tone = h.controller.state.word.tone;
  const slot = h.controller.state.choices.indexOf(present(tone));
  press(tone);
  assert.equal(h.controller.state.lives, 4);
  assert.equal(status.textContent, 'Heart restored. 4 of 4 lives remaining.');
  assert.equal(present(scenes.at(-1)).heartDrop, true);
  assert.equal(present(scenes.at(-1)).answer, slot);
  const changes = new MutationObserver(() => {});
  changes.observe(status, { childList: true });
  h.controller.pause();
  h.time.advance(2500);
  assert.equal(present(scenes.at(-1)).paused, true);
  assert.equal(status.inert, false);
  assert.equal(h.controller.phase, 'correct');
  h.controller.resume();
  assert.equal(required(h.app, '#audio-status'), status);
  assert.equal(changes.takeRecords().length, 0);
  changes.disconnect();
  h.time.advance(1700);
  assert.equal(present(scenes.at(-1)).heartDrop, false);
  assert.equal(h.controller.phase, 'listening');
});

test('Skyrail finishes the reward after resume and waits for audio before the next deadline', async () => {
  const scenes: Partial<import('../../src/types.ts').WorldState>[] = [];
  let rolls = 0;
  const h = harness({
    heartRandom: () => {
      rolls++;
      return 0;
    },
    animateWorld: (canvas) => ({ canvas, update: (scene) => scenes.push(scene), dispose() {} }),
  });
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.time.advance(12000);
  h.click('#continue-game');
  h.audio();
  await flush();
  assert.equal(present(scenes.at(-1)).heartAhead, true);
  assert.equal(present(scenes.at(-1)).lives, 3);
  const input = required(h.app, '#transcription-answer');
  input.value = h.controller.state.expected();
  fire(input, 'input');
  const status = required(h.app, '#audio-status');
  assert.equal(status.textContent, 'Heart restored. 4 of 4 lives remaining.');
  assert.equal(present(scenes.at(-1)).heartAhead, false);
  assert.equal(present(scenes.at(-1)).heartDrop, true);

  h.time.advance(900);
  assert.equal(h.controller.phase, 'correct');
  const requests = h.requests.length;
  const changes = new MutationObserver(() => {});
  changes.observe(status, { childList: true });
  h.controller.pause();
  h.time.advance(3000);
  assert.equal(present(scenes.at(-1)).paused, true);
  assert.equal(h.requests.length, requests);
  h.controller.resume();
  assert.equal(required(h.app, '#audio-status'), status);
  assert.equal(changes.takeRecords().length, 0);
  changes.disconnect();
  assert.equal(rolls, 1);

  h.time.advance(1700);
  assert.equal(h.controller.phase, 'listening');
  assert.equal(present(scenes.at(-1)).heartDrop, false);
  assert.equal(h.requests.length, requests + 1);
  h.time.advance(16000);
  assert.equal(h.controller.phase, 'listening');
  assert.equal(h.controller.state.lives, 4);
  h.audio();
  await flush();
  h.time.advance(11999);
  assert.equal(h.controller.phase, 'answering');
  h.time.advance(1);
  assert.equal(h.controller.phase, 'review');
  assert.equal(h.controller.state.lives, 3);
});

test('a Tower ending waits for an explicit action, including after pause and resume', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone', practice: true, format: 'rehearsal', start: 100 });
  h.audio();
  await flush();
  fire(h.document, 'keydown', {
    key: String(h.controller.state.word.tone),
    target: h.document.body,
  });
  assert.strictEqual(h.controller.state.status, 'complete');
  assert.strictEqual(h.finished.length, 0);
  assert.ok(required(h.app, '.tower-run-end'));
  fire(h.document, 'keydown', { key: 'Enter', target: h.document.body });
  assert.strictEqual(h.finished.length, 0);
  h.controller.pause();
  h.time.advance(5000);
  h.controller.resume();
  h.time.advance(2800);
  assert.strictEqual(h.finished.length, 0);
  h.time.advance(60000);
  assert.strictEqual(h.finished.length, 0);
  fire(h.document, 'keydown', { key: 'Enter', target: h.document.body });
  assert.strictEqual(h.finished.length, 1);
});

test('a full Tower victory stays in one scene and records without a second ending page', async () => {
  const recordings = Array.from({ length: 120 }, (_, i) => ({
      ...words[i % 6],
      id: 'full-climb-' + i,
    })),
    h = harness({}, recordings);
  h.controller.start({ challenge: 'tone' });
  for (let floor = 1; floor <= 100; floor++) {
    h.audio();
    await flush();
    fire(h.document, 'keydown', {
      key: String(h.controller.state.word.tone),
      target: h.document.body,
    });
    if (floor < 100) {
      if (floor % 20 === 0) {
        h.time.advance(2400);
        h.click('#continue-game');
      } else h.time.advance(1700);
    }
  }
  assert.strictEqual(h.controller.state.status, 'won');
  assert.match(h.app.innerHTML, /The New Year has begun\./);
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(h.controller.active, true);
  assert.strictEqual(h.app.querySelector('#continue-game'), null);
  assert.ok(required(h.app, '.run-conclusion'));
  h.time.advance(60000);
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(required(h.app, '#retry-run').disabled, false);
  h.controller.dispose();
});

test('a Skyrail terminal timeout stays in-scene, records once, and never starts a new prompt', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide', difficulty: 'extreme' });
  h.audio();
  await flush();
  h.time.advance(15000);
  assert.strictEqual(h.controller.state.lives, 1);
  h.click('#continue-game');
  h.audio();
  await flush();
  h.time.advance(15000);
  assert.strictEqual(h.controller.state.status, 'lost');
  assert.strictEqual(h.finished.length, 1);
  assert.ok(required(h.app, '.run-conclusion'));
  assert.strictEqual(h.app.querySelector('#continue-game'), null);
  assert.strictEqual(required(h.app, '#practise-mistakes').matches(':disabled'), false);
  const requests = h.requests.length;
  h.time.advance(60000);
  assert.strictEqual(h.requests.length, requests);
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(h.controller.active, true);
  h.controller.dispose();
});

test('a Skyrail victory shows the final station and a single way home', async () => {
  const recordings = [
    ...Array.from({ length: 24 }, (_, i) => ({ ...words[i % 6], id: 'single-' + i })),
    ...Array.from({ length: 110 }, (_, i) => ({ ...words[6 + (i % 2)], id: 'word-' + i })),
  ];
  const h = harness({}, recordings);
  h.controller.start({ challenge: 'tide' });
  for (let span = 1; span <= 120; span++) {
    h.audio();
    await flush();
    const input = required(h.app, '#transcription-answer');
    input.value = h.controller.state.expected();
    fire(input, 'input');
    if (span % 20 === 0 && span < 120) h.click('#continue-game');
    else h.time.advance(900);
  }
  assert.strictEqual(h.controller.state.status, 'won');
  assert.strictEqual(h.finished.length, 1);
  assert.strictEqual(required(h.app, '#run-end-title').textContent, 'All twelve are here.');
  assert.ok(required(h.app, '#share-score'));
  assert.strictEqual(h.app.querySelector('#retry-run'), null);
  h.click('#ending-home');
  assert.strictEqual(h.homes.length, 1);
});

test('Tower progress exposes the full height while Skyrail retains its journey readout', async () => {
  for (const challenge of ['tone', 'tide'] as const) {
    const h = harness();
    h.controller.start({ challenge });
    h.audio();
    await flush();
    assert.match(h.app.innerHTML, challenge === 'tone' ? /0 floors climbed/ : /0 bridges built/);
    assert.notMatch(h.app.innerHTML, /of 1[02]0|\/ 1[02]0|aria-valuemax/);
    h.controller.dispose();
  }
});
