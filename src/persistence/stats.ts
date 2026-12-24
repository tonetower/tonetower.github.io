import { KEPT_ANSWERS, toneScore, type ToneAnswer } from '../game/tone-score.ts';
import { KEPT_TIMES, medianTime, type TimedAnswer } from '../game/median-time.ts';
import { wordIdentity } from '../content/catalog.ts';
import type { ChallengeRecord, LanguageProfile, Progress, Run } from '../types.ts';

// Statistics have a save of their own. The progress save drops every field it does not know, so an
// older version of the site, open in another tab or on the test site, would delete them.
const STATS_VERSION = 1;
/** The two Skyrail games, each with two tasks that take different time */
export const RAIL_WAYS = ['spelling', 'full'] as const;
export const RAIL_TASKS = ['syllable', 'word'] as const;
type RailTimes = Record<
  (typeof RAIL_WAYS)[number],
  Record<(typeof RAIL_TASKS)[number], TimedAnswer[]>
>;
export interface Stats {
  version: typeof STATS_VERSION;
  /** Tone Tower answers for each tone of the profile, oldest first */
  answers: ToneAnswer[][];
  /** How long Skyrail words took, oldest first */
  times: RailTimes;
  /** The best runs from before there were statistics have been added to the totals */
  startedFromRecords: boolean;
  floors: number;
  bridges: number;
  words: string[];
  /** What the player saw when the statistics were last open: a state for every score and time */
  seen: ResultState[];
}
const RESULT_STATES = ['none', 'result', 'up', 'down'] as const;
type ResultState = (typeof RESULT_STATES)[number];
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const statsKey = (profile: Pick<LanguageProfile, 'storageKey'>) =>
  profile.storageKey + ':stats';
export const emptyStats = (profile: LanguageProfile): Stats => ({
  version: STATS_VERSION,
  answers: profile.tones.map(() => []),
  times: { spelling: { syllable: [], word: [] }, full: { syllable: [], word: [] } },
  startedFromRecords: false,
  floors: 0,
  bridges: 0,
  words: [],
  seen: [],
});

const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;

// An answer is saved as one number: the open doors as bits, then three bits for the picked tone.
const pack = ({ doors, picked }: ToneAnswer) => doors * 8 + picked;
function unpack(value: unknown, asked: number, tones: number): ToneAnswer[] {
  const packed = count(value);
  const answer = { doors: Math.floor(packed / 8), picked: packed % 8 };
  const valid =
    answer.doors < 2 ** tones &&
    [asked, answer.picked].every((tone) => (answer.doors & (1 << tone)) !== 0);
  return valid ? [answer] : [];
}

// Only the best run and the number of wins per level were saved before. Together they give the
// smallest number of floors or bridges that the player must have done; the rest is unknown.
const FULL_RUN = 100;
const knownFrom = (records: Record<string, ChallengeRecord>) =>
  Object.values(records).reduce(
    (sum, { best, wins }) => sum + best + Math.max(0, wins - 1) * FULL_RUN,
    0,
  );
function startFromRecords(stats: Stats, { records }: Progress): Stats {
  if (stats.startedFromRecords) return stats;
  return {
    ...stats,
    startedFromRecords: true,
    floors: stats.floors + knownFrom(records.tone),
    bridges:
      stats.bridges + Object.values(records.tide).reduce((sum, way) => sum + knownFrom(way), 0),
  };
}

// A time is saved as tenths of a second, and as a negative number when time ran out.
const packTime = ({ seconds, right }: TimedAnswer) => Math.round(10 * seconds) * (right ? 1 : -1);
const readTimes = (value: unknown): TimedAnswer[] =>
  Array.isArray(value)
    ? value
        .filter((time): time is number => Number.isSafeInteger(time))
        .slice(-KEPT_TIMES)
        .map((time) => ({ seconds: Math.abs(time) / 10, right: time >= 0 }))
    : [];
const field = (value: unknown, key: string): unknown =>
  value !== null && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;

export const loadStats = (profile: LanguageProfile, progress: Progress, storage?: StorageLike) =>
  startFromRecords(readStats(profile, storage), progress);

