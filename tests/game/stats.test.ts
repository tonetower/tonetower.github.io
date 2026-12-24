import { test } from 'vitest';
import assert from 'node:assert/strict';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';
import type { LanguageProfile } from '../../src/types.ts';
import { createRun, defaultPractice } from '../../src/game/game-core.ts';
import { emptyProgress, saveProgress } from '../../src/persistence/progress.ts';
import {
  emptyStats,
  hasStatsNews,
  loadStats,
  markStatsSeen,
  recordQuestion,
  statsKey,
} from '../../src/persistence/stats.ts';

const storage = (values: Record<string, string> = {}) => {
  const data = new Map(Object.entries(values));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};
// Without earlier runs there is nothing to add to the totals.
const startedStats = (profile: LanguageProfile) => ({
  ...emptyStats(profile),
  startedFromRecords: true,
});
const words = Array.from({ length: 24 }, (_, i) => ({
  id: String(i),
  text: '字',
  audio: i + '.mp3',
  syllables: [{ text: '字', transcription: `zi${(i % 6) + 1}`, tone: (i % 6) + 1 }],
}));
// Later stretches of the line ask for longer words.
const longerWords = Array.from({ length: 120 }, (_, i) => ({
  id: 'long' + i,
  text: '字字',
  audio: i + '.mp3',
  syllables: [...words[i % 6].syllables, ...words[(i + 1) % 6].syllables],
}));
const tower = (practice = false) =>
  createRun(
    practice ? { ...defaultPractice('tone', cantonese), practice } : { challenge: 'tone' },
    words,
    { profile: cantonese, random: () => 0.3 },
  );

test('answers in the tower are saved with their doors, floors and words', () => {
  const target = storage();
  const run = tower();
  const asked = Number(run.word.tone);
  run.answer(run.word.tone);
  recordQuestion(cantonese, emptyProgress(cantonese), run, null, target);
  let stats = loadStats(cantonese, emptyProgress(cantonese), target);
  const [answer] = stats.answers[asked - 1];
  assert.equal(answer.picked, asked - 1);
  assert.equal(
    answer.doors,
    run.choices.reduce<number>((bits, tone) => bits | (1 << (Number(tone) - 1)), 0),
  );
  assert.equal(stats.floors, 1);

  run.next();
  const second = Number(run.word.tone);
  const wrong = Number(run.choices.find((tone) => tone !== run.word.tone));
  run.answer(wrong);
  recordQuestion(cantonese, emptyProgress(cantonese), run, null, target);
  stats = loadStats(cantonese, emptyProgress(cantonese), target);
  assert.equal(stats.answers[second - 1].at(-1)?.picked, wrong - 1);
  assert.equal(stats.floors, 1);
  assert.equal(stats.words.length, 2);
  assert.equal(stats.bridges, 0);
});

test('practice adds words, but no answers and no floors', () => {
  const target = storage();
  const run = tower(true);
  run.answer(run.word.tone);
  recordQuestion(cantonese, emptyProgress(cantonese), run, null, target);
  const stats = loadStats(cantonese, emptyProgress(cantonese), target);
  assert.deepEqual({ ...stats, words: [] }, startedStats(cantonese));
  assert.equal(stats.words.length, 1);
});

test('Skyrail counts bridges, and a word that ran out of time was still heard', () => {
  const target = storage();
  const run = createRun({ challenge: 'tide' }, [...words, ...longerWords], {
    profile: cantonese,
    random: () => 0.3,
  });
  run.answer(run.expected());
  recordQuestion(cantonese, emptyProgress(cantonese), run, null, target);
  run.next();
  run.fail('timeout');
  recordQuestion(cantonese, emptyProgress(cantonese), run, null, target);
  const stats = loadStats(cantonese, emptyProgress(cantonese), target);
  assert.equal(stats.bridges, 1);
  assert.equal(stats.floors, 0);
  assert.equal(stats.words.length, 2);
  assert.ok(stats.answers.every((list) => list.length === 0));
});

test('totals start from the runs before there were statistics, and add them only once', () => {
  const target = storage();
  const progress = emptyProgress(cantonese);
  progress.records.tone.easy = { runs: 9, wins: 2, best: 100, fewest: 1 };
  progress.records.tone.hard = { runs: 3, wins: 0, best: 47, fewest: null };
  progress.records.tide.full.normal = { runs: 1, wins: 0, best: 12, fewest: null };
  const before = loadStats(cantonese, progress, target);
  assert.deepEqual([before.floors, before.bridges], [247, 12]);

  const run = tower();
  run.answer(run.word.tone);
  recordQuestion(cantonese, progress, run, null, target);
  progress.records.tone.hard.best = 60;
  assert.equal(loadStats(cantonese, progress, target).floors, 248);
});

