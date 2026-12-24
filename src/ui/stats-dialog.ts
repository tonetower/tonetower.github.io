import { LEVELS, WAYS, prizesOf, winsOf, type Way } from '../game/homecoming.ts';
import { scoreReadiness, toneScore, type ToneScore } from '../game/tone-score.ts';
import type { Stats } from '../persistence/stats.ts';
import type { ChallengeRecord, LanguageProfile, Progress, Tone } from '../types.ts';
import { escape, queryAll, required } from './dom.ts';
import { guestPortrait } from './guest-portrait.ts';
import { toneDefinition, toneSymbolMarkup } from './tone-presentation.ts';

// Tones look as learners write them: the mark in Mandarin, "Tone 1" in Cantonese, "ngang" in
// Vietnamese.
// Vietnamese tone names already carry their mark.
const usesMarks = ({ toneNotation, tones }: LanguageProfile) =>
  toneNotation === 'marks' && typeof tones[0] === 'number';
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
          <small>Play more to see your score</small>
        </span>
      </div>
    </li>`;
  }
  const { score, margin, change } = result;
  const low = Math.max(0, score - (margin ?? 0));
  const high = Math.min(100, score + (margin ?? 0));
  const moved = change
    ? `<span class="stats-change${change < 0 ? ' is-down' : ''}"><span aria-hidden="true">${change > 0 ? '▲' : '▼'}</span><span class="sr-only">${change > 0 ? 'up' : 'down'}</span> ${Math.abs(change)}</span>`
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
      <small>${margin === null ? '' : '±' + margin}</small>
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

const WAY_NAMES: Record<Way, string> = {
  tone: 'Tone Tower',
  spelling: 'Skyrail<small>without tones</small>',
  full: 'Skyrail<small>with tones</small>',
};
const waysOf = (profile: LanguageProfile) =>
  WAYS.filter((way) => profile.challenges.includes(way === 'tone' ? 'tone' : 'tide'));
const recordsOf = ({ records }: Progress, way: Way): Record<string, ChallengeRecord> =>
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

export function statsMarkup(profile: LanguageProfile, progress: Progress, stats: Stats) {
  const doors = DOORS[profile.tones.length] ?? profile.tones.length;
  return /* HTML */ `<div class="stats">
    <h2 id="dialog-title">Your stats</h2>
    <section aria-labelledby="stats-score">
      <div class="stats-heading">
        <h3 id="stats-score">Tone score</h3>
        <button
          type="button"
          id="explain-score"
          aria-label="How the tone score works"
          aria-expanded="false"
          aria-controls="score-explanation"
        >
          <span>i</span>
        </button>
      </div>
      <div id="score-explanation" hidden>
        <p>How often you would get the tone right with all ${doors} doors to choose from.</p>
        <p>
          It counts your last 100 Tone Tower answers for each tone, but not practice. The first
          scores appear after about 50 answers in total.
        </p>
        <p>
          ± is how far off the score could be. It gets smaller as you play. The arrow shows whether
          you have been doing better or worse lately.
        </p>
      </div>
      ${olderRunsNote(profile, stats)}
      <ul class="stats-tones">
        ${profile.tones.map((_, asked) => toneRow(profile, stats, asked)).join('')}
      </ul>
    </section>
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
        ${
          // Earlier versions did not save the words, so a zero would look wrong beside old runs.
          stats.words.length ? total(stats.words.length, 'word heard', 'different words heard') : ''
        }
      </ul>
    </section>
  </div>`;
}

export function bindStats(
  root: HTMLElement,
  profile: LanguageProfile,
  onPractice: (tones: Tone[]) => void,
) {
  const controlled = (button: HTMLElement) =>
    required(root, '#' + button.getAttribute('aria-controls'));
  const open = (button: HTMLElement, expanded: boolean) => {
    button.setAttribute('aria-expanded', String(expanded));
    controlled(button).hidden = !expanded;
  };
  const isOpen = (button: HTMLElement) => button.getAttribute('aria-expanded') === 'true';
  const explain = required(root, '#explain-score');
  explain.onclick = () => open(explain, !isOpen(explain));
  const rows = queryAll(root, '.stats-row[aria-expanded]');
  rows.forEach((row) => {
    row.onclick = () => {
      const expanded = !isOpen(row);
      rows.forEach((other) => open(other, other === row && expanded));
      if (expanded) controlled(row).scrollIntoView({ block: 'nearest' });
    };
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
