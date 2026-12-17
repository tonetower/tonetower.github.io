import { lstat, realpath, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withCurationLock } from '../content/curation-lock.ts';

export async function removeOutput(root: string, name: 'dist' | 'catalogs') {
  const destination = path.join(root, name);
  try {
    const info = await lstat(destination);
    if (
      info.isSymbolicLink() ||
      !info.isDirectory() ||
      (await realpath(destination)) !== destination
    )
      throw Error('Publishing directory must be a local directory.');
    await rm(destination, { recursive: true, force: true });
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
  }
}

export async function clean(root: string) {
  root = await realpath(root);
  await withCurationLock(root, 'yue', () =>
    withCurationLock(root, 'cmn', () =>
      withCurationLock(root, 'vi', async () => {
        await removeOutput(root, 'catalogs');
        await removeOutput(root, 'dist');
      }),
    ),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await clean(fileURLToPath(new URL('../../', import.meta.url)));
