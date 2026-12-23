import { expect, test } from 'vitest';
import { newYearGuests, guestsAfter } from '../../src/game/new-year.ts';
import { endingOf, guestList } from '../../src/game/story.ts';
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

test('guests are listed in one short sentence', () => {
  expect(guestList([])).toBe('');
  expect(guestList(['goat'])).toBe('The goat');
  expect(guestList(['goat', 'monkey'])).toBe('The goat and the monkey');
  expect(guestList(['goat', 'monkey', 'rooster'])).toBe('The goat, the monkey and the rooster');
  expect(guestList(['goat', 'monkey', 'rooster', 'dog'])).toBe('The goat, the monkey and 2 more');
  expect(endingOf('tide', 'horse').text).toContain('The horse');
});
