import type { Collection, Candidate, CommonsPage, Selection } from './collection-commons.ts';
import { checkDiscovery, type Discovery } from './store.ts';
import { isRecord } from '../lib/json.ts';
import { validateInventory, type ArchivedRecording } from './inventory.ts';
import { readFile, mkdir, writeFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readJSON, atomicJSON, replaceFile } from '../lib/json.ts';
import { audioPaths } from './paths.ts';
import { commonsClient, sleep } from './commons.ts';
import { withAudioLock } from './lock.ts';
import { convertToMP3, validateMP3 } from './convert.ts';
import {
  RecordingReview,
  balancedCandidates,
  inspectRecording,
  configHash,
  commonsQuery,
} from './collection-commons.ts';

type Paths = ReturnType<typeof collectionPaths>;
type Log = (message: string) => void;
type Request = (url: string | URL, json?: boolean) => Promise<unknown>;
type Source =
  | ReturnType<typeof inspectRecording>
  | (ArchivedRecording & {
      source: { fileUrl: string };
      original: { mime: string };
    });
interface Options {
  root?: string;
  collection?: string;
  limit?: number;
  refresh?: boolean;
  speaker?: string;
  retryReview?: boolean;
  signal?: AbortSignal;
  log?: Log;
  request?: Request;
  convert?: (bytes: Buffer) => Buffer;
  validate?: (
    file: string,
    options: { minDuration: number; maxDuration: number },
  ) => Promise<number>;
  preflight?: boolean;
}
function checkPages(value: unknown): asserts value is Record<string, CommonsPage> {
  if (
    !isRecord(value) ||
    !Object.values(value).every(
      (page) =>
        isRecord(page) &&
        Number.isSafeInteger(page.pageid) &&
        (typeof page.title === 'string' || page.missing !== undefined),
    )
  )
    throw Error('Invalid Commons recording response');
}
function checkContinuation(
  value: unknown,
): asserts value is Record<string, string> | undefined | null {
  if (
    value != null &&
    (!isRecord(value) || !Object.values(value).every((token) => typeof token === 'string'))
  )
    throw Error('Invalid Commons continuation');
}
const hash = (bytes: Uint8Array, algorithm = 'sha256') =>
  createHash(algorithm).update(bytes).digest('hex');
