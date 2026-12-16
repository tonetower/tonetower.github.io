import { test, expect, vi } from 'vitest';
import { gameAnalytics } from '../../src/analytics.ts';

import type { Run } from '../../src/types.ts';
import { defaultPractice } from '../../src/game/game-core.ts';
import { cantonese } from '../../src/languages/profiles.ts';
function run() {
  const status: Pick<Run, 'status'> = { status: 'playing' };
  return {
    config: { ...defaultPractice('tone', cantonese), variant: 'hard', practice: false },
    world: 'tone',
    cleared: 0,
    attempts: 0,
    mistakes: 0,
    assisted: 0,
    lives: 3,
    guesses: 0,
    confusions: {},
    ...status,
    lastAnswer: 'secret',
    word: { id: 'private' },
  };
}

test('retries count separately, and only game statistics are sent', () => {
  const send = vi.fn(),
    stats = gameAnalytics('yue', send),
    game = run();
  stats.start(game, false);
  stats.answer(game);
  stats.answer(game);
  Object.assign(game, { cleared: 33, attempts: 36, mistakes: 3, assisted: 2, lives: 0 });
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
    attempts: 36,
    correct: 33,
    mistakes: 3,
    accuracyPercent: 92,
    assisted: 2,
    livesLeft: 0,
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
  game.config = {
    ...game.config,
    challenge: 'tide',
    practice: true,
    format: 'drill',
    variant: 'full',
    timer: 'off',
    length: 20,
  };
  stats.start(game, false);
  stats.start({ ...game, attempts: 1 }, true);
  stats.answer(game);
  const base = {
    language: 'cmn',
    mode: 'practice-skyrail',
    type: 'drill',
    spelling: 'with-tones',
    difficulty: 'practice',
  };
  expect(send.mock.calls).toEqual([
    ['practice_started', { ...base, length: 20, timer: 'off' }],
    ['game_resumed', { ...base, progress: '0' }],
    ['game_played', base],
  ]);
});

test('exits report difficulty and retries without counting wrong guesses as scored prompts', () => {
  const send = vi.fn(),
    stats = gameAnalytics('yue', send),
    game = run();
  game.config = {
    ...game.config,
    challenge: 'tide',
    difficulty: 'extreme',
    variant: 'spelling',
    practice: false,
  };
  game.guesses = 3;
  stats.abandon(game);
  expect(send.mock.calls[0][1]).not.toHaveProperty('accuracyPercent');
  Object.assign(game, { attempts: 4, cleared: 3, mistakes: 1, lives: null });
  stats.abandon(game);
  expect(send.mock.calls[1]).toEqual([
    'game_abandoned',
    {
      language: 'yue',
      mode: 'skyrail',
      difficulty: 'extreme',
      spelling: 'without-tones',
      attempts: 4,
      correct: 3,
      mistakes: 1,
      accuracyPercent: 75,
      progress: '1-9',
      wrongGuesses: 3,
      assisted: 0,
    },
  ]);
});
