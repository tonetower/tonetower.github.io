import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { isRecord, atomicJSON, atomicText, readJSON } from '../lib/json.ts';
import type { SourceTitle } from './collection-commons.ts';
type Paths = ReturnType<typeof import('./paths.ts').audioPaths>;
export interface WordKey {
  character: string;
  jyutping: string;
}
export interface ImportCandidate extends SourceTitle, WordKey {
  author?: string;
  gloss: string;
  syllables: { character: string; jyutping: string; tone: number }[];
}
export interface Imported extends WordKey {
  id: string;
  title?: string;
  audio: string;
  author?: string;
  pageid?: number;
}
interface Exclusion {
  title: string;
  reason: string;
}
interface ImportReview {
  excluded: Exclusion[];
}
export interface Queue {
  candidates: ImportCandidate[];
  excluded?: Exclusion[];
  selectionHistory?: unknown[];
}
export interface Discovery {
  version?: number;
  items: SourceTitle[];
  category: number;
  continuation: Record<string, string> | null;
  scope?: string;
}
type State = Awaited<ReturnType<typeof readImportState>>;
export function checkDiscovery(input: unknown): asserts input is Discovery {
  if (
    !isRecord(input) ||
    !Array.isArray(input.items) ||
    !Number.isInteger(input.category) ||
    !input.items.every(
      (row) => isRecord(row) && typeof row.title === 'string' && Number.isSafeInteger(row.pageid),
    ) ||
    (input.version !== undefined && typeof input.version !== 'number') ||
    (input.scope !== undefined && typeof input.scope !== 'string') ||
    (input.continuation != null &&
      (!isRecord(input.continuation) ||
        !Object.values(input.continuation).every((v) => typeof v === 'string')))
  )
    throw Error('Invalid discovery state.');
}
function hasWordKey(row: Record<string, unknown>) {
  return typeof row.character === 'string' && typeof row.jyutping === 'string';
}
function exclusions(value: unknown): value is Exclusion[] {
  return (
    Array.isArray(value) &&
    value.every(
      (row) => isRecord(row) && typeof row.title === 'string' && typeof row.reason === 'string',
    )
  );
}
export function checkContent(value: unknown): asserts value is Imported[] {
  if (
    !Array.isArray(value) ||
    !value.every(
      (row) =>
        isRecord(row) &&
        hasWordKey(row) &&
        typeof row.id === 'string' &&
        typeof row.audio === 'string' &&
        (row.pageid === undefined || Number.isSafeInteger(row.pageid)) &&
        (row.title === undefined || typeof row.title === 'string') &&
        (row.author === undefined || typeof row.author === 'string'),
    )
  )
    throw Error('Invalid audio inventory.');
}
export function checkReview(value: unknown): asserts value is ImportReview {
  if (!isRecord(value) || value.version !== 1 || !exclusions(value.excluded))
    throw Error('Invalid import-review.json schema.');
}
export function checkCandidates(rows: unknown): asserts rows is ImportCandidate[] {
  if (
    !Array.isArray(rows) ||
    !rows.every(
      (item) =>
        isRecord(item) &&
        typeof item.title === 'string' &&
        Number.isSafeInteger(item.pageid) &&
        hasWordKey(item) &&
        typeof item.gloss === 'string' &&
        (item.author === undefined || typeof item.author === 'string') &&
        Array.isArray(item.syllables) &&
        item.syllables.every(
          (s: unknown) => isRecord(s) && hasWordKey(s) && Number.isInteger(s.tone),
        ),
    )
  )
    throw Error('Invalid candidate list.');
}
export function checkQueue(value: unknown): asserts value is Queue {
  if (
    !isRecord(value) ||
    (value.excluded !== undefined && !exclusions(value.excluded)) ||
    (value.selectionHistory !== undefined && !Array.isArray(value.selectionHistory))
  )
    throw Error('Invalid import queue.');
  checkCandidates(value.candidates);
}
export const audioHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

export async function readImportState(paths: Paths) {
  const content = await readJSON(paths.content);
  const review = await readJSON(paths.review, { version: 1, excluded: [] });
  checkContent(content);
  checkReview(review);
  const hashes = new Set();
  for (const row of content) {
    try {
      hashes.add(audioHash(await readFile(path.join(paths.root, row.audio))));
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
    }
  }
  const existing = new Set(
    (await readdir(path.join(paths.root, 'audio'))).map((name) => 'audio/' + name),
  );
  return { content, review, hashes, existing };
}

export const isImported = (
  item: SourceTitle,
  { content, existing }: Pick<State, 'content' | 'existing'>,
) =>
  content.some(
    (row) =>
      (row.id === 'commons-' + item.pageid || row.title === item.title) && existing.has(row.audio),
  );

export async function exportDownloadList(paths: Paths, queue: SourceTitle[], state: State) {
  const csv = (value: unknown) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  await atomicText(
    paths.csv,
    [
      'recording_id,title,expected_filename,source,status',
      ...queue.map((item) =>
        [
          'commons-' + item.pageid,
          item.title,
          item.title.replace(/^File:/, ''),
          'https://commons.wikimedia.org/?curid=' + item.pageid,
          isImported(item, state)
            ? 'imported'
            : state.review.excluded.some((row) => row.title === item.title)
              ? 'review'
              : 'pending',
        ]
          .map(csv)
          .join(','),
      ),
    ].join('\n') + '\n',
  );
}

export async function recordExclusion(
  paths: Paths,
  review: ImportReview,
  title: string,
  reason: string,
) {
  review.excluded = [...review.excluded.filter((row) => row.title !== title), { title, reason }];
  await atomicJSON(paths.review, review);
}
