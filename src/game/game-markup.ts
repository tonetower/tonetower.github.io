import { gameFeedback, type FeedbackState } from './game-feedback.ts';
import { toneCoverMarkup } from '../ui/tone-cover.ts';
import type { Run, LanguageProfile, ControllerPhase } from '../types.ts';
import { escape, errorMessage } from '../ui/dom.ts';
import { answerObject, doorSlots, progressUnit, worldScene } from '../world/worlds.ts';
import { textLanguage } from '../languages/text-language.ts';
import { toneDefinition, toneLabel, toneSymbolMarkup } from '../ui/tone-presentation.ts';
import { challenges } from './game-core.ts';
import { ENDINGS } from './story.ts';

const pauseButtonMarkup =
  '<button class="quiet" id="pause-run" type="button" aria-label="Pause game" aria-keyshortcuts="Escape" title="Pause game"></button>';

export const doorArrowKeys: Partial<Record<number, readonly (readonly string[])[]>> = {
  2: [['ArrowLeft'], ['ArrowRight']],
  3: [['ArrowLeft'], ['ArrowUp', 'ArrowDown'], ['ArrowRight']],
  4: [['ArrowUp'], ['ArrowRight'], ['ArrowLeft'], ['ArrowDown']],
  5: [['ArrowUp'], [], ['ArrowLeft'], ['ArrowDown'], ['ArrowRight']],
};
const arrowSymbols: Partial<Record<string, string>> = {
  ArrowLeft: '←',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowRight: '→',
};

export const typingButtonsLabel = (visible: boolean) =>
  (visible ? 'Hide' : 'Show') + ' typing buttons';

