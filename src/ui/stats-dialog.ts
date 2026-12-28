import { LEVELS, WAYS, prizesOf, winsOf, type Way } from '../game/homecoming.ts';
import { scoreReadiness, toneScore, type ToneScore } from '../game/tone-score.ts';
import { medianTime, type MedianTime, type TimedAnswer } from '../game/median-time.ts';
import { RAIL_TASKS, RAIL_WAYS, type Stats } from '../persistence/stats.ts';
import type { Challenge, ChallengeRecord, LanguageProfile, Progress, Tone } from '../types.ts';
import { escape, queryAll, required } from './dom.ts';
import { guestPortrait } from './guest-portrait.ts';
import { toneDefinition, toneSymbolMarkup, usesMarks } from './tone-presentation.ts';

// Tones look as learners write them: the mark in Mandarin, "Tone 1" in Cantonese, "ngang" in
// Vietnamese.
const toneTitle = (profile: LanguageProfile, tone: Tone) => {
  if (typeof tone === 'string') return escape(tone);
  const label = escape(toneDefinition(profile, tone).label);
  return usesMarks(profile)
    ? `${toneSymbolMarkup(profile, tone)}<span class="sr-only">${label}</span>`
    : label;
};
/** The tone inside a sentence, where the word "tone" is already there */
const toneName = (profile: LanguageProfile, tone: Tone) => {
  if (!usesMarks(profile)) return escape(tone);
  return toneDefinition(profile, tone).symbol ? toneTitle(profile, tone) : 'neutral';
};
const percent = (value: number) => Math.max(0, Math.min(100, value)) + '%';

function breakdown(profile: LanguageProfile, asked: number, { shares }: ToneScore) {
  const { tones } = profile;
  const order = tones
    .map((_, i) => i)
    .toSorted((a, b) => +(b === asked) - +(a === asked) || shares[b] - shares[a]);
  const rival = order[1];
  return /* HTML */ `<p>When the tone is ${toneName(profile, tones[asked])}, you answer</p>
    <ul>
      ${order
        .map(
          (i) =>
            `<li${i === asked ? ' class="is-right"' : ''}><b>${toneTitle(profile, tones[i])}</b><span class="stats-bar"><i style="width:${percent(shares[i])}"></i></span><span>${shares[i]}%${i === asked ? ' <span aria-hidden="true">✓</span>' : ''}</span></li>`,
        )
        .join('')}
    </ul>
    ${
      shares[rival] > 0
        ? `<button type="button" class="secondary" data-practise-tones="${asked},${rival}">Practice ${toneName(profile, tones[asked])} and ${toneName(profile, tones[rival])}</button>`
        : ''
    }`;
}

const changeMarkup = (better: boolean, up: boolean, text: string) =>
  `<span class="stats-change${better ? '' : ' is-down'}"><span aria-hidden="true">${up ? '▲' : '▼'}</span>${text}</span>`;

function toneRow(profile: LanguageProfile, stats: Stats, asked: number) {
  const { tones } = profile;
  const answers = stats.answers[asked];
  const result = toneScore(asked, answers, tones.length);
  const heading = `<b>${toneTitle(profile, tones[asked])}</b>`;
  if (!result) {
    const ready = scoreReadiness(asked, answers, tones.length);
    return /* HTML */ `<li>
      <div class="stats-row is-waiting">
        ${heading}
        <span>
          <span class="stats-waiting"><i style="width:${percent(100 * ready)}"></i></span>
          <small>${playLink('tone', 'Play Tone Tower')} to see your score</small>
        </span>
      </div>
    </li>`;
  }
  const { score, range, change } = result;
  const [low, high] = range ?? [score, score];
  const moved = change
    ? changeMarkup(
        change > 0,
        change > 0,
        `<span class="sr-only">${change > 0 ? 'up' : 'down'}</span> ${Math.abs(change)}`,
      )
    : '<span></span>';
  return /* HTML */ `<li>
    <button
      type="button"
      class="stats-row"
      aria-expanded="false"
      aria-controls="stats-tone-${asked}"
    >
      ${heading}
      <span class="stats-range" aria-hidden="true">
        <i style="left:${low}%;width:${high - low}%"></i><b style="left:${score}%"></b>
      </span>
      <strong>${score}</strong>
      <small>${range ? `<span class="sr-only">range </span>${low}–${high}` : ''}</small>
      ${moved}
      <span class="stats-chevron" aria-hidden="true">›</span>
    </button>
    <div id="stats-tone-${asked}" class="stats-breakdown" hidden>
      ${breakdown(profile, asked, result)}
    </div>
  </li>`;
}

