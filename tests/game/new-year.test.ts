import { expect, test } from 'vitest';
import { newYearGuests, guestsAfter, talkAt } from '../../src/game/new-year.ts';
import { listed, TALKS } from '../../src/game/story.ts';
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

test('the two newest guests talk about something of their own', () => {
  const now = new Date('2026-12-23T12:00');
  const { speakers, lines } = talkAt('tide', 100, vietnamese, now);
  expect(speakers).toEqual(['cat', 'dragon']);
  expect(lines).toBe(TALKS.tide.rabbit);
  // A year later the same stop has other guests.
  expect(talkAt('tone', 20, cantonese, new Date('2027-12-23T12:00')).lines).toBe(TALKS.tone.monkey);
});

test('every line fits on one line of a small phone', () => {
  const talks = Object.values(TALKS).flatMap((game) => Object.values(game));
  expect(talks).toHaveLength(24);
  for (const [first, second, sprout] of talks) {
    expect(Math.max(first.length, second.length)).toBeLessThanOrEqual(30);
    expect(sprout.length).toBeLessThanOrEqual(25);
  }
});

test('a list stays short', () => {
  expect(listed([])).toBe('');
  expect(listed(['the goat'])).toBe('the goat');
  expect(listed(['the goat', 'the monkey'])).toBe('the goat and the monkey');
  expect(listed(['the goat', 'the monkey', 'a kite'])).toBe('the goat, the monkey and a kite');
  expect(listed(['the goat', 'the monkey', 'a kite', 'the dog'])).toBe(
    'the goat, the monkey and 2 more',
  );
});
