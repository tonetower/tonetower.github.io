import type { Challenge, GuestName, LanguageProfile, ZodiacAnimal } from '../types.ts';
import { STORIES } from './story.ts';
import { talksOf, type Talk } from './talks.ts';
// The New Year begins when all twelve animals have arrived. The last one brings it.

const RACE: readonly ZodiacAnimal[] = [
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
type Zodiac = Pick<LanguageProfile, 'zodiac'>;
const named = (animals: readonly ZodiacAnimal[], { zodiac }: Zodiac): GuestName[] =>
  animals.map((animal) => zodiac?.[animal] ?? animal);

// The animals of the last twelve years in their old order, so the animal of this year comes last.
function lastTwelve(now: Date) {
  const next = (lunarYear(now) + 9) % RACE.length;
  return [...RACE.slice(next), ...RACE.slice(0, next)];
}
export const newYearGuests = (profile: Zodiac, now = new Date()) => named(lastTwelve(now), profile);
export const guestsAfter = (steps: number) => Math.floor(steps / GUEST_EVERY);

// The two who have just arrived at a stop, and what they talk about: the story and something of
// their own by turns. The next run has it the other way round, so two runs tell a whole story.
export interface StopTalk {
  speakers: readonly GuestName[];
  lines: Talk;
}
export function talkAt(
  world: Challenge,
  steps: number,
  profile: Zodiac,
  { runs = 0, now = new Date() }: { runs?: number; now?: Date } = {},
): StopTalk {
  const last = guestsAfter(steps);
  const pair = lastTwelve(now).slice(last - 2, last);
  const stop = last / 2 - 1;
  const story = (runs + stop) % 2 === 0;
  const talks = story ? STORIES[world].map((talks) => talks[stop]) : talksOf(pair[0], world);
  return { speakers: named(pair, profile), lines: talks[Math.floor(runs / 2) % talks.length] };
}
