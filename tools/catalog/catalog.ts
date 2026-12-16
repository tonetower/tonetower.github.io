import { validateCatalog } from '../../src/content/catalog.ts';
import { cantonese } from '../../src/languages/profiles.ts';
import { cantoneseCatalog, withSimplifiedCantonese } from './runtime.ts';
import { buildMandarinCatalog } from '../content/mandarin.ts';
import { writeVietnameseCatalog } from '../content/vietnamese.ts';
import { mkdir } from 'node:fs/promises';
import { stat } from 'node:fs/promises';
import { isRecord as object, atomicJSON, atomicText, readJSON } from '../lib/json.ts';
import { audioPaths } from '../audio/paths.ts';
import { withAudioLock } from '../audio/lock.ts';
import path from 'node:path';
import { withPhoneticMetadata } from './word-metadata.ts';
import { enrichCatalog } from './enrichment.ts';
import { applyCatalogReviews } from '../content/listening-items.ts';
import { withCurationLock } from '../content/curation-lock.ts';

import type { CantoneseSource } from './runtime.ts';
export interface Word extends Record<string, unknown> {
  id: string;
  character: string;
  jyutping: string;
  gloss: string;
  syllables: { character: string; jyutping: string; tone: number }[];
  metadata?: Record<string, unknown> & {
    frequency?: {
      source?: string;
      writtenForm?: string;
      count?: number;
      rank?: number;
      snapshotSha256?: string;
      scope?: string;
    };
  };
}
export interface Registry {
  version: 1;
  words: Word[];
  recordingWords: Record<string, string>;
}
interface Corrections {
  version: 1;
  words: Record<string, Record<string, unknown>>;
  recordings: Record<string, Record<string, unknown>>;
}
function checkImports(rows: unknown): asserts rows is (Record<string, unknown> & { id: string })[] {
  if (!Array.isArray(rows) || !rows.every((row) => object(row) && nonempty(row.id)))
    throw Error('Expected an imported recording array.');
}
const WORD_FIELDS = [
  'character',
  'jyutping',
  'gloss',
  'syllables',
  'dictionarySource',
  'glossSource',
  'metadata',
];
const RECORDING_FIELDS = [
  'audio',
  'anchor',
  'source',
  'author',
  'license',
  'licenseUrl',
  'conversion',
  'originalSha1',
  'title',
];
const pick = (value: Record<string, unknown>, fields: string[]) =>
  Object.fromEntries(
    fields.filter((key: string) => value[key] !== undefined).map((key) => [key, value[key]]),
  );
const nonempty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
export const signature = (word: Pick<Word, 'character' | 'jyutping'>) =>
  JSON.stringify([
    word.character.normalize('NFC'),
    word.jyutping.trim().toLowerCase().replace(/\s+/g, ' '),
  ]);
const normalizedWord = (row: Record<string, unknown>) => ({
  ...pick(row, WORD_FIELDS),
  syllables: row.syllables || [
    { character: row.character, jyutping: row.jyutping, tone: row.tone },
  ],
});
export const emptyRegistry = (): Registry => ({ version: 1, words: [], recordingWords: {} });
export const emptyCorrections = (): Corrections => ({ version: 1, words: {}, recordings: {} });

export function validateWord(word: unknown): asserts word is Word {
  if (!object(word)) throw Error('Incomplete word');
  if (
    !nonempty(word.id) ||
    !nonempty(word.character) ||
    !nonempty(word.gloss) ||
    !nonempty(word.jyutping)
  )
    throw Error('Incomplete word ' + word.id);
  if (
    !Array.isArray(word.syllables) ||
    !word.syllables.length ||
    word.syllables.some(
      (s) =>
        !nonempty(s.character) ||
        !/^[a-z]+[1-6]$/.test(s.jyutping) ||
        s.tone !== Number(s.jyutping.at(-1)),
    )
  )
    throw Error('Invalid syllables for ' + word.id);
  if (
    word.syllables.map((s) => s.character).join('') !== word.character ||
    word.syllables.map((s) => s.jyutping).join(' ') !== word.jyutping
  )
    throw Error('Syllable alignment differs for ' + word.id);
  if (word.metadata !== undefined && !object(word.metadata))
    throw Error('Invalid metadata for ' + word.id);
}

