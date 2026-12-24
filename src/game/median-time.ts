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
  /** The 95% confidence interval. Without a high end, the time limits hide it. */
  range: { low: number; high: number | null };
  /** Seconds saved since the older answers, when the difference is significant (95%) */
  faster: number | null;
}

const WINDOW = 100;
export const KEPT_TIMES = 2 * WINDOW;
// The interval is reliable from here on, only wide.
const FEWEST_ANSWERS = 10;
// Standard errors to each side of a 95% confidence interval
const CONFIDENCE = 1.96;

const tenths = (seconds: number) => Math.round(10 * seconds) / 10;

/**
 * When half of the words are done, with the confidence interval of Brookmeyer and Crowley (1982).
 * On the log-log scale it is also right for few answers.
 */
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
    // The last word closes the curve, and its logarithm no longer exists.
    const spread = open > 0 ? (CONFIDENCE * Math.sqrt(variance)) / Math.abs(Math.log(open)) : 0;
    if (open ** Math.exp(spread) <= 0.5) reached.low ??= seconds;
    if (open <= 0.5) reached.middle ??= seconds;
    if (open ** Math.exp(-spread) <= 0.5) reached.high ??= seconds;
  }
  const last = sorted.at(-1)?.seconds ?? 0;
  return { ...reached, low: reached.low ?? last, last };
}

// The interval of a difference from the two single intervals (Zou and Donner, 2008)
function timeSaved(answers: readonly TimedAnswer[]) {
  const half = Math.floor(answers.length / 2);
  if (half < FEWEST_ANSWERS) return null;
  const [before, now] = [answers.slice(0, half), answers.slice(half)].map(median);
  if (before.middle === undefined || now.middle === undefined) return null;
  const saved = before.middle - now.middle;
  const [slower, quicker] = saved > 0 ? [before, now] : [now, before];
  if (quicker.high === undefined) return null;
  const chance = Math.hypot(
    Math.max(before.middle, now.middle) - slower.low,
    quicker.high - Math.min(before.middle, now.middle),
  );
  return Math.abs(saved) > chance ? tenths(saved) || null : null;
}

/** The median time from the answers, oldest first, or null while there are too few. */
export function medianTime(answers: readonly TimedAnswer[]): MedianTime | null {
  if (answers.length < FEWEST_ANSWERS) return null;
  const { low, middle, high, last } = median(answers.slice(-WINDOW));
  return {
    seconds: tenths(middle ?? last),
    longer: middle === undefined,
    range: { low: tenths(low), high: high === undefined ? null : tenths(high) },
    faster: timeSaved(answers.slice(-KEPT_TIMES)),
  };
}
