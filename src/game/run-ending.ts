import type { ExerciseRow, Run, Tone } from '../types.ts';
import { escape } from '../ui/dom.ts';
import { recordingIssueUrl } from '../ui/recording-report.ts';
import { toneLabel, toneSymbolMarkup } from '../ui/tone-presentation.ts';
import { gaugeWindow } from '../world/tower-details.ts';
import { answerObject, progressUnit } from '../world/worlds.ts';
import { spokenTranscription } from './game-core.ts';
import { ENDINGS, LOST } from './story.ts';

export interface MissedWord {
  word: ExerciseRow;
  targets: number[];
  answer?: Tone;
}

// The latest miss first
export function missedWords(run: Run, words: readonly ExerciseRow[]): MissedWord[] {
  return run.missedPrompts.toReversed().flatMap(({ id, targetIndex, targets, answer }) => {
    const word = words.find((word) => word.id === id);
    return word ? [{ word, targets: targets ?? [targetIndex], answer }] : [];
  });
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

// A syllable whose tone changes in speech shows both: bù → bú.
function spellingMarkup({ profile }: Run, { word, targets }: MissedWord) {
  const all = targets.length >= word.syllables.length;
  return word.syllables
    .map((syllable, i) => {
      const spoken = spokenTranscription(syllable, profile);
      const written = escape(profile.format(syllable.transcription));
      const text =
        spoken === syllable.transcription
          ? written
          : `${written}<span class="sr-only">, said </span><span aria-hidden="true"> → </span>${escape(profile.format(spoken))}`;
      return targets.includes(i) && !all ? `<em>${text}</em>` : text;
    })
    .join(' ');
}

function pickedMarkup({ profile, world }: Run, { answer }: MissedWord) {
  if (world === 'tide')
    return answer === undefined
      ? 'No answer'
      : `You typed <b lang="${escape(profile.id + '-Latn')}">${escape(answer)}</b>`;
  const picked = profile.tones.find((tone) => tone === answer);
  if (picked === undefined) return '';
  return `You picked <span class="sr-only">${escape(toneLabel(profile, picked))}</span>${toneSymbolMarkup(profile, picked)}`;
}

function missedWordMarkup(run: Run, missed: MissedWord, language: string) {
  const { word } = missed;
  return /* HTML */ `<li>
    <button class="missed-word" type="button" data-id="${escape(word.id)}">
      <span class="missed-word-play" aria-hidden="true">▶</span>
      <span class="missed-word-answer"
        ><span class="sr-only">Listen to </span
        ><b class="missed-word-text" lang="${escape(language)}">${missedText(run, missed)}</b>
        ${spelledOut(run, word) ? '' : `<span class="missed-word-spelling">${spellingMarkup(run, missed)}</span>`}
        ${word.gloss ? `<small>${escape(word.gloss)}</small>` : ''}
      </span>
      <span class="missed-word-picked">${pickedMarkup(run, missed)}</span>
    </button>
  </li>`;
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

export function lostLine(run: Run, previousBest: number | null, runs: number) {
  const { lines, best } = LOST[run.world];
  if (previousBest !== null && run.opened > previousBest) return best;
  return lines[runs % lines.length].replace('{door}', answerObject(run.opened));
}

export function runConclusionMarkup(
  run: Run,
  {
    ready,
    reward,
    missed,
    language,
    previousBest,
    runs,
  }: {
    ready: boolean;
    reward: string;
    missed: MissedWord[];
    language: string;
    previousBest: number | null;
    // How many runs of this game came before
    runs: number;
  },
) {
  const won = run.status === 'won';
  const rail = run.world === 'tide';
  const ending = ENDINGS[run.world];
  const score = `${run.opened} ${progressUnit(run.world, run.opened)}`;
  const misses = `${run.mistakes} ${run.mistakes === 1 ? 'miss' : 'misses'}`;
  const title = won
    ? ending.title
    : `<span class="sr-only">${rail ? 'Skyrail' : 'Tower'} run ended. </span>${lostLine(run, previousBest, runs)}`;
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
    ${won ? `<p>${ending.text}</p><p>${score} · ${misses}</p>` : `<p class="run-score">${score}</p>`}
    ${reward ? '<p class="homecoming-message" role="status">' + escape(reward) + '</p>' : ''}
    <div class="results-actions">
      ${rail && won ? home : `<button class="primary" id="retry-run" type="button" ${disabled}>${won ? 'A new adventure' : 'Try again'} →</button>`}
      <button class="secondary" id="share-score" type="button" aria-live="polite" ${disabled}>
        Share
      </button>
      ${rail && won ? '' : home}
    </div>
    ${
      missed.length
        ? /* HTML */ `<details class="missed-words">
            <summary>Words you missed (${missed.length})</summary>
            <ol class="missed-word-list">
              ${missed.map((word) => missedWordMarkup(run, word, language)).join('')}
            </ol>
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
  </section>`;
}
