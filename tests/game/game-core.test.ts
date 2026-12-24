import type { Run, RunInput, ExerciseRow } from '../../src/types.ts';
import { practiceSpelling } from '../../src/languages/jyutping.ts';
import { cantonese, mandarin } from '../../src/languages/profiles.ts';
import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  createRun,
  defaultPractice,
  practiceForRun,
  validatePractice,
} from '../../src/game/game-core.ts';
import { heartDropChance } from '../../src/game/heart-recovery.ts';

const words = Array.from({ length: 240 }, (_, i) => {
  const tone = (i % 6) + 1;
  const syllables = [{ text: '字', transcription: `zi${tone}`, tone }];
  if (i >= 90)
    syllables.push({ text: '音', transcription: `jam${(tone % 6) + 1}`, tone: (tone % 6) + 1 });
  return {
    id: String(i),
    text: syllables.map((s) => s.text).join(''),
    gloss: 'sound',
    audio: `${i}.mp3`,
    syllables,
  };
});
const random = () => 0.3;
function heartDrop(result: ReturnType<Run['answer']>) {
  assert.equal(result.kind, 'correct');
  return result.heartDrop;
}
const clear = (run: Run) => run.answer(run.world === 'tone' ? run.word.tone : run.expected());

test.each(['tone', 'tide'] as const)(
  'Mandarin %s adventures use cumulative vocabulary tiers',
  (challenge) => {
    const syllable = { text: '妈', transcription: 'ma1', tone: 1 };
    const vocabulary = (['easy', 'normal', 'hard'] as const).flatMap((tier) =>
      [1, 2].map((length) => ({
        id: tier + length,
        text: syllable.text.repeat(length),
        audio: tier + length + '.mp3',
        syllables: Array.from({ length }, () => syllable),
        practiceTier: tier,
      })),
    );
    for (const [difficulty, tiers] of [
      ['easy', ['easy']],
      ['normal', ['easy', 'normal']],
      ['hard', ['easy', 'normal', 'hard']],
      ['extreme', ['easy', 'normal', 'hard']],
    ] as const) {
      const settings = {
        challenge,
        difficulty,
        variant: challenge === 'tone' ? difficulty : 'full',
      };
      const run = createRun(settings, vocabulary, { profile: mandarin, random });
      const draws = challenge === 'tone' ? tiers.length * 2 : tiers.length;
      const selected = new Set();
      for (let i = 0; i < draws; i++) {
        selected.add(run.word.practiceTier);
        assert.equal(clear(run).correct, true);
        if (i + 1 < draws) run.next();
      }
      assert.deepEqual(selected, new Set(tiers));
    }
  },
);

test('resuming a Mandarin adventure keeps its old prompt and uses the tier for the next draw', () => {
  const row = {
    id: 'old',
    text: '妈',
    audio: 'old.mp3',
    syllables: [{ text: '妈', transcription: 'ma1', tone: 1 }],
  };
  const input: RunInput = { challenge: 'tone', variant: 'easy' };
  const options = { profile: mandarin, random };
  const snapshot = createRun(input, [row], options).snapshot();
  const resumed = createRun(
    snapshot.config,
    [
      { ...row, practiceTier: 'hard' },
      { ...row, id: 'new', practiceTier: 'easy' },
    ],
    { ...options, snapshot },
  );
  assert.equal(resumed.word.id, 'old');
  assert.equal(clear(resumed).correct, true);
  assert.equal((resumed.next() || assert.fail()).id, 'new');
});

test('a restored landing keeps the exact result and recording selection history', () => {
  const options = { profile: cantonese, random, heartRandom: () => 1 };
  const run = createRun({ challenge: 'tone' }, words, options);
  run.answer(run.choices.find((tone) => tone !== run.word.tone));
  run.next();
  while (run.opened < 20) {
    clear(run);
    if (run.opened < 20) run.next();
  }
  const snapshot = JSON.parse(JSON.stringify(run.snapshot()));
  const restored = createRun(snapshot.config, words, {
    ...options,
    random: () => assert.fail('Restore must not draw a new recording'),
    snapshot,
  });
  assert.equal(restored.lastResult?.landing, true);
  assert.equal(restored.lastResult?.recovered, 1);
  assert.equal(restored.stage, 1);
  assert.deepEqual(restored.snapshot(), run.snapshot());
  const continued = createRun(snapshot.config, words, { ...options, snapshot });
  continued.next();
  assert.ok(!snapshot.usedIds.includes(continued.word.id));
  run.next();
  assert.deepEqual(continued.snapshot(), run.snapshot());
});

