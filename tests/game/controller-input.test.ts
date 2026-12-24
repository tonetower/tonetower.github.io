import { test, assert } from 'vitest';
import { required } from '../../src/ui/dom.ts';
import { required as present } from '../helpers/required.ts';
import { arrowChoiceIndex } from '../../src/game/game-controller.ts';
import { guardTyping } from '../../src/ui/typing-guard.ts';
import { harness, fire, flush, words } from './controller-fixture.ts';

test.each(['click', 'keyboard'])(
  'Tone doors accept %s while the first clip is playing',
  async (method) => {
    const h = harness();
    h.controller.start({ challenge: 'tone', practice: true, timer: 'custom', seconds: 1 });
    const run = h.controller.state;
    const correct = method === 'click';
    const tone = correct ? run.word.tone : run.choices.find((choice) => choice !== run.word.tone);
    const door = required(h.app, `[data-tone="${tone}"]`);
    assert.strictEqual(h.controller.phase, 'listening');
    assert.ok(door instanceof HTMLButtonElement);
    assert.strictEqual(door.disabled, false);
    if (correct) door.click();
    else fire(h.document, 'keydown', { key: String(tone), target: h.document.body });
    const phase = correct ? 'correct' : 'review';
    assert.strictEqual(h.controller.phase, phase);
    assert.strictEqual(run.attempts, 1);
    h.requests[0].resolve();
    await flush();
    h.time.advance(1200);
    assert.strictEqual(run.attempts, 1);
    assert.strictEqual(h.controller.phase, phase);
    assert.ok(
      [...h.app.querySelectorAll<HTMLButtonElement>('[data-tone]')].every(
        (button) => button.disabled,
      ),
    );
  },
);

test('typing permits spaces, auto-checks only correct input and locks a cleared answer', async () => {
  const h = harness();
  h.controller.start({
    challenge: 'tide',
    variant: 'full',
    practice: true,
    content: 'multi',
    target: 'whole',
    length: 10,
    timer: 'custom',
    seconds: 30,
  });
  h.audio();
  await flush();
  let input = required(h.app, '#transcription-answer');
  input.value = 'wrong';
  fire(input, 'input');
  assert.strictEqual(h.controller.state.guesses, 0);
  assert.strictEqual(h.controller.state.mistakes, 0);
  const requests = h.requests.length,
    key = fire(h.document, 'keydown', { key: ' ', target: input });
  assert.strictEqual(key.defaultPrevented, true);
  assert.strictEqual(h.requests.length, requests + 1);
  h.audio();
  await flush();
  input.value = h.controller.state.expected();
  fire(input, 'input');
  assert.strictEqual(h.controller.state.cleared, 1);
  assert.strictEqual(h.controller.phase, 'correct');
  fire(input, 'input');
  h.time.advance(899);
  assert.strictEqual(h.controller.state.cleared, 1);
  h.time.advance(1);
  assert.strictEqual(h.controller.phase, 'listening');
  assert.strictEqual(required(h.app, '#transcription-answer').value, '');
  h.controller.dispose();
});

test('tone keyboard choices score once and a paused run cannot accept answers', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone', variant: 'extreme' });
  h.audio();
  await flush();
  const right = h.controller.state.word.tone;
  fire(h.document, 'keydown', { key: String(right), repeat: true, target: h.document.body });
  assert.strictEqual(h.controller.state.cleared, 0);
  h.controller.pause();
  fire(h.document, 'keydown', { key: String(right), target: h.document.body });
  assert.strictEqual(h.controller.state.cleared, 0);
  h.controller.resume();
  fire(h.document, 'keydown', { key: String(right), target: h.document.body });
  fire(h.document, 'keydown', { key: String(right), target: h.document.body });
  assert.strictEqual(h.controller.state.cleared, 1);
  assert.strictEqual(h.controller.state.attempts, 1);
  h.controller.dispose();
});

test('Tower removes in-game references and Space replays without scoring or choosing a door', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone' });
  h.audio();
  await flush();
  assert.strictEqual(h.app.querySelector('#show-reference'), null);
  assert.strictEqual(h.app.querySelector('[data-reference-tone]'), null);
  const requests = h.requests.length;
  assert.strictEqual(h.app.querySelector('#pause-run'), null);
  const escapeKey = fire(h.document, 'keydown', { key: 'Escape' });
  assert.strictEqual(escapeKey.defaultPrevented, false);
  assert.strictEqual(h.app.querySelector('.pause-overlay'), null);
  assert.strictEqual(h.requests.length, requests);
  const event = fire(h.document, 'keydown', { key: ' ' });
  assert.strictEqual(event.defaultPrevented, true);
  assert.strictEqual(h.requests.length, requests + 1);
  assert.strictEqual(h.controller.state.attempts, 0);
  h.audio();
  await flush();
  const wrong = h.controller.state.choices.find((t) => t !== h.controller.state.word.tone);
  fire(h.document, 'keydown', { key: String(wrong), target: h.document.body });
  assert.strictEqual(h.app.querySelector('.reference-grid'), null);
  assert.strictEqual(required(h.app, '.is-answer .tone-name').textContent.trim(), '✓ Correct');
  h.controller.dispose();
});

