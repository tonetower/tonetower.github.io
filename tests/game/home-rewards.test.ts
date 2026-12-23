import { test, expect } from 'vitest';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';
import { emptyProgress, loadProgress, recordRun } from '../../src/persistence/progress.ts';
import { createRun, defaultPractice } from '../../src/game/game-core.ts';
import { newYearGuests } from '../../src/game/new-year.ts';
import type { Progress, Run } from '../../src/types.ts';
import { FRIEND_LINES } from '../../src/ui/home-friends.ts';
import { homeNews, homeRewards } from '../../src/ui/home-rewards.ts';
import { homePlaces } from '../../src/world/home-rewards.ts';

const guests = newYearGuests(cantonese, new Date('2026-12-23'));
const win = (best = 100) => ({ runs: 1, wins: 1, best, fewest: 0 });
const loss = (best: number) => ({ runs: 1, wins: 0, best, fewest: null });
const progressWith = (change: (records: Progress['records']) => void) => {
  const progress = emptyProgress(cantonese);
  change(progress.records);
  return progress;
};
const words = Array.from({ length: 6 }, (_, i) => ({
  id: String(i),
  text: '字',
  audio: i + '.mp3',
  syllables: [{ text: '字', transcription: 'zi' + (i + 1), tone: i + 1 }],
}));

test('a new home is empty, and every ten steps of the best run bring one animal', () => {
  expect(homeRewards(emptyProgress(cantonese), guests)).toEqual({
    guests: [],
    host: 'horse',
    nian: false,
    festival: 0,
  });
  const progress = progressWith(({ tone, tide }) => {
    tone.easy = loss(39);
    tide.full.extreme = loss(52);
  });
  expect(homeRewards(progress, guests)).toMatchObject({
    guests: ['goat', 'monkey', 'rooster', 'dog', 'pig'],
    nian: false,
    festival: 0,
  });
});

test('a harder win counts for the easier ones, and wins from the shorter days still count', () => {
  const saved = progressWith(({ tone, tide }) => {
    tone.hard = win();
    tide.spelling.easy = loss(12);
  });
  const storage = {
    setItem() {},
    getItem: (key: string) => (key === cantonese.storageKey ? JSON.stringify(saved) : null),
  };
  const progress = loadProgress(cantonese, storage);
  expect(homeRewards(progress, guests)).toEqual({
    guests: guests.slice(0, 10),
    host: 'horse',
    nian: true,
    festival: 3,
  });
  expect(homeRewards(loadProgress(mandarin, storage), guests).guests).toEqual([]);
  // Skyrail once ended after 100 bridges. Whoever finished it has met everybody.
  const finished = progressWith(({ tide }) => (tide.spelling.normal = win(100)));
  expect(homeRewards(finished, guests)).toEqual({
    guests,
    host: 'horse',
    nian: false,
    festival: 2,
  });
});

test('completing a practice rehearsal changes nothing at home', () => {
  const progress = emptyProgress(cantonese);
  const run = createRun(
    { ...defaultPractice('tone', cantonese), format: 'rehearsal', start: 100 },
    words,
    { profile: cantonese },
  );
  run.answer(run.word.tone);
  expect(homeNews(progress, run, guests)).toBe('');
  recordRun(progress, run);
  expect(progress.practice.completed).toBe(1);
  expect(homeRewards(progress, guests)).toEqual(homeRewards(emptyProgress(cantonese), guests));
});

test('the end of a run says once who has moved in', () => {
  const progress = progressWith(({ tone }) => (tone.easy = loss(28)));
  const run = createRun({ challenge: 'tone', variant: 'normal' }, words, { profile: cantonese });
  const ended = (change: Partial<Run>) => Object.assign(run, change);
  expect(homeNews(progress, ended({ status: 'lost', opened: 25 }), guests)).toBe('');
  expect(homeNews(progress, ended({ status: 'lost', opened: 34 }), guests)).toBe(
    'The rooster has moved in at home.',
  );
  expect(homeNews(progress, ended({ status: 'won', opened: 100 }), guests)).toBe(
    'The rooster, the dog and 6 more have moved in at home. The Nian lives there now, too. ' +
      'Your home is dressed for the festival, with strings of lanterns and fireworks.',
  );
});

test('everybody has a place of their own at home and something to say', () => {
  for (const profile of [cantonese, vietnamese])
    for (const year of ['2026-12-23', '2027-03-01', '2030-06-01', '2033-06-01']) {
      const everybody = newYearGuests(profile, new Date(year));
      const rewards = { guests: everybody, host: everybody[11], nian: true, festival: 4 };
      const places = homePlaces({ rewards });
      expect(Object.keys(places).toSorted()).toEqual([...everybody, 'nian'].toSorted());
      const spots = Object.values(places);
      spots.forEach((a, i) =>
        spots
          .slice(0, i)
          .forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(24)),
      );
      for (const friend of everybody) expect(FRIEND_LINES[friend].length).toBeGreaterThan(1);
    }
});

test('whoever stands on a cloud drifts with it, unless motion is reduced', () => {
  const rewards = { guests, host: guests[11], nian: true, festival: 0 };
  const first = homePlaces({ rewards, homeTime: 0 });
  const later = homePlaces({ rewards, homeTime: 9 });
  expect(later.monkey).not.toEqual(first.monkey);
  expect(later.pig).toEqual(first.pig);
  expect(homePlaces({ rewards, homeTime: 9, reduced: true })).toEqual(
    homePlaces({ rewards, homeTime: 30, reduced: true }),
  );
});

test('every landing of the tower leaves something new at home', async () => {
  const { GIFTS, giftNews } = await import('../../src/world/home-gifts.ts');
  expect(Object.values(GIFTS)).toEqual([20, 40, 60, 80]);
  for (const floor of Object.values(GIFTS)) expect(giftNews[floor]).toMatch(/at home\.$/);
});