test.each(['tone', 'tide'] as const)(
  'a %s run survives corrections to recordings it already used',
  (challenge) => {
    const options = { profile: cantonese, random, heartRandom: () => 1 };
    const run = createRun({ challenge }, words, options);
    const first = run.word.id;
    if (challenge === 'tone') run.answer(run.choices.find((tone) => tone !== run.word.tone));
    else run.fail('timeout');
    run.next();
    clear(run);
    run.next();
    const snapshot = JSON.parse(JSON.stringify(run.snapshot()));
    const score = ({ opened, attempts, mistakes, lives, stages }: Run) =>
      structuredClone({ opened, attempts, mistakes, lives, stages });
    const without = (id: string) => words.filter((word) => word.id !== id);

    const history = createRun(snapshot.config, without(first), { ...options, snapshot });
    assert.equal(history.word.id, run.word.id);
    assert.deepEqual(score(history), score(run));
    assert.ok(!history.missedIds.includes(first));
    assert.ok(history.missedPrompts.every((prompt) => prompt.id !== first));

    const relabelled = words.map((word) =>
      word.id === run.word.id ? { ...word, audio: 'corrected.mp3' } : word,
    );
    for (const pool of [without(run.word.id), relabelled]) {
      const replaced = createRun(snapshot.config, pool, { ...options, snapshot });
      assert.notEqual(replaced.word.id, run.word.id);
      assert.equal(replaced.promptState, 'ready');
      assert.deepEqual(score(replaced), score(run));
    }

    clear(run);
    const answered = JSON.parse(JSON.stringify(run.snapshot()));
    const advanced = createRun(answered.config, without(run.word.id), {
      ...options,
      snapshot: answered,
    });
    assert.equal(advanced.promptState, 'ready');
    assert.deepEqual(score(advanced), score(run));
  },
);

test('a saved prompt that never matched its unchanged recording is rejected', () => {
  const options = { profile: cantonese, random };
  const snapshot = createRun({ challenge: 'tone' }, words, options).snapshot();
  snapshot.targets = [9];
  assert.throws(() => createRun(snapshot.config, words, { ...options, snapshot }));
});

test('official tone climb retains stage, recovery, win, and difficulty rules', () => {
  let rolls = 0;
  const run = createRun({ challenge: 'tone', variant: 'normal' }, words, {
    profile: cantonese,
    random,
    heartRandom: () => {
      rolls++;
      return 0.999;
    },
  });
  assert.equal(run.lives, 4);
  assert.equal(run.timeLimit(), 0);
  for (let i = 0; i < 100; i++) {
    assert.equal(run.choices.length, [2, 3, 4, 6, 6][Math.floor(i / 20)]);
    if (i === 0 || i === 10 || i === 19 || i === 99) {
      const wrong = run.choices.find((t) => t !== run.word.tone);
      assert.equal(run.answer(wrong).correct, false);
      assert.equal(run.opened, i);
      run.next();
    }
    const result = clear(run);
    if (i === 9) {
      assert.equal(result.recovered, 0);
      assert.equal(run.lives, 3);
    }
    if (i === 19) {
      assert.equal(result.landing, true);
      assert.equal(result.recovered, 3);
    }
    if (i < 99) run.next();
  }
  assert.equal(run.status, 'won');
  assert.equal(run.cleared, 100);
  assert.equal(run.mistakes, 4);
  assert.equal(run.attempts, 104);
  assert.equal(rolls, 19);
  assert.equal(run.lives, 3);
  assert.equal(run.next(), false);
  const extreme = createRun({ challenge: 'tone', variant: 'extreme' }, words, {
    profile: cantonese,
    random: random,
  });
  extreme.answer(extreme.choices.find((t) => t !== extreme.word.tone));
  assert.equal(extreme.lives, 1);
  assert.equal(extreme.status, 'playing');
  assert.throws(() => createRun({ variant: 'impossible' }, words, { profile: cantonese, random }));
});

