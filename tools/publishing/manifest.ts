import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
export const publicationManifest = '.publication.json';
export const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export function safePublicationPath(name: unknown): name is string {
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    !name.includes('\\') &&
    !name.startsWith('/') &&
    !name.split('/').some((p) => !p || p === '.' || p === '..') &&
    !/^[a-z][\w+.-]*:/i.test(name)
  );
}

export async function publicationEntries(root: string) {
  const manifest: unknown = JSON.parse(
    await readFile(path.join(root, publicationManifest), 'utf8'),
  );
  if (
    !manifest ||
    typeof manifest !== 'object' ||
    !('version' in manifest) ||
    manifest.version !== 1 ||
    !('files' in manifest) ||
    !Array.isArray(manifest.files)
  )
    throw Error('Unsupported publication manifest.');
  const names = new Set<string>();
  return manifest.files.map((row: unknown) => {
    if (
      !row ||
      typeof row !== 'object' ||
      !('name' in row) ||
      !safePublicationPath(row.name) ||
      !('bytes' in row) ||
      typeof row.bytes !== 'number' ||
      !Number.isSafeInteger(row.bytes) ||
      row.bytes < 0 ||
      !('sha256' in row) ||
      typeof row.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(row.sha256)
    )
      throw Error('Invalid publication manifest entry.');
    if (names.has(row.name) || row.name === publicationManifest)
      throw Error('Duplicate publication manifest path.');
    names.add(row.name);
    return { name: row.name, bytes: row.bytes, sha256: row.sha256 };
  });
}
export async function publicationFiles(root: string) {
  return [...(await publicationEntries(root)).map((row) => row.name), publicationManifest].sort();
}
