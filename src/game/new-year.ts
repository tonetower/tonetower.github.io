import type { GuestName, LanguageProfile } from '../types.ts';
// The New Year begins when all twelve animals have arrived. The last one brings it.

const RACE: readonly GuestName[] = [
  'rat',
  'ox',
  'tiger',
  'rabbit',
  'dragon',
  'snake',
  'horse',
  'goat',
  'monkey',
  'rooster',
  'dog',
  'pig',
];
// One guest gets on every ten bridges, and moves in at home every ten steps of either game.
export const GUEST_EVERY = 10;
const DAY = 86_400_000;

// The calendar of the browser knows the animal of the year. It changes on New Year's Eve,
// when the families of the world sit down to dinner.
function lunarYear(now: Date) {
  const parts: { type: string; value: string }[] = new Intl.DateTimeFormat('en-u-ca-chinese', {
    year: 'numeric',
  }).formatToParts(now.getTime() + DAY);
  return Number(parts.find(({ type }) => type === 'relatedYear')?.value ?? now.getFullYear());
}
// The animals of the last twelve years in their old order, so the animal of this year comes last.
export function newYearGuests(
  { zodiac }: Pick<LanguageProfile, 'zodiac'>,
  now = new Date(),
): GuestName[] {
  const next = (lunarYear(now) + 9) % RACE.length;
  return RACE.map((_, i) => {
    const guest = RACE[(next + i) % RACE.length];
    return zodiac?.[guest] ?? guest;
  });
}
export const guestsAfter = (steps: number) => Math.floor(steps / GUEST_EVERY);
// The two who have just arrived talk at a stop.
export const speakersAt = (guests: readonly GuestName[], steps: number) =>
  guests.slice(0, guestsAfter(steps)).slice(-2);