test('the recovery roll awards one heart once and consumes no selection randomness', () => {
  const bad = (run: Run) => run.answer(run.choices.find((tone) => tone !== run.word.tone));
  const selection = () => {
    let calls = 0;
    return () => (++calls % 13) / 13;
  };
  let rolls = 0;
  const gain = createRun({}, words, {
    profile: cantonese,
    random: selection(),
    heartRandom: () => {
      rolls++;
      return heartDropChance(3, 4, 0.23) - 0.001;
    },
  });
  const miss = createRun({}, words, {
    profile: cantonese,
    random: selection(),
    heartRandom: () => heartDropChance(3, 4, 0.23),
  });
  for (const run of [gain, miss]) {
    bad(run);
    run.next();
  }
  assert.equal(heartDrop(clear(gain)), true);
  assert.equal(heartDrop(clear(miss)), undefined);
  assert.equal(clear(gain).ignored, true);
  assert.equal(rolls, 1);
  assert.equal(gain.lives, 4);
  assert.equal(miss.lives, 3);
  assert.deepEqual(gain.next(), miss.next());
  assert.deepEqual(gain.choices, miss.choices);
});

test.each(['spelling', 'full'])('official Skyrail %s uses the shared heart drops', (variant) => {
  let rolls = 0;
  const run = createRun({ challenge: 'tide', variant, difficulty: 'extreme' }, words, {
    profile: cantonese,
    random,
    heartRandom: () => (++rolls === 1 ? 0.249 : 0.25),
  });
  assert.equal(run.maxLives, 2);
  for (let span = 1; span <= 120; span++) {
    if ([2, 3, 119].includes(span)) {
      run.fail('timeout');
      assert.equal(run.lives, 1);
      run.next();
    }
    if (span === 2) {
      assert.equal(run.heartAhead, true);
      const original = run.word.id;
      assert.notEqual((run.replace() || assert.fail()).id, original);
      assert.equal(run.heartAhead, true);
      assert.equal(run.answer('zzz').kind, 'wrong');
      assert.equal(run.lives, 1);
      assert.equal(rolls, 1);
    }
    assert.equal(run.heartAhead, span === 2);
    const result = clear(run);
    assert.equal(run.heartAhead, false);
    assert.equal(heartDrop(result), span === 2 ? true : undefined);
    assert.equal(result.recovered, Number(span === 2 || span === 20));
    if (span === 2) {
      assert.equal(run.lives, run.maxLives);
      assert.equal(clear(run).ignored, true);
      assert.equal(rolls, 1);
    }
    if (span === 20) {
      assert.equal(result.landing, true);
      assert.equal(run.lives, run.maxLives);
    }
    if (span < 120) run.next();
  }
  assert.equal(run.status, 'won');
  assert.equal(run.lives, 1);
  assert.equal(rolls, 19);
});

test('finite practice retains its original caps and midpoint recovery', () => {
  const options = {
    profile: cantonese,
    random,
    heartRandom: () => assert.fail('Cannot roll in practice.'),
  };
  for (const challenge of ['tone', 'tide'] as const) {
    const config: RunInput = { challenge, practice: true, lives: 'standard' };
    const extreme = createRun(
      challenge === 'tone'
        ? { ...config, variant: 'extreme' }
        : { ...config, difficulty: 'extreme' },
      words,
      options,
    );
    assert.equal(extreme.maxLives, 1);
    const run = createRun(config, words, options);
    run.fail();
    run.next();
    for (let i = 1; i <= 10; i++) {
      assert.equal(clear(run).recovered, Number(i === 10));
      run.next();
    }
  }
});

test.each([
  ['easy', 'spelling', [15, 13, 11, 9, 8, 7]],
  ['normal', 'full', [12, 11, 10, 8, 7, 6]],
  ['hard', 'spelling', [9, 8, 7, 6, 5, 4]],
  ['extreme', 'full', [7, 6, 5, 4, 4, 3]],
] as const)(
  '%s Skyrail has 120 bridges, its own clock and its own way in',
  (difficulty, variant, seconds) => {
    const whole = difficulty === 'hard' || difficulty === 'extreme';
    const run = createRun({ challenge: 'tide', variant, difficulty }, words, {
      profile: cantonese,
      random: random,
    });
    const { lives } = run;
    const ids = new Set();
    for (let i = 0; i < 120; i++) {
      assert.equal(run.timeLimit(), seconds[Math.floor(i / 20)] * 1000);
      if (!whole) assert.equal(run.word.syllables.length, i < 20 ? 1 : 2);
      assert.equal(run.targets.length, whole || i >= 40 ? run.word.syllables.length : 1);
      assert.equal(ids.has(run.word.id), false);
      ids.add(run.word.id);
      if (i === 0 && variant === 'full') {
        assert.equal(run.answer(run.expected().replace(/[1-6]/g, '')).kind, 'wrong');
        assert.equal(run.lives, lives);
      }
      clear(run);
      if (i < 119) run.next();
    }
    assert.equal(run.status, 'won');
  },
);

