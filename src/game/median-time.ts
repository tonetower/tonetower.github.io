// How long a player typically needs for a Skyrail word. A word that ran out of time is not left
// out: it needed more than its time limit. The Kaplan-Meier estimate (1958) uses exactly that, so
// the result does not depend on how much time a level or a stretch of the line gives.

/** Seconds on the game's clock, which starts when the recording ends. */
export interface TimedAnswer {
  seconds: number;
  /** False when time ran out, so the word would have taken longer. */
  right: boolean;
}
export interface MedianTime {
  seconds: number;
  /** Fewer than half of the words were right within the time, so the median is longer. */
  longer: boolean;
  /** Eight times out of ten, the real median is within this distance. */
  margin: number | null;
  /** Seconds saved since the older answers, when that is more than chance */
  faster: number | null;
}

const WINDOW = 100;
export const KEPT_TIMES = 2 * WINDOW;
const FEWEST_ANSWERS = 20;
// Chance alone moves a median, so a change has to be clearly larger than both margins.
const SMALLEST_CHANGE = 0.3;
const CLEAR_CHANGE = 1.5;
const EIGHTY_PERCENT = 1.28;

const tenths = (seconds: number) => Math.round(10 * seconds) / 10;

/** When half of the words are done, and how far off that could be */
function median(answers: readonly TimedAnswer[]) {
  // At the same moment, a right answer counts before a word that ran out of time.
  const sorted = answers.toSorted((a, b) => a.seconds - b.seconds || +b.right - +a.right);
  let open = 1;
  let variance = 0;
  const reached: { low?: number; middle?: number; high?: number } = {};
  for (const [i, { seconds, right }] of sorted.entries()) {
    if (!right) continue;
    const left = sorted.length - i;
    open *= 1 - 1 / left;
    if (left > 1) variance += 1 / (left * (left - 1));
    const spread = EIGHTY_PERCENT * open * Math.sqrt(variance);
    if (open - spread <= 0.5) reached.low ??= seconds;
    if (open <= 0.5) reached.middle ??= seconds;
    if (open + spread <= 0.5) reached.high ??= seconds;
  }
  const last = sorted.at(-1)?.seconds ?? 0;
  const { low = 0, middle, high = last } = reached;
  return { middle, margin: (high - low) / 2, last };
}

function timeSaved(answers: readonly TimedAnswer[]) {
  const half = Math.floor(answers.length / 2);
  if (half < FEWEST_ANSWERS) return null;
  const [before, now] = [answers.slice(0, half), answers.slice(half)].map(median);
  if (before.middle === undefined || now.middle === undefined) return null;
  const saved = tenths(before.middle - now.middle);
  return Math.abs(saved) >=
    Math.max(SMALLEST_CHANGE, CLEAR_CHANGE * Math.hypot(before.margin, now.margin))
    ? saved
    : null;
}

/** The median time from the answers, oldest first, or null while there are too few. */
export function medianTime(answers: readonly TimedAnswer[]): MedianTime | null {
  if (answers.length < FEWEST_ANSWERS) return null;
  const { middle, margin, last } = median(answers.slice(-WINDOW));
  return {
    seconds: tenths(middle ?? last),
    longer: middle === undefined,
    margin: middle === undefined ? null : Math.max(0.1, tenths(margin)),
    faster: middle === undefined ? null : timeSaved(answers.slice(-KEPT_TIMES)),
  };
}
