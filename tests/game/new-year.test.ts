import { expect, test } from 'vitest';
import { newYearGuests, guestsAfter, talkAt } from '../../src/game/new-year.ts';
import { listed, STORIES } from '../../src/game/story.ts';
import { TALKS, talksOf } from '../../src/game/talks.ts';
import type { Challenge } from '../../src/types.ts';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';

const on = (day: string, profile = cantonese) => newYearGuests(profile, new Date(day + 'T12:00'));

test('the guests keep their old order, and the animal of the year comes last', () => {
  expect(on('2026-12-23')).toEqual([
    'goat',
    'monkey',
    'rooster',
    'dog',
    'pig',
    'rat',
    'ox',
    'tiger',
    'rabbit',
    'dragon',
    'snake',
    'horse',
  ]);
  expect(on('2026-12-23', mandarin)).toEqual(on('2026-12-23'));
});

test('the calendar of the browser changes the host at the New Year', () => {
  expect(on('2027-02-05').at(-1)).toBe('horse');
  expect(on('2027-02-06').at(-1)).toBe('goat');
  expect(on('2028-01-26').at(-1)).toBe('monkey');
  expect(on('2024-06-01').at(-1)).toBe('dragon');
});

test('in Vietnam the cat and the buffalo take part', () => {
  const guests = on('2026-12-23', vietnamese);
  expect(guests).toHaveLength(12);
  expect(guests.slice(6, 9)).toEqual(['buffalo', 'tiger', 'cat']);
});

test('one guest arrives for every ten steps', () => {
  expect([0, 9, 10, 39, 100, 119, 120].map(guestsAfter)).toEqual([0, 0, 1, 3, 10, 11, 12]);
});

const now = new Date('2026-12-23T12:00');
const heard = (world: Challenge, steps: number, runs: number) =>
  talkAt(world, steps, cantonese, { runs, now }).lines;

test('the two newest guests talk about something of their own', () => {
  const { speakers, lines } = talkAt('tide', 100, vietnamese, { runs: 1, now });
  expect(speakers).toEqual(['cat', 'dragon']);
  expect(lines).toBe(TALKS.rabbit.tide);
  // A year later the same stop has other guests.
  const later = { runs: 1, now: new Date('2027-12-23T12:00') };
  expect(talkAt('tone', 20, cantonese, later).lines).toBe(TALKS.monkey.tone);
});

test('story and jokes take turns, and two runs tell a whole story', () => {
  for (const [world, stops] of [
    ['tone', [20, 40, 60, 80]],
    ['tide', [20, 40, 60, 80, 100]],
  ] as const) {
    expect(STORIES[world].map((story) => story.length)).toEqual([0, 0, 0].map(() => stops.length));
    for (const [i, story] of STORIES[world].entries())
      expect(stops.map((stop, k) => heard(world, stop, 2 * i + (k % 2)))).toEqual(story);
    for (const runs of [0, 1]) {
      const told = stops.filter((stop) => STORIES[world][0].includes(heard(world, stop, runs)));
      expect(told).toEqual(stops.filter((_, k) => k % 2 === runs));
    }
  }
});

test('a joke only comes back when all others of the two were heard', () => {
  const jokes = [0, 2, 4, 6, 8].map((runs) => heard('tone', 40, runs));
  expect(new Set(jokes)).toEqual(new Set(talksOf('rooster', 'tone')));
  expect(heard('tone', 40, 10)).toBe(jokes[0]);
});

test('every line of a talk fits on one line of a small phone', () => {
  const jokes = Object.values(TALKS).flatMap(({ tone, tide, both }) => [tone, tide, ...both]);
  for (const line of [...jokes, ...Object.values(STORIES).flat(2)].flat())
    expect(line?.length ?? 0).toBeLessThanOrEqual(29);
});

test('a list stays short', () => {
  expect(listed([])).toBe('');
  expect(listed(['the goat'])).toBe('the goat');
  expect(listed(['the goat', 'the monkey'])).toBe('the goat and the monkey');
  expect(listed(['the goat', 'the monkey', 'the pig'])).toBe('the goat, the monkey and the pig');
  expect(listed(['the goat', 'the monkey', 'the pig', 'the dog'])).toBe(
    'the goat, the monkey and 2 more',
  );
});
