import type { Run, RunSnapshot } from './types.ts';

const website = 'c89ff4a2-9cbe-46ea-b422-e618252db175';
const preference = 'tone-tower:analytics-disabled';
const playerKey = 'tone-tower:linked-player-v1';

function linkedPlayer() {
  try {
    const id = localStorage.getItem(playerKey);
    return id && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
      ? id
      : undefined;
  } catch {
    return undefined;
  }
}

type EventName =
  | 'game_started'
  | 'game_played'
  | 'game_finished'
  | 'game_abandoned'
  | 'game_resumed'
  | 'practice_started'
  | 'audio_error';
type Metrics = Record<string, string | number>;
type Track = (name: EventName, data: Metrics) => void;

function privacySignal() {
  return (
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true)
  );
}

function optedOut() {
  try {
    // Preserve choices saved before the settings dialog was retired.
    return localStorage.getItem(preference) === '1' || !!localStorage.getItem('umami.disabled');
  } catch {
    return true;
  }
}

function referral() {
  try {
    const source = new URL(document.referrer);
    return source.origin !== location.origin && /^https?:$/.test(source.protocol)
      ? source.origin
      : '';
  } catch {
    return '';
  }
}

export function createAnalytics() {
  const production = import.meta.env.PROD && location.origin === 'https://tonetower.github.io';
  let serverDisabled = false;
  let current = '';
  let referrer = referral();

  // Start the request immediately, even when a link is about to replace the document.
  // Leave salt unset for Umami's default monthly rotation. Never retry an ambiguous POST.
  async function send(name?: EventName, data?: Metrics) {
    if (!production || !current || serverDisabled || privacySignal() || optedOut()) return;
    try {
      const payload = {
        website,
        id: linkedPlayer(),
        hostname: location.hostname,
        screen: window.screen.width + 'x' + window.screen.height,
        language: navigator.language,
        url: current,
        referrer,
        ...(name ? { name, data } : {}),
      };
      const response = await fetch('https://gateway.umami.is/api/send', {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: {
          'Content-Type': 'application/json',
          'x-umami-website-id': website,
          'x-umami-hostname': location.hostname,
        },
        body: JSON.stringify({ type: 'event', payload }),
      });
      if (!response.ok) return;
      const result: unknown = await response.json();
      if (result && typeof result === 'object' && 'disabled' in result && result.disabled === true)
        serverDisabled = true;
    } catch {
      // Blocked or interrupted requests must never affect gameplay.
    }
  }

  // Navigation may replace a temporary home URL with the practice URL in the same turn.
  let pending = '/';
  function page(path: string) {
    pending = path;
    queueMicrotask(() => {
      if (current === pending) return;
      if (current) referrer = current;
      current = pending;
      send();
    });
  }

  function bindPlayerLink(container: ParentNode) {
    if (!production) return;
    const field = container.querySelector<HTMLElement>('[data-player-link]');
    const toggle = field?.querySelector('input');
    const status = field?.querySelector('[role="status"]');
    if (!field || !toggle || !status) return;
    const unavailable = () => privacySignal() || optedOut() || serverDisabled;
    toggle.checked = !!linkedPlayer();
    if (unavailable() && !toggle.checked) return;
    field.hidden = false;
    toggle.onchange = () => {
      try {
        if (!toggle.checked) localStorage.removeItem(playerKey);
        else if (!unavailable())
          localStorage.setItem(playerKey, linkedPlayer() ?? crypto.randomUUID());
        toggle.checked = !!linkedPlayer();
        status.textContent = toggle.checked ? 'Future visits can be linked.' : 'Linking is off.';
      } catch {
        toggle.checked = !!linkedPlayer();
        status.textContent = 'Could not save your choice in this browser.';
      }
    };
  }
  return { page, track: send, bindPlayerLink };
}

type Summary = Pick<
  RunSnapshot,
  'config' | 'cleared' | 'status' | 'attempts' | 'mistakes' | 'assisted' | 'guesses' | 'lives'
>;
function mode({ config }: Summary) {
  const game = config.challenge === 'tone' ? 'tower' : 'skyrail';
  return config.practice ? 'practice-' + game : game;
}
function progress({ cleared }: Summary) {
  return cleared === 0
    ? '0'
    : cleared < 10
      ? '1-9'
      : cleared < 25
        ? '10-24'
        : cleared < 50
          ? '25-49'
          : cleared < 100
            ? '50-99'
            : '100+';
}

export function gameAnalytics(language: string, track: Track) {
  let started = 0,
    played = false;

  function details(run: Summary): Metrics {
    const { config } = run;
    const tower = config.challenge === 'tone';
    return {
      language,
      mode: mode(run),
      difficulty: config.practice ? 'practice' : tower ? config.variant : config.difficulty,
      ...(tower ? {} : { spelling: config.variant === 'full' ? 'with-tones' : 'without-tones' }),
      ...(config.practice ? { type: config.reviewPrompts ? 'review' : config.format } : {}),
    };
  }

  // A Skyrail retry can increment guesses without resolving a prompt.
  // Use only scored prompts in the accuracy denominator.
  function summary(run: Summary): Metrics {
    return {
      ...details(run),
      progress: progress(run),
      attempts: run.attempts,
      correct: run.cleared,
      mistakes: run.mistakes,
      ...(run.attempts ? { accuracyPercent: Math.round((100 * run.cleared) / run.attempts) } : {}),
      assisted: run.assisted,
      ...(run.config.challenge === 'tide' ? { wrongGuesses: run.guesses } : {}),
      ...(run.lives === null ? {} : { livesLeft: run.lives }),
    };
  }

  return {
    start(run: Summary & Pick<Run, 'confusions'>, resumed: boolean) {
      started = performance.now();
      played = run.cleared > 0 || run.guesses > 0 || Object.keys(run.confusions).length > 0;
      if (resumed) track('game_resumed', { ...details(run), progress: progress(run) });
      else if (run.config.practice)
        track('practice_started', {
          ...details(run),
          length: run.config.length,
          timer: run.config.timer,
        });
      else track('game_started', details(run));
    },
    answer(run: Summary) {
      if (played) return;
      played = true;
      track('game_played', details(run));
    },
    abandon(run: Summary) {
      if (run.status === 'playing') track('game_abandoned', summary(run));
    },
    finish(run: Summary) {
      const minutes = (performance.now() - started) / 60000;
      track('game_finished', {
        ...summary(run),
        outcome: run.status,
        duration: minutes < 1 ? '<1m' : minutes < 5 ? '1-5m' : minutes < 15 ? '5-15m' : '15m+',
      });
    },
    audioError() {
      track('audio_error', { language, category: 'prompt-playback' });
    },
  };
}
