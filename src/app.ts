import { bindGameSetup } from './ui/game-setup.ts';
import { homeMarkup, practiceResultsMarkup } from './ui/home-markup.ts';
import { bindToneAudio } from './ui/guide-audio.ts';
import { bindKeyboardViewport } from './ui/keyboard-viewport.ts';
import { bindPhoneTurn, heldSideways } from './ui/phone-turn.ts';
import { guardTyping } from './ui/typing-guard.ts';
import { createRunRecovery } from './ui/run-recovery.ts';
import { query, queryAll, required, escape, errorMessage } from './ui/dom.ts';
import type {
  Challenge,
  ExerciseConfig,
  Point,
  RunInput,
  Run,
  RunCheckpoint,
  Tone,
} from './types.ts';
import { createAnalytics, gameAnalytics } from './analytics.ts';
import { siteRoot, siteURL, localizeAssets } from './site-root.ts';
import { languages } from './languages/profiles.ts';
import { requireProfile } from './languages/profile.ts';
import { site, languagePages, pageFromLocation, shareText, structuredData } from './site.ts';
import { linkedPractice, practiceSearch } from './practice-link.ts';
import { practiceConfigsFor, bindPracticeSetup, practiceDrill } from './ui/practice-setup.ts';
import { createCreditsDialog } from './ui/credits-dialog.ts';
import { bindStats, statsMarkup } from './ui/stats-dialog.ts';
import { shareScoreCard } from './ui/score-card.ts';
import { hasStatsToShare, shareStats } from './ui/stats-card.ts';
import { createLibrary } from './content/library.ts';
import { rowsFromValidatedCatalog, referenceRows, validateCatalog } from './content/catalog.ts';
import { Player } from './audio/audio.ts';
import { challenges, defaultPractice, practiceForRun } from './game/game-core.ts';
import {
  loadProgress,
  saveProgress,
  bestBefore,
  challengeRecords,
  loadRunCheckpoint,
  updateRunCheckpoint,
  completeSavedRun,
} from './persistence/progress.ts';
import { hasStatsNews, loadStats, markStatsSeen, recordQuestion } from './persistence/stats.ts';
import { showNews } from './ui/news-dot.ts';
import { createGameController } from './game/game-controller.ts';
import { animateWorld } from './world/world-runtime.ts';
import { destinations } from './world/pixel-world.ts';
import { soundPageMarkup, aboutPageMarkup } from './ui/info-pages.ts';
import { bindMapNavigation } from './ui/map-navigation.ts';
import { bindHeaderMenu } from './ui/site-controls.ts';
import { textLanguage } from './languages/text-language.ts';
import { newYearGuests } from './game/new-year.ts';
import { FRIEND_LINES, hostLine, isHomeFriend, sproutLine } from './ui/home-friends.ts';
import { nextPrize, winsOf } from './game/homecoming.ts';
import { bindStory } from './ui/home-story.ts';
import { homeNews, homeRewards } from './ui/home-rewards.ts';

const profile = requireProfile(languages[document.documentElement.dataset.language ?? '']);
const pages = languagePages(profile);
const analytics = createAnalytics();
const metrics = gameAnalytics(profile.id, analytics.track);
const appBase = siteRoot();

// Keep Vite's page-relative icon URLs valid when client-side navigation changes the URL depth.
for (const icon of document.querySelectorAll<HTMLLinkElement>(
  'link[rel="icon"][href], link[rel="apple-touch-icon"][href]',
))
  icon.setAttribute('href', icon.href);

const app = required(document, '#app');
const siteHeader = required(document, '.site-header');
const closeHeaderMenu = bindHeaderMenu(siteHeader);
const dialog = required(document, '#dialog');
const dialogBody = required(document, '#dialog-body');
const guideSource = query(document, '#guide-catalog');
const guideCatalog = guideSource
  ? validateCatalog(JSON.parse(guideSource.textContent), profile)
  : null;
const player = new Player();
let worldAnimation: ReturnType<typeof animateWorld> | null = null,
  mapNavigationCleanup: (() => void) | null = null,
  mapDestination: import('./types.ts').Destination = 'tone',
  mapActor = { ...destinations.tone };
let progress = loadProgress(profile),
  controller: ReturnType<typeof createGameController> | null = null,
  dialogOpener: HTMLElement | null = null,
  screen = 'home';
