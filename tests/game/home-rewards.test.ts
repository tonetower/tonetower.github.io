import { test, expect } from 'vitest';
import { cantonese, mandarin } from '../../src/languages/profiles.ts';
import { emptyProgress, loadProgress, recordRun } from '../../src/persistence/progress.ts';
import { createRun, defaultPractice } from '../../src/game/game-core.ts';
import {
  friendDialogue,
  friendGreetings,
  homeRewards,
  rewardNames,
} from '../../src/ui/home-rewards.ts';

test('existing saves award only completed difficulties, accumulating across Skyrail answer styles', () => {
  const saved = emptyProgress(cantonese);
  saved.records.tone.easy = { runs: 3, wins: 1, best: 100, fewest: 2 };
  saved.records.tone.extreme = { runs: 2, wins: 1, best: 100, fewest: 0 };
  saved.records.tone.hard = { runs: 1, wins: 0, best: 100, fewest: null };
  saved.records.tide.spelling.normal = { runs: 1, wins: 1, best: 100, fewest: 0 };
  saved.records.tide.full.hard = { runs: 1, wins: 1, best: 100, fewest: 0 };
  const storage = {
    setItem() {},
    getItem: (key: string) => (key === cantonese.storageKey ? JSON.stringify(saved) : null),
  };
  const progress = loadProgress(cantonese, storage);
  expect(homeRewards(progress)).toEqual({
    tone: { easy: true, normal: false, hard: false, extreme: true },
    tide: { easy: false, normal: true, hard: true, extreme: false },
  });
  expect(
    Object.values(homeRewards(loadProgress(mandarin, storage))).flatMap(Object.values),
  ).not.toContain(true);
  expect(progress).toEqual(saved);
});

test('completing a practice rehearsal never awards a home decoration', () => {
  const progress = emptyProgress(cantonese);
  const run = createRun(
    { ...defaultPractice('tone', cantonese), format: 'rehearsal', start: 100 },
    Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      text: '字',
      audio: i + '.mp3',
      syllables: [{ text: '字', transcription: 'zi' + (i + 1), tone: i + 1 }],
    })),
    { profile: cantonese },
  );
  run.answer(run.word.tone);
  recordRun(progress, run);
  expect(progress.practice.completed).toBe(1);
  expect(Object.values(homeRewards(progress)).flatMap(Object.values)).not.toContain(true);
});

test('friends who roam keep to their roofs and respect reduced motion', async () => {
  const { homeFriendPositions } = await import('../../src/world/home-rewards.ts');
  const first = homeFriendPositions({ homeTime: 0 });
  const second = homeFriendPositions({ homeTime: 15 });
  expect(first['tone-normal'].x).not.toBe(second['tone-normal'].x);
  expect(first['tide-normal'].x).not.toBe(second['tide-normal'].x);
  for (const homeTime of [0, 7, 10, 15, 21, 27]) {
    const friends = homeFriendPositions({ homeTime });
    expect(friends['tone-normal'].x).toBeGreaterThanOrEqual(116);
    expect(friends['tone-normal'].x).toBeLessThanOrEqual(168);
    expect(friends['tide-normal'].x).toBeGreaterThanOrEqual(306);
    expect(friends['tide-normal'].x).toBeLessThanOrEqual(358);
    expect(homeFriendPositions({ homeTime, reduced: true })).toEqual(first);
  }
});

test('every reward is a friend with a place at home, a greeting and something to say', async () => {
  const { homeFriendPositions } = await import('../../src/world/home-rewards.ts');
  const friends = Object.entries(rewardNames).flatMap(([world, names]) =>
    Object.keys(names).map((difficulty) => `${world}-${difficulty}`),
  );
  expect(Object.keys(homeFriendPositions()).toSorted()).toEqual(friends.toSorted());
  expect(Object.keys(friendDialogue).toSorted()).toEqual(friends.toSorted());
  expect(
    new Set(Object.values(friendGreetings).flatMap((greetings) => Object.values(greetings))).size,
  ).toBe(friends.length);
});

test('every landing of the tower leaves something new at home', async () => {
  const { GIFTS, giftNews } = await import('../../src/world/home-gifts.ts');
  expect(Object.values(GIFTS)).toEqual([20, 40, 60, 80]);
  for (const floor of Object.values(GIFTS)) expect(giftNews[floor]).toMatch(/at home\.$/);
});
