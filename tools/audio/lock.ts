import { type LockTask, withFileLock } from '../lib/lock.ts';
import { audioPaths } from './paths.ts';
export function withAudioLock<T>(task: LockTask<T>, root = process.cwd()) {
  return withFileLock(task, audioPaths(root).lock, {
    label: 'audio',
    inheritanceKey: 'TONE_TOWER_AUDIO_LOCK',
  });
}