test('long words get one more second for every syllable above two', () => {
  const syllable = { text: '字', transcription: 'zi6', tone: 6 };
  const long = Array.from({ length: 30 }, (_, i) => ({
    id: String(i),
    text: '字字字字',
    audio: i + '.mp3',
    syllables: [syllable, syllable, syllable, syllable],
  }));
  const run = createRun({ challenge: 'tide', difficulty: 'hard' }, long, { profile: cantonese });
  assert.equal(run.timeLimit(), 11000);
});

test('a saved run from the shorter days goes on and gets a sixth stretch', () => {
  const run = createRun({ challenge: 'tide' }, words, { profile: cantonese, random });
  for (let i = 0; i < 30; i++) {
    clear(run);
    run.next();
  }
  const snapshot = run.snapshot();
  const old = { ...snapshot, stages: snapshot.stages.slice(0, 5) };
  const restored = createRun(run.config, words, { profile: cantonese, random, snapshot: old });
  assert.equal(restored.opened, 30);
  for (let i = 30; i < 120; i++) {
    clear(restored);
    if (i < 119) restored.next();
  }
  assert.equal(restored.status, 'won');
});

test('Tower combination practice uses all doors from the final floor for 20 attempts', () => {
  const options = { profile: cantonese, random };
  const run = createRun({ challenge: 'tone', variant: 'extreme' }, words, options);
  for (let i = 0; i < 20; i++) {
    clear(run);
    run.next();
  }
  run.answer(run.choices.find((tone) => tone !== run.word.tone));
  run.next();
  run.answer(run.choices.find((tone) => tone !== run.word.tone));
  assert.equal(run.status, 'lost');
  assert.equal(run.choices.length, 3);
  const review = createRun(practiceForRun(run, 'combination'), words, options);
  const heard = new Set();
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(review.choices, run.choices);
    heard.add(review.word.tone);
    review.answer(review.choices.find((tone) => tone !== review.word.tone));
    review.next();
  }
  assert.deepEqual([...heard].sort(), run.choices);
  assert.equal(review.status, 'complete');
  assert.equal(review.mistakes, 20);
});

test('Skyrail mistakes are reviewed with their original syllables and typing rules', () => {
  const options = { profile: cantonese, random };
  const run = createRun({ challenge: 'tide', variant: 'full' }, words, options);
  const missed: { id: string; targets: number[] }[] = [];
  for (let i = 0; i < 43; i++) {
    if ([0, 21, 42].includes(i)) {
      missed.push({ id: run.word.id, targets: [...run.targets] });
      run.fail('timeout');
      run.next();
    }
    clear(run);
    run.next();
  }
  assert.deepEqual(
    missed.map(({ targets }) => targets.length),
    [1, 1, 2],
  );
  const config = practiceForRun(run, 'mistakes');
  let review = createRun(config, words, options);
  assert.equal(review.config.variant, 'full');
  assert.equal(review.goal, 3);
  assert.equal(review.lives, null);
  assert.equal(review.timeLimit(), 0);
  for (const [i, prompt] of missed.entries()) {
    assert.equal(review.word.id, prompt.id);
    assert.deepEqual(review.targets, prompt.targets);
    if (i === 1) review.answer('wrong');
    else clear(review);
    // A reload keeps the review and its misses.
    const snapshot = review.snapshot();
    review = createRun(snapshot.config, words, { ...options, snapshot });
    review.next();
  }
  assert.equal(review.status, 'complete');
  assert.deepEqual(
    review.missedPrompts.map(({ id, targets }) => ({ id, targets })),
    [missed[1]],
  );
});

test('practice mistakes keep the spelling focus and list a repeated question once', () => {
  const options = { profile: cantonese, random };
  const run = createRun(
    {
      challenge: 'tide',
      practice: true,
      length: 'endless',
      spellingFocus: 'initials',
      focusIds: [words[0].id],
    },
    words,
    options,
  );
  for (let i = 0; i < 3; i++) {
    run.fail('reveal');
    run.next();
  }
  assert.equal(run.mistakes, 3);
  assert.equal(run.missedPrompts.length, 1);
  const review = createRun(practiceForRun(run, 'mistakes'), words, options);
  assert.equal(review.config.spellingFocus, 'initials');
  assert.equal(review.word.id, words[0].id);

  const tower = createRun({ challenge: 'tone', practice: true }, words, options);
  tower.answer(tower.choices.find((tone) => tone !== tower.word.tone));
  const again = createRun(practiceForRun(tower, 'mistakes'), words, options);
  assert.equal(again.word.id, tower.word.id);
  assert.deepEqual(again.choices, tower.choices);
});

