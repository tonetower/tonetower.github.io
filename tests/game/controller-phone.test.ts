import { test } from 'vitest';
import { assert } from 'vitest';
import { flush, harness } from './controller-fixture.ts';
import { required } from '../../src/ui/dom.ts';

test('holding a phone sideways pauses the run, and turning it back goes on', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.controller.turnPhone(true);
  assert.equal(required(h.app, '#pause-title').textContent, 'Turn your phone upright');
  assert.match(required(h.app, '#resume-game').textContent, /Play sideways/);
  h.controller.turnPhone(false);
  assert.equal(h.app.querySelector('.pause-overlay'), null);

  // Whoever wants to can play on sideways, and is not asked again until the next turn.
  h.controller.turnPhone(true);
  h.click('#resume-game');
  assert.equal(h.app.querySelector('.pause-overlay'), null);
  h.controller.turnPhone(false);
  assert.equal(h.app.querySelector('.pause-overlay'), null);
});

test('turning the phone back does not end a pause that the player asked for', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tide' });
  h.audio();
  await flush();
  h.controller.pause();
  h.controller.turnPhone(true);
  assert.equal(required(h.app, '#pause-title').textContent, 'Turn your phone upright');
  h.controller.turnPhone(false);
  assert.equal(required(h.app, '#pause-title').textContent, 'Run paused.');
});

test('a question about leaving stays open while the phone is turned', async () => {
  const h = harness();
  h.controller.start({ challenge: 'tone' });
  h.controller.turnPhone(true);
  h.controller.confirmExit({ title: 'Go to Home?', message: '', action: 'Leave', confirm() {} });
  assert.equal(required(h.app, '#pause-title').textContent, 'Go to Home?');
  h.controller.turnPhone(false);
  assert.equal(required(h.app, '#pause-title').textContent, 'Go to Home?');
});
