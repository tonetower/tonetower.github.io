import type { ExerciseRow, Run } from '../types.ts';
import { escape } from '../ui/dom.ts';
import { recordingIssueUrl } from '../ui/recording-report.ts';
import { toneDefinition } from '../ui/tone-presentation.ts';
import { gaugeWindow } from '../world/tower-details.ts';
import { progressUnit } from '../world/worlds.ts';
import { ENDINGS } from './story.ts';

export interface MissedWord {
  word: ExerciseRow;
  targets: number[];
}

// Every missed word once, the latest first. The word that ended the run was the last.
export function missedWords(run: Run, words: readonly ExerciseRow[]): MissedWord[] {
  const missed = new Map<string, MissedWord>();
  for (const { id, targetIndex, targets = [targetIndex] } of run.missedPrompts.toReversed()) {
    const known = missed.get(id);
    const word = words.find((word) => word.id === id);
    if (known) known.targets = [...new Set([...known.targets, ...targets])];
    else if (word) missed.set(id, { word, targets: [...targets] });
  }
  const last = run.status === 'lost' ? missed.get(run.word.id) : undefined;
  return last
    ? [last, ...[...missed.values()].filter((other) => other !== last)]
    : [...missed.values()];
}

// Marks the syllables that were asked for, unless that is the whole word
function markTargets(parts: string[], targets: number[]) {
  const all = targets.length >= parts.length;
  return parts.map((part, i) =>
    targets.includes(i) && !all ? `<em>${escape(part)}</em>` : escape(part),
  );
}
const spellings = (run: Run, word: ExerciseRow) =>
  word.syllables.map((s) => run.profile.format(s.transcription));
// Vietnamese writes its words the way they are spelled.
const spelledOut = (run: Run, word: ExerciseRow) =>
  word.syllables.every((s, i) => s.text === spellings(run, word)[i]);

// The report always names its word, because it stands below several.
export const reportLabel = (run: Run, word: ExerciseRow, language: string) =>
  `Report <span lang="${escape(language)}">${missedText(run, { word, targets: [] })}</span> <span aria-hidden="true">↗</span>`;

export function missedText(run: Run, { word, targets }: MissedWord) {
  return spelledOut(run, word)
    ? markTargets(spellings(run, word), targets).join(' ')
    : escape(word.syllables.map((s) => s.text ?? '').join(''));
}

function missedWordMarkup(run: Run, missed: MissedWord, language: string) {
  const { word, targets } = missed;
  // Spoken tones can differ from the spelling, which would then look like a mistake.
  const said =
    run.world === 'tone'
      ? targets
          .map((i) => word.syllables[i])
          .filter((s) => s.dictionaryTone !== undefined && s.dictionaryTone !== s.tone)
          .map((s) => toneDefinition(run.profile, s.tone).label.toLowerCase())
      : [];
  return /* HTML */ `<button class="missed-word" type="button" data-id="${escape(word.id)}">
    <span class="sr-only">Listen to </span
    ><b class="missed-word-text" lang="${escape(language)}">${missedText(run, missed)}</b>
    ${spelledOut(run, word) ? '' : `<span>${markTargets(spellings(run, word), targets).join(' ')}</span>`}
    ${said.length ? `<small>Said with ${escape(said.join(', '))}</small>` : ''}
    ${word.gloss ? `<small>${escape(word.gloss)}</small>` : ''}
    <span class="missed-word-play" aria-hidden="true">▶</span>
  </button>`;
}

const difficultyName = ({ config }: Run) => {
  const name = config.challenge === 'tide' ? config.difficulty : config.variant;
  return name[0].toUpperCase() + name.slice(1);
};

export function comparedWithBest(run: Run, previousBest: number | null) {
  if (previousBest === null || run.status === 'won') return '';
  const rail = run.world === 'tide';
  const difference = Math.abs(run.opened - previousBest);
  const [unit] = progressUnit(run.world, difference).split(' ');
  if (run.opened > previousBest)
    return `New best on ${difficultyName(run)}, ${difference} ${unit} ${rail ? 'further' : 'higher'}`;
  if (difference) return `${difference} ${unit} short of your best`;
  return run.opened ? 'Level with your best' : '';
}

export function bestFlagMarkup(run: Run, previousBest: number | null, ready: boolean) {
  if (previousBest === null || run.status === 'won') return '';
  const best = Math.max(previousBest, run.opened);
  if (!best) return '';
  const { x, y } = gaugeWindow(best);
  const place =
    run.world === 'tone'
      ? `on-tower" style="--x:${(x / 4.8).toFixed(2)}%;--y:${((y + 1.5) / 2.4).toFixed(2)}%`
      : 'in-sky';
  return `<span class="best-flag${ready ? '' : ' is-arriving'} ${place}">${run.opened > previousBest ? 'New' : 'Your'} best: ${best}</span>`;
}

export function runConclusionMarkup(
  run: Run,
  {
    ready,
    reward,
    previousBest,
    missed,
    language,
  }: {
    ready: boolean;
    reward: string;
    previousBest: number | null;
    missed: MissedWord[];
    language: string;
  },
) {
  const won = run.status === 'won';
  const rail = run.world === 'tide';
  const ending = ENDINGS[run.world];
  const score = `${run.opened} ${progressUnit(run.world, run.opened)}`;
  const misses = `${run.mistakes} ${run.mistakes === 1 ? 'miss' : 'misses'}`;
  const title = won
    ? ending.title
    : `<span class="sr-only">${rail ? 'Skyrail' : 'Tower'} run ended. </span>${score}`;
  const compared = comparedWithBest(run, previousBest);
  const disabled = ready ? '' : 'disabled';
  const home = /* HTML */ `<button
    class="${rail && won ? 'primary' : 'text-button'}"
    id="ending-home"
    type="button"
    ${disabled}
  >
    Back to Home
  </button>`;
  return /* HTML */ `<section
    class="run-conclusion ${ready ? '' : 'is-arriving'}"
    aria-labelledby="run-end-title"
  >
    <h2 id="run-end-title" tabindex="-1">${title}</h2>
    ${won ? `<p>${ending.text}</p><p>${score} · ${misses}</p>` : ''}
    ${compared ? `<p class="run-result">${compared}</p>` : ''}
    ${reward ? '<p class="homecoming-message" role="status">' + escape(reward) + '</p>' : ''}
    ${
      missed.length
        ? /* HTML */ `<details class="missed-words">
            <summary>Words you missed (${missed.length})</summary>
            <div class="missed-word-grid">
              ${missed.map((word) => missedWordMarkup(run, word, language)).join('')}
            </div>
            <div class="missed-word-actions">
              <button class="secondary" id="practise-mistakes" type="button" ${disabled}>
                Practice your mistakes
              </button>
              <a
                class="recording-report text-button"
                href="${escape(recordingIssueUrl(missed[0].word, run.profile, run.config))}"
                target="_blank"
                rel="noopener"
                >${reportLabel(run, missed[0].word, language)}</a
              >
            </div>
          </details>`
        : ''
    }
    <div class="results-actions">
      ${rail && won ? home : `<button class="primary" id="retry-run" type="button" ${disabled}>${won ? 'A new adventure' : 'Try again'} →</button>`}
      <button class="secondary" id="share-score" type="button" aria-live="polite" ${disabled}>
        Share
      </button>
      ${rail && won ? '' : home}
    </div>
  </section>`;
}