function readStats(profile: LanguageProfile, storage?: StorageLike): Stats {
  const stats = emptyStats(profile);
  try {
    const saved: unknown = JSON.parse(
      (storage ?? globalThis.localStorage).getItem(statsKey(profile)) ?? 'null',
    );
    if (saved === null || typeof saved !== 'object') return stats;
    const { version, answers, times, startedFromRecords, floors, bridges, words, seen } =
      saved as Record<string, unknown>;
    if (version !== STATS_VERSION) return stats;
    if (Array.isArray(answers))
      stats.answers = profile.tones.map((_, asked) => {
        const list: unknown = answers[asked];
        return Array.isArray(list)
          ? list
              .slice(-KEPT_ANSWERS)
              .flatMap((value: unknown) => unpack(value, asked, profile.tones.length))
          : [];
      });
    for (const way of RAIL_WAYS)
      for (const task of RAIL_TASKS)
        stats.times[way][task] = readTimes(field(field(times, way), task));
    stats.startedFromRecords = startedFromRecords === true;
    stats.floors = count(floors);
    stats.bridges = count(bridges);
    if (Array.isArray(words))
      stats.words = [...new Set(words.filter((word): word is string => typeof word === 'string'))];
    if (Array.isArray(seen))
      stats.seen = seen.map((state) => RESULT_STATES.find((known) => known === state) ?? 'none');
  } catch {
    // Without storage, or with a damaged save, statistics start again.
  }
  return stats;
}

function saveStats(profile: LanguageProfile, stats: Stats, storage?: StorageLike) {
  try {
    (storage ?? globalThis.localStorage).setItem(
      statsKey(profile),
      JSON.stringify({
        ...stats,
        answers: stats.answers.map((list) => list.map(pack)),
        times: Object.fromEntries(
          RAIL_WAYS.map((way) => [
            way,
            Object.fromEntries(
              RAIL_TASKS.map((task) => [task, stats.times[way][task].map(packTime)]),
            ),
          ]),
        ),
      }),
    );
  } catch {
    // The game goes on without statistics.
  }
}

/** Adds a question that has just been scored: right, wrong or out of time. */
export function recordQuestion(
  profile: LanguageProfile,
  progress: Progress,
  run: Run,
  seconds: number | null,
  storage?: StorageLike,
) {
  // Another tab may have saved something in the meantime.
  const stats = loadStats(profile, progress, storage);
  const word = wordIdentity(run.word);
  if (!stats.words.includes(word)) stats.words.push(word);
  if (!run.config.practice) {
    if (run.promptState === 'answered') stats[run.world === 'tone' ? 'floors' : 'bridges']++;
    if (run.world === 'tide' && seconds !== null) {
      const tasks = stats.times[run.config.variant === 'full' ? 'full' : 'spelling'];
      const task = run.targets.length > 1 ? 'word' : 'syllable';
      const answer = { seconds, right: run.promptState === 'answered' };
      tasks[task] = [...tasks[task], answer].slice(-KEPT_TIMES);
    }
    if (run.world === 'tone') {
      const place = (value: unknown) => profile.tones.findIndex((tone) => tone === value);
      const asked = place(run.word.tone);
      const picked = profile.tones.findIndex((tone) => String(tone) === String(run.lastAnswer));
      if (asked >= 0 && picked >= 0) {
        const doors = run.choices.reduce<number>((bits, tone) => bits | (1 << place(tone)), 0);
        stats.answers[asked] = [...stats.answers[asked], { doors, picked }].slice(-KEPT_ANSWERS);
      }
    }
  }
  saveStats(profile, stats, storage);
}

const stateOf = (result: object | null, change?: number | null): ResultState =>
  !result ? 'none' : !change ? 'result' : change > 0 ? 'up' : 'down';
function resultStates({ answers, times }: Stats): ResultState[] {
  return [
    ...answers.map((list, asked) => {
      const result = toneScore(asked, list, answers.length);
      return stateOf(result, result?.change);
    }),
    ...RAIL_WAYS.flatMap((way) =>
      RAIL_TASKS.map((task) => {
        const result = medianTime(times[way][task]);
        return stateOf(result, result?.faster);
      }),
    ),
  ];
}

/** A first score or time, or a new arrow, since the statistics were last open. An arrow that goes
 * away again is no news. */
export const hasStatsNews = (stats: Stats) =>
  resultStates(stats).some((state, i) => {
    const before = stats.seen[i] ?? 'none';
    return state !== before && (state === 'result' ? before === 'none' : state !== 'none');
  });

export function markStatsSeen(profile: LanguageProfile, progress: Progress, storage?: StorageLike) {
  const stats = loadStats(profile, progress, storage);
  saveStats(profile, { ...stats, seen: resultStates(stats) }, storage);
}
