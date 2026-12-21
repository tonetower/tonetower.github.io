import { test } from 'vitest';
import assert from 'node:assert/strict';
import { buildChoices, shuffle } from '../../src/game/logic.ts';

test('every supported tone subset offers unique doors including the answer', () => {
  for (let mask = 1; mask < 64; mask++) {
    const pool = [1, 2, 3, 4, 5, 6].filter((tone) => mask & (1 << (tone - 1)));
    for (let count = 2; count <= pool.length; count++) {
      for (const tone of pool) {
        const doors = buildChoices(tone, count, pool, () => 0.5);
        assert.equal(doors.length, count);
        assert.equal(new Set(doors).size, count);
        assert.ok(doors.includes(tone));
        assert.ok(doors.every((door) => pool.includes(door)));
        if (count > 2)
          assert.deepEqual(
            doors,
            [...doors].sort((a, b) => a - b),
          );
      }
    }
  }
});

test('doors follow the language order even when the practice pool is reordered', () => {
  const order = ['high', 'rising', 'low', 'falling', 'neutral'];
  const pool = ['neutral', 'low', 'high'];
  assert.deepEqual(
    buildChoices('low', 3, pool, () => 0, order),
    ['high', 'low', 'neutral'],
  );
  assert.throws(() => buildChoices('low', 2, [...pool, 'unknown'], () => 0, order));
});

test('two-door questions can place the answer on either side', () => {
  assert.deepEqual(
    buildChoices(1, 2, [1, 2], () => 0),
    [2, 1],
  );
  assert.deepEqual(
    buildChoices(1, 2, [1, 2], () => 0.99),
    [1, 2],
  );
});

test('invalid door configurations fail before selecting questions', () => {
  for (const [tone, count, pool] of [
    [1, 6, [1, 2]],
    [1, 2, [1, 1]],
    [7, 2, [1, 2]],
    [1, 0, [1, 2]],
  ] as const) {
    assert.throws(() => buildChoices(tone, count, pool), /Choose enough different tones/);
  }
});

test('shuffling preserves the caller’s pool and all its members', () => {
  const pool = Object.freeze([1, 2, 3, 4, 5, 6]);
  const shuffled = shuffle(pool, () => 0);
  assert.notDeepEqual(shuffled, pool);
  assert.deepEqual([...shuffled].sort(), pool);
});