// The totals include runs from before there were statistics, whose tones were never saved. Without
// a word about it, many floors beside an empty score look like a mistake.
function olderRunsNote({ tones }: LanguageProfile, stats: Stats) {
  const right = stats.answers.flatMap((answers, asked) =>
    answers.filter(({ picked }) => picked === asked),
  );
  const waiting = stats.answers.some(
    (answers, asked) => scoreReadiness(asked, answers, tones.length) < 1,
  );
  return waiting && stats.floors > right.length
    ? '<p class="stats-note">Your older runs don’t count here, because the game didn’t save their tones yet.</p>'
    : '';
}

type RailWay = (typeof RAIL_WAYS)[number];
export const TASK_NAMES = { syllable: 'One syllable', word: 'Whole words' };
export const secondsText = ({ seconds, longer }: MedianTime) =>
  `${longer ? 'over ' : ''}${seconds.toFixed(1)} s`;
function timeCell(answers: readonly TimedAnswer[], way: RailWay) {
  const time = medianTime(answers);
  if (!time)
    return `<td class="is-waiting">–<small>${playLink('tide', 'Play Skyrail', way)}</small></td>`;
  const { range, faster } = time;
  const { low, high } = range;
  const likely =
    high === null
      ? `<small>${low.toFixed(1)} s or more</small>`
      : `<small>${low.toFixed(1)}–${high.toFixed(1)} s</small>`;
  const saved = faster
    ? changeMarkup(
        faster > 0,
        // The arrow follows the number: faster means fewer seconds.
        faster < 0,
        ` ${Math.abs(faster).toFixed(1)} s ${faster > 0 ? 'faster' : 'slower'}`,
      )
    : '';
  return `<td><b>${secondsText(time)}</b>${likely}${saved}</td>`;
}
const railTimes = ({ times }: Stats) =>
  /* HTML */ `<table class="stats-times">
    <thead>
      <tr>
        <td></td>
        <th scope="col">without tones</th>
        <th scope="col">with tones</th>
      </tr>
    </thead>
    <tbody>
      ${RAIL_TASKS.map(
        (task) =>
          `<tr><th scope="row">${TASK_NAMES[task]}</th>${RAIL_WAYS.map((way) => timeCell(times[way][task], way)).join('')}</tr>`,
      ).join('')}
    </tbody>
  </table>`;

const wikipedia = (article: string, text: string) =>
  `<a href="https://en.wikipedia.org/wiki/${article}" target="_blank" rel="noopener">${text}</a>`;

// A link for one kind of time also chooses the answer style that this time is about.
const playLink = (challenge: Challenge, text: string, way?: RailWay) =>
  `<button type="button" class="stats-play" data-stats-play="${challenge}"${way ? ` data-stats-way="${way}"` : ''}>${text}</button>`;

/** A heading with a small "i" that opens an explanation */
const explainedHeading = (id: string, title: string, about: string, explanation: string) =>
  /* HTML */ `<div class="stats-heading">
      <h3 id="${id}">${title}</h3>
      <button
        type="button"
        class="stats-explain"
        aria-label="${about}"
        aria-expanded="false"
        aria-controls="${id}-explanation"
      >
        <span>i</span>
      </button>
    </div>
    <div id="${id}-explanation" class="stats-explanation" hidden>${explanation}</div>`;

