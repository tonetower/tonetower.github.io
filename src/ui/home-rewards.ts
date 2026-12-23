import { guestsAfter } from '../game/new-year.ts';
import { guestList } from '../game/story.ts';
import { challengeRecords } from '../persistence/progress.ts';
import type { GuestName, HomeRewards, Progress, Run } from '../types.ts';

const LEVELS = ['easy', 'normal', 'hard', 'extreme'];
// What has been done in one language: the best climb in either game, and the hardest win of each
interface Feats {
  steps: number;
  tone: number;
  tide: number;
}
function featsOf(progress: Progress): Feats {
  const hardest = (records: Record<string, { wins: number } | undefined>) =>
    LEVELS.findLastIndex((level) => (records[level]?.wins ?? 0) > 0) + 1;
  const { tone, tide } = progress.records;
  const best = [...challengeRecords(progress, 'tone'), ...challengeRecords(progress, 'tide')];
  return {
    steps: Math.max(0, ...best.map((record) => record.best || 0)),
    tone: hardest(tone),
    tide: Math.max(...Object.values(tide).map(hardest)),
  };
}
function withRun(feats: Feats, run: Run): Feats {
  const level = LEVELS.indexOf(run.world === 'tone' ? run.config.variant : run.config.difficulty);
  const won = run.status === 'won' ? level + 1 : 0;
  return {
    ...feats,
    steps: Math.max(feats.steps, run.opened),
    [run.world]: Math.max(feats[run.world], won),
  };
}
// The animals move in by distance, on any level and in either game. A win on a harder level
// counts for the easier ones too, and a finished Skyrail from the shorter days brings everybody.
function rewardsFor({ steps, tone, tide }: Feats, guests: readonly GuestName[]): HomeRewards {
  return {
    guests: guests.slice(0, tide ? guests.length : guestsAfter(steps)),
    host: guests[guests.length - 1],
    nian: tone > 0,
    festival: Math.max(tone, tide),
  };
}
export const homeRewards = (progress: Progress, guests: readonly GuestName[]) =>
  rewardsFor(featsOf(progress), guests);

const FESTIVAL = ['strings of lanterns', 'fireworks', 'golden roofs', 'the Heavenly River'];
const listed = (things: readonly string[]) =>
  things.length > 1 ? things.slice(0, -1).join(', ') + ' and ' + things.at(-1) : things.join('');
// Everything that one run has added at home, or nothing at all
export function homeNews(progress: Progress, run: Run, guests: readonly GuestName[]) {
  if (run.config.practice) return '';
  const before = homeRewards(progress, guests);
  const after = rewardsFor(withRun(featsOf(progress), run), guests);
  const moved = after.guests.slice(before.guests.length);
  const festive = FESTIVAL.slice(before.festival, after.festival);
  return [
    moved.length
      ? `${guestList(moved)} ${moved.length > 1 ? 'have' : 'has'} moved in at home.`
      : '',
    after.nian && !before.nian ? 'The Nian lives there now, too.' : '',
    festive.length ? `Your home is dressed for the festival, with ${listed(festive)}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