test('Skyrail times are kept for each task, and practice is left out', () => {
  const target = storage();
  const play = (variant: string, right: boolean, seconds: number | null, practice = false) => {
    const run = createRun(
      { ...defaultPractice('tide', cantonese), variant, practice, content: 'single' },
      [...words, ...longerWords],
      { profile: cantonese, random: () => 0.3 },
    );
    if (right) run.answer(run.expected());
    else run.fail('timeout');
    recordQuestion(cantonese, emptyProgress(cantonese), run, seconds, target);
  };
  play('spelling', true, 3.24);
  play('spelling', false, 12);
  play('full', true, 0);
  play('full', true, 5, true);
  const { times } = loadStats(cantonese, emptyProgress(cantonese), target);
  assert.deepEqual(times, {
    spelling: {
      syllable: [
        { seconds: 3.2, right: true },
        { seconds: 12, right: false },
      ],
      word: [],
    },
    full: { syllable: [{ seconds: 0, right: true }], word: [] },
  });
});

test('each tone keeps its latest 200 answers', () => {
  const packed = Array.from({ length: 250 }, () => 0b11 * 8);
  const target = storage({
    [statsKey(cantonese)]: JSON.stringify({ version: 1, answers: [packed] }),
  });
  assert.equal(loadStats(cantonese, emptyProgress(cantonese), target).answers[0].length, 200);
});

test('statistics survive a progress save and stay separate for each language', () => {
  const target = storage();
  const run = tower();
  run.answer(run.word.tone);
  recordQuestion(cantonese, emptyProgress(cantonese), run, null, target);
  saveProgress(cantonese, emptyProgress(cantonese), target);
  assert.equal(loadStats(cantonese, emptyProgress(cantonese), target).floors, 1);
  assert.deepEqual(loadStats(mandarin, emptyProgress(mandarin), target), startedStats(mandarin));
  assert.deepEqual(
    loadStats(vietnamese, emptyProgress(vietnamese), target),
    startedStats(vietnamese),
  );
});

test('damaged saves and blocked storage never stop the game', () => {
  const broken = [
    '{',
    '[]',
    '7',
    JSON.stringify({ version: 2, floors: 5 }),
    // Doors that do not include the asked tone, an unknown tone, and nonsense
    JSON.stringify({ version: 1, answers: [[0b110 * 8 + 1, 0b11 * 8 + 7, -1, 'x']], floors: -3 }),
  ];
  for (const value of broken)
    assert.deepEqual(
      loadStats(cantonese, emptyProgress(cantonese), storage({ [statsKey(cantonese)]: value })),
      startedStats(cantonese),
    );
  const blocked = {
    getItem: () => {
      throw Error('blocked');
    },
    setItem: () => {
      throw Error('blocked');
    },
  };
  const run = tower();
  run.answer(run.word.tone);
  assert.doesNotThrow(() =>
    recordQuestion(cantonese, emptyProgress(cantonese), run, null, blocked),
  );
});

test('a first result or a new arrow is news until the statistics have been open', () => {
  const target = storage();
  const progress = emptyProgress(cantonese);
  const times = (n: number, seconds: number) =>
    Array.from({ length: n }, (_, i) => Math.round(10 * seconds) + (i % 5));
  const save = (syllable: number[]) => {
    const { seen } = loadStats(cantonese, progress, target);
    const spelling = { syllable, word: [] };
    target.setItem(
      statsKey(cantonese),
      JSON.stringify({ ...startedStats(cantonese), seen, times: { spelling } }),
    );
  };
  const news = () => hasStatsNews(loadStats(cantonese, progress, target));
  const open = () => markStatsSeen(cantonese, progress, target);

  assert.equal(news(), false);
  save(times(9, 5));
  assert.equal(news(), false);
  save(times(10, 5));
  assert.equal(news(), true);
  open();
  assert.equal(news(), false);

  save([...times(60, 5), ...times(60, 3)]);
  assert.equal(news(), true);
  open();
  assert.equal(news(), false);

  // The arrow went away, which is no news, and then points the other way.
  save(times(120, 3));
  assert.equal(news(), false);
  save([...times(60, 3), ...times(60, 5)]);
  assert.equal(news(), true);
});
