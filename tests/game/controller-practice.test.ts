import { test, assert } from 'vitest';
import { required } from '../../src/ui/dom.ts';
import { required as present } from '../helpers/required.ts';
import { harness, fire, flush } from './controller-fixture.ts';

test('Tower offers both practice actions after a failed run', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone', variant: 'hard' });
  for (let miss = 1; miss <= 3; miss++) {
    h.audio();
    await flush();
    fire(h.document, 'keydown', {
      key: String(h.controller.state.choices.find((t) => t !== h.controller.state.word.tone)),
      target: h.document.body,
    });
    if (miss < 3) {
      assert.strictEqual(h.app.querySelector('#practise-mistakes'), null);
      assert.strictEqual(h.app.querySelector('#ending-practice'), null);
      assert.strictEqual(h.controller.state.status, 'playing');
      h.click('#continue-game');
    }
  }
  assert.strictEqual(h.controller.state.status, 'lost');
  for (const id of ['#ending-practice', '#practise-mistakes'])
    assert.strictEqual(required(h.app, id).matches(':disabled'), true);
  h.time.advance(2800);
  for (const id of ['#ending-practice', '#practise-mistakes'])
    assert.strictEqual(required(h.app, id).matches(':disabled'), false);
  h.controller.dispose();
});

test('practice moves through the regular scenes without a timer or lives', async () => {
  for (const challenge of ['tone', 'tide'] as const) {
    const snapshots: Partial<import('../../src/types.ts').WorldState>[] = [];
    const h = harness({
      animateWorld: (canvas) => ({
        canvas,
        update: (state) => snapshots.push(state),
        dispose() {},
      }),
    });
    h.controller.start({
      challenge,
      practice: true,
      length: 20,
      content: 'single',
      timer: 'off',
      lives: 'unlimited',
    });
    h.audio();
    await flush();
    assert.match(h.app.innerHTML, challenge === 'tone' ? /Practice tones/ : /Practice spelling/);
    assert.ok(required(h.app, '#finish-practice'));
    for (let i = 0; i < 20; i++) {
      assert.strictEqual(present(snapshots.at(-1)).scene, challenge === 'tone' ? 'tone' : 'rail');
      assert.strictEqual(present(snapshots.at(-1)).progress, i);
      assert.strictEqual(present(snapshots.at(-1)).floor, i);
      assert.strictEqual(present(snapshots.at(-1)).timed, false);
      assert.strictEqual(present(snapshots.at(-1)).lives, null);
      if (challenge === 'tone')
        fire(h.document, 'keydown', {
          key: String(h.controller.state.word.tone),
          target: h.app,
        });
      else {
        const input = required(h.app, '#transcription-answer');
        input.value = h.controller.state.expected();
        fire(input, 'input');
      }
      assert.strictEqual(present(snapshots.at(-1)).phase, 'correct');
      assert.strictEqual(present(snapshots.at(-1)).progress, i + 1);
      if (i < 19) {
        h.time.advance(challenge === 'tone' ? 1700 : 900);
        h.audio();
        await flush();
      }
    }
    assert.strictEqual(h.controller.state.status, 'complete');
    h.controller.dispose();
  }
});

test('focused Skyrail practice auto-checks only the selected word parts', async () => {
  for (const spellingFocus of ['initials', 'finals'] as const) {
    const h = harness();
    h.controller.start({
      challenge: 'tide',
      practice: true,
      spellingFocus,
      variant: 'full',
      content: 'multi',
      target: 'whole',
      length: 20,
    });
    h.audio();
    await flush();
    const input = required(h.app, '#transcription-answer');
    input.value = h.controller.state.expected();
    fire(input, 'input');
    assert.strictEqual(h.controller.state.cleared, 1);
    assert.strictEqual(h.controller.phase, 'correct');
    h.controller.dispose();
  }
});

test('a wrong final practice question completes the set and can open results', async () => {
  for (const challenge of ['tone', 'tide'] as const) {
    const h = harness();
    h.controller.start({ challenge, practice: true, length: 10 });
    h.audio();
    await flush();
    for (let i = 0; i < 9; i++) {
      if (challenge === 'tone')
        fire(h.document, 'keydown', {
          key: String(h.controller.state.word.tone),
          target: h.app,
        });
      else {
        const input = required(h.app, '#transcription-answer');
        input.value = h.controller.state.expected();
        fire(input, 'input');
      }
      h.time.advance(900);
      h.audio();
      await flush();
    }
    if (challenge === 'tone')
      fire(h.document, 'keydown', {
        key: String(h.controller.state.choices.find((t) => t !== h.controller.state.word.tone)),
        target: h.app,
      });
    else {
      required(h.app, '#transcription-answer').value = 'incorrect';
      fire(required(h.app, '#typed-form'), 'submit');
    }
    assert.strictEqual(h.controller.state.status, 'complete');
    assert.strictEqual(h.controller.state.attempts, 10);
    assert.strictEqual(h.controller.state.cleared, 9);
    assert.strictEqual(h.controller.phase, 'review');
    assert.match(h.app.innerHTML, /10 \/ 10/);
    if (challenge === 'tone') h.time.advance(2400);
    h.click('#continue-game');
    assert.strictEqual(h.finished.length, 1);
    h.controller.dispose();
  }
});
