import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { isRecord, readJSON } from '../lib/json.ts';
import { cantoneseReviewCatalog } from '../catalog/catalog.ts';
import { withCurationLock } from './curation-lock.ts';

// wordshk-tools dict.json marks non-Jyutping fragments with N. Never join
// the remaining syllables into a shorter, apparently valid reading.
function syllable(part: unknown) {
  if (!isRecord(part)) throw Error('Invalid Words.hk syllable');
  if (typeof part?.N === 'string') return null;
  const s = part?.S;
  if (
    !isRecord(s) ||
    ![s.i, s.n, s.c].every((v) => v === null || (typeof v === 'string' && /^[a-z]+$/i.test(v))) ||
    typeof s.t !== 'string' ||
    !/^T[1-6]$/.test(s.t) ||
    !(s.i || s.n || s.c)
  )
    throw Error('Invalid Words.hk syllable');
  return [s.i, s.n, s.c, s.t[1]].join('').toLowerCase();
}

export function compareCantonese(
  catalog: import('../../src/types.ts').Catalog,
  snapshot: unknown,
  publishedOnly = false,
) {
  if (
    !snapshot ||
    typeof snapshot !== 'object' ||
    Array.isArray(snapshot) ||
    !Object.keys(snapshot).length
  )
    throw Error('Expected wordshk-tools dict.json');
  const index = new Map();
  for (const entry of Object.values(snapshot)) {
    if (!isRecord(entry) || typeof entry.published !== 'boolean' || !Array.isArray(entry.variants))
      throw Error('Invalid Words.hk entry');
    if (publishedOnly && !entry.published) continue;
    for (const variant of entry.variants) {
      if (typeof variant?.w !== 'string' || !variant.w.trim() || !Array.isArray(variant.p))
        throw Error('Invalid Words.hk variant');
      for (const parts of variant.p) {
        if (!Array.isArray(parts)) throw Error('Invalid Words.hk reading');
        const reading = parts.map(syllable);
        if (!reading.length || reading.includes(null)) continue;
        if (!index.has(variant.w)) index.set(variant.w, new Set());
        index.get(variant.w).add(reading.join(' '));
      }
    }
  }
  const forms = new Map(catalog.entries.map((e) => [e.id, e.forms.traditional]));
  const counts = { match: 0, variant: 0, conflict: 0, missing: 0 },
    differences = [];
  for (const p of catalog.pronunciations) {
    const word = forms.get(p.entryId),
      dictionary = p.syllables.map((s) => s.transcription).join(' ');
    const readings = index.get(word);
    const status = !readings
      ? 'missing'
      : !readings.has(dictionary)
        ? 'conflict'
        : readings.size > 1
          ? 'variant'
          : 'match';
    counts[status]++;
    if (status !== 'match')
      differences.push({ id: p.id, word, dictionary, status, readings: [...(readings ?? [])] });
  }
  return { publishedOnly, counts, differences };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({
    options: { file: { type: 'string' }, 'published-only': { type: 'boolean' } },
  });
  if (!values.file) throw Error('Provide --file path/to/dict.json');
  const snapshot = await readJSON(values.file);
  const root = process.cwd();
  const catalog = await withCurationLock(root, 'yue', () =>
    cantoneseReviewCatalog(root, { validateFiles: false }),
  );
  console.log(
    JSON.stringify(compareCantonese(catalog, snapshot, values['published-only']), null, 2),
  );
}
