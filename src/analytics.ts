import type { Run, RunSnapshot } from './types.ts';

const website = 'c89ff4a2-9cbe-46ea-b422-e618252db175';
const preference = 'tone-tower:analytics-disabled';
type EventName =
  | 'game_started'
  | 'game_played'
  | 'game_finished'
  | 'game_abandoned'
  | 'game_resumed'
  | 'practice_started'
  | 'audio_error';
type Track = (name: EventName, data: Record<string, string>) => void;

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
  async function send(name?: EventName, data?: Record<string, string>) {
    if (!production || !current || serverDisabled || privacySignal() || optedOut()) return;
    try {
      const payload = {
        website,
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

  return { page, track: send };
}

type Summary = Pick<RunSnapshot, 'config' | 'cleared' | 'status'>;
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
  return {
    start(run: Run, resumed: boolean) {
      started = performance.now();
      played = run.cleared > 0 || run.guesses > 0 || Object.keys(run.confusions).length > 0;
      const base = { language, mode: mode(run) };
      const { config } = run;
      if (resumed) track('game_resumed', base);
      else if (config.practice)
        track('practice_started', {
          ...base,
          type: config.reviewPrompts ? 'review' : config.format,
        });
      else
        track('game_started', {
          ...base,
          difficulty: run.world === 'tone' ? config.variant : config.difficulty,
        });
    },
    answer(run: Run) {
      if (played) return;
      played = true;
      track('game_played', { language, mode: mode(run) });
    },
    abandon(run: Summary) {
      if (run.status === 'playing')
        track('game_abandoned', { language, mode: mode(run), progress: progress(run) });
    },
    finish(run: Run) {
      const minutes = (performance.now() - started) / 60000;
      track('game_finished', {
        language,
        mode: mode(run),
        outcome: run.status,
        progress: progress(run),
        difficulty: run.config.practice
          ? 'practice'
          : run.world === 'tone'
            ? run.config.variant
            : run.config.difficulty,
        duration: minutes < 1 ? '<1m' : minutes < 5 ? '1-5m' : minutes < 15 ? '5-15m' : '15m+',
      });
    },
    audioError() {
      track('audio_error', { language, category: 'prompt-playback' });
    },
  };
}
