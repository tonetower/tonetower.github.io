import { sha256 } from '../lib/checksum.ts';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { readJSON } from '../lib/json.ts';
import { writeCurationJSON } from './curation-json.ts';
import { withCurationLock } from './curation-lock.ts';
import { cantoneseReviewCatalog } from '../catalog/catalog.ts';
import { mandarinReviewItems } from './mandarin.ts';
import { emptyMandarin } from './mandarin.ts';
import { loadToneExamples } from './tone-examples.ts';
import { catalogReviewItems } from './listening-items.ts';
import {
  loadListeningReviews,
  reviewPath,
  reviewState,
  validateReviewForItem,
} from './listening-state.ts';

const decisionRevision = (decision: unknown) => sha256(JSON.stringify(decision ?? null));

// Callers own the language's curation lock so snapshots and imports cannot race.
export async function listeningItemsUnlocked(root: string, language: string) {
  type Item = import('./review-types.ts').ReviewItem;
  let items: Omit<Item, 'previousRevision' | 'reviewStatus' | 'audioAvailable'>[];
  if (language === 'yue') {
    items = await catalogReviewItems(
      root,
      await cantoneseReviewCatalog(root, { validateFiles: false }),
    );
  } else if (language === 'cmn') {
    items = await mandarinReviewItems(root);
    const examples = await loadToneExamples(root);
    if (examples)
      items.push(...(await catalogReviewItems(root, { ...emptyMandarin(), ...examples })));
  } else throw Error('Unknown review language: ' + language);
  const saved = await loadListeningReviews(root, language);
  const annotate = async (item: (typeof items)[number]): Promise<Item> => {
    const decision = saved.recordings[item.recordingId] ?? null;
    const reviewStatus = reviewState(item, decision, language);
    const previousRevision = decisionRevision(decision);
    let audioAvailable = false;
    if ('audioAvailable' in item && typeof item.audioAvailable === 'boolean')
      audioAvailable = item.audioAvailable;
    else
      try {
        audioAvailable =
          sha256(await readFile(path.join(root, item.audio))) === item.recordingSha256;
      } catch (error) {
        if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
      }
    return { ...item, decision, reviewStatus, previousRevision, audioAvailable };
  };
  const result: Item[] = [];
  for (let start = 0; start < items.length; start += 32)
    result.push(...(await Promise.all(items.slice(start, start + 32).map(annotate))));
  return result;
}

export function listeningItems(root: string, language: string) {
  return withCurationLock(root, language, () => listeningItemsUnlocked(root, language));
}

export async function importListeningReviews(root: string, language: string, file: string) {
  return withCurationLock(root, language, async () => {
    const incoming = await readJSON(file);
    const object = (v: unknown): v is Record<string, unknown> =>
      v !== null && typeof v === 'object' && !Array.isArray(v);
    if (
      !object(incoming) ||
      incoming.version !== 1 ||
      incoming.language !== language ||
      !object(incoming.recordings) ||
      !object(incoming.previous) ||
      Object.keys(incoming).some(
        (k) => !['version', 'language', 'recordings', 'previous'].includes(k),
      ) ||
      Object.keys(incoming.previous).some(
        (id) => !object(incoming.recordings) || !Object.hasOwn(incoming.recordings, id),
      )
    )
      throw Error('Expected an exported version 1 listening review batch for ' + language);
    const items = new Map(
      (await listeningItemsUnlocked(root, language)).map((r) => [r.recordingId, r]),
    );
    const saved = await loadListeningReviews(root, language);
    for (const [id, decision] of Object.entries(incoming.recordings)) {
      const item = items.get(id);
      if (!item) throw Error('Unknown recording in review: ' + id);
      if (!item.audioAvailable) throw Error('Missing or changed audio: ' + id);
      validateReviewForItem(decision, item, language);
      if (
        incoming.previous[id] !== item.previousRevision &&
        decisionRevision(decision) !== item.previousRevision
      )
        throw Error(
          'Conflicting review changed since export: ' + id + '. Refresh the review page.',
        );
    }
    const result = { ...saved, recordings: { ...saved.recordings, ...incoming.recordings } };
    await writeCurationJSON(reviewPath(root, language), result);
    return {
      language,
      imported: Object.keys(incoming.recordings).length,
      file: reviewPath(root, language),
    };
  });
}