const fileExists = async (file: string) =>
  readFile(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
const emptyInventory = (config: Collection) => ({
  version: 1,
  collectionId: config.id,
  language: config.language,
  recordings: [],
});

export function collectionPaths(root: string, id: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Invalid collection ID');
  const data = path.join(root, 'data/audio/collections', id);
  const cache = path.join(root, '.audio-import-cache', id);
  return {
    root,
    data,
    cache,
    config: path.join(data, 'sources.json'),
    inventory: path.join(data, 'recordings.json'),
    review: path.join(data, 'review.json'),
    discovery: path.join(cache, 'discovery.json'),
    metadata: path.join(cache, 'metadata.json'),
    originals: path.join(cache, 'originals'),
  };
}

export async function loadCollection(root: string, id: string) {
  const paths = collectionPaths(root, id);
  const config = await readJSON(paths.config);
  checkConfig(config, id);
  const inventory = validateInventory(
    await readJSON(paths.inventory, () => emptyInventory(config)),
    id,
    config.language,
  );
  const review = await readJSON(paths.review, { version: 1, recordings: {} });
  if (!isRecord(review) || review.version !== 1 || !isRecord(review.recordings))
    throw Error('Invalid collection review file');
  return { paths, config, inventory, review: { ...review, recordings: review.recordings } };
}
function checkConfig(config: unknown, id: string): asserts config is Collection {
  if (!isRecord(config) || typeof config.language !== 'string' || !isRecord(config.selection))
    throw Error('Invalid collection source configuration');
  const policy = config.selection;
  if (
    config.version !== 1 ||
    config.id !== id ||
    !/^[a-z]{3}$/.test(config.language || '') ||
    !Array.isArray(config.sources) ||
    config.sources.length !== 1 ||
    config.sources[0].adapter !== 'lingualibre-commons' ||
    !Array.isArray(config.sources[0].categories) ||
    !config.sources[0].categories.length ||
    config.sources[0].categories.some(
      (category: string) => typeof category !== 'string' || !category.startsWith('Category:'),
    ) ||
    typeof policy.maxWrittenCharacters !== 'number' ||
    typeof policy.minDurationSeconds !== 'number' ||
    typeof policy.maxDurationSeconds !== 'number' ||
    typeof policy.maxOriginalBytes !== 'number' ||
    !Number.isInteger(policy.maxWrittenCharacters) ||
    policy.maxWrittenCharacters < 1 ||
    policy.maxWrittenCharacters > 10 ||
    (policy.terminalPunctuationSpeakers !== undefined &&
      (!Array.isArray(policy.terminalPunctuationSpeakers) ||
        policy.terminalPunctuationSpeakers.some(
          (name: string) => typeof name !== 'string' || !name.trim(),
        ))) ||
    !(policy.minDurationSeconds >= 0 && policy.maxDurationSeconds > policy.minDurationSeconds) ||
    !Number.isSafeInteger(policy.maxOriginalBytes) ||
    policy.maxOriginalBytes < 1 ||
    !Array.isArray(policy.licenses) ||
    !policy.licenses.length ||
    policy.licenses.some(
      (license: string) => !['CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0'].includes(license),
    )
  )
    throw Error('Invalid collection source configuration');
}

async function validLocalAudio(root: string, row: ArchivedRecording) {
  const bytes = await fileExists(path.join(root, row.audio.file));
  return !!bytes && bytes.length === row.audio.bytes && hash(bytes) === row.audio.sha256;
}

async function discover(
  paths: Paths,
  config: Collection,
  request: Request,
  refresh: boolean,
  signal: AbortSignal | undefined,
  log: Log,
) {
  const signature = configHash(config);
  const cached = refresh ? null : await readJSON(paths.discovery, null);
  if (cached !== null) checkDiscovery(cached);
  let state: Discovery =
    cached?.scope === signature
      ? cached
      : { version: 1, scope: signature, category: 0, continuation: null, items: [] };
  const seen = new Map(state.items.map((item) => [item.pageid, item]));
  const categories = config.sources[0].categories;
  for (let index = state.category; index < categories.length; index++) {
    let next: Discovery['continuation'] = index === state.category ? state.continuation : null;
    do {
      signal?.throwIfAborted();
      const result = await request(
        commonsQuery({
          list: 'categorymembers',
          cmtitle: categories[index],
          cmtype: 'file',
          cmlimit: '500',
          ...(next || {}),
        }),
      );
      if (
        !isRecord(result) ||
        !isRecord(result.query) ||
        !Array.isArray(result.query.categorymembers)
      )
        throw Error('Invalid Commons category response');
      for (const item of result.query.categorymembers) seen.set(item.pageid, item);
      checkContinuation(result.continue);
      next = result.continue || null;
      state = {
        version: 1,
        scope: signature,
        category: next ? index : index + 1,
        continuation: next,
        items: [...seen.values()],
      };
      await atomicJSON(paths.discovery, state);
      log('Discovered ' + seen.size + ' files in ' + config.name);
    } while (next);
  }
  return state;
}

async function metadataFor(
  candidates: Candidate[],
  metadata: Record<string, CommonsPage>,
  paths: Paths,
  request: Request,
  signal?: AbortSignal,
) {
  const pages: Record<string, CommonsPage> = {};
  let next;
  do {
    signal?.throwIfAborted();
    const result = await request(
      commonsQuery({
        prop: 'imageinfo|templates',
        pageids: candidates.map((item) => item.pageid).join('|'),
        iiprop: 'url|extmetadata|sha1|size|timestamp|mime|mediatype|user',
        tllimit: '500',
        ...(next || {}),
      }),
    );
    if (!isRecord(result) || !isRecord(result.query) || !result.query.pages)
      throw Error('Invalid Commons recording response');
    checkPages(result.query.pages);
    for (const page of Object.values(result.query.pages)) {
      const previous = pages[page.pageid];
      pages[page.pageid] = {
        ...previous,
        ...page,
        templates: [...(previous?.templates || []), ...(page.templates || [])],
      };
    }
    checkContinuation(result.continue);
    next = result.continue;
  } while (next);
  for (const item of candidates)
    metadata[item.pageid] = pages[item.pageid] || {
      pageid: item.pageid,
      title: item.title,
      missing: true,
    };
  await atomicJSON(paths.metadata, metadata);
}

export function transientCollectionError(error: unknown): error is Error {
  if (!(error instanceof Error)) return false;
  return (
    (error instanceof TypeError && /fetch failed/i.test(error.message)) ||
    ['TimeoutError'].includes(error.name) ||
    /HTTP (?:429|5\d\d)\b|timed out|ECONNRESET|ETIMEDOUT/i.test(error.message)
  );
}

function requester(paths: Paths, signal: AbortSignal | undefined, log: Log, options = {}) {
  const client = commonsClient(audioPaths(paths.root).state, signal, { log, ...options });
  return async (url: string | URL, json = true) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await client(url);
        if (!json) return response;
        const result = await response.json();
        if (result.error) throw Error('Commons API error: ' + JSON.stringify(result.error));
        return result;
      } catch (error) {
        if (signal?.aborted || !transientCollectionError(error) || attempt >= 4) throw error;
        const delay = Math.min(600000, 30000 * 2 ** attempt);
        log(
          'Temporary request failure: ' +
            error.message +
            '; retrying in ' +
            delay / 1000 +
            ' seconds.',
        );
        await sleep(delay, signal);
      }
    }
  };
}

