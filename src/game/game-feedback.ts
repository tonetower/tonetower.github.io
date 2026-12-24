import type { Run, LanguageProfile, ControllerPhase } from '../types.ts';
import { toneLabel } from '../ui/tone-presentation.ts';
import { recordingIssueUrl } from '../ui/recording-report.ts';
import type { StopTalk } from './new-year.ts';
import { escape } from '../ui/dom.ts';
import { progressUnit } from '../world/worlds.ts';

export interface FeedbackState {
  audioFailed: boolean;
  timedPrompt: boolean;
  terminal: boolean;
  towerReady: boolean;
  exitConfirmation: { title: string; message: string; action: string } | null;
  sideways: boolean;
  // What is said at a stop
  talk: StopTalk | null;
}
export function gameFeedback(
  {
    run,
    profile,
    phase,
    paused,
  }: {
    run: Run;
    profile: LanguageProfile;
    phase: ControllerPhase;
    paused: boolean;
  },
  {
    audioFailed,
    timedPrompt,
    terminal,
    towerReady,
    exitConfirmation,
    sideways,
    talk,
  }: FeedbackState,
) {
  const isTide = run.config.challenge === 'tide';
  const towerTerminal = !isTide && run.status !== 'playing';
  const said = (value: unknown) => {
    const tone = profile.tones.find((tone) => tone === value);
    return tone === undefined ? String(value) : toneLabel(profile, tone);
  };
  function railFeedback() {
    const review = phase === 'review';
    const spoken = review && run.spokenParts();
    const text = audioFailed
      ? timedPrompt
        ? 'Recording unavailable. The clock is still running. Replay to retry.'
        : 'Recording unavailable. Replay to retry.'
      : review
        ? (run.lastFailure === 'timeout' ? 'Time’s up. The answer is ' : 'The answer is ') +
          run.targets.map((i) => profile.format(run.word.syllables[i].transcription)).join(' ') +
          (spoken ? ', said ' + spoken.map(profile.format).join(' ') : '')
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
  function continueActions() {
    if (talk) return towerContinue('Continue <kbd>Enter</kbd>');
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
  // At a stop the two newest guests, and sometimes the sprout, talk in the box of the word.
  function stopTalk() {
    if (!talk) return '';
    const [first, second, sprout] = talk.lines;
    return /* HTML */ `<section class="stop-talk" aria-labelledby="landing-title">
      <div class="stop-line"><h2 id="landing-title" tabindex="-1">${first}</h2></div>
      <div class="stop-line"><p>${second}</p></div>
      ${sprout ? `<div class="stop-line"><p>${sprout}</p></div>` : ''}
    </section>`;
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
    const notice =
      exitConfirmation ??
      (sideways && {
        title: 'Turn your phone upright',
        message: 'The games need the height of your screen.',
        action: null,
      });
    return /* HTML */ `<section
      class="pause-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div class="pause-card">
        <p class="eyebrow">Paused</p>
        <h2 id="pause-title">${escape((notice && notice.title) || 'Run paused.')}</h2>
        <p>
          ${escape((notice && notice.message) || (timedPrompt ? 'The clock is still running.' : 'Resume when you’re ready.'))}
        </p>
        ${notice && timedPrompt ? '<p>The clock is still running.</p>' : ''}
        <div class="game-actions">
          <button class="primary" id="resume-game" type="button">
            ${sideways && !exitConfirmation ? 'Play sideways' : 'Resume'}
            <span aria-hidden="true">→</span></button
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
    continueActions,
    recordingReport,
    stopTalk,
    towerEnding,
    pauseMarkup,
    feedback: isTide ? railFeedback : towerFeedback,
  };
}
