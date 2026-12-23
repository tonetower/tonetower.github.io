import { animalsAt, winsOf, winsWith, type Wins } from '../game/homecoming.ts';
import { newYearGuests } from '../game/new-year.ts';
import { listed } from '../game/story.ts';
import { challengeRecords } from '../persistence/progress.ts';
import type { HomeRewards, LanguageProfile, Progress, Run } from '../types.ts';
import { GIFT_NAMES } from '../world/home-gifts.ts';

const EVERYBODY = 12;
// The home gets more festive with every third animal, and the Nian comes when nobody is missing.
function rewardsFor(wins: Wins, profile: LanguageProfile): HomeRewards {
  const guests = animalsAt(wins, profile);
  return {
    guests,
    host: newYearGuests(profile)[EVERYBODY - 1],
    nian: guests.length === EVERYBODY,
    festival: Math.floor(guests.length / 3),
  };
}
export const homeRewards = (progress: Progress, profile: LanguageProfile) =>
  rewardsFor(winsOf(progress), profile);

// Everything that one run has added at home, or nothing at all
export function homeNews(progress: Progress, run: Run, profile: LanguageProfile) {
  if (run.config.practice) return '';
  const before = winsOf(progress);
  const known = rewardsFor(before, profile);
  const now = rewardsFor(winsWith(before, run), profile);
  const climbed = Math.max(0, ...challengeRecords(progress, 'tone').map(({ best }) => best || 0));
  const news = [
    ...(now.nian && !known.nian ? ['the Nian'] : []),
    ...now.guests
      .filter((guest) => !known.guests.includes(guest))
      .toReversed()
      .map((guest) => 'the ' + guest),
    ...Object.entries(GIFT_NAMES)
      .filter(([floor]) => run.world === 'tone' && +floor > climbed && +floor <= run.opened)
      .map(([, name]) => name),
  ];
  return news.length ? `New at home: ${listed(news)}.` : '';
}
