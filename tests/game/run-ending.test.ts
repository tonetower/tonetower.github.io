import { test, assert } from 'vitest';
import { createRun } from '../../src/game/game-core.ts';
import { bestFlagMarkup, comparedWithBest, missedWords } from '../../src/game/run-ending.ts';
import { cantonese } from '../../src/languages/profiles.ts';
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

test('the end of a run is compared with the best earlier result', () => {
  assert.equal(comparedWithBest(lost(31), null), '');
  assert.equal(comparedWithBest(lost(31), 34), '3 floors short of your best');
  assert.equal(comparedWithBest(lost(33), 34), '1 floor short of your best');
  assert.equal(comparedWithBest(lost(34), 34), 'Level with your best');
  assert.equal(comparedWithBest(lost(0), 0), '');
  assert.equal(comparedWithBest(lost(35), 34), 'New best on Normal, 1 floor higher');
  assert.equal(comparedWithBest(lost(12, 'tide'), 10), 'New best on Hard, 2 bridges further');
});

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

test('missed words are listed once, starting with the one that ended the run', () => {
  const run = createRun({ challenge: 'tone', variant: 'extreme' }, words, { profile: cantonese });
  const [first, second] = words;
  run.missedPrompts = [
    { id: first.id, targetIndex: 0, choices: [] },
    { id: second.id, targetIndex: 0, choices: [] },
    { id: 'removed-recording', targetIndex: 0, choices: [] },
  ];
  run.status = 'lost';
  run.word = { ...first };
  assert.deepEqual(
    missedWords(run, words).map(({ word }) => word.id),
    [first.id, second.id],
  );
});
