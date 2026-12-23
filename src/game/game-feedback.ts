import type { Run, LanguageProfile, ControllerPhase, GuestName } from '../types.ts';
import { toneLabel } from '../ui/tone-presentation.ts';
import { recordingIssueUrl } from '../ui/recording-report.ts';
import { giftNews } from '../world/home-gifts.ts';
import { guestsAfter } from './new-year.ts';
import { STOPS, guestList } from './story.ts';
import { RAIL_TRAINS } from '../world/skyrail-tram.ts';
import { escape } from '../ui/dom.ts';
import { answerObject, districts, progressUnit } from '../world/worlds.ts';

export interface FeedbackState {
  audioFailed: boolean;
  timedPrompt: boolean;
  terminal: boolean;
  towerReady: boolean;
  exitConfirmation: { title: string; message: string; action: string } | null;
}
export function gameFeedback(
  {
    run,
    profile,
    phase,
    paused,
    guests,
  }: {
    run: Run;
    profile: LanguageProfile;
    phase: ControllerPhase;
    paused: boolean;
    guests: readonly GuestName[];
  },
  { audioFailed, timedPrompt, terminal, towerReady, exitConfirmation }: FeedbackState,
) {
  const isTide = run.config.challenge === 'tide';
  const towerTerminal = !isTide && run.status !== 'playing';
  const said = (value: unknown) => {
    const tone = profile.tones.find((tone) => tone === value);
    return tone === undefined ? String(value) : toneLabel(profile, tone);
  };
  function railFeedback() {
    const review = phase === 'review';
    const text = audioFailed
      ? timedPrompt
        ? 'Recording unavailable. The clock is still running. Replay to retry.'
        : 'Recording unavailable. Replay to retry.'
      : review
        ? (run.lastFailure === 'timeout' ? 'Time’s up. The answer is ' : 'The answer is ') +
          run.targets.map((i) => profile.format(run.word.syllables[i].transcription)).join(' ')
        : '';
    return feedbackMarkup('rail', text);
  }
  function recordingReport() {
    if (phase !== 'review') return '';
    return /* HTML */ `<a
      class="recording-report text-button"
      href="${escape(recordingIssueUrl(run.word, profile, run.config))}"
      target="_blank"
      rel="noopener"
      >Report recording <span aria-hidden="true">↗</span></a
    >`;
  }
  function reviewActions() {
    const practiceComplete = isTide && run.config.practice && run.status !== 'playing';
    if (!practiceComplete && (phase !== 'review' || run.status !== 'playing')) return '';
    const label = practiceComplete
      ? 'See results'
      : run.config.practice
        ? 'Next recording'
        : isTide
          ? 'Ride on'
          : 'Try the next sound';
    return /* HTML */ `${recordingReport()}<button class="primary" id="continue-game" type="button">
        ${label} <kbd>Enter</kbd> →
      </button>`;
  }
  function railInterlude() {
    if (!isTide || phase !== 'landing' || terminal) return '';
    const boarded = guests.slice(guestsAfter(run.opened) - 1, guestsAfter(run.opened));
    return (
      '<section class="rail-interlude"><span class="eyebrow">' +
      escape(districts.tide[run.stage].name) +
      '</span><h2>' +
      guestList(boarded) +
      ' is aboard.</h2><p class="stop-story">' +
      STOPS.tide[run.opened] +
      '</p><p>' +
      RAIL_TRAINS[run.stage] +
      ' train · ' +
      (run.timeLimit() ? Math.round(run.timeLimit() / 1000) + 's per word' : 'untimed') +
      '<br>Next: type ' +
      (run.wholeWords ? 'the whole word' : 'the highlighted syllable') +
      '.' +
      (run.lives === null ? '' : ' All lives restored.') +
      '</p>' +
      towerContinue('Depart when ready') +
      '</section>'
    );
  }
  function towerContinue(label: string) {
    return (
      '<button class="primary" id="continue-game" type="button" ' +
      (!towerReady ? 'disabled' : '') +
      '>' +
      label +
      ' →</button>'
    );
  }
  function towerInterlude() {
    const available =
        run.config.practice && run.config.format === 'drill'
          ? run.config.choices
          : Math.min(run.config.tones.length, profile.stageChoices[run.stage]),
      nextChoices = profile.choiceCounts.filter((n) => n <= available).at(-1),
      answers = `${nextChoices} ${answerObject(run.opened)}s`;
    return /* HTML */ `<section class="tower-interlude" aria-labelledby="landing-title">
      <div>
        <span class="eyebrow">LANDING ${run.opened}</span>
        <h2 id="landing-title" tabindex="-1">
          ${guestList(guests.slice(guestsAfter(run.opened) - 2, guestsAfter(run.opened)))} saw your
          light.
        </h2>
        <p class="stop-story">${STOPS.tone[run.opened]}</p>
        <p>
          ${run.lives === null ? '' : 'All lives restored.'} Next:
          ${escape(districts.tone[run.stage].name)}, ${answers}.
          ${run.config.practice ? '' : giftNews[run.opened]}
        </p>
      </div>
      ${towerContinue('Continue when ready')}
    </section>`;
  }
  function towerEnding() {
    if (!towerTerminal || terminal) return '';
    const won = run.status === 'won',
      practice = run.config.practice && run.status === 'complete';
    return (
      '<section class="tower-run-end" aria-labelledby="tower-end-title"><span class="eyebrow">' +
      (practice ? 'PRACTICE TONES' : won ? '100 FLOORS · YOU REACHED THE TOP' : 'RUN ENDED') +
      '</span><h2 id="tower-end-title">' +
      (practice ? 'Practice complete.' : won ? 'The whole tower is alight.' : 'Tower run ended.') +
      '</h2><p>' +
      (won
        ? 'Take one last step into the open sky.'
        : run.cleared +
          ' ' +
          (practice ? 'correct answers' : progressUnit('tone', run.cleared)) +
          '.') +
      '</p><div class="results-actions">' +
      recordingReport() +
      towerContinue(
        practice ? 'See practice results' : won ? 'Step onto the roof' : 'Finish this climb',
      ) +
      '</div></section>'
    );
  }
  function towerFeedback() {
    const review = phase === 'review';
    const text = audioFailed
      ? 'Recording unavailable. Replay to retry, or replace this word.'
      : review
        ? (run.lastFailure === 'timeout'
            ? 'Time’s up'
            : towerTerminal
              ? 'Not quite'
              : 'You chose ' + said(run.lastAnswer)) +
          '. The correct tone is ' +
          said(run.word.tone) +
          '.'
        : '';
    return feedbackMarkup('tower', text);
  }
  function feedbackMarkup(world: 'tower' | 'rail', text: string) {
    const review = phase === 'review';
    const action =
      audioFailed && !timedPrompt
        ? '<button class="primary ' +
          world +
          '-continue" id="replace-recording" type="button">Replace word →</button>'
        : '';
    return (
      '<div class="game-feedback ' +
      world +
      '-feedback' +
      (review && !audioFailed ? ' sr-only' : '') +
      '" role="status" data-feedback="' +
      (audioFailed || review ? 'error' : 'neutral') +
      '"><span id="' +
      world +
      '-message">' +
      escape(text) +
      '</span>' +
      action +
      '</div>'
    );
  }
  function pauseMarkup() {
    if (!paused) return '';
    return /* HTML */ `<section
      class="pause-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div class="pause-card">
        <p class="eyebrow">Paused</p>
        <h2 id="pause-title">${escape(exitConfirmation?.title ?? 'Run paused.')}</h2>
        <p>
          ${escape(exitConfirmation?.message ?? (timedPrompt ? 'The clock is still running.' : 'Resume when you’re ready.'))}
        </p>
        ${exitConfirmation && timedPrompt ? '<p>The clock is still running.</p>' : ''}
        <div class="game-actions">
          <button class="primary" id="resume-game" type="button">
            Resume <span aria-hidden="true">→</span></button
          >${run.config.practice && !exitConfirmation ? '<button class="secondary" id="finish-paused-practice" type="button">Finish practice</button>' : ''}<button
            class="quiet"
            id="end-run"
            type="button"
          >
            ${escape(exitConfirmation?.action ?? 'End run & return')}
          </button>
        </div>
      </div>
    </section>`;
  }
  return {
    reviewActions,
    recordingReport,
    railInterlude,
    towerInterlude,
    towerEnding,
    pauseMarkup,
    feedback: isTide ? railFeedback : towerFeedback,
  };
}