const WAY_NAMES: Record<Way, string> = {
  tone: 'Tone Tower',
  spelling: 'Skyrail<small>without tones</small>',
  full: 'Skyrail<small>with tones</small>',
};
export const waysOf = (profile: LanguageProfile) =>
  WAYS.filter((way) => profile.challenges.includes(way === 'tone' ? 'tone' : 'tide'));
export const recordsOf = ({ records }: Progress, way: Way): Record<string, ChallengeRecord> =>
  way === 'tone' ? records.tone : records.tide[way];

function bestRuns(profile: LanguageProfile, progress: Progress) {
  const wins = winsOf(progress);
  const cell = (way: Way, level: string, at: number) => {
    const { best, runs } = recordsOf(progress, way)[level];
    return /* HTML */ `<td>
      <span
        data-stats-guest="${prizesOf(way, profile)[at]}"
        ${at < wins[way] ? 'data-home' : ''}
      ></span>
      ${runs ? `${best}<small>${runs} ${runs === 1 ? 'run' : 'runs'}</small>` : '–'}
    </td>`;
  };
  return /* HTML */ `<table>
    <thead>
      <tr>
        <td></td>
        ${LEVELS.map((level) => `<th scope="col">${level}</th>`).join('')}
      </tr>
    </thead>
    <tbody>
      ${waysOf(profile)
        .map(
          (way) =>
            `<tr><th scope="row">${WAY_NAMES[way]}</th>${LEVELS.map((level, at) => cell(way, level, at)).join('')}</tr>`,
        )
        .join('')}
    </tbody>
  </table>`;
}

const total = (value: number, one: string, many: string) =>
  `<li><b>${value.toLocaleString('en')}</b>${value === 1 ? one : many}</li>`;
const DOORS: Record<number, string> = { 5: 'five', 6: 'six' };

