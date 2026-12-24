import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';
import { test, assert } from 'vitest';
import { required } from '../../src/ui/dom.ts';
import { harness, fire, flush, words } from './controller-fixture.ts';

const greeting = [
  {
    id: 'greeting',
    text: '你好',
    transcription: 'ni3 hao3',
    audio: 'greeting.mp3',
    syllables: [
      { text: '你', transcription: 'ni3', dictionaryTone: 3, tone: 2 },
      { text: '好', transcription: 'hao3', dictionaryTone: 3, tone: 3 },
    ],
  },
];
test('Mandarin Tower grades heard tones and reveals dictionary spelling without generic hints', async () => {
  const h = harness({}, greeting, mandarin);
  h.controller.start({
    challenge: 'tone',
    practice: true,
    content: 'multi',
    focusIds: ['greeting'],
    tones: [2, 4],
  });
  h.audio();
  await flush();
  assert.notMatch(h.app.innerHTML, /nǐ|hǎo|Dictionary spelling/);
  assert.strictEqual(h.app.querySelector('.recording-report'), null);
  fire(h.document, 'keydown', { key: '2', target: h.document.body });
  assert.strictEqual(h.controller.state.cleared, 1);
  assert.strictEqual(h.app.querySelector('.tone-explanation'), null);
  assert.deepEqual(
    [...h.app.querySelectorAll('.prompt-romanization')].map((node) => node.textContent.trim()),
    ['nǐ', 'hǎo'],
  );
  assert.strictEqual(h.app.querySelector('.recording-report'), null);
  h.controller.dispose();
});
test('Mandarin replays with Space while preserving Pinyin r and composition', async () => {
  const h = harness({}, greeting, mandarin);
  h.controller.start({
    challenge: 'tide',
    practice: true,
    variant: 'full',
    content: 'multi',
    target: 'whole',
  });
  h.audio();
  await flush();
  const input = required(h.app, '#transcription-answer'),
    requests = h.requests.length;
  input.value = 'r';
  for (const init of [
    { key: 'r' },
    { key: ' ', isComposing: true },
    { key: 'r', altKey: true },
    { key: ' ', ctrlKey: true },
  ])
    assert.strictEqual(
      fire(h.document, 'keydown', { ...init, target: input }).defaultPrevented,
      false,
    );
  assert.strictEqual(h.requests.length, requests);
  for (const init of [{ key: ' ' }]) {
    assert.strictEqual(
      fire(h.document, 'keydown', { ...init, target: input }).defaultPrevented,
      true,
    );
    assert.strictEqual(input.value, 'r');
    h.audio();
    await flush();
  }
  assert.strictEqual(h.requests.length, requests + 1);
  assert.strictEqual(h.controller.state.attempts, 0);
  fire(input, 'compositionstart');
  input.value = 'nǐ hǎo';
  fire(input, 'input');
  assert.strictEqual(h.controller.state.cleared, 0);
  fire(required(h.app, '#typed-form'), 'submit');
  assert.strictEqual(h.controller.state.cleared, 0);
  fire(input, 'compositionend');
  assert.strictEqual(h.controller.state.cleared, 1);
  h.controller.dispose();
});
test('changing the Mandarin script during a run preserves input, timing, and scoring', async () => {
  const recordings = [
    {
      id: 'mother',
      forms: { default: '妈妈', simplified: '妈妈', traditional: '媽媽' },
      text: '妈妈',
      transcription: 'ma1 ma5',
      audio: 'mother.mp3',
      syllables: [
        {
          forms: { simplified: '妈', traditional: '媽' },
          text: '妈',
          transcription: 'ma1',
          tone: 1,
        },
        {
          forms: { simplified: '妈', traditional: '媽' },
          text: '妈',
          transcription: 'ma5',
          tone: 5,
        },
      ],
    },
  ];
  const h = harness({}, recordings, mandarin);
  h.controller.start({
    challenge: 'tide',
    practice: true,
    variant: 'full',
    content: 'multi',
    target: 'whole',
    timer: 'custom',
    seconds: 20,
  });
  h.audio();
  await flush();
  required(h.app, '#transcription-answer').value = 'ma1';
  h.time.advance(5000);
  h.controller.setScript('traditional');
  assert.strictEqual(required(h.app, '#transcription-answer').value, 'ma1');
  h.time.advance(14999);
  assert.strictEqual(h.controller.phase, 'answering');
  assert.match(h.app.innerHTML, /媽/);
  assert.strictEqual(required(h.app, '.prompt-character').lang, 'cmn-Hant');
  assert.strictEqual(h.controller.state.cleared, 0);
  assert.strictEqual(h.controller.state.expected(), 'ma1 ma5');
  h.time.advance(1);
  assert.strictEqual(h.controller.phase, 'review');
  h.controller.dispose();
});