async function downloadBytes(
  request: Request,
  row: Source,
  policy: Selection,
  signal?: AbortSignal,
) {
  let response;
  try {
    response = await request(row.source.fileUrl, false);
  } catch (error) {
    if (error instanceof Error && /HTTP (?:404|410)\b/.test(error.message))
      throw new RecordingReview('missing-source', 'Original source file is no longer available');
    throw error;
  }
  if (!(response instanceof Response) || !response.body)
    throw Error('Invalid Commons audio response');
  if (response.headers.get('content-type')?.includes('text/html'))
    throw new RecordingReview('media', 'Source returned HTML instead of audio');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    signal?.throwIfAborted();
    size += chunk.length;
    if (size > policy.maxOriginalBytes)
      throw new RecordingReview('size', 'Downloaded original exceeds the collection size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function checkRepairSource(row: ArchivedRecording): asserts row is ArchivedRecording & Source {
  if (
    typeof row.source.fileUrl !== 'string' ||
    !row.source.fileUrl ||
    typeof row.original.mime !== 'string' ||
    !row.original.mime
  )
    throw Error('Incomplete archived source ' + row.id);
}
async function saveRecording({
  root,
  paths,
  config,
  row,
  request,
  signal,
  convert,
  validate,
}: {
  root: string;
  paths: Paths;
  config: Collection;
  row: Source;
  request: Request;
  signal?: AbortSignal;
  convert: NonNullable<Options['convert']>;
  validate: NonNullable<Options['validate']>;
}): Promise<ArchivedRecording> {
  const extension = /^audio\/(?:x-)?wav$/.test(row.original.mime)
    ? '.wav'
    : path.posix.extname(new URL(row.source.fileUrl).pathname).toLowerCase();
  if (!/^\.(?:wav|ogg|oga|flac|mp3|opus)$/.test(extension))
    throw new RecordingReview('media', 'Unsupported source audio extension');
  const originalFile = path.join(paths.originals, row.id + '-' + row.original.sha1 + extension);
  let bytes = await fileExists(originalFile);
  if (!bytes || bytes.length !== row.original.bytes || hash(bytes, 'sha1') !== row.original.sha1) {
    bytes = await downloadBytes(request, row, config.selection, signal);
    if (bytes.length !== row.original.bytes || hash(bytes, 'sha1') !== row.original.sha1)
      throw new RecordingReview(
        'source-checksum',
        'Original does not match its pinned Commons version; refresh source metadata or review a changed source',
      );
    await mkdir(paths.originals, { recursive: true });
    const temporary = originalFile + '.tmp-' + process.pid;
    try {
      await writeFile(temporary, bytes);
      await replaceFile(temporary, originalFile);
    } finally {
      await unlink(temporary).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
  }
  signal?.throwIfAborted();
  let mp3;
  try {
    mp3 = extension === '.mp3' ? bytes : convert(bytes);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      ('code' in error && typeof error.code === 'string') ||
      signal?.aborted
    )
      throw error;
    throw new RecordingReview('decode', 'Could not convert the original: ' + error.message);
  }
  const relative = 'audio/' + config.id + '/' + row.id + '.mp3';
  const destination = path.join(root, relative);
  await mkdir(path.dirname(destination), { recursive: true });
  const temporary = destination + '.tmp-' + process.pid;
  try {
    await writeFile(temporary, mp3);
    let duration;
    try {
      duration = await validate(temporary, {
        minDuration: config.selection.minDurationSeconds,
        maxDuration: config.selection.maxDurationSeconds,
      });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        ('code' in error && typeof error.code === 'string') ||
        signal?.aborted
      )
        throw error;
      throw new RecordingReview('decode', error.message);
    }
    signal?.throwIfAborted();
    await replaceFile(temporary, destination);
    return {
      ...row,
      original: { ...row.original, sha256: hash(bytes) },
      audio: {
        file: relative,
        sha256: hash(mp3),
        bytes: mp3.length,
        duration,
        processing:
          extension === '.mp3'
            ? 'Original MP3 preserved without re-encoding.'
            : 'Converted from the Commons original to MP3 with FFmpeg; no intentional pronunciation edits.',
      },
    };
  } finally {
    await unlink(temporary).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
}

export async function downloadCollection({
  root = process.cwd(),
  collection = 'cmn',
  limit = Infinity,
  refresh = false,
  speaker,
  retryReview = false,
  signal,
  log = console.log,
  request: providedRequest,
  convert = convertToMP3,
  validate = validateMP3,
  preflight = true,
}: Options = {}) {
  if (limit !== Infinity && (!Number.isSafeInteger(limit) || limit < 1))
    throw Error('Limit must be a positive integer');
  if (speaker !== undefined && (typeof speaker !== 'string' || !speaker.trim()))
    throw Error('Specify a credited speaker name');
  return withAudioLock(async () => {
    const { paths, config, inventory, review } = await loadCollection(root, collection);
    if (preflight)
      for (const executable of ['ffmpeg', 'ffprobe']) {
        const result = spawnSync(executable, ['-version'], { stdio: 'ignore', windowsHide: true });
        if (result.error || result.status !== 0)
          throw Error(executable + ' is required on PATH. Install FFmpeg first.');
      }
    const request = providedRequest || requester(paths, signal, log);
    const discovery = await discover(paths, config, request, refresh, signal, log);
    const candidates = balancedCandidates(discovery.items, config).filter(
      (item) => !speaker || item.speakerLabel === speaker,
    );
    const metadata = refresh ? {} : await readJSON(paths.metadata, {});
    checkPages(metadata);
    if (retryReview)
      for (const id of Object.keys(review.recordings)) delete metadata[id.replace(/^commons-/, '')];
    const saved = new Map(inventory.recordings.map((row) => [row.id, row]));
    const pending = [];
    let skipped = 0,
      downloaded = 0,
      needsReview = 0;
    for (const item of candidates) {
      const id = 'commons-' + item.pageid;
      if (saved.has(id) && (await validLocalAudio(root, saved.get(id)!))) {
        skipped++;
        continue;
      }
      if (!retryReview && review.recordings[id]) {
        needsReview++;
        continue;
      }
      pending.push(item);
    }
    log(
      config.name +
        ': ' +
        candidates.length +
        ' short-clip candidates; ' +
        skipped +
        ' saved and valid; ' +
        needsReview +
        ' need review; ' +
        pending.length +
        ' pending.',
    );
    for (let index = 0; index < pending.length && downloaded < limit; index++) {
      signal?.throwIfAborted();
      const item = pending[index],
        id = 'commons-' + item.pageid;
      try {
        const previous = saved.get(id);
        let row: Source | undefined;
        if (previous) {
          checkRepairSource(previous);
          row = previous;
        }
        if (!row) {
          if (!metadata[item.pageid])
            await metadataFor(
              pending
                .slice(index, index + 40)
                .filter(
                  (candidate) =>
                    !saved.has('commons-' + candidate.pageid) && !metadata[candidate.pageid],
                ),
              metadata,
              paths,
              request,
              signal,
            );
          row = inspectRecording(metadata[item.pageid], item, config);
        }
        if (speaker && row.speaker?.name !== speaker)
          throw new RecordingReview(
            'attribution',
            'Recording does not credit the selected speaker',
          );
        // Repairs use the saved source version, not a newly changed pronunciation.
        log('Downloading ' + item.title);
        const result = await saveRecording({
          root,
          paths,
          config,
          row,
          request,
          signal,
          convert,
          validate,
        });
        const duplicate = inventory.recordings.find(
          (other) => other.id !== id && other.original.sha256 === result.original.sha256,
        );
        if (duplicate) result.duplicateOf = duplicate.id;
        const position = inventory.recordings.findIndex((entry) => entry.id === id);
        if (position < 0) inventory.recordings.push(result);
        else inventory.recordings[position] = result;
        await atomicJSON(paths.inventory, inventory);
        saved.set(id, result);
        if (review.recordings[id]) {
          delete review.recordings[id];
          await atomicJSON(paths.review, review);
        }
        downloaded++;
        log(
          'Saved ' +
            id +
            ' (' +
            downloaded +
            ' this run); ' +
            (result.speaker?.name || 'speaker unknown') +
            '; ' +
            result.attribution.license,
        );
      } catch (error) {
        if (signal?.aborted || !(error instanceof RecordingReview)) throw error;
        review.recordings[id] = { title: item.title, code: error.code, reason: error.message };
        await atomicJSON(paths.review, review);
        needsReview++;
        log('REVIEW ' + id + ': ' + error.message);
      }
    }
    log(
      'Finished: ' +
        downloaded +
        ' saved this run; ' +
        skipped +
        ' already valid; ' +
        needsReview +
        ' need review. Run the same command to continue.',
    );
    return { downloaded, skipped, needsReview, selected: candidates.length };
  }, root);
}

export async function collectionStatus({ root = process.cwd(), collection = 'cmn' } = {}) {
  const { paths, config, inventory, review } = await loadCollection(root, collection);
  const discovery = await readJSON(paths.discovery, null);
  if (discovery !== null) checkDiscovery(discovery);
  const currentScope = discovery !== null && discovery.scope === configHash(config);
  const candidates = currentScope ? balancedCandidates(discovery.items, config) : [];
  const valid = new Set(),
    invalid = [],
    texts = new Map(),
    speakers = new Set();
  for (const row of inventory.recordings) {
    if (!(await validLocalAudio(root, row))) {
      invalid.push(row.id);
      continue;
    }
    valid.add(row.id);
    if (row.duplicateOf || !row.speaker?.id) continue;
    speakers.add(row.speaker.id);
    if (!texts.has(row.sourceText)) texts.set(row.sourceText, new Set());
    texts.get(row.sourceText).add(row.speaker.id);
  }
  const selectedIds = candidates.map((item) => 'commons-' + item.pageid);
  const downloaded = selectedIds.filter((id) => valid.has(id)).length;
  const needsReview = selectedIds.filter((id) => !valid.has(id) && review.recordings[id]).length;
  return {
    collection,
    name: config.name,
    discoveryComplete: !!currentScope && discovery.category === config.sources[0].categories.length,
    discovered: currentScope ? discovery.items.length : 0,
    selected: candidates.length,
    downloaded,
    needsReview,
    pending: candidates.length - downloaded - needsReview,
    archived: inventory.recordings.length,
    valid: valid.size,
    invalid,
    linkedSpeakers: speakers.size,
    multiSpeakerTexts: [...texts.values()].filter((set) => set.size > 1).length,
    originalsBytes: inventory.recordings.reduce((sum, row) => sum + row.original.bytes, 0),
    audioBytes: inventory.recordings.reduce((sum, row) => sum + row.audio.bytes, 0),
    inventory: paths.inventory,
    audioDirectory: path.join(root, 'audio', collection),
  };
}