test('three and four door arrows select the matching spatial door', async () => {
  for (const [count, start, keys] of [
    [3, 21, ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']],
    [4, 41, ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown']],
  ] as const) {
    for (const key of keys) {
      const h = harness();
      h.controller.start({ challenge: 'tone', practice: true, format: 'rehearsal', start });
      h.audio();
      await flush();
      assert.strictEqual(h.controller.state.choices.length, count);
      const expected = h.controller.state.choices[present(arrowChoiceIndex(count, key))];
      const event = fire(h.document, 'keydown', { key, target: h.document.body });
      assert.strictEqual(event.defaultPrevented, true);
      assert.strictEqual(h.controller.state.lastAnswer, expected);
      h.controller.dispose();
    }
  }
  assert.strictEqual(arrowChoiceIndex(6, 'ArrowLeft'), null);
});
test('review keeps one question in the same scene and retains typing controls', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  const structure = () => ({
    questions: h.app.querySelectorAll('.scene-question').length,
    prompts: h.app.querySelectorAll('.word-prompt').length,
    forms: h.app.querySelectorAll('#typed-form').length,
    frames: h.app.querySelectorAll('.scene-frame').length,
  });
  const before = structure();
  assert.deepEqual(before, { questions: 1, prompts: 1, forms: 1, frames: 1 });
  const input = required(h.app, '#transcription-answer');
  const canvas = required(h.app, '.world-canvas');
  input.value = 'unfinished';
  h.time.advance(15000);
  assert.deepEqual(structure(), before);
  assert.strictEqual(required(h.app, '#transcription-answer'), input);
  assert.strictEqual(required(h.app, '.world-canvas'), canvas);
  assert.strictEqual(input.value, 'unfinished');
  assert.strictEqual(required(h.app, '#transcription-answer').disabled, true);
  assert.ok(required(h.app, '.scene-status'));
  assert.ok(required(h.app, '.game-progress-label'));
  h.controller.dispose();
});

test('retry feedback clears on editing and timeout stays full until next prompt', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  const input = required(h.app, '#transcription-answer');
  input.value = 'zzz';
  fire(input, 'input');
  fire(required(h.app, '#typed-form'), 'submit');
  assert.strictEqual(h.app.dataset.outcome, 'retry');
  assert.strictEqual(required(h.app, '.game-layout').dataset.outcome, 'retry');
  assert.strictEqual(h.document.activeElement, input);
  assert.match(required(h.app, '#input-status').textContent, /No life lost/);
  const lives = h.controller.state.lives;
  input.value = 'zz';
  fire(input, 'input');
  assert.strictEqual(h.app.dataset.outcome, 'answering');
  assert.strictEqual(required(h.app, '.game-layout').dataset.outcome, 'answering');
  assert.notMatch(required(h.app, '#input-status').textContent, /Not quite/);
  h.time.advance(25000);
  assert.strictEqual(h.app.dataset.outcome, 'timeout');
  assert.strictEqual(required(h.app, '.game-layout').dataset.outcome, 'timeout');
  assert.strictEqual(h.controller.state.lives, present(lives) - 1);
  assert.strictEqual(
    required(h.app, '.world-scene').style.getPropertyValue('--rail-progress'),
    '100%',
  );
  assert.notMatch(h.app.innerHTML, /Not quite—try again/);
  assert.match(required(h.app, '#rail-message').textContent, /Time’s up. The answer is/);
  h.click('#continue-game');
  assert.strictEqual(h.app.dataset.outcome, 'listening');
  assert.strictEqual(required(h.app, '.game-layout').dataset.outcome, 'listening');
  assert.strictEqual(
    required(h.app, '.world-scene').style.getPropertyValue('--rail-progress'),
    '0%',
  );
  h.controller.dispose();
});
test('typing on when the time runs out neither leaves the page nor skips the review', async () => {
  const h = harness();
  guardTyping(h.document);
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  const press = (key: string, target: Element) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const input = required(h.app, '#transcription-answer');
  assert.strictEqual(press('Backspace', input), false);
  h.time.advance(h.controller.state.timeLimit() + 100);
  assert.strictEqual(h.app.dataset.outcome, 'timeout');
  assert.notStrictEqual(h.document.activeElement, input);
  assert.strictEqual(press('Backspace', h.document.activeElement ?? h.document.body), true);
  press('Enter', h.document.body);
  assert.strictEqual(h.app.dataset.outcome, 'timeout');
  h.time.advance(800);
  press('Enter', h.document.body);
  assert.strictEqual(h.app.dataset.outcome, 'listening');
  h.controller.dispose();
});
test('wrong door marks the correct answer without a success door', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone' });
  h.audio();
  await flush();
  const right = h.controller.state.word.tone,
    wrong = h.controller.state.choices.find((t) => t !== right);
  fire(h.document, 'keydown', { key: String(wrong), target: h.document.body });
  assert.strictEqual(h.app.dataset.outcome, 'wrong');
  assert.ok(required(h.app, '.is-wrong'));
  assert.ok(required(h.app, '.is-answer'));
  assert.strictEqual(h.app.querySelector('.is-correct'), null);
  assert.match(required(h.app, '#tower-message').textContent, /The correct tone is/);
  assert.match(
    required(h.app, '.scene-review-action .recording-report').getAttribute('href') ?? '',
    /issues\/new/,
  );
  h.click('#continue-game');
  assert.strictEqual(h.app.querySelector('.is-wrong'), null);
  h.audio();
  await flush();
  fire(h.document, 'keydown', {
    key: String(h.controller.state.word.tone),
    target: h.document.body,
  });
  assert.strictEqual(h.app.dataset.outcome, 'success');
  assert.ok(required(h.app, '.is-correct'));
  h.controller.dispose();
});
test('Skyrail has no reveal or bottom sound guide, and retry stays available', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  assert.strictEqual(h.app.querySelector('#reveal-answer'), null);
  assert.strictEqual(h.app.querySelector('#game-learn'), null);
  const input = required(h.app, '#transcription-answer');
  input.value = 'zzz';
  fire(required(h.app, '#typed-form'), 'submit');
  assert.strictEqual(input.disabled, false);
  assert.strictEqual(h.controller.phase, 'answering');
  assert.strictEqual(h.controller.state.lives, 4);
  h.controller.dispose();
});

