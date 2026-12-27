import { renderGameView, setGameOutcome } from './game-view.ts';
import { recordingIssueUrl } from '../ui/recording-report.ts';
import { missedText, missedWords, reportLabel } from './run-ending.ts';
import {
  createGameMarkup,
  doorArrowKeys,
  interruptionMarkup,
  typingButtonsLabel,
} from './game-markup.ts';
import { textLanguage } from '../languages/text-language.ts';
import { query, queryAll } from '../ui/dom.ts';
import { toneDefinition } from '../ui/tone-presentation.ts';
import type {
  Challenge,
  Run,
  RunInput,
  RunResult,
  ExerciseRow,
  LanguageProfile,
  AudioPlayer,
  Tone,
  ControllerPhase,
  GameScene,
  FailureReason,
  RunCheckpoint,
} from '../types.ts';
import { createCountdown, type CountdownOptions, type Timer } from './countdown.ts';
import { requireProfile } from '../languages/profile.ts';
import { challenges, createRun } from './game-core.ts';
import { newYearGuests, talkAt } from './new-year.ts';
import { animateWorld } from '../world/world-runtime.ts';

interface ExitConfirmation {
  title: string;
  message: string;
  action: string;
  confirm: () => void;
}
interface ControllerOptions {
  profile: LanguageProfile;
  app: HTMLElement;
  player: AudioPlayer;
  siteHeader?: HTMLElement;
  words: ExerciseRow[];
  script?: string;
  onFinish?: (run: Run) => void;
  onShare?: (run: Run, button: HTMLElement) => void;
  onCheckpoint?: (checkpoint: RunCheckpoint) => void;
  onDiscard?: (run: Run) => void;
  onAnswer?: (run: Run) => void;
  // A question has been decided, after this many seconds on the clock, if there was one
  onScored?: (run: Run, seconds: number | null) => void;
  onAudioError?: () => void;
  typingButtons?: boolean;
  onTypingButtons?: (visible: boolean) => void;
  recoveryWarning?: () => string;
  victoryMessage?: (run: Run) => string;
  // How many runs of a game were played before
  runsBefore?: (world: Challenge) => number;
  // The best earlier result at the difficulty of a run
  bestBefore?: (run: Run) => number | null;
  onRetry?: (config: RunInput) => void;
  onHome?: () => void;
  onPractice?: (run: Run) => void;
  environment?: CountdownOptions & {
    document?: Document;
    animateWorld?: typeof animateWorld;
    heartRandom?: () => number;
  };
}
export function createGameController({
  profile,
  app,
  player,
  siteHeader,
  words,
  script: initialScript = profile.defaultScript,
  onFinish = () => {},
  onShare = () => {},
  onCheckpoint = () => {},
  onDiscard = () => {},
  onAnswer = () => {},
  onScored = () => {},
  onAudioError = () => {},
  typingButtons: initialTypingButtons = true,
  onTypingButtons = () => {},
  recoveryWarning = () => '',
  victoryMessage = () => '',
  runsBefore = () => 0,
  bestBefore = () => null,
  onRetry = () => {},
  onHome = () => {},
  onPractice = () => {},
  environment = {},
}: ControllerOptions) {
  requireProfile(profile);
  const doc = environment.document ?? globalThis.document;
  const now = environment.now ?? Date.now;
  const later = environment.setTimeout ?? globalThis.setTimeout;
  const cancel = environment.clearTimeout ?? globalThis.clearTimeout;
  const animateScene = environment.animateWorld ?? animateWorld;
  let run!: Run;
  let phase: ControllerPhase = 'idle',
    active = false,
    paused = false,
    reloadPause = false,
    // The phone is held sideways: 'paused' if that stopped the run, 'noted' if it had stopped before
    sideways: 'paused' | 'noted' | null = null,
    attached = false;
  let generation = 0,
    audioGeneration = 0,
    auto: Timer | null = null,
    audioReady = false,
    audioFailed = false,
    promptPlaybackStarted = false;
  let inputValue = '',
    message = '',
    towerReady = true,
    outcome: RunResult | null = null,
    answeredPosition = 1,
    // Kept from the moment the run ends, because its own result is saved right after
    previousBest: number | null = null,
    earlierRuns = 0,
    reported: ExerciseRow | null = null;
  let exitConfirmation: ExitConfirmation | null = null,
    spaceTarget: HTMLElement | null = null,
    sceneAnimator: ReturnType<typeof animateWorld> | null = null,
    entryVisual = false;
  const guests = newYearGuests(profile);
  let script = initialScript,
    typingButtons = initialTypingButtons;
  const boundTyping = new WeakSet();
  const q = <S extends string>(selector: S) => query(app, selector);
  const qa = <S extends string>(selector: S) => queryAll(app, selector);
  const isTide = () => run?.config.challenge === 'tide';
  const terminal = () => !run.config.practice && run.status !== 'playing';
  const manualPause = () => !terminal() && (isTide() || run.timeLimit() > 0);
  const answering = () =>
    active && !paused && phase === 'answering' && audioReady && !audioFailed && !doc.hidden;
  const choosingTone = () =>
    active &&
    !isTide() &&
    !paused &&
    !doc.hidden &&
    !audioFailed &&
    !entryVisual &&
    (phase === 'answering' || (phase === 'listening' && promptPlaybackStarted)) &&
    run.promptState === 'ready';
  const clock = createCountdown({
    now,
    setTimeout: later,
    clearTimeout: cancel,
    onTick: updateClock,
    onExpire: () => fail('timeout'),
  });
  const timedPrompt = () => phase === 'answering' && clock.deadline !== null;
  const timedOut = () => phase === 'review' && run.lastFailure === 'timeout';
  function expirePrompt() {
    if (!active || !timedPrompt() || clock.remaining > 0) return false;
    fail('timeout');
    return true;
  }
  function checkpoint(deadline = run.promptState === 'ready' ? clock.deadline : null) {
    onCheckpoint({ run: run.snapshot(), deadline });
  }

  function cancelAuto() {
    if (auto !== null) cancel(auto);
    auto = null;
  }
  function stopPlayback() {
    audioGeneration++;
    player.stop();
  }
  function stop({ keepScene = false } = {}) {
    if (!keepScene) {
      sceneAnimator?.dispose();
      sceneAnimator = null;
    }
    generation++;
    cancelAuto();
    clock.clear();
    stopPlayback();
  }
  function attach() {
    if (attached) return;
    attached = true;
    doc.addEventListener('keydown', keydown, true);
    doc.addEventListener('keyup', keyup, true);
    doc.addEventListener('visibilitychange', visibility);
    app.addEventListener('pointerdown', keepTypingFocus);
  }
  function detach() {
    if (!attached) return;
    attached = false;
    doc.removeEventListener('keydown', keydown, true);
    doc.removeEventListener('keyup', keyup, true);
    doc.removeEventListener('visibilitychange', visibility);
    app.removeEventListener('pointerdown', keepTypingFocus);
  }
  function visibility() {
    spaceTarget = null;
    expirePrompt();
    if (active && doc.hidden && phase !== 'interrupted') pause();
  }
  function captureInput() {
    const input = q('#transcription-answer')!;
    if (input) inputValue = input.value;
  }
  function keepTypingFocus(event: PointerEvent) {
    // Let the action finish before a phone keyboard can close and move its target.
    if (
      event.button === 0 &&
      isTide() &&
      doc.activeElement === q('#transcription-answer') &&
      event.target instanceof Element &&
      event.target.closest('button, a[href]')
    )
      event.preventDefault();
  }
  function position() {
    const floor = phase === 'correct' || phase === 'landing' ? answeredPosition : run.opened + 1;
    return run.config.practice && run.config.format === 'drill'
      ? floor
      : Math.min(challenges[run.world].length, floor);
  }
  function presentation() {
    return paused
      ? 'paused'
      : audioFailed
        ? 'unavailable'
        : phase === 'review'
          ? run.lastFailure === 'timeout'
            ? 'timeout'
            : run.lastFailure === 'reveal'
              ? 'reveal'
              : 'wrong'
          : phase === 'correct' || phase === 'landing'
            ? 'success'
            : message && isTide()
              ? 'retry'
              : phase;
  }
  let unveiling = false;
  const { layout, answerLabel } = createGameMarkup(() => ({
    run,
    phase,
    profile,
    paused,
    inputValue,
    message,
    answering,
    choosingTone,
    script,
    typingButtons,
    unveiling,
  }));
  const towerStop = () => !isTide() && (phase === 'landing' || run.status !== 'playing');
  function unlockTowerStop() {
    cancelAuto();
    const own = generation,
      delay =
        run.config.practice || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          ? 0
          : phase === 'landing'
            ? 2400
            : 2800;
    auto = later(() => {
      auto = null;
      if (active && !paused && own === generation) {
        towerReady = true;
        render({ focus: terminal() && doc.activeElement === q('#run-end-title') });
      }
    }, delay);
  }
  function syncScene() {
    const scene = q('.world-scene')!;
    if (!scene) return;
    const sceneState: GameScene = {
      scene: isTide() ? 'rail' : 'tone',
      ending: terminal() ? run.status : null,
      progress: run.opened,
      count: run.choices.length,
      guests,
      tones: run.targets.map((i) => toneDefinition(profile, run.word.syllables[i].tone).path),
      phase,
      reason: run.lastFailure,
      selected: run.choices.findIndex((t) => t === run.lastAnswer),
      paused: paused || audioFailed,
      entry: entryVisual && phase === 'listening',
      floor: answeredPosition - 1,
      answer: run.choices.findIndex((t) => t === run.word.tone),
      recovered: outcome?.recovered || 0,
      heartAhead: run.heartAhead,
      heartDrop: outcome?.kind === 'correct' && outcome.heartDrop === true,
      lives: run.lives,
      maxLives: run.maxLives,
      practice: run.config.practice && run.config.format === 'drill',
      timed: run.timeLimit() > 0,
      remaining: timedOut() ? 0 : (clock.total ? clock.remaining : run.timeLimit()) / 1000,
      approach: timedOut()
        ? 1
        : clock.total && ['answering', 'review'].includes(phase)
          ? Math.min(1, Math.max(0, 1 - clock.remaining / clock.total))
          : 0,
    };
    const canvas = q('.world-canvas')!;
    if (sceneAnimator?.canvas === canvas) sceneAnimator.update(sceneState);
    else {
      sceneAnimator?.dispose();
      sceneAnimator = animateScene(canvas, sceneState);
    }
  }
  function focusGameplay() {
    if (!active) return;
    const target = paused
      ? q('#resume-game')
      : terminal()
        ? q('#run-end-title')
        : q('#continue-game')
          ? (q('#landing-title') ?? q('.scene-question'))
          : isTide() && !q('#transcription-answer')?.disabled
            ? q('#transcription-answer')
            : q('.game-layout');
    target?.focus({ preventScroll: true });
  }
  function render({ focus = true } = {}) {
    if (!active) return;
    const previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
    const focusedInGame = previousFocus && app.contains(previousFocus);
    const recovered = outcome?.recovered ?? 0;
    const success =
      outcome?.kind === 'correct' && outcome.heartDrop
        ? `Heart restored. ${run.lives} of ${run.maxLives} lives remaining.`
        : recovered
          ? `Correct. ${recovered} ${recovered === 1 ? 'life' : 'lives'} restored.`
          : 'Correct.';
    const statusText = entryVisual
      ? 'Entering the tower…'
      : audioFailed
        ? 'Replay to retry the recording.'
        : phase === 'listening'
          ? 'Listening…'
          : phase === 'correct' || phase === 'landing'
            ? success
            : '';
    const talk =
      phase === 'landing' && !terminal()
        ? talkAt(run.world, run.opened, profile, { runs: runsBefore(run.world) })
        : null;
    const markup = layout({
      audioFailed,
      timedPrompt: timedPrompt(),
      terminal: terminal(),
      towerReady,
      exitConfirmation,
      sideways: sideways !== null,
      talk,
      manualPause: manualPause(),
      position: position(),
      presentation: presentation(),
      recovery: recoveryWarning(),
      victoryMessage,
      previousBest,
      runs: earlierRuns,
      missed: terminal() ? missedWords(run, words) : [],
    });
    renderGameView(app, markup, {
      world: run.config.challenge,
      practice: run.config.practice,
      statusText,
      speakers: talk ? [...talk.speakers, 'sprout'] : [],
    });
    bind();
    updateClock(clock.remaining, clock.total);
    syncScene();
    if (focus) focusGameplay();
    else if (previousFocus && app.contains(previousFocus)) {
      if (previousFocus.matches(':disabled')) focusGameplay();
    } else if (previousFocus && focusedInGame) {
      const replacement = previousFocus.id && doc.getElementById(previousFocus.id);
      if (replacement && !replacement.matches(':disabled')) {
        replacement.focus({ preventScroll: true });
      } else {
        focusGameplay();
      }
    }
  }
  function bind() {
    if (siteHeader) siteHeader.inert = paused;
    qa('.game-layout > :not(.pause-overlay, #audio-status)').forEach((element) => {
      element.inert = paused;
    });
    qa('[data-tone]').forEach((button) =>
      button.addEventListener('click', () =>
        choose(profile.tones.find((t) => String(t) === button.dataset.tone)),
      ),
    );
    qa('[data-insert]').forEach((button) => {
      if (boundTyping.has(button)) return;
      boundTyping.add(button);
      button.addEventListener('pointerdown', (event) => event.preventDefault());
      button.addEventListener('click', () => {
        const inserted = button.dataset.insert ?? '';
        const input = q('#transcription-answer')!;
        if (!input || input.disabled) return;
        if (input.composing) {
          // Elsewhere the composed text may still turn into characters, so it is left alone.
          if (!profile.concealWord) return;
          finishComposing(input);
          if (!answering()) return;
        }
        const start = input.selectionStart ?? input.value.length,
          end = input.selectionEnd ?? start;
        const helper = profile.typingHelpers.find((item) => item.value === inserted);
        const edit = helper?.apply?.(input.value, start, end) ?? {
          value: input.value.slice(0, start) + inserted + input.value.slice(end),
          caret: start + inserted.length,
        };
        input.value = edit.value;
        input.focus();
        input.setSelectionRange(edit.caret, edit.caret);
        captureInput();
        submit(true);
      });
    });
    // The form stays mounted between questions, so the button is bound once.
    const toggle = q('#toggle-typing');
    if (toggle && !boundTyping.has(toggle)) {
      boundTyping.add(toggle);
      // The answer keeps its focus, and a phone keeps its keyboard as it was.
      toggle.addEventListener('mousedown', (event) => event.preventDefault());
      toggle.addEventListener('click', () => {
        typingButtons = !typingButtons;
        const tools = q('.typing-tools');
        if (tools) tools.hidden = !typingButtons;
        toggle.setAttribute('aria-expanded', String(typingButtons));
        toggle.title = typingButtonsLabel(typingButtons);
        onTypingButtons(typingButtons);
      });
    }
    const form = q('#typed-form')!,
      input = q('#transcription-answer')!;
    if (form && !boundTyping.has(form)) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        submit(false);
      });
      boundTyping.add(form);
    }
    if (input && !boundTyping.has(input)) {
      input.addEventListener('input', () => {
        captureInput();
        message = '';
        setGameOutcome(app, presentation());
        q('#input-status')!.textContent = '';
        q('#transcription-answer')?.removeAttribute('aria-invalid');
        if (!input.composing) submit(true);
        else if (profile.concealWord && run.evaluateSpelling(inputValue) === true) {
          // Phone keyboards compose the written answer itself, so it counts before they finish.
          finishComposing(input);
          submit(true);
        }
      });
      input.addEventListener('compositionstart', () => {
        input.composing = true;
      });
      input.addEventListener('compositionend', () => {
        input.composing = false;
        captureInput();
        submit(true);
      });
      boundTyping.add(input);
    }

    const share = q('#share-score');
    share?.addEventListener('click', () => {
      if (towerReady) onShare(run, share);
    });
    q('#retry-run')?.addEventListener('click', () => {
      if (!towerReady) return;
      const config = { ...run.config };
      dispose();
      onRetry(config);
    });
    q('#ending-home')?.addEventListener('click', () => {
      if (towerReady) {
        dispose();
        onHome();
      }
    });
    q('#practise-mistakes')?.addEventListener('click', () => {
      if (!towerReady) return;
      const previous = run;
      dispose();
      onPractice(previous);
    });
    qa('.missed-word').forEach((card) =>
      card.addEventListener('click', () => {
        const word = words.find(({ id }) => id === card.dataset.id);
        if (!word) return;
        playAgain(word.audio);
        reportEnding(word);
      }),
    );
    q('#replay-word')?.addEventListener('click', (event) => {
      replay();
      if (event.detail > 0) focusGameplay();
    });
    const pauseButton = q('#pause-run');
    if (pauseButton) pauseButton.onclick = pause;
    q('#continue-game')?.addEventListener('click', advance);
    q('#resume-game')?.addEventListener('click', resume);
    q('#end-run')?.addEventListener('click', () => {
      const leave = exitConfirmation?.confirm ?? onHome;
      onDiscard(run);
      dispose();
      leave();
    });
    q('#finish-practice')?.addEventListener('click', finishPractice);
    q('#finish-paused-practice')?.addEventListener('click', finishPractice);
    q('#reveal-answer')?.addEventListener('click', () => fail('reveal'));
    q('#replace-recording')?.addEventListener('click', replace);
  }
  function updateClock(left: number, total: number) {
    if (!active) return;
    const count = q('#countdown')!,
      initialLimit = !audioReady ? run.timeLimit() : 0;
    if (count)
      count.textContent = timedOut()
        ? '0s'
        : total
          ? Math.ceil(left / 1000) + 's'
          : initialLimit
            ? Math.ceil(initialLimit / 1000) + 's'
            : '∞';
    const scene = q('.world-scene')!,
      fraction = timedOut() ? 1 : total ? Math.min(1, Math.max(0, 1 - left / total)) : 0;
    scene?.style.setProperty('--rail-progress', `${fraction * 100}%`);
    scene?.classList.toggle('is-danger', fraction >= 0.75);
    syncScene();
  }
  function enableAnswers() {
    qa('[data-tone]').forEach((button) => (button.disabled = !choosingTone()));
    for (const selector of ['#check-answer', '#reveal-answer'] as const) {
      const button = q(selector)!;
      if (button) button.disabled = !answering();
    }
  }
  async function playPrompt() {
    if (!active || paused || doc.hidden || expirePrompt()) return;
    const own = ++audioGeneration,
      current = generation,
      first = !audioReady;
    if (first) phase = 'listening';
    promptPlaybackStarted = true;
    const status = q('#audio-status')!;
    if (status) status.textContent = 'Listening…';
    enableAnswers();
    try {
      await player.play(run.word.audio);
      if (!active || own !== audioGeneration || current !== generation || paused || expirePrompt())
        return;
      const wasFailed = audioFailed;
      audioReady = true;
      audioFailed = false;
      if (wasFailed) message = '';
      if (first) {
        entryVisual = false;
        phase = 'answering';
        clock.start(run.timeLimit());
        if (clock.deadline !== null) checkpoint();
        // The current recording has arrived, so the connection is free for the next one.
        preloadNext();
      }
      if (wasFailed) render({ focus: false });
      setGameOutcome(app, presentation());
      const error = q('#audio-error')!;
      if (error) error.textContent = '';
      if (status)
        status.textContent = run.heartAhead
          ? 'Type your answer. Build this bridge to restore a heart.'
          : isTide()
            ? 'Type your answer.'
            : 'Choose the tone you heard.';
      const scene = q('.world-scene')!;
      if (scene) scene.dataset.phase = phase;
      enableAnswers();
      syncScene();
      if (isTide()) submit(true);
    } catch (error) {
      if (!active || own !== audioGeneration || current !== generation || paused || expirePrompt())
        return;
      captureInput();
      audioFailed = true;
      onAudioError();
      message = timedPrompt()
        ? 'Sound is unavailable. Replay to retry while the clock is running.'
        : 'Sound is unavailable. Replay to retry, or replace this word without penalty.';
      render({ focus: false });
    }
  }
  function preloadNext() {
    const path = run.upcomingAudio();
    if (path) player.preload?.([path]);
  }
  function replay() {
    if (!active || paused || doc.hidden || expirePrompt()) return;
    if (entryVisual) {
      cancelAuto();
      entryVisual = false;
      render({ focus: false });
    }
    if (['listening', 'answering'].includes(phase)) {
      playPrompt();
      return;
    }
    playAgain(run.word.audio);
  }
  // Below the missed words, the report is about the one heard last.
  function reportEnding(word: ExerciseRow) {
    const link = q('.missed-words .recording-report');
    if (!link) return;
    reported = word;
    link.setAttribute('href', recordingIssueUrl(word, profile, run.config));
    link.innerHTML = reportLabel(run, word, textLanguage(profile, script));
  }
  function playAgain(audio: string) {
    const own = ++audioGeneration;
    player.play(audio).catch(() => {
      if (own === audioGeneration && active) {
        const error = q('#audio-error')!;
        if (error) error.textContent = 'This recording could not play. You can still continue.';
      }
    });
  }
  function playOpening() {
    cancelAuto();
    const own = generation;
    // The entrance takes 1.8s. Leave a short beat before the first recording.
    auto = later(() => {
      auto = null;
      if (!active || paused || own !== generation) return;
      entryVisual = false;
      render({ focus: false });
      playPrompt();
    }, 2000);
  }
  function beginPrompt() {
    cancelAuto();
    clock.clear();
    stopPlayback();
    audioReady = false;
    audioFailed = false;
    promptPlaybackStarted = false;
    inputValue = '';
    message = '';
    towerReady = true;
    outcome = null;
    phase = 'listening';
    answeredPosition = run.opened + 1;
    checkpoint();
    render();
    player.preload?.([run.word.audio]);
    if (paused) return;
    if (doc.hidden) pause();
    else if (entryVisual) playOpening();
    else playPrompt();
  }
  function choose(value: Tone | undefined) {
    if (expirePrompt() || !choosingTone() || q('.world-scene')?.hasAttribute('data-moving')) return;
    const result = run.answer(value);
    if (result?.kind === 'empty') return;
    onAnswer(run);
    settle(result);
  }
  // Leaving the field makes a keyboard commit the word it is still composing.
  function finishComposing(input: HTMLElementTagNameMap['input'] & { composing?: boolean }) {
    input.blur();
    input.composing = false;
    input.focus({ preventScroll: true });
  }
  function submit(quiet = false) {
    if (!isTide() || expirePrompt() || !answering() || q('#transcription-answer')?.composing)
      return;
    captureInput();
    if (quiet && run.evaluateSpelling(inputValue) !== true) return;
    const result = run.answer(inputValue);
    if (result?.kind === 'empty') {
      message = 'Type your answer first.';
      const status = q('#input-status')!;
      if (status) status.textContent = message;
      return;
    }
    onAnswer(run);
    if (run.config.practice && result?.reason === 'spelling') {
      settle(result);
      return;
    }
    if (!result?.correct) {
      checkpoint();
      message = run.config.practice
        ? 'Not quite — try again.'
        : 'Not quite—try again. No life lost.';
      q('#transcription-answer')?.setAttribute('aria-invalid', 'true');
      const status = q('#input-status')!;
      if (status) status.textContent = message;
      setGameOutcome(app, 'retry');
      q('#transcription-answer')?.focus({ preventScroll: true });
      return;
    }
    settle(result);
  }
  function lookBack() {
    previousBest = bestBefore(run);
    earlierRuns = runsBefore(run.world);
  }
  function settle(result: RunResult) {
    clock.pause();
    cancelAuto();
    stopPlayback();
    message = '';
    outcome = result;
    onScored(run, secondsUsed());
    audioFailed = false;
    preloadNext();
    phase = result.correct ? (result.landing ? 'landing' : 'correct') : 'review';
    if (phase === 'landing') lateUntil = now() + LATE_ENTER;
    towerReady = !towerStop();
    if (terminal()) lookBack();
    else checkpoint();
    unveiling = true;
    render();
    unveiling = false;
    if (terminal()) onFinish(run);
    if (towerStop()) unlockTowerStop();
    else if (result.correct && phase === 'correct') scheduleAdvance();
  }
  function scheduleAdvance() {
    const own = generation;
    cancelAuto();
    auto = later(
      () => {
        auto = null;
        if (active && !paused && own === generation) advance();
      },
      // A heart or a note on the spoken tone needs time to be seen.
      isTide() && !(outcome?.kind === 'correct' && outcome.heartDrop) && !run.spokenParts()
        ? 900
        : 1700,
    );
  }
  // An Enter that was meant for the answer must not skip the review or a stop.
  const LATE_ENTER = 700;
  let lateUntil = 0;
  // The clock of a decided question stands still.
  const secondsUsed = () => (clock.total ? (clock.total - clock.remaining) / 1000 : null);
  function fail(reason: FailureReason) {
    if (reason === 'timeout') {
      if (!active || !timedPrompt() || run.promptState !== 'ready') return;
      lateUntil = now() + LATE_ENTER;
      if (reloadPause) {
        reloadPause = false;
        paused = false;
        sideways = null;
      }
    } else if (expirePrompt() || !answering()) return;
    captureInput();
    clock.pause();
    stopPlayback();
    cancelAuto();
    outcome = run.fail(reason, isTide() ? inputValue : undefined);
    onScored(run, secondsUsed());
    audioFailed = false;
    preloadNext();
    message = '';
    phase = 'review';
    towerReady = !towerStop();
    if (terminal()) {
      lookBack();
      paused = false;
      sideways = null;
      exitConfirmation = null;
    } else checkpoint();
    unveiling = true;
    render();
    unveiling = false;
    if (terminal()) onFinish(run);
    if (towerStop()) unlockTowerStop();
  }
  function advance() {
    if (
      !active ||
      paused ||
      terminal() ||
      !['review', 'correct', 'landing'].includes(phase) ||
      (towerStop() && !towerReady)
    )
      return;
    cancelAuto();
    if (run.status !== 'playing') {
      finish();
      return;
    }
    try {
      run.next();
      beginPrompt();
    } catch (error) {
      interrupt(error);
    }
  }
  function replace() {
    if (!active || paused || expirePrompt() || !audioFailed || timedPrompt()) return;
    stop({ keepScene: true });
    try {
      if (run.replace()) beginPrompt();
      else if (run.config.practice) finishPractice();
    } catch (error) {
      interrupt(error);
    }
  }
  function interrupt(error: unknown) {
    clock.pause();
    cancelAuto();
    stopPlayback();
    phase = 'interrupted';
    app.innerHTML = interruptionMarkup(run, error);
    q('#interrupted-home')?.addEventListener('click', () => {
      dispose();
      onHome();
    });
    q('#interrupted-finish')?.addEventListener('click', finishPractice);
    q('h1')?.focus();
  }
  function finishPractice() {
    if (!active || !run.config.practice) return;
    run.finish();
    finish();
  }
  function finish() {
    if (!active) return;
    const completed = run;
    stop();
    active = false;
    phase = 'finished';
    paused = false;
    detach();
    onFinish(completed);
  }
  function pause() {
    if (!active || paused) return;
    expirePrompt();
    if (terminal()) return;
    captureInput();
    paused = true;
    cancelAuto();
    stopPlayback();
    render();
  }
  function confirmExit(confirmation: ExitConfirmation) {
    if (!active) return;
    exitConfirmation = confirmation;
    if (paused) render();
    else pause();
  }
  // The games need the height of an upright phone. Holding it sideways pauses the run, turning it
  // back goes on, and Resume plays on sideways.
  function turnPhone(isSideways: boolean) {
    if (!active || phase === 'interrupted') return;
    if (isSideways) {
      if (sideways || terminal()) return;
      sideways = paused ? 'noted' : 'paused';
      if (paused) render();
      else pause();
      // An expired clock can end the run instead of pausing it.
      if (!paused) sideways = null;
    } else if (sideways) {
      const goOn = sideways === 'paused' && !exitConfirmation;
      sideways = null;
      if (goOn) resume();
      else if (paused) render();
    }
  }
  function resume() {
    if (!active || !paused || doc.hidden) return;
    expirePrompt();
    const replayRestoredPrompt = reloadPause;
    reloadPause = false;
    paused = false;
    sideways = null;
    exitConfirmation = null;
    render({ focus: false });
    if (['listening', 'answering'].includes(phase)) {
      if (entryVisual) playOpening();
      else if (!audioReady || replayRestoredPrompt) playPrompt();
      enableAnswers();
    } else if (towerStop() && !towerReady) unlockTowerStop();
    else if (phase === 'correct' && !towerStop()) scheduleAdvance();
    focusGameplay();
  }
  function keydown(event: KeyboardEvent) {
    if (!active || event.defaultPrevented || doc.hidden || event.isComposing) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    const input = q('#transcription-answer');
    if (target === input && input?.composing) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    // A held activation key can outlive the button or view that first received it.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      return;
    }
    if (event.key === ' ') spaceTarget = target;
    if (phase === 'interrupted') return;

    if (paused && event.key === 'Tab') {
      const controls = qa('.pause-overlay button');
      const index = controls.findIndex((control) => control === doc.activeElement);
      const next = event.shiftKey
        ? index <= 0
          ? controls.length - 1
          : index - 1
        : (index + 1) % controls.length;
      event.preventDefault();
      controls[next]?.focus();
      return;
    }
    if (event.repeat) return;
    if (event.key === 'Escape' && (paused || manualPause())) {
      event.preventDefault();
      paused ? resume() : pause();
      return;
    }
    if (
      paused ||
      (target && target !== doc.body && target !== doc.documentElement && !app.contains(target))
    )
      return;
    if (target?.closest('button, a[href], summary, [role="button"], [role="link"]')) return;
    const typing = target?.closest('input, textarea, select, [contenteditable]');
    if (typing && typing !== input) return;

    if (event.key === ' ' && typing && profile.spaceInAnswer) return;
    if (
      event.key === ' ' ||
      (isTide() && profile.spaceInAnswer && event.key === 'ArrowUp') ||
      (event.key.toLowerCase() === 'r' && (!isTide() || !profile.allowWordSpaces))
    ) {
      event.preventDefault();
      replay();
    } else if (!typing && event.key === 'Enter' && q('#continue-game')) {
      event.preventDefault();
      if (now() >= lateUntil) advance();
    } else if (!typing && choosingTone()) {
      const keyed = /^[1-9]$/.test(event.key) ? profile.tones[Number(event.key) - 1] : undefined;
      const index = arrowChoiceIndex(run.choices.length, event.key);
      if (keyed !== undefined || index !== null) {
        event.preventDefault();
        choose(keyed ?? (index === null ? undefined : run.choices[index]));
      }
    }
  }
  function keyup(event: KeyboardEvent) {
    if (event.key !== ' ') return;
    if (event.target !== spaceTarget) event.preventDefault();
    spaceTarget = null;
  }
  function dispose() {
    stop();
    active = false;
    paused = false;
    reloadPause = false;
    sideways = null;
    exitConfirmation = null;
    spaceTarget = null;
    if (siteHeader) siteHeader.inert = false;
    phase = 'idle';
    detach();
  }
  return {
    start(config: RunInput) {
      dispose();
      reported = null;
      run = createRun(config, words, { profile, heartRandom: environment.heartRandom });
      entryVisual = run.config.challenge === 'tone' && !run.config.practice;
      active = true;
      attach();
      beginPrompt();
      return run;
    },
    restore(saved: RunCheckpoint, { paused: pauseOnReload = false } = {}) {
      dispose();
      run = createRun(saved.run.config, words, {
        profile,
        heartRandom: environment.heartRandom,
        snapshot: saved.run,
      });
      const limit = run.timeLimit();
      const current = run.snapshot();
      // A question replaced after a recording correction starts its own clock.
      const deadline =
        current.recordingSignature === saved.run.recordingSignature &&
        current.promptState === saved.run.promptState
          ? saved.deadline
          : null;
      if (deadline !== null && (!limit || run.promptState !== 'ready' || deadline > now() + limit))
        throw Error('The saved prompt has an invalid deadline.');

      active = true;
      entryVisual = false;
      audioFailed = false;
      audioReady = deadline !== null;
      promptPlaybackStarted = audioReady;
      attach();
      if (run.promptState === 'ready' && deadline === null) {
        paused = reloadPause = pauseOnReload;
        beginPrompt();
        return run;
      }

      inputValue = isTide() && typeof run.lastAnswer === 'string' ? run.lastAnswer : '';
      message = '';
      outcome = run.lastResult;
      answeredPosition = run.opened + (run.promptState === 'answered' ? 0 : 1);
      towerReady = true;
      phase =
        run.promptState === 'ready'
          ? 'answering'
          : run.promptState === 'failed'
            ? 'review'
            : outcome?.landing
              ? 'landing'
              : 'correct';
      paused = reloadPause =
        pauseOnReload &&
        run.status === 'playing' &&
        (phase === 'answering' || (phase === 'correct' && !towerStop()));
      checkpoint(deadline);
      if (deadline !== null) {
        clock.start(limit, deadline);
        if (run.promptState === 'failed') return run;
      }
      render();
      if (doc.hidden && run.status === 'playing') pause();
      else if (!paused && phase === 'correct' && !towerStop()) scheduleAdvance();
      return run;
    },
    pause,
    confirmExit,
    turnPhone,
    focusGameplay,
    resume,
    dispose,
    setScript(nextScript: string) {
      if (nextScript === script || !profile.scripts.includes(nextScript)) return;
      script = nextScript;
      const update = (word: ExerciseRow) => {
        word.text = word.forms?.[script] ?? word.forms?.default ?? word.text;
        for (const syllable of word.syllables)
          syllable.text = syllable.forms?.[script] ?? syllable.forms?.default ?? syllable.text;
      };
      words.forEach(update);
      if (!active) return;
      update(run.word);
      // Patch the written forms in place so door and scene animations keep their current frame.
      const language = textLanguage(profile, script);
      qa('.word-prompt .prompt-character').forEach((character, i) => {
        character.textContent = run.word.syllables[i].text ?? '';
        character.lang = language;
      });
      const label = q('#typed-form > label');
      if (label) label.textContent = answerLabel();
      q('.recording-report')?.setAttribute(
        'href',
        recordingIssueUrl(run.word, profile, run.config),
      );
      if (terminal()) {
        const missed = missedWords(run, words);
        qa('.missed-word-text').forEach((text, i) => {
          text.innerHTML = missedText(run, missed[i]);
          text.lang = language;
        });
        if (missed.length) reportEnding(reported ?? missed[0].word);
      }
    },
    get active() {
      return active;
    },
    get state() {
      return run;
    },
    get phase() {
      return phase;
    },
  };
}

// Four doors form a compass; three doors share the middle vertical key.
export function arrowChoiceIndex(count: number, key: string) {
  const index = doorArrowKeys[count]?.findIndex((keys) => keys.includes(key)) ?? -1;
  return index === -1 ? null : index;
}
