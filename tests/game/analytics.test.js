import { test, expect, vi } from 'vitest';
import { gameAnalytics } from '../../src/analytics.ts';

function run() {
  return {
    config: { challenge: 'tone', variant: 'hard', practice: false },
    world: 'tone',
    cleared: 0,
    guesses: 0,
    confusions: {},
    status: 'playing',
    lastAnswer: 'secret',
    word: { id: 'private' },
  };
}

test('retries count separately, and only coarse gameplay summaries are sent', () => {
  const send = vi.fn(),
    stats = gameAnalytics('yue', send),
    game = run();
  stats.start(game, false);
  stats.answer(game);
  stats.answer(game);
  game.cleared = 33;
  game.status = 'lost';
  stats.finish(game);
  stats.abandon(game);
  stats.start(run(), false);
  stats.answer(game);
  stats.audioError();
  expect(send.mock.calls.map(([name]) => name)).toEqual([
    'game_started',
    'game_played',
    'game_finished',
    'game_started',
    'game_played',
    'audio_error',
  ]);
  expect(send.mock.calls[2][1]).toEqual({
    language: 'yue',
    mode: 'tower',
    difficulty: 'hard',
    duration: '<1m',
    outcome: 'lost',
    progress: '25-49',
  });
  expect(JSON.stringify(send.mock.calls)).not.toMatch(/secret|private/);
});

test.each([{ cleared: 1 }, { guesses: 1 }, { confusions: { '1-2': 1 } }])(
  'restored answers are not counted twice (%o)',
  (previous) => {
    const send = vi.fn(),
      stats = gameAnalytics('cmn', send),
      game = { ...run(), ...previous };
    stats.start(game, true);
    stats.answer(game);
    stats.abandon(game);
    expect(send.mock.calls.map(([name]) => name)).toEqual(['game_resumed', 'game_abandoned']);
  },
);

test('practice and a first answer after a timeout-only resume', () => {
  const send = vi.fn(),
    stats = gameAnalytics('cmn', send),
    game = run();
  game.config = { challenge: 'tide', practice: true, format: 'drill' };
  stats.start(game, false);
  stats.start({ ...game, attempts: 1 }, true);
  stats.answer(game);
  expect(send.mock.calls).toEqual([
    ['practice_started', { language: 'cmn', mode: 'practice-skyrail', type: 'drill' }],
    ['game_resumed', { language: 'cmn', mode: 'practice-skyrail' }],
    ['game_played', { language: 'cmn', mode: 'practice-skyrail' }],
  ]);
});