test('wrong typing is free; timeout and reveal cost one life without progress', () => {
  const run = createRun({ challenge: 'tide' }, words, { profile: cantonese, random: random });
  assert.equal(run.answer(' ').kind, 'empty');
  assert.equal(run.guesses, 0);
  for (let i = 0; i < 8; i++) assert.equal(run.answer('wrong').terminal, false);
  assert.equal(run.guesses, 8);
  assert.equal(run.lives, 4);
  const old = run.word.id;
  run.fail('timeout');
  assert.equal(run.lives, 3);
  assert.equal(run.opened, 0);
  assert.deepEqual(run.missedIds, [old]);
  assert.equal(run.fail('timeout').ignored, true);
  assert.equal(run.lives, 3);
  run.next();
  assert.notEqual(run.word.id, old);
  run.markAssisted();
  run.markAssisted();
  run.fail('reveal');
  assert.equal(run.assisted, 1);
  assert.equal(run.lives, 2);
  run.next();
  run.fail('timeout');
  run.next();
  run.fail('timeout');
  assert.equal(run.status, 'lost');
  assert.equal(run.lives, 0);
  assert.equal(clear(run).ignored, true);
});

test('practice supports partial rehearsal, custom time, finite and endless drills', () => {
  const run = createRun(
    {
      ...defaultPractice('tide', cantonese),
      format: 'rehearsal',
      start: 117,
      target: 'stage',
      content: 'mixed',
      timer: 'custom',
      seconds: 12,
      lives: 'standard',
    },
    words,
    { profile: cantonese, random: random },
  );
  assert.equal(run.opened, 116);
  assert.equal(run.goal, 4);
  assert.equal(run.targets.length, 2);
  assert.equal(run.timeLimit(), 12000);
  for (let i = 0; i < 4; i++) {
    clear(run);
    if (i < 3) run.next();
  }
  assert.equal(run.status, 'complete');
  const drill = createRun(
    { ...defaultPractice('tide', cantonese), length: 10, content: 'single' },
    words,
    { profile: cantonese, random: random },
  );
  assert.equal(drill.lives, null);
  assert.equal(drill.timeLimit(), 0);
  drill.fail('reveal');
  drill.next();
  for (let i = 0; i < 9; i++) {
    clear(drill);
    if (i < 8) drill.next();
  }
  assert.equal(drill.status, 'complete');
  assert.equal(drill.attempts, 10);
  const endless = createRun(
    { ...defaultPractice('tide', cantonese), length: 'endless', focusIds: ['0', '1'] },
    words,
    { profile: cantonese, random: random },
  );
  for (let i = 0; i < 120; i++) {
    assert.ok(['0', '1'].includes(endless.word.id));
    clear(endless);
    endless.next();
  }
  assert.equal(endless.status, 'playing');
  assert.equal(endless.finish(), true);
  assert.equal(endless.status, 'complete');
});

test('replacement is unscored and recordings cycle only after eligible pool exhaustion', () => {
  const run = createRun(
    {
      ...defaultPractice('tide', cantonese),
      length: 'endless',
      content: 'single',
      focusIds: ['0', '1', '2'],
    },
    words,
    { profile: cantonese, random: random },
  );
  const first = run.word.id;
  run.replace();
  const second = run.word.id;
  run.replace();
  const third = run.word.id;
  assert.equal(new Set([first, second, third]).size, 3);
  run.replace();
  assert.notEqual(run.word.id, third);
  assert.equal(run.attempts, 0);
  assert.equal(run.cleared, 0);
});

test('official runs stop at exhausted recordings rather than reusing them', () => {
  const run = createRun({ challenge: 'tone' }, words.slice(0, 6), {
    profile: cantonese,
    random: random,
  });
  for (let i = 0; i < 6; i++) {
    clear(run);
    if (i < 5) run.next();
  }
  assert.throws(() => run.next(), /No unused recordings/);
  assert.equal(run.opened, 6);
  assert.equal(run.mistakes, 0);
});

