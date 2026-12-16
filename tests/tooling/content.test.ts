import { isRecord } from '../../tools/lib/json.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

test('bundled recordings cover every tone with credited, aligned audio', async () => {
  const data: unknown = JSON.parse(await readFile('data/audio/content.json', 'utf8'));
  type Part = { character: string; jyutping: string; tone: number };
  type Clip = {
    id: string;
    character: string;
    audio: string;
    anchor?: boolean;
    author: string;
    license: string;
    source: string;
  } & (Part | { syllables: Part[] });
  function part(x: unknown): x is Part {
    return (
      isRecord(x) &&
      typeof x.character === 'string' &&
      typeof x.jyutping === 'string' &&
      typeof x.tone === 'number'
    );
  }
  function clip(x: unknown): x is Clip {
    return (
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.character === 'string' &&
      typeof x.audio === 'string' &&
      typeof x.author === 'string' &&
      typeof x.license === 'string' &&
      typeof x.source === 'string' &&
      (x.anchor === undefined || typeof x.anchor === 'boolean') &&
      (x.syllables === undefined ? part(x) : Array.isArray(x.syllables) && x.syllables.every(part))
    );
  }
  assert.ok(Array.isArray(data) && data.every(clip));
  const items = data.filter((w) => !w.anchor);
  assert.equal(data.filter((w) => w.anchor).length, 6);
  assert.equal(new Set(data.map((w) => w.id)).size, data.length);
  for (const x of data) {
    assert.ok(x.source && x.license && x.author);
    assert.ok((await stat(x.audio)).size > 1000);
    if ('syllables' in x) {
      assert.ok([1, 2].includes(x.syllables.length));
      assert.equal(x.syllables.map((s) => s.character).join(''), x.character);
      for (const s of x.syllables) assert.equal(Number(s.jyutping.at(-1)), s.tone);
    }
  }
  for (const length of [1, 2]) {
    const recordings = items.filter((x) => ('syllables' in x ? x.syllables.length : 1) === length);
    assert.ok(recordings.length >= (length === 1 ? 72 : 40));
    for (let tone = 1; tone <= 6; tone++)
      assert.ok(
        recordings.filter((x) =>
          ('syllables' in x ? x.syllables : [x]).some((s) => s.tone === tone),
        ).length >= 12,
      );
    for (const tone of [1, 3, 6])
      assert.ok(
        recordings.some((x) =>
          ('syllables' in x ? x.syllables : [x]).some(
            (s) => s.tone === tone && /[ptk][136]$/.test(s.jyutping),
          ),
        ),
      );
  }
});
