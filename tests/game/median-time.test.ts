import { test } from 'vitest';
import assert from 'node:assert/strict';
import { medianTime, type TimedAnswer } from '../../src/game/median-time.ts';

// Words that need 0.1, 0.2, 0.3 … seconds, answered with a time limit
const words = (count: number, limit = Infinity, slower = 0): TimedAnswer[] =>
  Array.from({ length: count }, (_, i) => {
    // Seven has no common factor with 100, so the times come in a mixed order.
    const needed = (((i * 7) % count) + 1) / 10 + slower;
    return { seconds: Math.min(needed, limit), right: needed <= limit };
  });

test('a time waits for 20 words', () => {
  assert.equal(medianTime(words(19)), null);
  assert.ok(medianTime(words(20)));
});

test('without a time limit it is the plain median', () => {
  assert.deepEqual(medianTime(words(100)), {
    seconds: 5,
    longer: false,
    range: { low: 4, high: 6 },
    faster: null,
  });
});

test('the time limit does not change the result, although it hides the slow answers', () => {
  assert.equal(medianTime(words(100, 7))?.seconds, 5);
  // Half of the words had less time than the others.
  const mixed = words(100).map(({ seconds }, i) => {
    const limit = i % 2 ? 4 : 9;
    return { seconds: Math.min(seconds, limit), right: seconds <= limit };
  });
  const time = medianTime(mixed);
  assert.ok(time && Math.abs(time.seconds - 5) <= 0.5, `got ${time?.seconds}`);
});

test('when most words are missed, the median is only known to be longer', () => {
  assert.deepEqual(medianTime(words(100, 3)), {
    seconds: 3,
    longer: true,
    range: { low: 3, high: null },
    faster: null,
  });
});

test('words finished before the clock starts count as no time', () => {
  const early = Array.from({ length: 30 }, () => ({ seconds: 0, right: true }));
  assert.equal(medianTime(early)?.seconds, 0);
  assert.equal(medianTime([...early.slice(0, 20), ...words(80, Infinity, 2)])?.seconds, 5);
});

test('only the latest 100 words count, and a change has to be clear', () => {
  const slow = words(100, Infinity, 4);
  assert.deepEqual(medianTime([...slow, ...words(100)]), {
    seconds: 5,
    longer: false,
    range: { low: 4, high: 6 },
    faster: 4,
  });
  assert.equal(medianTime([...words(100), ...slow])?.faster, -4);
  assert.equal(medianTime([...words(100, Infinity, 0.4), ...words(100)])?.faster, null);
});

test('the range is the textbook interval, shrinks with more words, and can be open', () => {
  // The same spread of times for both
  const [few, many] = [20, 100].map((count) =>
    medianTime(words(count).map((word) => ({ ...word, seconds: word.seconds * (100 / count) }))),
  );
  assert.ok(few?.range.high && many?.range.high);
  assert.ok(few.range.high - few.range.low > many.range.high - many.range.low);
  // Without a time limit, the exact interval for 100 words goes from the 40th to the 61st.
  assert.ok(Math.abs(many.range.low - 4) <= 0.2 && Math.abs(many.range.high - 6.1) <= 0.2);
  const hidden = medianTime(words(100, 5.2));
  assert.equal(hidden?.seconds, 5);
  assert.equal(hidden.range.high, null);
});