test('word selection rotates vocabulary before alternate speakers while preserving recording IDs', () => {
  const recordings = [
    {
      id: 'a1',
      text: '你',
      wordId: 'a',
      audio: 'a1.mp3',
      syllables: [{ text: '你', transcription: 'nei5', tone: 5 }],
    },
    {
      id: 'a2',
      text: '你',
      wordId: 'a',
      audio: 'a2.mp3',
      syllables: [{ text: '你', transcription: 'nei5', tone: 5 }],
    },
    {
      id: 'a3',
      text: '你',
      wordId: 'a',
      audio: 'a3.mp3',
      syllables: [{ text: '你', transcription: 'nei5', tone: 5 }],
    },
    {
      id: 'b1',
      text: '我',
      wordId: 'b',
      audio: 'b1.mp3',
      syllables: [{ text: '我', transcription: 'ngo5', tone: 5 }],
    },
  ];
  for (const challenge of ['tone', 'tide'] as const) {
    const config: RunInput = {
      ...defaultPractice(challenge, cantonese),
      length: 'endless',
      tones: [5],
      choices: 2,
    };
    if (challenge === 'tone') config.tones = [2, 5];
    // A focused recording selection allows a distractor tone with no recording.
    config.focusIds = recordings.map((row) => row.id);
    const run = createRun(config, recordings, { profile: cantonese, random: () => 0 });
    const first = run.word;
    run.replace();
    assert.notEqual(run.word.wordId, first.wordId);
    const ids = new Set([first.id, run.word.id]);
    run.replace();
    ids.add(run.word.id);
    run.replace();
    ids.add(run.word.id);
    assert.equal(ids.size, 4);
    assert.equal(run.attempts, 0);
  }
});

test('practice validation rejects impossible content and inconsistent options', () => {
  assert.equal(
    validatePractice(
      { ...defaultPractice('tone', cantonese), tones: [1, 2], choices: 6 },
      words,
      cantonese,
    ).valid,
    false,
  );
  assert.equal(
    validatePractice(
      { ...defaultPractice('tide', cantonese), timer: 'custom', seconds: 0 },
      words,
      cantonese,
    ).valid,
    false,
  );
  assert.equal(
    validatePractice(
      { ...defaultPractice('tide', cantonese), focusIds: ['missing'] },
      words,
      cantonese,
    ).valid,
    false,
  );
  assert.equal(
    validatePractice({ ...defaultPractice('tone', cantonese), tones: [1, 1] }, words, cantonese)
      .valid,
    false,
  );
  assert.equal(
    validatePractice({ ...defaultPractice('tide', cantonese), start: 121 }, words, cantonese).valid,
    false,
  );
  assert.equal(
    validatePractice({ ...defaultPractice('tone', cantonese), start: 101 }, words, cantonese).valid,
    false,
  );
  assert.equal(validatePractice(defaultPractice('tide', cantonese), words, cantonese).valid, true);
  assert.throws(
    () =>
      createRun({ ...defaultPractice('tide', cantonese), focusIds: ['missing'] }, words, {
        profile: cantonese,
      }),
    /No recordings/,
  );
});

test('missed-word practice can use an unheard comparison tone as a distractor', () => {
  const config = {
    ...defaultPractice('tone', cantonese),
    tones: [3, 6],
    choices: 2,
    length: 10,
    focusIds: ['2'],
  };
  assert.equal(validatePractice(config, words, cantonese).valid, true);
  const run = createRun(config, words, { profile: cantonese, random: random });
  for (let i = 0; i < 10; i++) {
    assert.equal(run.word.id, '2');
    assert.deepEqual([...run.choices].sort(), [3, 6]);
    clear(run);
    if (i < 9) run.next();
  }
  assert.equal(run.status, 'complete');
});

test('language adapter accepts spaces and case while keeping exact full-tone spelling', () => {
  assert.equal(cantonese.evaluate(' BAAN6 FAAT3 ', ['baan6', 'faat3']), true);
  assert.equal(cantonese.evaluate('baanfaat', ['baan6', 'faat3']), true);
  assert.equal(cantonese.evaluate('baan6faat3', ['baan6', 'faat3'], true), true);
  assert.equal(cantonese.evaluate('baanfaat', ['baan6', 'faat3'], true), false);
  assert.equal(cantonese.evaluate('ban6faat3', ['baan6', 'faat3'], true), false);
});