for (const profile of [cantonese, mandarin]) {
  for (const variant of ['spelling', 'full']) {
    test(profile.label + ' Skyrail only shows tone controls with tones enabled', async () => {
      const h = harness({}, profile === mandarin ? greeting : words, profile);
      h.controller.start({
        challenge: 'tide',
        practice: true,
        variant,
        content: 'multi',
        target: 'whole',
      });
      h.audio();
      await flush();
      assert.strictEqual(
        h.app.querySelector('#typed-help, .typing-hint, .keyboard, [data-insert="ü"]'),
        null,
      );
      assert.equal(required(h.app, '.target-label').textContent, 'Listen here');
      assert.strictEqual(required(h.app, '#input-status').textContent.trim(), '');
      assert.strictEqual(required(h.app, '#rail-message').textContent, '');
      assert.strictEqual(
        h.app.querySelectorAll('[data-insert]').length,
        profile === mandarin && variant === 'full' ? 5 : 0,
      );
      const input = required(h.app, '#transcription-answer');
      input.value =
        variant === 'full'
          ? h.controller.state.expected()
          : profile.withoutTones(h.controller.state.expected());
      fire(input, 'input');
      assert.strictEqual(h.controller.state.cleared, 1);
      assert.strictEqual(h.app.querySelector('.tone-explanation'), null);
      const spelling = h.controller.state.word.syllables.map((s) =>
        profile.format(s.transcription),
      );
      assert.deepEqual(
        [...h.app.querySelectorAll('.prompt-romanization')].map((node) => node.textContent.trim()),
        spelling,
      );
    });
  }
}

test('Mandarin accepts v for ü without an insertion button', async () => {
  const recordings = [
    {
      id: 'green',
      text: '绿',
      transcription: 'lü4',
      audio: 'green.mp3',
      syllables: [{ text: '绿', transcription: 'lü4', tone: 4 }],
    },
  ];
  for (const variant of ['spelling', 'full']) {
    const h = harness({}, recordings, mandarin);
    h.controller.start({ challenge: 'tide', practice: true, variant });
    h.audio();
    await flush();
    const input = required(h.app, '#transcription-answer');
    input.value = variant === 'full' ? 'lv4' : 'lv';
    fire(input, 'input');
    assert.strictEqual(h.controller.state.cleared, 1);
    h.controller.dispose();
  }
});

