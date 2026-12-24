import { test } from 'vitest';
import assert from 'node:assert/strict';
import { scoreReadiness, toneScore, type ToneAnswer } from '../../src/game/tone-score.ts';

const ALL = 0b111111;
const repeat = (times: number, ...answers: ToneAnswer[]) =>
  Array.from({ length: times }, () => answers).flat();
// Tone 0 is asked. Every other tone stands next to it in turn.
const pairs = (picked = (_rival: number) => 0) =>
  [1, 2, 3, 4, 5].map((rival) => ({ doors: 1 | (1 << rival), picked: picked(rival) }));
const answersWithSixDoors = (right: number, wrong: number, rival = 1) => [
  ...repeat(right, { doors: ALL, picked: 0 }),
  ...repeat(wrong, { doors: ALL, picked: rival }),
];

test('a score waits for 10 answers and for every other tone to have been a door', () => {
  assert.equal(toneScore(0, [], 6), null);
  assert.equal(toneScore(0, answersWithSixDoors(9, 0), 6), null);
  assert.ok(toneScore(0, answersWithSixDoors(10, 0), 6));
  const alwaysTheSame = repeat(60, { doors: 0b11, picked: 0 });
  assert.equal(toneScore(0, alwaysTheSame, 6), null);
  assert.equal(scoreReadiness(0, alwaysTheSame, 6), 0);
  assert.equal(scoreReadiness(0, answersWithSixDoors(5, 0), 6), 0.5);
});

test('with every door open the score is close to the plain percentage', () => {
  const result = toneScore(0, answersWithSixDoors(70, 30, 2), 6);
  assert.ok(result);
  assert.ok(Math.abs(result.score - 70) <= 2, `got ${result.score}`);
  assert.equal(result.shares[0], result.score);
  assert.equal(
    result.shares.reduce((a, b) => a + b, 0),
    100,
  );
  assert.equal(Math.max(...result.shares.slice(1)), result.shares[2]);
});

test('mistakes with two doors weigh as much as they would with six', () => {
  // Always right except against tone 1, where every second answer is wrong
  const answers = [...repeat(10, ...pairs()), ...repeat(10, ...pairs((r) => (r === 1 ? 1 : 0)))];
  assert.equal(answers.filter(({ picked }) => picked === 0).length, 90);
  const result = toneScore(0, answers, 6);
  assert.ok(result);
  // The plain percentage is 90, but with six doors tone 1 would always be there to choose.
  assert.ok(result.score > 42 && result.score < 56, `got ${result.score}`);
});

test('guessing scores about one in six whatever the doors', () => {
  const twoDoors = [...repeat(10, ...pairs()), ...repeat(10, ...pairs((r) => r))];
  const sixDoors = Array.from({ length: 100 }, (_, i) => ({ doors: ALL, picked: i % 6 }));
  for (const answers of [twoDoors, sixDoors]) {
    const score = toneScore(0, answers, 6)?.score ?? 0;
    assert.ok(score > 12 && score < 26, `got ${score}`);
  }
});

test('the range holds the score, stays between 0 and 100, and shrinks with more answers', () => {
  const widths = [5, 1].map((share) => {
    const result = toneScore(0, answersWithSixDoors(70 / share, 30 / share), 6);
    assert.ok(result?.range);
    const [low, high] = result.range;
    assert.ok(low < result.score && result.score < high);
    return high - low;
  });
  assert.ok(widths[0] > widths[1], `${widths[0]} and ${widths[1]}`);
  // For a plain percentage, the textbook interval of 70 out of 100 is 61 to 79.
  assert.ok(Math.abs(widths[1] - 18) <= 3, `got ${widths[1]}`);
  assert.equal(toneScore(0, answersWithSixDoors(40, 0), 6)?.range?.[1], 100);
});

test('100 takes 100 answers without a mistake, 40 of them with every door', () => {
  const easy = toneScore(0, repeat(20, ...pairs()), 6);
  assert.ok(easy && easy.score < 100);
  const climbed = [...repeat(12, ...pairs()), ...answersWithSixDoors(40, 0)];
  assert.deepEqual(toneScore(0, climbed, 6), {
    score: 100,
    range: null,
    change: null,
    shares: [100, 0, 0, 0, 0, 0],
  });
  const slip = [...climbed.slice(0, -1), { doors: ALL, picked: 3 }];
  assert.ok((toneScore(0, slip, 6)?.score ?? 100) < 100);
});

test('only the latest answers count, and an arrow needs a clear change', () => {
  const worse = answersWithSixDoors(40, 60);
  const better = answersWithSixDoors(80, 20);
  const improved = toneScore(0, [...worse, ...better], 6);
  assert.ok(improved && Math.abs(improved.score - 80) <= 2);
  assert.ok(improved.change !== null && improved.change > 30);
  assert.ok((toneScore(0, [...better, ...worse], 6)?.change ?? 0) < -30);
  const early = [...answersWithSixDoors(0, 15), ...answersWithSixDoors(15, 0)];
  assert.equal(toneScore(0, early, 6)?.change, null);
  const similar = [...answersWithSixDoors(70, 30), ...answersWithSixDoors(78, 22)];
  assert.equal(toneScore(0, similar, 6)?.change, null);
});

test('languages with five tones work the same way', () => {
  const answers = repeat(100, { doors: 0b11111, picked: 4 });
  assert.equal(toneScore(4, answers, 5)?.score, 100);
});