test('Skyrail difficulty uses the same lives as Tower, independently of spelling variant', () => {
  for (const [difficulty, lives, seconds] of [
    ['easy', 5, 15],
    ['normal', 4, 12],
    ['hard', 3, 9],
    ['extreme', 2, 7],
  ] as const)
    for (const variant of ['spelling', 'full']) {
      const run = createRun({ challenge: 'tide', difficulty, variant }, words, {
        profile: cantonese,
        random: random,
      });
      assert.equal(run.lives, lives);
      assert.equal(run.maxLives, lives);
      assert.equal(run.timeLimit(), seconds * 1000);
      run.fail('timeout');
      assert.equal(run.lives, lives - 1);
      assert.equal(run.status, 'playing');
    }
  const practice = createRun(
    { ...defaultPractice('tide', cantonese), lives: 'standard', difficulty: 'hard' },
    words,
    { profile: cantonese, random: random },
  );
  assert.equal(practice.lives, 3);
  assert.equal(
    validatePractice(
      { ...defaultPractice('tide', cantonese), difficulty: 'impossible' },
      words,
      cantonese,
    ).valid,
    false,
  );
});

test('beginner practice defaults to 20 answers and keeps the same level without checkpoints', () => {
  for (const challenge of ['tone', 'tide'] as const) {
    const config = defaultPractice(challenge, cantonese);
    assert.equal(config.length, 20);
    const run = createRun(config, words, { profile: cantonese, random: random });
    for (let i = 0; i < 20; i++) {
      assert.equal(run.stage, 0);
      assert.equal(run.timeLimit(), 0);
      assert.equal(run.lives, null);
      assert.equal(run.word.syllables.length, 1);
      if (challenge === 'tone') assert.equal(run.choices.length, 2);
      const result = clear(run);
      assert.equal(result.landing, false);
      if (i < 19) run.next();
    }
    assert.equal(run.cleared, 20);
    assert.equal(run.status, 'complete');
  }
  const long = createRun({ ...defaultPractice('tide', cantonese), length: 50 }, words, {
    profile: cantonese,
    random: random,
  });
  for (let i = 0; i < 50; i++) {
    assert.equal(long.stage, 0);
    assert.equal(long.word.syllables.length, 1);
    assert.equal(clear(long).landing, false);
    if (i < 49) long.next();
  }
  assert.equal(long.status, 'complete');
});

test('whole-word practice evaluates initials, finals and full spelling with optional required tones', () => {
  const recordings = [
    {
      id: 'greeting',
      text: '你好',
      audio: 'greeting.mp3',
      gloss: 'hello',
      syllables: [
        { text: '你', transcription: 'nei5', tone: 5 },
        { text: '好', transcription: 'hou2', tone: 2 },
      ],
    },
  ];
  for (const [spellingFocus, plain, withTones] of [
    ['initials', 'n h', 'n5 h2'],
    ['finals', 'ei ou', 'ei5 ou2'],
    ['full', 'nei hou', 'nei5 hou2'],
  ] as const)
    for (const variant of ['spelling', 'full']) {
      const run = createRun(
        {
          ...defaultPractice('tide', cantonese),
          content: 'multi',
          target: 'whole',
          spellingFocus,
          variant,
        },
        recordings,
        { profile: cantonese, random: random },
      );
      assert.equal(run.targets.length, 2);
      assert.equal(run.expected(), withTones);
      if (variant === 'full') {
        assert.equal(run.answer(plain).correct, false);
        run.next();
      }
      assert.equal(run.answer(variant === 'full' ? withTones : plain).correct, true);
    }
  assert.equal(practiceSpelling('gwong2', 'initials'), 'gw2');
  assert.equal(practiceSpelling('kwai4', 'finals'), 'ai4');
  assert.equal(practiceSpelling('ngaa4', 'initials'), 'ng4');
  assert.equal(practiceSpelling('oi3', 'initials'), '-3');
  assert.equal(practiceSpelling('m4', 'initials'), '-4');
  assert.equal(practiceSpelling('ng5', 'finals'), 'ng5');
  assert.equal(
    validatePractice(
      Object.assign(defaultPractice('tide', cantonese), { spellingFocus: 'unknown' }),
      words,
      cantonese,
    ).valid,
    false,
  );
});

test('Skyrail word-target checkbox can limit focused spelling to one syllable', () => {
  const run = createRun(
    {
      ...defaultPractice('tide', cantonese),
      content: 'multi',
      target: 'highlighted',
      spellingFocus: 'initials',
      variant: 'full',
    },
    words,
    { profile: cantonese, random: random },
  );
  assert.equal(run.targets.length, 1);
  assert.equal(run.expectedParts().length, 1);
  assert.equal(run.answer(run.expected()).correct, true);
});

