import type { GuestName, LanguageProfile, Progress, Run, ZodiacAnimal } from '../types.ts';
// Three ways to play with four levels each: every win brings home an animal of its own.
// Read level by level, they are in the order of the old race.

export type Way = 'tone' | 'spelling' | 'full';
export const LEVELS = ['easy', 'normal', 'hard', 'extreme'];
const PRIZES: Record<Way, readonly ZodiacAnimal[]> = {
  tone: ['rat', 'rabbit', 'horse', 'rooster'],
  spelling: ['ox', 'dragon', 'goat', 'dog'],
  full: ['tiger', 'snake', 'monkey', 'pig'],
};
export const WAYS: readonly Way[] = ['tone', 'spelling', 'full'];
type Zodiac = Pick<LanguageProfile, 'zodiac'>;
export const prizesOf = (way: Way, { zodiac }: Zodiac): GuestName[] =>
  PRIZES[way].map((guest) => zodiac?.[guest] ?? guest);

// How many levels of each way are done. A harder win counts for the easier ones too.
export type Wins = Record<Way, number>;
export function winsOf({ records }: Progress): Wins {
  const hardest = (levels: Record<string, { wins: number } | undefined> = {}) =>
    LEVELS.findLastIndex((level) => (levels[level]?.wins ?? 0) > 0) + 1;
  return {
    tone: hardest(records.tone),
    spelling: hardest(records.tide.spelling),
    full: hardest(records.tide.full),
  };
}
export function winsWith(wins: Wins, { world, config, status }: Run): Wins {
  if (config.practice || status !== 'won') return wins;
  const way = world === 'tone' ? 'tone' : config.variant === 'full' ? 'full' : 'spelling';
  const level = LEVELS.indexOf(world === 'tone' ? config.variant : config.difficulty);
  return { ...wins, [way]: Math.max(wins[way], level + 1) };
}
export const animalsAt = (wins: Wins, profile: Zodiac) =>
  WAYS.flatMap((way) => prizesOf(way, profile).slice(0, wins[way]));
// The easiest animal that is still missing
export function nextPrize(wins: Wins, profile: Zodiac) {
  const open = WAYS.filter((way) => wins[way] < LEVELS.length);
  const way = open.toSorted((a, b) => wins[a] - wins[b])[0];
  if (!way) return undefined;
  return { way, level: LEVELS[wins[way]], guest: prizesOf(way, profile)[wins[way]] };
}