const vietnameseWords = (
  [
    ['được phép', ['nặng', 'sắc'], 'to be allowed'],
    ['ma quỷ', ['ngang', 'hỏi'], 'ghosts and demons'],
    ['mù mờ', ['huyền', 'huyền'], undefined],
    ['cứu sinh', ['sắc', 'ngang'], 'lifesaving (áo cứu sinh)'],
  ] as const
).map(([text, tones, gloss]) => ({
  id: 'vi-' + text,
  text,
  transcription: text,
  audio: text + '.mp3',
  gloss,
  syllables: text
    .split(' ')
    .map((part, i) => ({ text: part, transcription: part, tone: tones[i] })),
}));
test('Vietnamese conceals every tone, uses named keyboard choices, and reveals once', async () => {
  const h = harness({}, vietnameseWords, vietnamese);
  h.controller.start({
    challenge: 'tone',
    practice: true,
    focusIds: ['vi-được phép'],
    tones: ['hỏi', 'nặng'],
  });
  h.audio();
  await flush();
  assert.equal(h.controller.state.word.tone, 'nặng');
  assert.equal(
    [...h.app.querySelectorAll('.prompt-character')].map((node) => node.textContent).join(' '),
    'đươc phep',
  );
  assert.equal(h.app.querySelectorAll('.tone-cover').length, 2);
  assert.equal(h.app.querySelectorAll('.tone-mark').length, 2);
  assert.equal(required(h.app, '.prompt-gloss').textContent, 'to be allowed');
  assert.equal(required(h.app, '.is-reserved').getAttribute('aria-hidden'), 'true');
  fire(document, 'keydown', { key: '6', target: document.body });
  assert.equal(h.controller.phase, 'answering');
  fire(document, 'keydown', { key: '3', target: document.body });
  assert.equal(h.controller.phase, 'review');
  assert.match(
    required(h.app, '#tower-message').textContent,
    /dấu hỏi\. The correct tone is dấu nặng/i,
  );
  assert.equal(
    [...h.app.querySelectorAll('.prompt-character')].map((node) => node.textContent).join(' '),
    'được phép',
  );
  assert.equal(required(h.app, '.is-target .prompt-romanization').textContent.trim(), 'dấu nặng');
  assert.equal(h.app.querySelectorAll('.tone-cover.is-leaving').length, 2);
  h.controller.pause();
  h.controller.resume();
  assert.equal(h.app.querySelectorAll('.tone-cover').length, 0);
});
test('Vietnamese unmarked tones retain the same cover and key six selects the blank mark', async () => {
  const h = harness({}, vietnameseWords, vietnamese);
  h.controller.start({
    challenge: 'tone',
    practice: true,
    focusIds: ['vi-ma quỷ'],
    tones: ['sắc', 'ngang'],
  });
  h.audio();
  await flush();
  assert.equal(h.app.querySelectorAll('.tone-cover').length, 2);
  assert.ok(required(h.app, '.tone-mark.is-blank'));
  fire(document, 'keydown', { key: '6', target: document.body });
  assert.equal(h.app.dataset.outcome, 'success');
  assert.equal(required(h.app, '.is-target .prompt-romanization').textContent.trim(), 'không dấu');
});
test('Vietnamese words without meanings keep stable empty feedback and reveal on timeout', async () => {
  const h = harness({}, vietnameseWords, vietnamese);
  h.controller.start({
    challenge: 'tone',
    practice: true,
    focusIds: ['vi-mù mờ'],
    tones: ['sắc', 'huyền'],
    timer: 'custom',
    seconds: 5,
  });
  h.audio();
  await flush();
  assert.equal(required(h.app, '.prompt-gloss').textContent.trim(), '');
  h.time.advance(5000);
  assert.equal(h.controller.phase, 'review');
  assert.equal(
    [...h.app.querySelectorAll('.prompt-character')].map((node) => node.textContent).join(' '),
    'mù mờ',
  );
  assert.notMatch(h.app.innerHTML, /undefined/);
});

test('quoted Vietnamese in a meaning is concealed until the answer is revealed', async () => {
  const h = harness({}, vietnameseWords, vietnamese);
  h.controller.start({
    challenge: 'tone',
    practice: true,
    focusIds: ['vi-cứu sinh'],
    tones: ['sắc', 'ngang'],
  });
  h.audio();
  await flush();
  assert.equal(required(h.app, '.prompt-gloss').textContent.trim(), 'lifesaving (ao cưu sinh)');
  assert.notMatch(h.app.innerHTML, /á|ứ/);
  h.click('[data-tone="' + h.controller.state.word.tone + '"]');
  assert.equal(h.app.dataset.outcome, 'success');
  assert.equal(required(h.app, '.prompt-gloss').textContent.trim(), 'lifesaving (áo cứu sinh)');
});