test('R replays from the spelling field without changing input or the remaining time', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.time.advance(4000);
  const input = required(h.app, '#transcription-answer');
  input.value = 'fu';
  fire(input, 'input');
  const attempts = h.controller.state.attempts,
    requests = h.requests.length;
  const event = fire(h.document, 'keydown', { key: 'r', target: input });
  assert.strictEqual(event.defaultPrevented, true);
  assert.strictEqual(h.requests.length, requests + 1);
  assert.strictEqual(input.value, 'fu');
  assert.strictEqual(required(h.app, '#countdown').textContent, '8s');
  assert.strictEqual(h.controller.state.attempts, attempts);
  fire(h.document, 'keydown', { key: 'r', target: input, isComposing: true });
  fire(h.document, 'keydown', { key: 'r', target: input, ctrlKey: true });
  assert.strictEqual(h.requests.length, requests + 1);
  h.controller.dispose();
});

test('Skyrail auto-accepts an approved variant and reveals the recorded syllables', async () => {
  const h = harness({}, [
    {
      ...words[6],
      text: '按照',
      transcription: 'on3 ziu3',
      syllables: [
        { text: '按', transcription: 'ngon3', tone: 3 },
        { text: '照', transcription: 'ziu3', tone: 3 },
      ],
      alternateJyutping: [['on3', 'ziu3']],
    },
  ]);
  h.controller.start({
    challenge: 'tide',
    variant: 'full',
    practice: true,
    content: 'multi',
    target: 'whole',
    length: 10,
  });
  h.audio();
  await flush();
  const input = required(h.app, '#transcription-answer');
  input.value = 'on3ziu2';
  fire(input, 'input');
  assert.equal(h.controller.phase, 'answering');
  input.value = 'on3ziu3';
  fire(input, 'input');
  assert.equal(h.controller.phase, 'correct');
  assert.equal(required(h.app, '.prompt-romanization').textContent.trim(), 'ngon3');
});

test('the seconds of a question come from the clock, which starts when the recording ends', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  const run = h.controller.state;
  const type = (value: string) => {
    const input = required(h.app, '#transcription-answer');
    input.value = value;
    fire(input, 'input');
  };
  h.audio();
  await flush();
  h.time.advance(3000);
  type(run.expected());
  assert.deepStrictEqual(h.scored, [3]);

  // The next word is typed while it still plays, so it takes no time at all.
  h.time.advance(900);
  type(run.expected());
  assert.strictEqual(h.scored.length, 1);
  h.audio();
  await flush();
  assert.deepStrictEqual(h.scored, [3, 0]);

  h.time.advance(900);
  h.audio();
  await flush();
  const limit = run.timeLimit() / 1000;
  h.time.advance(1000 * limit + 100);
  assert.deepStrictEqual(h.scored, [3, 0, limit]);
});