export function statsMarkup(
  profile: LanguageProfile,
  progress: Progress,
  stats: Stats,
  { shareable = false } = {},
) {
  const doors = DOORS[profile.tones.length] ?? profile.tones.length;
  return /* HTML */ `<div class="stats">
    <div class="stats-title">
      <h2 id="dialog-title">Your stats</h2>
      ${shareable ? '<button id="share-stats" class="secondary" type="button" aria-live="polite">Share</button>' : ''}
    </div>
    <section aria-labelledby="stats-score">
      ${explainedHeading(
        'stats-score',
        'Tone score',
        'How the tone score works',
        /* HTML */ `<p>
            <b>The score</b> is how often you would get the tone right with all ${doors} doors to
            choose from. Fewer doors are easier, so it is estimated with a
            ${wikipedia('Luce%27s_choice_axiom', 'choice model by Luce')}, from your last 100 Tone
            Tower answers for the tone. Practice does not count.
          </p>
          <p>
            ${playLink('tone', 'Play Tone Tower')} to get your scores. A tone needs 10 answers, and
            every other tone must have been one of the other doors at least once.
          </p>
          <p>
            <b>The range</b> after the score is a 95%
            ${wikipedia('Confidence_interval', 'confidence interval')}: about 95 times out of 100,
            such a range contains your real score. It gets smaller as you play.
          </p>
          <p>
            <b>▲ 12</b> means your score went up by 12 points, <b>▼ 12</b> that it went down. Your
            last 200 answers for the tone, or all if there are fewer, are split in the middle, and
            the newer half is compared with the older half. You only see it when the difference is
            too big to be chance (95% confidence).
          </p>`,
      )}
      ${olderRunsNote(profile, stats)}
      <ul class="stats-tones">
        ${profile.tones.map((_, asked) => toneRow(profile, stats, asked)).join('')}
      </ul>
    </section>
    ${
      profile.challenges.includes('tide')
        ? /* HTML */ `<section aria-labelledby="stats-speed">
            ${explainedHeading(
              'stats-speed',
              'Skyrail speed',
              'How the Skyrail speed works',
              `<p>
                <b>The time</b> is your ${wikipedia('Median', 'median')} time to get a word right: half of your words take
                less, half take longer. It starts when the recording ends, like the timer in the
                game.
              </p>
              <p>
                <b>Missed words</b> count too, as longer than the timer allowed. This is the ${wikipedia('Kaplan%E2%80%93Meier_estimator', 'Kaplan-Meier method')}. It uses your last 100 words of each kind, without practice.
              </p>
              <p>
                ${playLink('tide', 'Play Skyrail')} to get your times. Each one appears after 10
                words.
              </p>
              <p>
                <b>The range</b> below the time is a 95% ${wikipedia('Confidence_interval', 'confidence interval')}: about 95 times out of
                100, such a range contains your real median. It gets smaller as you play.
              </p>
              <p>
                <b>▼ 0.5 s faster</b> means your median went down by half a second. Your last 200
                words of a kind, or all if there are fewer, are split in the middle, and the newer
                half is compared with the older half. You only see it when the difference is too big
                to be chance (95% confidence).
              </p>`,
            )}
            ${railTimes(stats)}
          </section>`
        : ''
    }
    <section aria-labelledby="stats-best">
      <h3 id="stats-best">Best runs</h3>
      ${bestRuns(profile, progress)}
    </section>
    <section aria-labelledby="stats-journey">
      <h3 id="stats-journey">The journey so far</h3>
      <ul class="stats-journey">
        ${total(stats.floors, 'floor climbed', 'floors climbed')}
        ${
          profile.challenges.includes('tide')
            ? total(stats.bridges, 'bridge built', 'bridges built')
            : ''
        }
        ${total(stats.words.length, 'word heard', 'different words heard')}
      </ul>
    </section>
  </div>`;
}

export function bindStats(
  root: HTMLElement,
  profile: LanguageProfile,
  onPractice: (tones: Tone[]) => void,
  onPlay: (challenge: Challenge, way?: RailWay) => void,
) {
  const controlled = (button: HTMLElement) =>
    required(root, '#' + button.getAttribute('aria-controls'));
  const open = (button: HTMLElement, expanded: boolean) => {
    button.setAttribute('aria-expanded', String(expanded));
    controlled(button).hidden = !expanded;
  };
  const isOpen = (button: HTMLElement) => button.getAttribute('aria-expanded') === 'true';
  queryAll(root, '.stats-explain').forEach((button) => {
    button.onclick = () => open(button, !isOpen(button));
  });
  const rows = queryAll(root, '.stats-row[aria-expanded]');
  rows.forEach((row) => {
    row.onclick = () => {
      const expanded = !isOpen(row);
      rows.forEach((other) => open(other, other === row && expanded));
      if (expanded) controlled(row).scrollIntoView({ block: 'nearest' });
    };
  });
  queryAll(root, '[data-stats-play]').forEach((button) => {
    const way = RAIL_WAYS.find((name) => name === button.dataset.statsWay);
    button.onclick = () => onPlay(button.dataset.statsPlay === 'tide' ? 'tide' : 'tone', way);
  });
  queryAll(root, '[data-practise-tones]').forEach((button) => {
    button.onclick = () => {
      const chosen = (button.dataset.practiseTones ?? '').split(',').map(Number);
      onPractice(profile.tones.filter((_, i) => chosen.includes(i)));
    };
  });
  const guests = WAYS.flatMap((way) => prizesOf(way, profile));
  queryAll(root, '[data-stats-guest]').forEach((place) => {
    const guest = guests.find((name) => name === place.dataset.statsGuest);
    if (guest) place.append(guestPortrait(guest, 'home' in place.dataset));
  });
}
