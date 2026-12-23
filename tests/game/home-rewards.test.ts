import { test, expect } from 'vitest';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';
import { emptyProgress, loadProgress, recordRun } from '../../src/persistence/progress.ts';
import { createRun, defaultPractice } from '../../src/game/game-core.ts';
import { LEVELS, WAYS, nextPrize, prizesOf, winsOf } from '../../src/game/homecoming.ts';
import { newYearGuests } from '../../src/game/new-year.ts';
import type { Progress, Run } from '../../src/types.ts';
import { FRIEND_LINES, sproutLine } from '../../src/ui/home-friends.ts';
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

test('a new home is empty, and only a win brings somebody home', () => {
  const empty = { guests: [], host: newYearGuests(cantonese)[11], nian: false, festival: 0 };
  expect(homeRewards(emptyProgress(cantonese), cantonese)).toEqual(empty);
  const progress = progressWith(({ tone, tide }) => {
    tone.easy = loss(99);
    tide.full.extreme = loss(119);
  });
  expect(homeRewards(progress, cantonese)).toEqual(empty);
});

test('three ways with four levels bring home all twelve animals', () => {
  for (const profile of [cantonese, vietnamese]) {
    const prizes = WAYS.flatMap((way) => prizesOf(way, profile));
    expect(prizes.toSorted()).toEqual(newYearGuests(profile).toSorted());
  }
  // Level by level they follow the old race.
  const race = LEVELS.flatMap((_, level) => WAYS.map((way) => prizesOf(way, cantonese)[level]));
  expect(race.slice(0, 4)).toEqual(['rat', 'ox', 'tiger', 'rabbit']);
  expect(race.at(-1)).toBe('pig');
  const everything = progressWith(({ tone, tide }) => {
    tone.extreme = win();
    tide.spelling.extreme = win();
    tide.full.extreme = win();
  });
  expect(homeRewards(everything, cantonese)).toMatchObject({ nian: true, festival: 4 });
  expect(homeRewards(everything, cantonese).guests).toHaveLength(12);
  expect(nextPrize(winsOf(everything), cantonese)).toBeUndefined();
});

test('a harder win counts for the easier ones of the same way, in one language', () => {
  const saved = progressWith(({ tone, tide }) => {
    tone.hard = win();
    tide.spelling.easy = win();
    tide.full.easy = loss(12);
  });
  const storage = {
    setItem() {},
    getItem: (key: string) => (key === cantonese.storageKey ? JSON.stringify(saved) : null),
  };
  const progress = loadProgress(cantonese, storage);
  expect(homeRewards(progress, cantonese)).toMatchObject({
    guests: ['rat', 'rabbit', 'horse', 'ox'],
    nian: false,
    festival: 1,
  });
  expect(nextPrize(winsOf(progress), cantonese)).toEqual({
    way: 'full',
    level: 'easy',
    guest: 'tiger',
  });
  expect(homeRewards(loadProgress(mandarin, storage), mandarin).guests).toEqual([]);
});

test('completing a practice rehearsal changes nothing at home', () => {
  const progress = emptyProgress(cantonese);
  const run = createRun(
    { ...defaultPractice('tone', cantonese), format: 'rehearsal', start: 100 },
    words,
    { profile: cantonese },
  );
  run.answer(run.word.tone);
  expect(homeNews(progress, run, cantonese)).toBe('');
  recordRun(progress, run);
  expect(progress.practice.completed).toBe(1);
  expect(homeRewards(progress, cantonese)).toEqual(
    homeRewards(emptyProgress(cantonese), cantonese),
  );
});

test('the end of a run says once what is new at home', () => {
  const progress = progressWith(({ tone }) => (tone.easy = loss(28)));
  const run = createRun({ challenge: 'tone', variant: 'normal' }, words, { profile: cantonese });
  const news = (change: Partial<Run>, before = progress) =>
    homeNews(before, Object.assign(run, change), cantonese);
  expect(news({ status: 'lost', opened: 25 })).toBe('');
  expect(news({ status: 'lost', opened: 44 })).toBe('New at home: a string of lanterns.');
  expect(news({ status: 'won', opened: 100 })).toBe('New at home: the rabbit, the rat and 3 more.');
  const won = progressWith(({ tone }) => (tone.easy = win()));
  expect(news({ status: 'won', opened: 100 }, won)).toBe('New at home: the rabbit.');
  const almost = progressWith(({ tone, tide }) => {
    tone.easy = win();
    tide.spelling.extreme = win();
    tide.full.extreme = win();
  });
  run.config.variant = 'extreme';
  expect(news({ status: 'won', opened: 100 }, almost)).toBe(
    'New at home: the Nian, the rooster and 2 more.',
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

test('the sprout can be visited wherever it walks, and knows who is still missing', () => {
  expect(homePlaces({ actor: { x: 237, y: 328 } }).sprout).toEqual({ x: 237, y: 313 });
  expect(sproutLine({ way: 'full', level: 'easy', guest: 'tiger' })).toContain(
    'at the end of Skyrail with tones, on Easy',
  );
  expect(sproutLine(undefined)).toContain('Everybody is home');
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
  const { GIFTS, GIFT_NAMES } = await import('../../src/world/home-gifts.ts');
  expect(Object.values(GIFTS)).toEqual([20, 40, 60, 80]);
  for (const floor of Object.values(GIFTS)) expect(GIFT_NAMES[floor]).toBeTruthy();
});
