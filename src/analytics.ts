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
type Tracker = {
  track: (
    prepare: (defaults: Record<string, unknown>) => Record<string, unknown>,
  ) => Promise<unknown>;
};

declare global {
  interface Window {
    umami?: Tracker;
  }
}
function privacySignal() {
  return (
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true)
  );
}

function optedOut() {
  try {
    return localStorage.getItem(preference) === '1';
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
  let disabled = optedOut();
  const allowed = () => production && !disabled && !privacySignal();
  let tracker: Promise<Tracker | undefined> | undefined;
  let current = '';
  let referrer = referral();

  function load() {
    return new Promise<Tracker | undefined>((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://cloud.umami.is/script.js';
      script.referrerPolicy = 'no-referrer';
      script.async = true;
      Object.assign(script.dataset, {
        websiteId: website,
        autoTrack: 'false',
        saltRotation: 'daily',
        excludeSearch: 'true',
        excludeHash: 'true',
        doNotTrack: 'true',
      });
      script.onload = () => resolve(window.umami);
      script.onerror = () => resolve(undefined);
      document.head.append(script);
    });
  }

  function send(name?: EventName, data?: Record<string, string>) {
    if (!allowed() || !current) return;
    const url = current,
      source = referrer;
    void (tracker ??= load())
      .then((api) => {
        if (!api || !allowed()) return;
        return api.track(({ website, screen, language, hostname, salt }) => ({
          website,
          screen,
          language,
          hostname,
          salt,
          url,
          referrer: source,
          ...(name ? { name, data } : {}),
        }));
      })
      .catch(() => {
        /* A blocked tracker must never affect gameplay. */
      });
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

  function bindPrivacy(container: ParentNode) {
    const button = container.querySelector<HTMLButtonElement>('[data-privacy]');
    if (!button) return;
    button.hidden = false;
    button.onclick = () => {
      const dialog = document.createElement('dialog');
      dialog.setAttribute('aria-labelledby', 'privacy-heading');
      dialog.innerHTML = `<h2 id="privacy-heading">Privacy</h2>
        <p>Progress and answers stay in this browser. On tonetower.github.io we use
        <a href="https://umami.is/privacy">Umami Cloud</a> to count visits and games without cookies.
        We share pages, referring sites, device details, language, game mode, difficulty,
        results, progress and time ranges, and audio failures.</p>
        <p>Umami uses your IP address and browser to estimate location and distinguish visits.
        We rotate identifiers daily and respect Do Not Track and Global Privacy Control.</p>
        <p><label><input type="checkbox"> Allow analytics in this browser</label></p>
        <p role="status"></p><form method="dialog"><button class="primary">Close</button></form>`;
      const toggle = dialog.querySelector('input')!;
      const status = dialog.querySelector('p[role]')!;
      toggle.disabled = privacySignal() || !production;
      toggle.checked = allowed();
      if (toggle.disabled)
        status.textContent = !production
          ? 'Analytics are off on this site.'
          : 'Your browser has disabled analytics.';
      toggle.onchange = () => {
        disabled = !toggle.checked;
        try {
          if (disabled) localStorage.setItem(preference, '1');
          else localStorage.removeItem(preference);
          status.textContent = 'Preference saved.';
        } catch {
          disabled = true;
          toggle.checked = false;
          status.textContent = 'Storage unavailable. Analytics are off.';
        }
        if (allowed()) send();
      };
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog);
      dialog.showModal();
    };
  }
  window.addEventListener('storage', (event) => {
    if (event.key === preference || event.key === null) disabled = optedOut();
  });
  return { page, bindPrivacy, track: send };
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