export function validateRegistry(registry: unknown): asserts registry is Registry {
  if (!object(registry)) throw Error('Unsupported words.json schema.');
  if (registry?.version !== 1 || !Array.isArray(registry.words) || !object(registry.recordingWords))
    throw Error('Unsupported words.json schema.');
  const ids = new Set();
  for (const word of registry.words) {
    validateWord(word);
    if (ids.has(word.id)) throw Error('Duplicate word ID ' + word.id);
    ids.add(word.id);
  }
  for (const [recordingId, wordId] of Object.entries(registry.recordingWords)) {
    if (!nonempty(recordingId) || !ids.has(wordId))
      throw Error('Unknown word reference for ' + recordingId);
  }
}

// Existing associations are authoritative. New imports with matching characters
// and readings join the existing word; otherwise the first recording seeds an ID.
// IDs are persisted, never recomputed when a label or pronunciation is corrected.
export function syncRegistry(imported: unknown, previous: unknown = emptyRegistry()) {
  checkImports(imported);
  validateRegistry(previous);
  const registry = structuredClone(previous);
  const bySignature = new Map(registry.words.map((word) => [signature(word), word.id]));
  const ids = new Set(registry.words.map((word) => word.id));
  const recordings = new Set();
  for (const row of imported) {
    if (!nonempty(row.id) || recordings.has(row.id))
      throw Error('Missing or duplicate recording ID ' + row.id);
    recordings.add(row.id);
    if (registry.recordingWords[row.id]) continue;
    const word = { id: row.id, ...normalizedWord(row) };
    validateWord(word);
    const key = signature(word);
    let wordId = bySignature.get(key);
    if (!wordId) {
      const base = 'word-' + row.id;
      wordId = base;
      for (let suffix = 2; ids.has(wordId); suffix++) wordId = base + '-' + suffix;
      registry.words.push({ ...word, id: wordId });
      ids.add(wordId);
      bySignature.set(key, wordId);
    }
    registry.recordingWords[row.id] = wordId;
  }
  return registry;
}

function checkPatch(
  patch: unknown,
  allowed: string[],
  id: string,
): asserts patch is Record<string, unknown> {
  if (!object(patch) || Object.keys(patch).some((key) => !allowed.includes(key)))
    throw Error('Unknown correction field for ' + id);
  if (!nonempty(patch.reason)) throw Error('Correction needs a reason for ' + id);
}

function validateRecording(
  recording: Record<string, unknown>,
): asserts recording is Record<string, unknown> & CantoneseSource['recordings'][number] {
  if (typeof recording.audio !== 'string') throw Error('Invalid audio path for ' + recording.id);
  if (!/^audio\/[A-Za-z0-9._-]+\.mp3$/.test(recording.audio))
    throw Error('Invalid audio path for ' + recording.id);
  for (const field of ['source', 'author', 'license', 'licenseUrl', 'conversion'])
    if (!nonempty(recording[field])) throw Error('Missing ' + field + ' for ' + recording.id);
  for (const field of ['source', 'licenseUrl']) {
    let url;
    try {
      url = new URL(String(recording[field]));
    } catch {
      throw Error('Invalid ' + field + ' for ' + recording.id);
    }
    if (!['http:', 'https:'].includes(url.protocol))
      throw Error('Invalid ' + field + ' for ' + recording.id);
  }
  if (recording.anchor !== undefined && typeof recording.anchor !== 'boolean')
    throw Error('Invalid anchor for ' + recording.id);
}

