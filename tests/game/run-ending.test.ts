import { test, assert } from 'vitest';
import type { Run } from '../../src/types.ts';
import { createRun } from '../../src/game/game-core.ts';
import {
  bestFlagMarkup,
  lostLine,
  missedWords,
  runConclusionMarkup,
} from '../../src/game/run-ending.ts';
import { cantonese, mandarin } from '../../src/languages/profiles.ts';
import { bestBefore, emptyProgress, recordRun } from '../../src/persistence/progress.ts';
import { gaugeWindow } from '../../src/world/tower-details.ts';

const syllable = (tone: number) => ({ text: '字', transcription: 'zi' + tone, tone });
const words = Array.from({ length: 24 }, (_, i) => {
  const syllables = [syllable((i % 6) + 1), ...(i < 12 ? [] : [syllable(((i + 1) % 6) + 1)])];
  return {
    id: String(i),
    text: syllables.map(({ text }) => text).join(''),
    audio: i + '.mp3',
    syllables,
  };
});

const lost = (opened: number, challenge: 'tone' | 'tide' = 'tone') => {
  const run = createRun({ challenge, difficulty: 'hard' }, words, { profile: cantonese });
  run.opened = opened;
  run.status = 'lost';
  return run;
};

test('the best result before a run counts only its own difficulty', () => {
  const progress = emptyProgress(cantonese);
  assert.equal(bestBefore(progress, lost(8)), null);
  recordRun(progress, lost(8));
  assert.equal(bestBefore(progress, lost(3)), 8);
  assert.equal(bestBefore(progress, lost(3, 'tide')), null);
});

test('the flag marks the best floor on the small tower', () => {
  assert.equal(bestFlagMarkup(lost(5), null, true), '');
  assert.match(bestFlagMarkup(lost(5), 9, true), /Your best: 9</);
  assert.match(bestFlagMarkup(lost(9), 5, true), /New best: 9</);
  assert.ok(gaugeWindow(100).y < gaugeWindow(60).y && gaugeWindow(60).y < gaugeWindow(1).y);
});

test('missed words are listed latest first, each with its latest answer', () => {
  const run = createRun({ challenge: 'tone', variant: 'extreme' }, words, { profile: cantonese });
  const [first, second] = words;
  run.missedPrompts = [
    { id: first.id, targetIndex: 0, choices: [1, 2], answer: 2 },
    { id: second.id, targetIndex: 0, choices: [2, 3], answer: 3 },
    { id: 'removed-recording', targetIndex: 0, choices: [] },
  ];
  assert.deepEqual(
    missedWords(run, words).map(({ word, answer }) => [word.id, answer]),
    [
      [second.id, 3],
      [first.id, 2],
    ],
  );
});

const ending = (run: Run) =>
  runConclusionMarkup(run, {
    ready: true,
    reward: '',
    missed: missedWords(run, [run.word]),
    language: 'zh',
    previousBest: null,
    runs: 0,
  }).replace(/\s+/g, ' ');

test('a missed word shows the picked door, and a tone that changes in speech', () => {
  const word = {
    id: 'change',
    text: '不大',
    audio: 'change.mp3',
    tone: 2,
    syllables: [
      { text: '不', transcription: 'bu4', tone: 2, dictionaryTone: 4 },
      { text: '大', transcription: 'da4', tone: 4 },
    ],
  };
  const pool = Array.from({ length: 24 }, (_, i) => ({
    ...words[i],
    syllables: words[i].syllables.map((s) => {
      const tone = (s.tone % 4) + 1;
      return { ...s, transcription: 'zi' + tone, tone };
    }),
  }));
  const run = createRun({ challenge: 'tone' }, pool, { profile: mandarin });
  Object.assign(run, { word, targets: [0], choices: [2, 4], status: 'playing' });
  run.answer(4);
  const text = ending(run);
  assert.match(text, /bù<span class="sr-only">, said <\/span>.*→.*bú/);
  assert.match(text, /You picked <span class="sr-only">[^<]*4/i);
});

test('Skyrail keeps what was typed when the time ran out', () => {
  const run = createRun({ challenge: 'tide' }, words, { profile: cantonese });
  run.fail('timeout', 'zo');
  assert.match(ending(run), /You typed <b[^>]*>zo</);
  const silent = createRun({ challenge: 'tide' }, words, { profile: cantonese });
  silent.fail('timeout', '');
  assert.match(ending(silent), /No answer/);
});

test('the last line changes from run to run and fits what happened', () => {
  const lines = [0, 1, 2, 3].map((runs) => lostLine(lost(5), null, runs));
  assert.equal(new Set(lines).size, 4);
  assert.equal(lostLine(lost(5), null, 4), lines[0]);
  assert.match(lines[0], /other door/);
  assert.match(lostLine(lost(70), 80, 0), /other lantern/);
  assert.match(lostLine(lost(9), 5, 0), /valley/);
});
