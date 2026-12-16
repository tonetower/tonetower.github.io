import path from 'node:path';
import { type LockTask, withFileLock } from '../lib/lock.ts';

export function withCurationLock<T>(root: string, language: string, task: LockTask<T>) {
  if (language !== 'yue' && language !== 'cmn' && language !== 'vi')
    throw Error('Unknown review language: ' + language);
  return withFileLock(task, path.join(root, '.audio-import-cache', language, 'curation.lock'), {
    label: { yue: 'Cantonese', cmn: 'Mandarin', vi: 'Vietnamese' }[language] + ' curation',
  });
}