interface Presentation {
  run: Run;
  phase: ControllerPhase;
  profile: LanguageProfile;
  paused: boolean;
  inputValue: string;
  message: string;
  answering: () => boolean;
  choosingTone: () => boolean;
  script: string;
  typingButtons: boolean;
  unveiling: boolean;
}
export function createGameMarkup(state: () => Presentation) {
  const isTide = () => state().run.config.challenge === 'tide';
  function progressMarkup() {
    const { run } = state();
    const drill = run.config.practice && run.config.format === 'drill',
      finite = drill && run.goal !== 'endless';
    const label = drill
      ? run.attempts + (finite ? ' / ' + run.goal : '')
      : run.opened + ' ' + progressUnit(run.world, run.opened);
    return '<span class="game-progress-label" role="status">' + label + '</span>';
  }
  function lifeLabel() {
    const { lives, maxLives } = state().run;
    return lives === null ? 'Unlimited attempts' : `${lives} of ${maxLives} lives remaining`;
  }
  function controlsMarkup() {
    const { run } = state();
    const title = run.config.practice
      ? isTide()
        ? run.config.variant === 'full'
          ? 'Practice spelling + tones'
          : 'Practice spelling'
        : 'Practice tones'
      : challenges[run.config.challenge].title;
    return /* HTML */ `<div class="game-controls">
      <div class="game-readout sr-only">
        <h1>${escape(title)}</h1>
        <div class="scene-status">
          <span>${lifeLabel()}</span>
          ${run.config.practice ? '' : progressMarkup()}
        </div>
        ${isTide() && !run.config.practice ? '<div class="rail-clock">Time remaining <strong id="countdown"></strong></div>' : ''}
      </div>
    </div>`;
  }
  function concealedMarkup(text: string, index: number, reveal: boolean) {
    const { profile, unveiling } = state();
    const letters = [...text],
      plain = profile.withoutTones(letters[index]);
    return (
      escape(letters.slice(0, index).join('')) +
      // The cover clears a hat, a horn or the dot of an i, and the tail of a y.
      '<span class="tone-carrier' +
      ('ăâêôi'.includes(plain) ? ' is-tall' : 'ơư'.includes(plain) ? ' is-horned' : '') +
      (plain === 'y' ? ' is-deep' : '') +
      '">' +
      escape(letters[index]) +
      (!reveal || unveiling ? toneCoverMarkup(reveal) : '') +
      '</span>' +
      escape(letters.slice(index + 1).join(''))
    );
  }
  function promptMarkup(reveal: boolean, showPause: boolean) {
    const { run, profile, script } = state();
    const rail = isTide();
    // Every syllable of a word hides its tone, so its neighbours give nothing away.
    const concealed = run.word.syllables.map((s) =>
      rail ? null : (profile.concealTone?.(s.text ?? '') ?? null),
    );
    const covered = concealed.some(Boolean);
    // The written word is the answer. One syllable stays as a clue until the second stretch.
    const gaps = Boolean(rail && profile.concealWord);
    const gapAt = (i: number) =>
      gaps && !reveal && (run.targets.includes(i) || (!run.config.practice && run.opened >= 20));
    const meaning =
      gaps && !reveal
        ? profile.concealWord?.(run.word.gloss ?? '', run.word.text)
        : covered && !reveal && run.word.gloss
          ? (profile.concealMeaning?.(run.word.gloss) ?? run.word.gloss)
          : run.word.gloss;
    // A written word is as wide as its letters; its size follows their count.
    const letters = covered
      ? run.word.syllables.reduce((n, s) => n + [...(s.text ?? '')].length, 0)
      : 0;
    // The longest tone name holds the answer's place, so revealing it moves nothing.
    const reservedTone = covered
      ? profile.toneDefinitions.reduce(
          (longest, { label }) => (label.length > longest.length ? label : longest),
          '',
        )
      : '';
    const replayKeys =
      rail && profile.spaceInAnswer
        ? ['ArrowUp', '↑']
        : rail && profile.allowWordSpaces
          ? ['Space', 'Space']
          : ['Space R', 'Space or R'];
    const wordLanguage = escape(textLanguage(profile, script));
    const syllables = run.word.syllables.length;
    const singleTarget = run.targets.length === 1;
    const listenLabel = '<span class="target-label">Listen here</span>';
    // After the answer, a syllable whose tone changes in speech shows both: bù → bú.
    const spoken = rail && reveal ? run.spokenParts() : null;
    const spokenAt = (i: number) => {
      const said = spoken?.[run.targets.indexOf(i)];
      return said && said !== run.word.syllables[i].transcription ? profile.format(said) : '';
    };
    return /* HTML */ `<div class="round-prompt">
      <div
        class="word-prompt"
        data-length="${syllables}"
        ${syllables >= 3 ? 'data-long="true"' : ''}
        ${gaps ? 'data-gaps' : ''}
        ${covered ? 'data-letters="' + letters + '"' : ''}
        style="--syllables:${syllables}${covered ? ';--letters:' + letters : ''}"
      >
        <div class="prompt-syllables">
          ${singleTarget ? '' : listenLabel}
          ${run.word.syllables
            .map((s, i) => {
              const target = run.targets.includes(i),
                hidden = concealed[i],
                reserved = !reveal && (rail || (hidden && target)),
                spelling = hidden
                  ? target
                    ? reveal
                      ? toneDefinition(profile, s.tone).label
                      : reservedTone
                    : ''
                  : gaps
                    ? ''
                    : rail || reveal
                      ? profile.format(s.transcription)
                      : profile.withoutTones(s.transcription);
              return /* HTML */ `<span class="prompt-syllable${target ? ' is-target' : ''}"
                >${target && singleTarget ? listenLabel : ''}<span
                  class="prompt-character"
                  lang="${wordLanguage}"
                  >${hidden ? concealedMarkup(reveal ? (s.text ?? '') : hidden.base, hidden.index, reveal) : gapAt(i) ? '<span class="prompt-gap" role="img" aria-label="hidden syllable"></span>' : escape(s.text)}</span
                ><span
                  class="prompt-romanization${reserved ? ' is-reserved' : ''}"
                  lang="${escape(profile.id + '-Latn')}"
                  ${reserved ? 'aria-hidden="true"' : ''}
                  >${spokenAt(i) ? `<span class="written-tone">${escape(spelling)}</span><span class="sr-only">, said </span><span aria-hidden="true"> → </span><b>${escape(spokenAt(i))}</b>` : spelling ? escape(spelling) : '&nbsp;'}</span
                ></span
              >`;
            })
            .join('')}
        </div>
      </div>
      <p class="prompt-gloss" lang="en"><span>${escape(meaning)}</span></p>
      <div class="prompt-actions">
        <button
          class="secondary"
          id="replay-word"
          type="button"
          aria-keyshortcuts="${replayKeys[0]}"
          title="Replay (${replayKeys[1]})"
        >
          <span class="replay-icon" aria-hidden="true">▶</span> Replay
        </button>
        ${showPause ? pauseButtonMarkup : ''}
      </div>
      ${!rail && profile.concealTone && reveal && run.word.syllables.some((s) => s.dictionaryTone !== undefined && s.dictionaryTone !== s.tone) ? '<p class="tone-explanation">Heard tones: ' + escape(run.word.syllables.map((s) => profile.toneDefinitions.find((d) => d.value === s.tone)?.label).join(' · ')) + '. Dictionary spelling: ' + escape(profile.format(run.word.transcription || run.word.syllables.map((s) => s.transcription).join(' '))) + '. Tone Tower follows this recording; Skyrail uses dictionary spelling.</p>' : ''}
    </div>`;
  }
  function toneButtons(floor: number) {
    const { run, phase, profile, choosingTone } = state();
    const slots = doorSlots(run.choices.length, floor).map(
      ([x, y, w, h]) => `--x:${x};--width:${w};top:${y / 2.4}%;height:${h / 2.4}%`,
    );
    return run.choices
      .map((t, index) => {
        const tone = toneDefinition(profile, t);
        const name = profile.toneNotation === 'marks' ? tone.label : tone.name;
        const arrows = doorArrowKeys[run.choices.length]?.[index] ?? [];
        const symbols = arrows.map((key) => arrowSymbols[key]).join(' ');
        const number = profile.tones.indexOf(t) + 1;
        const correct = (phase === 'correct' || phase === 'landing') && t === run.word.tone;
        const drop = correct && run.lastResult?.kind === 'correct' && run.lastResult.heartDrop;
        return /* HTML */ `<button
          style="${slots[index]}"
          type="button"
          class="tone-door ${correct ? 'is-correct' : ''} ${drop ? 'has-heart-drop' : ''} ${phase === 'review' && t === run.word.tone ? 'is-answer' : ''} ${phase === 'review' && t === run.lastAnswer ? 'is-wrong' : ''}"
          data-tone="${t}"
          aria-label="${phase === 'review' && t === run.word.tone ? 'Correct answer: ' : phase === 'review' && t === run.lastAnswer ? 'Your choice: ' : 'Choose '}${escape(toneLabel(profile, t))}"
          aria-keyshortcuts="${[...arrows, number].join(' ')}"
          ${!choosingTone() ? 'disabled' : ''}
        >
          ${toneSymbolMarkup(profile, t)}<span class="tone-name"
            >${phase === 'review' && t === run.lastAnswer ? '✕ Your choice' : phase === 'review' && t === run.word.tone ? '✓ Correct' : escape(name)}</span
          ><kbd class="door-key" aria-hidden="true">${symbols ? `${symbols} · ` : ''}${number}</kbd>
        </button>`;
      })
      .join('');
  }
  function answerLabel() {
    const { run, profile } = state();
    const focus = run.config.practice ? run.config.spellingFocus : 'full';
    const spelling =
      focus === 'initials'
        ? 'Initials'
        : focus === 'finals'
          ? 'Finals'
          : (profile.spellingName ?? profile.romanization);
    const target =
      run.targets.length === 1
        ? 'the highlighted syllable' +
          (profile.concealWord ? '' : ', ' + run.word.syllables[run.targets[0]].text)
        : 'the whole word';
    return `${spelling} for ${target}`;
  }
  function typedForm(reviewActions: string) {
    const { run, phase, profile, paused, inputValue, message, answering, typingButtons } = state();
    if (!isTide()) return '';
    const full = run.config.variant === 'full',
      focus = run.config.practice ? run.config.spellingFocus : 'full',
      helpers = profile.typingHelpers.filter((helper) => full || helper.letter);
    return /* HTML */ `<form id="typed-form" class="form-controls">
      <label class="sr-only" for="transcription-answer">${escape(answerLabel())}</label>
      <div class="rail-answer-controls">
        <div class="answer-input-row">
          <input
            id="transcription-answer"
            name="answer"
            type="text"
            value="${escape(inputValue)}"
            ${focus === 'initials' ? 'placeholder="Initials"' : focus === 'finals' ? 'placeholder="Finals"' : ''}
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            enterkeyhint="go"
            aria-describedby="input-status"
            ${paused || !['listening', 'answering', 'correct'].includes(phase) ? 'disabled' : ''}
          />${helpers.length ? '<button class="quiet" id="toggle-typing" type="button" aria-label="Typing buttons" aria-controls="typing-tools" aria-expanded="' + typingButtons + '" title="' + typingButtonsLabel(typingButtons) + '"><svg viewBox="0 0 24 16" aria-hidden="true"><path d="M1 1h22v14H1zM5 5h1M9 5h1M14 5h1M18 5h1M5 8h1M9 8h1M14 8h1M18 8h1M7 11.5h10"/></svg></button>' : ''}<button
            class="primary"
            id="check-answer"
            type="submit"
            ${!answering() ? 'disabled' : ''}
          >
            ${run.config.practice ? 'Check spelling' : 'Build bridge'}
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <div class="rail-review-actions">${reviewActions}</div>
      </div>
      ${helpers.length ? '<div class="typing-tools' + (helpers.some((helper) => helper.letter) ? ' has-letters' : '') + '" id="typing-tools"' + (typingButtons ? '' : ' hidden') + ' role="group" aria-label="' + escape(profile.spellingName ?? profile.romanization) + ' typing helpers">' + helpers.map((helper) => '<button type="button" data-insert="' + escape(helper.value) + '" aria-label="' + escape(helper.description) + '">' + escape(helper.label) + '</button>').join('') + '</div>' : ''}
      <p id="input-status" class="game-message" role="status">${escape(message)}</p>
    </form>`;
  }

  function layout(
    options: FeedbackState & {
      manualPause: boolean;
      position: number;
      presentation: string;
      recovery: string;
      victoryMessage: (run: Run) => string;
    },
  ) {
    const snapshot = state();
    const { run, phase, paused } = snapshot;
    const { manualPause, position, presentation, recovery, terminal, towerReady, victoryMessage } =
      options;
    const { continueActions, recordingReport, stopTalk, towerEnding, pauseMarkup, feedback } =
      gameFeedback(snapshot, options);
    const inTowerLanding = !isTide() && phase === 'landing';
    const actions = continueActions();
    return /* HTML */ `<div
      class="game-layout"
      tabindex="-1"
      data-outcome="${presentation}"
      data-terminal="${terminal}"
      data-landing="${phase === 'landing'}"
    >
      ${controlsMarkup()}
      <div class="scene-question" tabindex="-1">
        ${promptMarkup(['review', 'correct', 'landing'].includes(phase), manualPause)} ${stopTalk()}
        ${feedback()} ${towerEnding()}
      </div>
      <div class="scene-frame">
        ${worldScene(run.config.challenge, { position, phase: paused ? 'paused' : phase, content: isTide() ? '' : toneButtons(position - 1) + (actions ? `<div class="scene-review-action">${actions}</div>` : ''), count: run.choices.length })}
      </div>
      ${isTide() ? /* HTML */ `<div class="typing-slot">${typedForm(actions)}</div>` : ''}
      <div class="game-panel">
        ${terminal ? runConclusionMarkup(run, towerReady, victoryMessage(run), recordingReport()) : ''}
        <div class="game-actions">
          ${run.config.practice ? progressMarkup() : ''}
          ${run.config.practice && run.status === 'playing' ? '<button class="quiet" id="finish-practice" type="button">Finish practice</button>' : ''}
        </div>
        <div id="audio-error" class="error" role="alert"></div>
        <p id="recovery-status" class="small" role="status" ${recovery ? '' : 'hidden'}>
          ${escape(recovery)}
        </p>
        ${!isTide() && !inTowerLanding && !terminal ? `<p class="small keyboard">${phase === 'listening' || phase === 'answering' ? `Choose a tone with the keys shown on its ${answerObject(position - 1)}. ` : ''}Replay with <kbd>Space</kbd> or <kbd>R</kbd>.</p>` : ''}
      </div>
      <p id="audio-status" class="game-message sr-only" role="status"></p>
      ${pauseMarkup()}
    </div>`;
  }
  return { layout, answerLabel };
}

