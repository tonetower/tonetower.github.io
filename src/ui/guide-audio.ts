import type { ExerciseRow, LanguageProfile, AudioPlayer } from '../types.ts';
import { query, queryAll, required } from './dom.ts';

export function bindToneAudio(
  container: HTMLElement,
  profile: LanguageProfile,
  player: AudioPlayer,
  recordings: ExerciseRow[],
  references: ExerciseRow[],
  onError: () => void,
) {
  let request = 0;
  queryAll(container, '[data-guide-tone],[data-guide-word]').forEach(
    (button) =>
      (button.onclick = async () => {
        const current = ++request;
        const anchor = button.dataset.guideWord
          ? recordings.find((word) => word.id === button.dataset.guideWord)
          : references.find((word) => String(word.tone) === button.dataset.guideTone);
        const status =
          button.closest('.guide-example-block')?.querySelector('[role="status"]') ||
          required(container, '#guide-status');
        if (!anchor) {
          status.textContent = 'This recording is unavailable.';
          return;
        }
        queryAll(container, '[data-guide-tone],[data-guide-word]').forEach((other) =>
          other.removeAttribute('data-playing'),
        );
        queryAll(container, '.guide-example-status').forEach((other) => {
          other.textContent = '';
        });
        const toneStatus = query(container, '#guide-status');
        if (toneStatus && toneStatus !== status)
          toneStatus.textContent =
            'Choose a tone to listen. Replay and compare as often as you like.';
        button.dataset.playing = 'true';
        status.textContent = 'Playing ' + profile.format(anchor.transcription ?? '') + '…';
        try {
          await player.play(anchor.audio);
          if (current === request && status.isConnected)
            status.textContent = button.dataset.guideWord
              ? profile.format(anchor.transcription ?? '') + ' · ' + anchor.text
              : profile.format(anchor.transcription ?? '') +
                ' · ' +
                (profile.toneDefinitions.find((t) => t.value === anchor.tone)?.description ?? '');
        } catch {
          if (current === request && status.isConnected) {
            onError();
            status.textContent = 'The recording could not play. Select it to try again.';
          }
        } finally {
          if (current === request) button.removeAttribute('data-playing');
        }
      }),
  );
}