test('practice counts twenty questions including incorrect submissions and unlimited has no cap', () => {
  for (const challenge of ['tone', 'tide'] as const)
    for (const length of [20, 'endless'] as const) {
      const run = createRun({ ...defaultPractice(challenge, cantonese), length }, words, {
        profile: cantonese,
        random: random,
      });
      const total = length === 'endless' ? 60 : 20;
      for (let i = 0; i < total; i++) {
        const result =
          i % 3 === 0
            ? clear(run)
            : run.answer(
                challenge === 'tone' ? run.choices.find((t) => t !== run.word.tone) : 'incorrect',
              );
        assert.equal(result.landing, false);
        assert.equal(run.attempts, i + 1);
        if (i < total - 1) run.next();
      }
      assert.equal(run.status, length === 'endless' ? 'playing' : 'complete');
      assert.equal(run.cleared, Math.ceil(total / 3));
      if (length === 20) {
        assert.equal(run.next(), false);
        assert.equal(run.answer('incorrect').ignored, true);
      }
    }
});

test('Skyrail accepts only reviewed full readings, preserving target positions and strict drills', () => {
  const row = {
    id: 'voice',
    text: '按照',
    audio: 'voice.mp3',
    gloss: 'according to',
    alternateJyutping: [['on3', 'ziu3']],
    syllables: [
      { text: '按', transcription: 'ngon3', tone: 3 },
      { text: '照', transcription: 'ziu3', tone: 3 },
    ],
  };
  const run = (opts: RunInput = {}, word: ExerciseRow = row) =>
    createRun(
      {
        ...defaultPractice('tide', cantonese),
        content: 'multi',
        target: 'whole',
        spellingFocus: 'full',
        variant: 'full',
        ...opts,
      },
      [word],
      { profile: cantonese, random },
    );
  const full = run();
  assert.equal(full.expected(), 'ngon3 ziu3');
  assert.equal(full.evaluateSpelling('on3ziu2'), false);
  assert.equal(full.evaluateSpelling('onziu'), false);
  assert.equal(full.answer('on3ziu3').correct, true);
  assert.equal(run({ variant: 'spelling' }).answer('onziu').correct, true);
  assert.equal(run({ target: 'highlighted' }).answer('on3').correct, true);
  assert.equal(run({ spellingFocus: 'initials' }).evaluateSpelling('-3 z3'), false);
  assert.equal(run({ spellingFocus: 'initials' }).evaluateSpelling('ng3 z3'), true);
  assert.equal(
    run({}, { ...row, alternateJyutping: undefined }).evaluateSpelling('on3ziu3'),
    false,
  );
});

test.each(['tone', 'tide'] as const)(
  'the %s recording named ahead is the one that comes next',
  (challenge) => {
    const run = createRun({ challenge }, words, { profile: cantonese });
    for (let i = 0; i < 60; i++) {
      const upcoming = run.upcomingAudio();
      assert.ok(upcoming);
      assert.equal(run.upcomingAudio(), upcoming, 'asking twice changes nothing');
      clear(run);
      run.next();
      assert.equal(run.word.audio, upcoming);
    }
  },
);

test('looking ahead leaves the saved run alone and gives way when a mistake keeps the stage', () => {
  const run = createRun({ challenge: 'tide' }, words, { profile: cantonese });
  while (run.opened < 19) {
    clear(run);
    run.next();
  }
  const before = run.snapshot();
  const longer = run.upcomingAudio();
  assert.deepEqual(run.snapshot(), before);
  assert.equal(words.find(({ audio }) => audio === longer)?.syllables.length, 2);
  run.fail('timeout');
  const again = run.upcomingAudio();
  run.next();
  assert.equal(run.word.syllables.length, 1, 'the first stage asks single syllables');
  assert.equal(run.word.audio, again);
});

test('nothing is loaded ahead of the last question, and a review names its own next word', () => {
  const settings = { ...defaultPractice('tone', cantonese), length: 10 as const };
  const run = createRun(settings, words, { profile: cantonese });
  for (let i = 0; i < 9; i++) {
    assert.ok(run.upcomingAudio());
    run.fail('tone');
    run.next();
  }
  assert.equal(run.upcomingAudio(), null);
  const review = createRun(practiceForRun(run, 'mistakes'), words, { profile: cantonese });
  const upcoming = review.upcomingAudio();
  clear(review);
  review.next();
  assert.equal(review.word.audio, upcoming);
});
