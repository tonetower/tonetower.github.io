// How often a player would recognise a tone if every door were open, estimated from answers with
// two to six doors. This is the similarity choice model (Shepard 1957, Luce 1963): each other tone
// has a pull, and an open door is picked in proportion to its pull. The right door has a pull of 1.

/** One Tone Tower answer. Tones are positions in the language's tone list; doors are bits. */
export interface ToneAnswer {
  doors: number;
  picked: number;
}
export interface ToneScore {
  score: number;
  /** The 95% confidence interval, or null for a flawless 100 */
  range: [low: number, high: number] | null;
  /** How much newer answers beat older ones, when the difference is significant (95%). */
  change: number | null;
  /** Percent of answers for every tone, adding up to 100. The asked tone has the score. */
  shares: number[];
}

/** A score counts the latest answers, and the ones before them show whether it changed. */
const WINDOW = 100;
export const KEPT_ANSWERS = 2 * WINDOW;
// What a score needs: answers for the tone, and questions in which each other tone was a door too,
// because a mix-up that never had the chance to happen can't be judged. A first score comes early
// and shows its wide margin; an arrow has to be surer.
const FIRST_SCORE = { answers: 10, meetings: 1 };
const FIRST_CHANGE = { answers: 20, meetings: 3 };
const FULL_HOUSE = 40;
// Before anything is known, each other tone counts as met in this many questions with two doors,
// and as this strong. Tried out on simulated players.
const PRIOR_MEETINGS = 2;
const PRIOR_PULL = 0.1;
// Standard errors to each side of a 95% confidence interval
const CONFIDENCE = 1.96;

const isOpen = (doors: number, tone: number) => (doors & (1 << tone)) !== 0;
const others = (asked: number, tones: number) =>
  Array.from({ length: tones }, (_, tone) => tone).filter((tone) => tone !== asked);
const priorWeight = (pull: number) => (PRIOR_MEETINGS * pull) / (1 + pull) ** 2;

function pulls(asked: number, answers: readonly ToneAnswer[], tones: number) {
  const rivals = others(asked, tones);
  let pull = rivals.map(() => PRIOR_PULL);
  const picks = rivals.map(
    (tone) =>
      answers.filter(({ picked }) => picked === tone).length +
      (PRIOR_MEETINGS * PRIOR_PULL) / (1 + PRIOR_PULL),
  );
  for (let round = 0; round < 100; round++) {
    const share = answers.map(
      ({ doors }) =>
        1 / rivals.reduce((sum, tone, i) => sum + (isOpen(doors, tone) ? pull[i] : 0), 1),
    );
    pull = pull.map((old, i) => {
      const met = answers.reduce(
        (sum, { doors }, n) => sum + (isOpen(doors, rivals[i]) ? share[n] : 0),
        PRIOR_MEETINGS / (1 + old),
      );
      return picks[i] / met;
    });
  }
  return { rivals, pull };
}

// Solves matrix · x = vector by elimination. The prior keeps the matrix invertible.
function solve(matrix: number[][], vector: number[]) {
  const rows = matrix.map((row, i) => [...row, vector[i]]);
  const size = rows.length;
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      if (i === j) continue;
      const factor = rows[j][i] / rows[i][i];
      for (let k = i; k <= size; k++) rows[j][k] -= factor * rows[i][k];
    }
  return rows.map((row, i) => row[size] / row[i]);
}

function estimate(asked: number, answers: readonly ToneAnswer[], tones: number) {
  const { rivals, pull } = pulls(asked, answers, tones);
  const right = 1 / pull.reduce((sum, p) => sum + p, 1);
  const wrong = pull.map((p) => p * right);
  // What the answers say about each pull, on a logarithmic scale
  const information = rivals.map((_, i) =>
    rivals.map((_, j) => (i === j ? priorWeight(pull[i]) : 0)),
  );
  for (const { doors } of answers) {
    const open = rivals.map((tone, i) => (isOpen(doors, tone) ? pull[i] : 0));
    const total = open.reduce((sum, p) => sum + p, 1);
    open.forEach((p, i) =>
      open.forEach((q, j) => {
        information[i][j] += (i === j ? p / total : 0) - (p * q) / total ** 2;
      }),
    );
  }
  const slope = wrong.map((share) => -right * share);
  const spread = solve(information, slope).reduce((sum, x, i) => sum + x * slope[i], 0);
  return { right, wrong, rivals, margin: CONFIDENCE * Math.sqrt(spread) };
}

/** How much of what a first score needs is there, from 0 to 1. */
export function scoreReadiness(
  asked: number,
  answers: readonly ToneAnswer[],
  tones: number,
  needed = FIRST_SCORE,
) {
  const recent = answers.slice(-WINDOW);
  const meetings = others(asked, tones).map(
    (tone) => recent.filter(({ doors }) => isOpen(doors, tone)).length / needed.meetings,
  );
  return Math.min(1, recent.length / needed.answers, ...meetings);
}

function scoreChange(asked: number, answers: readonly ToneAnswer[], tones: number) {
  const kept = answers.slice(-KEPT_ANSWERS);
  const half = Math.floor(kept.length / 2);
  const older = kept.slice(0, half);
  const newer = kept.slice(half);
  if ([older, newer].some((part) => scoreReadiness(asked, part, tones, FIRST_CHANGE) < 1))
    return null;
  const [before, now] = [older, newer].map((part) => estimate(asked, part, tones));
  const change = now.right - before.right;
  const significant = Math.abs(change) > Math.hypot(before.margin, now.margin);
  return significant ? Math.round(100 * change) || null : null;
}

// Rounds the shares of the wrong tones so that the whole list adds up to 100.
function roundedShares(total: number, shares: readonly number[]) {
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  const exact = shares.map((share) => (total * share) / sum);
  const rounded = exact.map(Math.floor);
  const missing = total - rounded.reduce((a, b) => a + b, 0);
  exact
    .map((share, i) => ({ i, rest: share - rounded[i] }))
    .toSorted((a, b) => b.rest - a.rest)
    .slice(0, missing)
    .forEach(({ i }) => rounded[i]++);
  return rounded;
}

/** The score for one tone from its answers, oldest first, or null while there are too few. */
export function toneScore(
  asked: number,
  answers: readonly ToneAnswer[],
  tones: number,
): ToneScore | null {
  if (scoreReadiness(asked, answers, tones) < 1) return null;
  const recent = answers.slice(-WINDOW);
  const { right, wrong, rivals, margin } = estimate(asked, recent, tones);
  const everyDoor = 2 ** tones - 1;
  // The estimate always keeps a little doubt, so a flawless record is recognised here.
  const flawless =
    recent.length === WINDOW &&
    recent.every(({ picked }) => picked === asked) &&
    recent.filter(({ doors }) => doors === everyDoor).length >= FULL_HOUSE;
  const score = flawless ? 100 : Math.min(99, Math.round(100 * right));
  const rounded = roundedShares(100 - score, wrong);
  const shares = Array.from({ length: tones }, () => 0);
  shares[asked] = score;
  rivals.forEach((tone, i) => (shares[tone] = rounded[i]));
  return {
    score,
    range: flawless
      ? null
      : [
          Math.max(0, Math.floor(100 * (right - margin))),
          Math.min(100, Math.ceil(100 * (right + margin))),
        ],
    change: scoreChange(asked, answers, tones),
    shares,
  };
}