export function assembleCatalog(
  imported: unknown,
  registry: unknown,
  corrections: unknown = emptyCorrections(),
) {
  checkImports(imported);
  validateRegistry(registry);
  if (
    !object(corrections) ||
    corrections.version !== 1 ||
    !object(corrections.words) ||
    !object(corrections.recordings)
  )
    throw Error('Unsupported corrections.json schema.');
  const words = new Map(registry.words.map((word) => [word.id, structuredClone(word)]));
  const recordingIds = new Set(imported.map((row) => row.id));
  if (recordingIds.size !== imported.length) throw Error('Duplicate recording IDs.');
  for (const [id, patch] of Object.entries(corrections.words)) {
    if (!words.has(id)) throw Error('Unknown word correction ' + id);
    checkPatch(patch, [...WORD_FIELDS, 'reason'], id);
    const word = { ...words.get(id), ...pick(patch, WORD_FIELDS) };
    validateWord(word);
    words.set(id, word);
  }
  for (const [id, patch] of Object.entries(corrections.recordings)) {
    // Registry retains IDs of retired recordings, allowing later re-downloads.
    if (!recordingIds.has(id) && !registry.recordingWords[id])
      throw Error('Unknown recording correction ' + id);
    checkPatch(patch, ['wordId', 'excluded', 'reason', ...RECORDING_FIELDS], id);
    if (patch.excluded !== undefined && typeof patch.excluded !== 'boolean')
      throw Error('Invalid exclusion for ' + id);
    if (patch.wordId !== undefined && (!nonempty(patch.wordId) || !words.has(patch.wordId)))
      throw Error('Unknown corrected word for ' + id);
  }
  const recordings = [];
  for (const row of imported) {
    const patch = corrections.recordings[row.id] || {};
    if (!object(patch)) throw Error('Invalid correction');
    if (patch.excluded) continue;
    const wordId = patch.wordId || registry.recordingWords[row.id];
    if (!nonempty(wordId) || !words.has(wordId)) throw Error('Unknown word for ' + row.id);
    const recording = {
      id: row.id,
      wordId,
      ...pick(row, RECORDING_FIELDS),
      ...pick(patch, RECORDING_FIELDS),
    };
    validateRecording(recording);
    recordings.push(recording);
  }
  const usedWords = new Set(recordings.map((row) => row.wordId));
  return {
    version: 1,
    words: [...words.values()].filter((word) => usedWords.has(word.id)).map(withPhoneticMetadata),
    recordings,
  };
}

async function catalogInputs(root: string) {
  const paths = audioPaths(root);
  const imported = await readJSON(paths.content);
  if (!Array.isArray(imported)) throw Error('Expected an imported recording array.');
  return {
    paths,
    imported,
    registry: await readJSON(paths.words, emptyRegistry),
    corrections: await readJSON(paths.corrections),
  };
}

async function validateAudio(root: string, catalog: CantoneseSource) {
  await Promise.all(
    catalog.recordings.map(async (row) => {
      const info = await stat(path.join(root, row.audio)).catch((error) => {
        throw Error('Missing audio for ' + row.id + ': ' + error.message);
      });
      if (!info.isFile() || info.size < 1000) throw Error('Empty or invalid audio for ' + row.id);
    }),
  );
  const anchors = catalog.recordings.filter((row) => row.anchor);
  const words = new Map(catalog.words.map((word) => [word.id, word]));
  const tones = anchors.map((row) => words.get(row.wordId)!.syllables[0].tone);
  if (anchors.length !== 6 || new Set(tones).size !== 6)
    throw Error('Expected six distinct tone reference recordings.');
}

export async function syncWordRegistry(root = process.cwd()) {
  return withAudioLock(async () => {
    const { paths, imported, registry, corrections } = await catalogInputs(root);
    const synced = syncRegistry(imported, registry);
    const catalog = assembleCatalog(imported, synced, corrections);
    await validateAudio(root, catalog);
    await atomicJSON(paths.words, synced);
    return catalog;
  }, root);
}

export async function cantoneseReviewCatalog(root = process.cwd(), { validateFiles = true } = {}) {
  const { imported, registry, corrections } = await catalogInputs(root);
  if (JSON.stringify(syncRegistry(imported, registry)) !== JSON.stringify(registry))
    throw Error('Word registry is out of date. Stop imports, then run npm run audio:sync.');
  const catalog = assembleCatalog(imported, registry, corrections);
  if (validateFiles) await validateAudio(root, catalog);
  return validateCatalog(enrichCatalog(cantoneseCatalog(catalog), cantonese), cantonese, {
    publication: true,
  });
}

export async function buildCatalog(root = process.cwd()) {
  return withCurationLock(root, 'yue', async () => {
    const reviewed = await applyCatalogReviews(root, await cantoneseReviewCatalog(root));
    // Display forms are added after review matching so existing review fingerprints stay valid.
    const runtime = validateCatalog(withSimplifiedCantonese(reviewed), cantonese, {
      publication: true,
    });
    await mkdir(path.join(root, 'catalogs'), { recursive: true });
    await atomicText(path.join(root, 'catalogs/yue.json'), JSON.stringify(runtime) + '\n');
    return runtime;
  });
}

export async function buildCatalogs(root = process.cwd()) {
  const yue = await buildCatalog(root);
  const cmn = await buildMandarinCatalog(root);
  await atomicText(path.join(root, 'catalogs/cmn.json'), JSON.stringify(cmn) + '\n');
  const vi = await writeVietnameseCatalog(root);
  return { yue, cmn, vi };
}