test('Vietnamese Skyrail hides the written answer until the span is built', async () => {
  const h = harness({}, vietnameseWords.slice(3), vietnamese);
  h.controller.start({ challenge: 'tide', practice: true, variant: 'full', target: 'whole' });
  h.audio();
  await flush();
  assert.equal(h.app.querySelectorAll('.prompt-gap').length, 2);
  assert.equal(required(h.app, '.prompt-gloss').textContent.trim(), 'lifesaving (áo …)');
  assert.notMatch(h.app.innerHTML, /cứu|sinh/);
  const input = required(h.app, '#transcription-answer'),
    requests = h.requests.length;
  // Space belongs to the answer, and the up arrow replays.
  const space = fire(input, 'keydown', { key: ' ' });
  assert.equal(space.defaultPrevented, false);
  assert.equal(h.requests.length, requests);
  fire(input, 'keydown', { key: 'ArrowUp' });
  assert.equal(h.requests.length, requests + 1);
  input.value = 'cuwus xinh';
  fire(input, 'input');
  assert.equal(h.controller.state.cleared, 1);
  assert.equal(h.app.querySelectorAll('.prompt-gap').length, 0);
  assert.equal(
    [...h.app.querySelectorAll('.prompt-character')].map((node) => node.textContent).join(' '),
    'cứu sinh',
  );
  assert.equal(required(h.app, '.prompt-gloss').textContent.trim(), 'lifesaving (áo cứu sinh)');
  h.controller.dispose();
});

test('Vietnamese Skyrail shows the other syllable on its first stretch', async () => {
  const h = harness({}, vietnameseWords.slice(3), vietnamese);
  h.controller.start({ challenge: 'tide', variant: 'spelling', difficulty: 'normal' });
  h.audio();
  await flush();
  assert.equal(h.app.querySelectorAll('.prompt-gap').length, 1);
  assert.ok(required(h.app, '.is-target .prompt-gap'));
  assert.equal(
    required(h.app, 'label[for="transcription-answer"]').textContent,
    'Vietnamese for the highlighted syllable',
  );
  // Letters are offered without tones; the tone buttons are not.
  assert.deepEqual(
    [...h.app.querySelectorAll('.typing-tools button')].map((node) => node.textContent),
    [...'đăâêôơư'],
  );
  h.controller.dispose();
});
test('Mandarin Skyrail accepts dictionary and spoken tones and notes the difference', async () => {
  const start = async (extra = {}) => {
    const h = harness({}, greeting, mandarin);
    h.controller.start({
      challenge: 'tide',
      practice: true,
      variant: 'full',
      content: 'multi',
      target: 'whole',
      ...extra,
    });
    h.audio();
    await flush();
    return h;
  };
  for (const answer of ['ni3 hao3', 'ni2 hao3', 'níhǎo', 'nǐ hǎo']) {
    const h = await start();
    assert.equal(required(h.app, '.target-label').textContent, 'Listen here');
    const input = required(h.app, '#transcription-answer');
    input.value = answer;
    fire(input, 'input');
    assert.strictEqual(h.controller.state.cleared, 1, answer);
    assert.equal(required(h.app, '.target-label').textContent, 'Said ní hǎo');
    assert.deepEqual(
      [...h.app.querySelectorAll('.prompt-romanization')].map((node) => node.textContent.trim()),
      ['nǐ', 'hǎo'],
    );
    h.controller.dispose();
  }
  const h = await start();
  for (const answer of ['ni4 hao3', 'ni3 hao2', 'ni2 hao2', 'ni hao'])
    assert.strictEqual(h.controller.state.evaluateSpelling(answer), false, answer);
  h.controller.dispose();
  const initials = await start({ spellingFocus: 'initials' });
  for (const [answer, right] of [
    ['n2 h3', true],
    ['n3 h3', true],
    ['n4 h3', false],
  ] as const)
    assert.strictEqual(initials.controller.state.evaluateSpelling(answer), right, answer);
  initials.controller.dispose();
});
