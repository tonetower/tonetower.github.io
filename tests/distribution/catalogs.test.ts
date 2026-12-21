import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { soundPageMarkup } from '../../src/ui/info-pages.ts';
import { mandarin, vietnamese } from '../../src/languages/profiles.ts';
import { catalogRows, referenceRows, validateCatalog } from '../../src/content/catalog.ts';
import type { LanguageProfile } from '../../src/types.ts';

async function publishedCatalog(profile: LanguageProfile) {
  const data: unknown = JSON.parse(await readFile(`dist/catalogs/${profile.id}.json`, 'utf8'));
  return validateCatalog(data, profile, { publication: true });
}

test('guide example IDs retain the intended words and render through the language router', async () => {
  const catalog = await publishedCatalog(mandarin);
  const rows = catalogRows(catalog, mandarin);
  const references = referenceRows(catalog, rows);
  const ma = references.filter((reference) => Number(reference.tone) < 5);
  assert.deepEqual(
    ma.map((reference) => reference.transcription),
    ['ma1', 'ma2', 'ma3', 'ma4'],
  );
  assert.equal(new Set(ma.map((reference) => reference.speakerId)).size, 1);
  assert.ok(ma.every((reference) => reference.anchor && reference.author === 'Wolfdog'));
  const html = soundPageMarkup(references, mandarin.toneDefinitions, rows, mandarin);
  assert.match(html, /data-guide-word="commons-124599289"/);
  assert.match(html, /data-guide-word="commons-124578100"/);
  const buttons = [
    ...html.matchAll(
      /<button\b[^>]*data-guide-word="([^"]+)"[^>]*aria-label="Hear ([^,]+),[^>]*>/g,
    ),
  ];
  assert.ok(buttons.length >= 18, 'Expected the sourced inline listening examples');
  for (const match of buttons) {
    const recording = rows.find((row) => row.id === match[1]);
    assert.ok(recording, match[1]);
    assert.equal(match[2], mandarin.format(recording.transcription ?? ''));
  }
  assert.match(html, /<mark>ma<\/mark>/);
  assert.match(html, /<mark lang="cmn">妈<\/mark>/);
});

test('Mandarin words accept their written Pinyin without spaces', async () => {
  const rows = catalogRows(await publishedCatalog(mandarin), mandarin);
  for (const row of rows) {
    const expected = row.syllables.map((syllable) => syllable.transcription);
    for (const [spell, tones] of [
      [mandarin.withoutTones, false],
      [mandarin.format, true],
    ] as const) {
      const syllables = expected.map(spell);
      const apostrophes = syllables
        .map((syllable, i) => (i && /^[aeoāáǎàēéěèōóǒò]/.test(syllable) ? "'" : '') + syllable)
        .join('');
      for (const written of new Set([apostrophes, syllables.join('')]))
        assert.equal(mandarin.evaluate(written, expected, tones), true, row.text + ' ' + written);
    }
  }
});

test('the published Vietnamese collection is ready for a full climb', async () => {
  const catalog = await publishedCatalog(vietnamese);
  assert.equal(catalog.availability?.ready, true, catalog.availability?.missing?.join(', '));
  const rows = catalogRows(catalog, vietnamese);
  assert.equal(rows.length, catalog.recordings.length);
  // Every recording is a whole word, including the six tone examples in the guide.
  assert.ok(rows.every((row) => row.syllables.length > 1 && !row.anchor));
  assert.deepEqual(
    rows.filter((row) => !row.gloss).map((row) => row.text),
    [],
    'Every word has a meaning.',
  );
  const anchors = referenceRows(catalog, rows);
  assert.deepEqual(
    anchors.map((row) => row.tone),
    vietnamese.tones,
  );
  assert.ok(anchors.every((row) => row.syllables.every((s) => s.tone === row.tone)));
  // An Easy Skyrail run needs well over 100 common two-syllable words.
  const easy = rows.filter((row) => row.practiceTier === 'easy' && row.syllables.length === 2);
  assert.ok(easy.length > 500);
  // The home page example plays one of them.
  assert.ok(rows.some((row) => row.transcription === vietnamese.example.transcription));
});