let runOwner: { id: string; expectedId: string | null } | null = null;
let runSaveStatus: ReturnType<typeof updateRunCheckpoint> = 'saved';
const library = createLibrary(profile, () => progress.settings.script);
const loadLibrary = library.load;
const libraryUnavailable = () => (library.catalog ?? guideCatalog)?.availability?.ready === false;
function applyScript(script: string) {
  library.setScript(script);
  controller?.setScript(script);
}
const persist = () => {
  progress = { ...loadProgress(profile), settings: progress.settings };
  saveProgress(profile, progress);
};
const recoveryWarning = () =>
  runSaveStatus === 'unavailable'
    ? 'This browser couldn’t save the run. Recovery may be unavailable.'
    : runSaveStatus === 'stale'
      ? 'The saved run changed in another tab. Progress in this tab can’t be saved.'
      : '';
function setRunSaveStatus(status: typeof runSaveStatus) {
  runSaveStatus = status;
  const warning = query(app, '#recovery-status');
  if (warning) {
    warning.textContent = recoveryWarning();
    warning.hidden = !warning.textContent;
  }
}
function saveCheckpoint(checkpoint: RunCheckpoint) {
  if (!runOwner || runSaveStatus === 'stale') return;
  const { id, expectedId } = runOwner;
  const status = updateRunCheckpoint(profile, expectedId, { id, checkpoint });
  if (status === 'saved') {
    runOwner.expectedId = id;
    setRunHistory(id);
  }
  setRunSaveStatus(status);
}
function discardCheckpoint() {
  if (runOwner && runSaveStatus !== 'stale' && runOwner.expectedId)
    setRunSaveStatus(updateRunCheckpoint(profile, runOwner.expectedId, null));
  runOwner = null;
}
const rewardMessages = new WeakMap<Run, string>();
let homecoming: string[] = [];
function victoryMessage(run: Run): string {
  if (runSaveStatus === 'stale') return '';
  const cached = rewardMessages.get(run);
  if (cached !== undefined) return cached;
  const message = homeNews(progress, run, profile);
  rewardMessages.set(run, message);
  return message;
}
function best(world: Challenge) {
  return Math.max(0, ...challengeRecords(progress, world).map((r) => r.best || 0));
}
function resetView(view: string, page = view) {
  mapNavigationCleanup?.();
  mapNavigationCleanup = null;
  worldAnimation?.dispose();
  worldAnimation = null;
  controller?.dispose();
  player.stop();
  screen = view;
  app.dataset.view = view;
  delete app.dataset.stage;
  delete app.dataset.world;
  delete app.dataset.practice;
  delete app.dataset.outcome;
  document.body.classList.remove('keyboard-room');
  document.body.dataset.screen = view;
  queryAll(document, '[data-nav-page]').forEach((link) => {
    if (link.dataset.navPage === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  setPageLocation(['sounds', 'about', 'home', 'practice'].includes(page) ? page : 'home', true);
  setRunHistory(null);
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function focusTitle() {
  localizeAssets(app, appBase);
  query(app, 'h1')?.focus({ preventScroll: true });
}
function screenError(message: string) {
  const box = query(app, '#setup-error');
  if (box) {
    box.textContent = message;
    box.focus();
  } else {
    openDialog(
      '<h2 id="dialog-title">Couldn’t start this session</h2><p>' + escape(message) + '</p>',
    );
  }
}

function home(world?: Challenge, initialPractice = false) {
  progress = loadProgress(profile);
  let practiceMode = initialPractice;
  const practiceConfigs = practiceConfigsFor(profile, progress);
  const linked = initialPractice && linkedPractice(new URLSearchParams(location.search), profile);
  if (linked) {
    practiceConfigs[linked.challenge] = linked;
    world = linked.challenge;
  }
  if (world === 'tone' || world === 'tide') {
    mapDestination = world === 'tide' ? 'rail' : 'tone';
  }
  resetView('home', initialPractice ? 'practice' : 'home');
  const rewards = homeRewards(progress, profile);
  app.innerHTML = homeMarkup(profile, rewards, siteURL(pages.sounds.path).href);
  const rewardStatus = required(app, '#home-reward-status');
  rewardStatus.textContent = homecoming.join(' ');
  homecoming = [];
  if (!profile.challenges.includes(mapDestination === 'rail' ? 'tide' : 'tone'))
    mapDestination = profile.challenges[0] === 'tide' ? 'rail' : 'tone';
  bindInfoActions(app);
  const canvas = required(app, '.map-canvas');
  const friendButtons = queryAll(app, '[data-home-friend]');
  worldAnimation = animateWorld(canvas, {
    scene: 'hub',
    progress: best('tone'),
    railProgress: best('tide'),
    rewards,
    guests: newYearGuests(profile),
    tones: profile.toneDefinitions.map(({ path }) => path),
    count: 2,
    actor: mapActor,
    onHomeFriends: (positions: Record<string, Point>) => {
      friendButtons.forEach((button) => {
        const key = button.dataset.homeFriend ?? '';
        const position = positions[key];
        if (!position) return;
        const place = [(position.x / 480) * 100 + '%', (position.y / 400) * 100 + '%'].join(' ');
        if (button.dataset.place === place) return;
        button.dataset.place = place;
        [button.style.left, button.style.top] = place.split(' ');
      });
    },
  });
  const openStats = required(app, '#open-stats');
  openStats.onclick = showStats;
  showNews(openStats, hasStatsNews(loadStats(profile, progress)));
  const chooseStory = bindStory(app, (story) => worldAnimation?.update({ story }));
  const visits = new Map<string, number>();
  const friends = required(app, '.home-reward-interactions');
  const pauseFriends = () =>
    worldAnimation?.update({
      friendsPaused: friends.matches(':hover') || friends.contains(document.activeElement),
    });
  friends.addEventListener('pointerenter', pauseFriends);
  friends.addEventListener('pointerleave', pauseFriends);
  friends.addEventListener('focusin', pauseFriends);
  friends.addEventListener('focusout', () => queueMicrotask(pauseFriends));
  friendButtons.forEach((button) => {
    button.onclick = () => {
      const friend = button.dataset.homeFriend ?? '';
      if (!isHomeFriend(friend)) return;
      worldAnimation?.update({ rewardInteraction: friend });
      const first =
        friend === 'sprout'
          ? sproutLine(nextPrize(winsOf(progress), profile))
          : friend === rewards.host && hostLine(friend);
      const lines = first ? [first, ...FRIEND_LINES[friend]] : FRIEND_LINES[friend];
      const visit = visits.get(friend) ?? 0;
      rewardStatus.textContent = lines[visit % lines.length];
      rewardStatus.scrollIntoView({ block: 'nearest' });
      visits.set(friend, visit + 1);
    };
  });
  function select(value: string) {
    if (value !== 'tone' && value !== 'rail') return;
    if (!profile.challenges.includes(value === 'rail' ? 'tide' : 'tone')) return;
    mapDestination = value;
    const rail = value === 'rail',
      challenge = rail ? 'tide' : 'tone',
      key = rail ? 'tideVariant' : 'toneVariant';
    queryAll(app, '[data-destination]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.destination === value)),
    );
    chooseStory(challenge);
    required(app, '#destination-title').textContent =
      challenges[challenge].title + (practiceMode ? ' Practice' : '');
    const variants = required(app, '#map-variants');
    const config = practiceConfigs[challenge];
    if (practiceMode) setPageLocation('practice', false, config);
    else setPageLocation('home');
    required(app, '.dock').dataset.setup = practiceMode ? 'practice' : 'game';
    const [toPractice, toGame] = ['#setup-practice', '#setup-game'].map((id) => required(app, id));
    toPractice.hidden = practiceMode;
    toGame.hidden = !practiceMode;
    toPractice.onclick = toGame.onclick = () => {
      practiceMode = !practiceMode;
      select(value);
      (practiceMode ? toGame : toPractice).focus({ preventScroll: true });
    };
    if (practiceMode) {
      bindPracticeSetup(variants, config, profile, () => {
        progress.settings.practice[challenge] = { ...config };
        persist();
        select(value);
      });
    } else {
      bindGameSetup(variants, { challenge, profile, progress }, () => {
        persist();
        select(value);
      });
    }
    const enter = required(app, '#start-adventure');
    required(enter, '#start-adventure-label').textContent = practiceMode
      ? 'Start Practice'
      : rail
        ? 'Board Skyrail'
        : 'Enter Tone Tower';
    const status = required(app, '#setup-status');
    const error = required(app, '#setup-error');
    showAvailability();
    status.textContent = '';
    error.textContent = '';
    const launch = () =>
      practiceMode
        ? begin(practiceDrill(config))
        : begin({
            challenge,
            variant: progress.settings[key],
            difficulty: progress.settings.tideDifficulty,
            practice: false,
          });
    const start = async () => {
      if (library.catalog) {
        launch();
        return;
      }
      const current = () => enter.isConnected && enter.onclick === start;
      enter.disabled = true;
      error.textContent = '';
      status.textContent = 'Loading the recording library…';
      try {
        await loadLibrary();
      } catch {
        if (current()) screenError('Couldn’t load the recording library. Try again.');
        return;
      } finally {
        if (current()) {
          status.textContent = '';
          showAvailability();
        }
      }
      if (current() && !libraryUnavailable() && !dialog.open) launch();
    };
    enter.onclick = start;
    // Walking is decorative: settings and Start are ready as soon as a mode is selected.
    worldAnimation?.update({
      destination: value,
      onTravel: (moving: boolean) => {
        if (!moving) mapActor = { ...destinations[value] };
      },
    });
  }
  queryAll(app, '[data-destination]').forEach(
    (b) =>
      (b.onclick = () => {
        select(b.dataset.destination ?? 'tone');
      }),
  );
  select(mapDestination);
  preloadLibrary();
  showRunRecovery();
  mapNavigationCleanup = bindMapNavigation({
    document,
    container: app,
    getDestination: () => mapDestination,
    destinations: profile.challenges.map((challenge) => (challenge === 'tide' ? 'rail' : 'tone')),
    onSelect: select,
    onStart: () => query(app, '#start-adventure')?.click(),
    isBlocked: () => dialog.open,
  });
}
function showAvailability() {
  const start = required(app, '#start-adventure');
  start.disabled = libraryUnavailable();
  required(app, '.content-preview').hidden = !start.disabled;
}
// The word list loads while the player still chooses. Start waits for it if it is not there yet,
// and reports a failure.
function preloadLibrary() {
  if (library.catalog || savesData()) return;
  whenIdle(() => {
    if (screen !== 'home') return;
    loadLibrary().then(
      () => {
        if (screen === 'home' && libraryUnavailable()) showAvailability();
      },
      () => {},
    );
  });
}
function prepare(world: Challenge) {
  home(world);
  focusTitle();
}

function showStats() {
  const stats = loadStats(profile, progress);
  openDialog(
    statsMarkup(profile, progress, stats, {
      shareable: hasStatsToShare(profile, progress, stats),
    }),
  );
  const share = query(dialogBody, '#share-stats');
  if (share) share.onclick = () => void shareStats(profile, progress, stats, share);
  markStatsSeen(profile, progress);
  showNews(required(app, '#open-stats'), false);
  bindStats(
    dialogBody,
    profile,
    (tones) => {
      dialog.close();
      void practiceTones(tones);
    },
    (challenge, way) => {
      dialog.close();
      if (way) {
        progress.settings.tideVariant = way;
        persist();
      }
      // Only selects the game, so that the player can still choose the level.
      home(challenge);
      required(app, '#start-adventure').focus();
    },
  );
}
async function practiceTones(tones: Tone[]) {
  const status = required(app, '#setup-status');
  try {
    if (!library.catalog) status.textContent = 'Loading the recording library…';
    await loadLibrary();
  } catch {
    if (status.isConnected) screenError('Couldn’t load the recording library. Try again.');
    return;
  } finally {
    status.textContent = '';
  }
  // The player may have started something else while the recordings were loading.
  if (status.isConnected && !dialog.open)
    begin(practiceDrill({ ...defaultPractice('tone', profile), tones, choices: tones.length }));
}

function showWorkshop() {
  home(undefined, true);
  query(app, '#setup-game')?.focus();
}

const { showRunRecovery, restoreReload } = createRunRecovery({
  app,
  dialog,
  profile,
  loadLibrary,
  libraryUnavailable,
  enterGame,
  screenError,
  showHome: () => navigate('home', { replace: true, focus: false }),
});

function begin(config: RunInput, approvedId?: string) {
  if (libraryUnavailable()) {
    screenError(
      'There are not enough recordings for this collection yet. Please explore the guide for now.',
    );
    return;
  }
  const saved = loadRunCheckpoint(profile);
  if (saved.status === 'saved' && saved.id !== approvedId) {
    openDialog(
      /* HTML */ ` <h2 id="dialog-title">Replace your saved run?</h2>
        <p>Starting a new run discards your unfinished run.</p>
        <div class="game-actions">
          <button id="replace-saved-run" class="primary" type="button">Start new run</button>
          <button id="keep-saved-run" class="quiet" type="button">Keep saved run</button>
        </div>`,
    );
    required(dialogBody, '#keep-saved-run').onclick = () => dialog.close();
    required(dialogBody, '#replace-saved-run').onclick = () => {
      dialog.close();
      begin(config, saved.id);
    };
    return;
  }
  if (saved.status === 'saved') metrics.abandon(saved.checkpoint.run);
  enterGame(config, saved.status === 'saved' ? saved.id : null);
}

function enterGame(
  config: RunInput,
  expectedId: string | null,
  saved?: RunCheckpoint,
  pauseOnRestore = false,
) {
  const id = [...crypto.getRandomValues(new Uint32Array(4))]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
  runOwner = { id, expectedId };
  runSaveStatus = 'saved';
  guardRun();
  resetView('game');
  try {
    controller ??= createGameController({
      profile,
      app,
      player,
      siteHeader,
      words: library.rows.filter((word) => !word.anchor),
      script: progress.settings.script,
      typingButtons: progress.settings.typingButtons,
      onTypingButtons: (visible) => {
        progress.settings.typingButtons = visible;
        persist();
      },
      onFinish: finish,
      onShare: shareScore,
      onCheckpoint: saveCheckpoint,
      onAnswer: metrics.answer,
      onScored: (run, seconds) => recordQuestion(profile, progress, run, seconds),
      onAudioError: metrics.audioError,
      onDiscard: (run) => {
        metrics.abandon(run);
        discardCheckpoint();
      },
      recoveryWarning,
      victoryMessage,
      runsBefore: (world) =>
        challengeRecords(progress, world).reduce((sum, { runs }) => sum + runs, 0),
      onRetry: begin,
      onHome: home,
      onPractice: (run) => begin(practiceForRun(run)),
      bestBefore: (run) => bestBefore(progress, run),
    });
    const run = saved
      ? controller.restore(saved, { paused: pauseOnRestore })
      : controller.start(config);
    if (heldSideways()) controller.turnPhone(true);
    if (!saved || saved.run.status === 'playing') metrics.start(run, !!saved);
  } catch (error) {
    if (saved) discardCheckpoint();
    runOwner = null;
    prepare(config.challenge ?? 'tone');
    screenError(
      saved ? 'This saved run is incompatible. You can start a fresh run.' : errorMessage(error),
    );
  }
}
function finish(run: Run) {
  if (!run.recorded) {
    if (runSaveStatus !== 'stale') metrics.finish(run);
    const message = victoryMessage(run);
    const result =
      runSaveStatus === 'stale'
        ? { status: 'stale' as const, progress: loadProgress(profile) }
        : completeSavedRun(profile, run, runOwner?.expectedId ?? null, progress);
    setRunSaveStatus(result.status);
    progress = result.progress;
    run.recorded = true;
    runOwner = null;
    setRunHistory(null);
    if (message && result.status !== 'stale') homecoming.push(message);
  }
  if (run.config.practice) {
    controller?.dispose();
    showResults(run);
  }
}
function shareScore(run: Run, button: HTMLElement) {
  void shareScoreCard(run, textLanguage(profile, progress.settings.script), button);
}

function showResults(run: Run) {
  resetView('results');
  app.dataset.world = run.world;
  app.innerHTML = practiceResultsMarkup(run, recoveryWarning());
  const share = query(app, '#share-score');
  if (share) share.onclick = () => shareScore(run, share);
  required(app, '#retry').onclick = () => begin(run.config);
  const mistakes = query(app, '#practise-mistakes');
  if (mistakes) mistakes.onclick = () => begin(practiceForRun(run));
  required(app, '#result-home').onclick = () => home(run.world);
  focusTitle();
}

function openDialog(html: string, opener = document.activeElement) {
  if (!dialog.open) {
    dialogOpener = opener instanceof HTMLElement ? opener : null;
  }
  player.stop();
  dialogBody.innerHTML = html;
  localizeAssets(dialogBody, appBase);
  if (!dialog.open) dialog.showModal();
  query(dialogBody, 'h2')?.setAttribute('tabindex', '-1');
  query(dialogBody, 'h2')?.focus();
}
// A run has a history entry of its own above the page it was started from. The Back button then
// only reaches that page, and the run can return to its entry and ask before it ends.
type RunPlace = 'start' | 'run';
function historyValue(key: 'toneTowerRun' | 'toneTowerPlace') {
  const state: unknown = history.state;
  const value =
    state !== null && typeof state === 'object' ? new Map(Object.entries(state)).get(key) : null;
  return typeof value === 'string' ? value : null;
}
const runHistoryId = () => historyValue('toneTowerRun');
function runPlace(): RunPlace | null {
  const place = historyValue('toneTowerPlace');
  return place === 'start' || place === 'run' ? place : null;
}
function historyState(id: string | null, place = runPlace()) {
  return id === null && place === null
    ? null
    : { ...(id !== null && { toneTowerRun: id }), ...(place && { toneTowerPlace: place }) };
}
function setRunHistory(id: string | null) {
  if (id !== runHistoryId()) history.replaceState(historyState(id), '');
}
function guardRun() {
  if (runPlace() === 'run') return;
  history.replaceState(historyState(null, 'start'), '');
  history.pushState(historyState(null, 'run'), '');
  lastPlace = 'run';
}
function setPageLocation(page: string, replace = false, practice?: ExerciseConfig) {
  analytics.page('/' + pages[page].path);
  const destination = new URL(pages[page].path, appBase);
  const wasPractice = location.pathname === siteURL(pages.practice.path).pathname;
  const leavingPractice = page !== 'practice' && wasPractice;
  if (practice && wasPractice) replace = true;
  destination.search =
    practice || leavingPractice ? practiceSearch(location.search, practice) : location.search;
  if (location.href !== destination.href)
    if (replace) history.replaceState(historyState(null), '', destination.href);
    else {
      history.pushState(null, '', destination.href);
      lastPlace = null;
    }
  // Keep the query so skipping to the content never reloads the page or drops a shared exercise.
  required(document, '.skip-link').href = new URL('#app', destination).href;
  required(document, '.brand').href = new URL(pages.home.path, appBase).href;
  queryAll(document, '[data-nav-page]').forEach((link) => {
    const target = pages[link.dataset.navPage ?? ''];
    if (target) link.href = new URL(target.path, appBase).href;
    if (link.dataset.navPage === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const metadata = pages[page];
  document.title = metadata.title;
  required(document, '#page-schema').textContent = JSON.stringify(
    structuredData(metadata, profile, page),
  );
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content =
    metadata.description;
  const share = shareText(metadata);
  for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]'])
    document.querySelector<HTMLMetaElement>(selector)!.content = share.description;
  for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]'])
    document.querySelector<HTMLMetaElement>(selector)!.content = share.title;
  const canonical = new URL(metadata.path, site.siteUrl);
  required(document, 'link[rel="canonical"]').href = canonical.href;
  required(document, 'meta[property="og:url"]').content = canonical.href;
}
function bindInfoActions(container: HTMLElement) {
  for (const link of queryAll(container, 'a[href]')) {
    const href = link.getAttribute('href');
    const key = (
      { './': 'home', 'guide/': 'sounds', 'practice/': 'practice', 'about/': 'about' } as Record<
        string,
        string
      >
    )[href ?? ''];
    if (key) link.setAttribute('href', pages[key].path);
  }
  localizeAssets(container, appBase);
  queryAll(container, '[data-page]').forEach(
    (link) =>
      (link.onclick = (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(link.dataset.page ?? 'home');
      }),
  );
  queryAll(container, '[data-start-world]').forEach(
    (button) =>
      (button.onclick = () => {
        setPageLocation('home');
        prepare(button.dataset.startWorld === 'tide' ? 'tide' : 'tone');
      }),
  );
  const credits = query(container, '[data-info-action="credits"]');
  if (credits) credits.onclick = () => showCredits(credits);
}
function showInfo(page: string) {
  resetView(page);
  if (page === 'sounds') {
    const guide = guideCatalog ?? library.catalog;
    const recordings = guideCatalog
      ? rowsFromValidatedCatalog(guideCatalog, progress.settings.script)
      : library.rows;
    const references = guide ? referenceRows(guide, recordings) : [];
    app.innerHTML = soundPageMarkup(
      references,
      profile.toneDefinitions,
      recordings,
      profile,
      progress.settings.script,
    );
    bindToneAudio(app, profile, player, recordings, references, () =>
      analytics.track('audio_error', { language: profile.id, category: 'guide-playback' }),
    );
  } else {
    app.innerHTML = aboutPageMarkup(profile);
    analytics.bindPlayerLink(app);
  }
  bindInfoActions(app);
}
function navigate(
  page: string,
  { replace = false, focus = true }: { replace?: boolean; focus?: boolean } = {},
) {
  if (!['home', 'sounds', 'about', 'practice'].includes(page)) return;
  closeHeaderMenu();
  if (
    screen === 'game' &&
    controller?.active &&
    controller.phase !== 'interrupted' &&
    !controller.state?.recorded
  ) {
    const destination = {
      home: 'Home',
      sounds: profile.guideName ?? profile.romanization + ' guide',
      about: 'About',
      practice: 'Practice',
    }[page];
    controller.confirmExit({
      title: 'Go to ' + destination + '?',
      message: 'Opening this page ends the current run.',
      action: 'End run & go to ' + destination,
      confirm: () => navigate(page, { replace }),
    });
    return;
  }
  setPageLocation(page, replace);
  if (page === 'sounds' || page === 'about') showInfo(page);
  else if (page === 'practice') showWorkshop();
  else home();
  if (focus) focusTitle();
}
const showCredits = createCreditsDialog({ dialogBody, profile, loadRows: loadLibrary, openDialog });
queryAll(document, '[data-nav-page]').forEach(
  (link) =>
    (link.onclick = (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(link.dataset.navPage ?? 'home');
    }),
);
required(document, '.brand').onclick = (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate('home');
};
const scriptOptions = queryAll(siteHeader, '[data-script-option]');
function syncScriptSetting() {
  for (const option of scriptOptions) option.checked = option.value === progress.settings.script;
}
syncScriptSetting();
for (const option of scriptOptions) {
  option.onclick = (event) => {
    if (event.detail > 0 && screen === 'game' && controller?.phase !== 'interrupted')
      controller?.focusGameplay();
  };
  option.onchange = () => {
    const script = option.value;
    if (!option.checked || !profile.scripts.includes(script)) return;
    progress.settings.script = script;
    persist();
    applyScript(script);
    if (screen === 'sounds') {
      navigate(pageFromLocation(new URL(location.href), appBase, profile), {
        replace: true,
        focus: false,
      });
      option.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  };
}
required(document, '#close-dialog').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  player.stop();
  if (dialogOpener?.isConnected) dialogOpener.focus({ preventScroll: true });
  dialogOpener = null;
});
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      dialog.close();
  }
});
let lastPlace = runPlace();
let leavingFor: string | null = null;
window.addEventListener('popstate', () => {
  const page = pageFromLocation(new URL(location.href), appBase, profile);
  const cameFrom = lastPlace;
  lastPlace = runPlace();
  if (screen === 'game' && controller?.active && !controller.state?.recorded) {
    if (lastPlace === 'run') {
      // Back on the entry of the run: ask before leaving it.
      if (leavingFor) navigate(leavingFor, { replace: true });
      leavingFor = null;
    } else {
      leavingFor = page;
      history.go(lastPlace === 'start' ? 1 : -1);
    }
    return;
  }
  // Home after a run stands above the Home it was started from. One press leaves both.
  if (screen === 'home' && page === 'home' && cameFrom === 'run' && lastPlace === 'start')
    history.back();
  navigate(page, { replace: true });
});
window.addEventListener('storage', (event) => {
  if (event.key !== profile.storageKey && event.key !== null) return;
  if (screen === 'home') showRunRecovery();
  if (runOwner?.expectedId && runSaveStatus === 'saved') {
    const current = loadRunCheckpoint(profile);
    if (
      current.status !== 'unavailable' &&
      (current.status !== 'saved' || current.id !== runOwner.expectedId)
    )
      setRunSaveStatus('stale');
  }
});

function savesData() {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}
function whenIdle(callback: () => void) {
  const wait = () =>
    'requestIdleCallback' in window
      ? window.requestIdleCallback(callback, { timeout: 2000 })
      : setTimeout(callback, 300);
  if (document.readyState === 'complete') wait();
  else window.addEventListener('load', wait, { once: true });
}

const initialPage = pageFromLocation(new URL(location.href), appBase, profile);
const reloadId = initialPage === 'home' ? runHistoryId() : null;
if (reloadId) void restoreReload(reloadId);
else navigate(initialPage, { replace: true, focus: false });

bindKeyboardViewport(app);
bindPhoneTurn((sideways) => controller?.turnPhone(sideways));
guardTyping(document);
