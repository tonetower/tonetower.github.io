import type { LanguageProfile, RunCheckpoint } from '../types.ts';
import { challenges } from '../game/game-core.ts';
import { progressUnit } from '../world/worlds.ts';
import { loadRunCheckpoint, updateRunCheckpoint } from '../persistence/progress.ts';
import { query, required } from './dom.ts';

interface RecoveryOptions {
  app: HTMLElement;
  dialog: HTMLDialogElement;
  profile: LanguageProfile;
  loadLibrary: () => Promise<unknown>;
  libraryUnavailable: () => boolean;
  enterGame: (
    config: RunCheckpoint['run']['config'],
    id: string,
    checkpoint: RunCheckpoint,
    paused?: boolean,
  ) => void;
  showHome: () => void;
  screenError: (message: string) => void;
}

export function createRunRecovery({
  app,
  dialog,
  profile,
  loadLibrary,
  libraryUnavailable,
  enterGame,
  showHome,
  screenError,
}: RecoveryOptions) {
  function showRunRecovery() {
    const card = query(app, '#saved-run');
    if (!card) return;
    const saved = loadRunCheckpoint(profile);
    const status = required(app, '#saved-run-status');
    const announce = (message: string) => {
      status.textContent = message;
      status.hidden = !message;
    };
    card.hidden = saved.status !== 'saved';
    announce(
      saved.status === 'invalid'
        ? 'This saved run is incompatible. You can start a fresh run.'
        : saved.status === 'unavailable'
          ? 'Run recovery is unavailable in this browser.'
          : '',
    );
    if (saved.status !== 'saved') return;
    const { run } = saved.checkpoint;
    const activity = challenges[run.config.challenge].title;
    required(card, '#saved-run-details').textContent = run.config.practice
      ? `${activity} Practice · ${run.cleared} correct · ${run.mistakes} missed`
      : `${activity} · ${run.opened} ${progressUnit(run.config.challenge, run.opened)} · ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`;
    const resume = required(card, '#resume-run');
    const discard = required(card, '#discard-run');
    discard.onclick = () => {
      const result = updateRunCheckpoint(profile, saved.id, null);
      showRunRecovery();
      if (result === 'saved') {
        announce('Saved run discarded.');
        query(app, '#start-adventure')?.focus();
      } else if (result === 'unavailable') announce('This browser couldn’t discard the saved run.');
    };
    resume.onclick = async () => {
      resume.disabled = true;
      announce('Loading the recording library…');
      try {
        await loadLibrary();
      } catch {
        if (card.isConnected) announce('Couldn’t load the recording library. Try again.');
        return;
      } finally {
        resume.disabled = false;
      }
      if (!card.isConnected || dialog.open) return;
      if (libraryUnavailable()) {
        announce('The recording library is unavailable. Try again later.');
        return;
      }
      const latest = loadRunCheckpoint(profile);
      if (latest.status !== 'saved' || latest.id !== saved.id) {
        showRunRecovery();
        return;
      }
      enterGame(latest.checkpoint.run.config, latest.id, latest.checkpoint);
    };
  }

  async function restoreReload(id: string) {
    const saved = loadRunCheckpoint(profile);
    if (saved.status !== 'saved' || saved.id !== id) {
      showHome();
      return;
    }
    app.innerHTML = '<p id="restoring-run" role="status">Restoring your run…</p>';
    const loading = required(app, '#restoring-run');
    try {
      await loadLibrary();
    } catch {
      if (loading.isConnected) {
        showHome();
        if (!dialog.open)
          screenError('Couldn’t load the recording library. Select Resume run to try again.');
      }
      return;
    }
    if (!loading.isConnected) return;
    const latest = loadRunCheckpoint(profile);
    if (latest.status !== 'saved' || latest.id !== id || libraryUnavailable() || dialog.open) {
      showHome();
      return;
    }
    enterGame(latest.checkpoint.run.config, latest.id, latest.checkpoint, true);
  }

  return { showRunRecovery, restoreReload };
}
