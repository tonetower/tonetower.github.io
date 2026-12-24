import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogRows, validateCatalog } from '../../src/content/catalog.ts';
import { cantonese } from '../../src/languages/profiles.ts';
import { cantoneseReviewCatalog } from '../../tools/catalog/catalog.ts';
import { applyCatalogReviews } from '../../tools/content/listening-items.ts';
import { compareCantonese } from '../../tools/content/compare-cantonese.ts';
import { validateDecision } from '../../tools/content/listening-state.ts';

test('reported recordings retain one spoken reading per voice and private notes stay private', async () => {
  const root = process.cwd();
  const catalog = await applyCatalogReviews(
    root,
    await cantoneseReviewCatalog(root, { validateFiles: false }),
  );
  const rows = new Map(catalogRows(catalog, cantonese).map((r) => [r.id, r]));
  const get = (id: number) => rows.get('commons-' + id);
  for (const id of [149276851, 92259324, 92040584, 90812337, 90442624, 92259289, 92259214])
    assert.ok(!get(id));
  for (const [id, expected] of [
    [147747408, 'maan5 tau2'],
    [90750878, 'zaau2 gan2'],
    [90413644, 'ze4 ze1'],
    [90442989, 'ngon3 ziu3'],
    [92041318, 'laap6 fong1'],
    [90558788, 'gin3 man4'],
    [91987345, 'kwong3 zoeng1'],
    [149277012, 'kwok3 zoeng1'],
    [90889633, 'ngau2 daa2'],
    [58225730, 'zi6 si1'],
    [90699779, 'nat1'],
  ] as const) {
    const row = get(id);
    assert.ok(row);
    assert.equal(row.syllables.map((s) => s.transcription).join(' '), expected);
    assert.deepEqual(
      row.syllables.map((s) => s.tone),
      expected.split(' ').map((s) => Number(s.at(-1))),
    );
  }
  assert.equal(get(147747408)?.transcription, 'maan5 tau4');
  assert.equal(get(90442989)?.transcription, 'on3 ziu3');
  assert.deepEqual(get(90442989)?.alternateJyutping, [['on3', 'ziu3']]);
  assert.equal(get(90889633)?.transcription, 'au2 daa2');
  assert.deepEqual(get(90889633)?.alternateJyutping, [['au2', 'daa2']]);
  assert.deepEqual(get(90699779)?.alternateJyutping, [['lat1']]);
  assert.equal(get(58225730)?.text, '自私');
  assert.equal(get(58225730)?.transcription, 'zi6 si1');
  assert.equal(get(91987345)?.toneEvidence?.status, 'corrected');
  assert.equal(get(149277012)?.toneEvidence?.status, 'reviewed');
  assert.equal(rows.has('man2'), false);
  assert.equal(rows.get('man5')?.text, '敏');
  assert.equal(rows.get('man5')?.tone, 5);
  assert.ok(!catalog.entries.some((entry) => entry.forms.default === '◌'));
  assert.doesNotMatch(JSON.stringify(catalog), /Project listener|Listener:|contentSha256/);
  const voice = catalog.recordings.find((r) => r.id === 'commons-90442989');
  assert.ok(voice);
  voice.alternateJyutping = [['on2', 'ziu3']];
  assert.throws(() => validateCatalog(catalog, cantonese), /Jyutping/);
});

test('reviews reject malformed, duplicated or differently toned alternatives', () => {
  const review = {
    status: 'approved',
    reason: 'test',
    reviewer: 'test',
    reviewedAt: '2026-12-16',
    recordingSha256: 'a'.repeat(64),
    contentSha256: 'b'.repeat(64),
    pronunciationId: 'one',
    realizedTones: [3],
    recordedJyutping: ['ngon3'],
    alternateJyutping: [['on3']],
  };
  validateDecision(review, 'yue');
  for (const alternateJyutping of [
    ['on3'],
    [['on3', 'ziu3']],
    [['on4']],
    [['ngon3']],
    [['on3'], ['on3']],
    [[3]],
    [],
  ])
    assert.throws(() => validateDecision({ ...review, alternateJyutping }, 'yue'), /Jyutping/);
  assert.throws(() => validateDecision(review, 'cmn'), /Jyutping/);
  assert.throws(
    () => validateDecision({ ...review, recordedJyutping: ['on2'] }, 'yue'),
    /Jyutping/,
  );
});

test('WHK comparison separates published evidence and skips unparsed readings', () => {
  const catalog: import('../../src/types.ts').Catalog = {
    version: 2,
    language: 'yue',
    transcriptionSystem: 'jyutping',
    references: [],
    recordings: [],
    entries: [{ id: 'one', gloss: 'press', forms: { traditional: '按' } }],
    pronunciations: [{ entryId: 'one', id: 'one', syllables: [{ transcription: 'on3', tone: 3 }] }],
  };
  const entry = (i: unknown, published: boolean) => ({
    published,
    variants: [{ w: '按', p: [[{ S: { i, n: 'O', c: 'N', t: 'T3' } }], [{ N: '!' }]] }],
  });
  const snapshot = { a: entry(null, false), b: entry('Ng', true) };
  assert.equal(compareCantonese(catalog, snapshot).counts.variant, 1);
  assert.equal(compareCantonese(catalog, snapshot, true).counts.conflict, 1);
  assert.throws(() => compareCantonese(catalog, { a: entry(1, true) }), /syllable/);
});