export function endingWord(run: Run) {
  return run.word.syllables
    .map((s) => {
      const spelling = run.world === 'tide' ? run.profile.format(s.transcription) : s.transcription;
      return s.text === spelling ? s.text : s.text + ' ' + spelling;
    })
    .join(' · ');
}

function runConclusionMarkup(run: Run, ready: boolean, reward: string, report: string) {
  const won = run.status === 'won';
  const rail = run.world === 'tide';
  const ending = ENDINGS[run.world];
  const title = won ? ending.title : rail ? 'Skyrail run ended.' : 'Tower run ended.';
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
    ${won ? `<p>${ending.text}</p>` : ''}
    <p>
      ${run.opened} ${progressUnit(run.world, run.opened)} · ${run.mistakes}
      ${run.mistakes === 1 ? 'miss' : 'misses'}
    </p>
    ${reward ? '<p class="homecoming-message" role="status">' + escape(reward) + '</p>' : ''}
    ${
      !won
        ? /* HTML */ `<p class="ending-word">
            <span class="ending-word-text">${escape(endingWord(run))}</span>
            <button class="text-button" id="ending-replay" type="button">
              ▶ Listen again <kbd>Space</kbd>
            </button>
            ${report}
          </p>`
        : ''
    }
    <div class="results-actions">
      ${rail && won ? home : `<button class="primary" id="retry-run" type="button" ${disabled}>${won ? 'A new adventure' : 'Try again'} →</button>`}
      <button class="secondary" id="share-score" type="button" aria-live="polite" ${disabled}>
        Share
      </button>
      ${!rail && !won ? `<button class="secondary" id="ending-practice" type="button" ${disabled}>Practice this tone combination</button>` : ''}
      ${run.missedPrompts.length ? `<button class="secondary" id="practise-mistakes" type="button" ${disabled}>Practice your mistakes</button>` : ''}
      ${rail && won ? '' : home}
    </div>
  </section>`;
}

export function interruptionMarkup(run: Run, error: unknown) {
  return /* HTML */ `<section class="game-panel">
    <p class="eyebrow">Recording unavailable</p>
    <h1 tabindex="-1">We couldn’t find the next recording.</h1>
    <p>${escape(errorMessage(error))}</p>
    <p>Your score has not changed.</p>
    <button class="primary" id="interrupted-home" type="button">Return home</button
    >${run.config.practice ? '<button class="secondary" id="interrupted-finish" type="button">Finish practice</button>' : ''}
  </section>`;
}
