import type { LanguageProfile, RunInput, ExerciseRow } from '../../src/types.ts';
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';
import { parsePinyin, formatPinyin, pinyinSpelling } from '../../src/languages/pinyin.ts';
import {
  challenges,
  createRun,
  defaultPractice,
  validatePractice,
} from '../../src/game/game-core.ts';
import { catalogRows, referenceRows } from '../../src/content/catalog.ts';
import { emptyProgress, loadProgress, saveProgress } from '../../src/persistence/progress.ts';
import { doorSlots } from '../../src/world/worlds.ts';
import { arrowChoiceIndex } from '../../src/game/game-controller.ts';

test('Pinyin compares syllables, tone marks, neutral tone, umlauts, and explicit boundaries', () => {
  for (const input of ['NI3 HAO3', 'ni3hao3', 'nǐ hǎo', 'nǐhǎo', 'nǐ hǎo'])
    assert.equal(mandarin.evaluate(input, ['ni3', 'hao3'], true), true, input);
  for (const input of ['ni2hao3', 'nihao', 'ni3hao', 'ni3 haǒ4', 'ni33 hao3'])
    assert.equal(mandarin.evaluate(input, ['ni3', 'hao3'], true), false, input);
  for (const input of ['lǜ', 'lü4', 'lv4', 'lu:4'])
    assert.equal(mandarin.evaluate(input, ['lü4'], true), true, input);
  assert.equal(mandarin.evaluate('lu4', ['lü4'], true), false);
  assert.equal(mandarin.evaluate('lü', ['lu4']), false);
  for (const input of ['māma', 'ma1 ma5', 'ma1 ma0', 'ma1ma'])
    assert.equal(mandarin.evaluate(input, ['ma1', 'ma5'], true), true, input);
  assert.equal(mandarin.evaluate("xī'ān", ['xi1', 'an1'], true), true);
  assert.equal(mandarin.evaluate('xian1', ['xi1', 'an1'], true), false);
  assert.equal(mandarin.evaluate('ni hao', ['ni3', 'hao3']), true);
  assert.equal(mandarin.evaluate('', ['ni3']), null);
  assert.equal(parsePinyin('nǐ🙂'), null);
  assert.equal(formatPinyin('lü4 shui3 liu2 ou1'), 'lǜ shuǐ liú ōu');
  assert.equal(mandarin.withoutTones('lü4'), 'lü');
});

test('unbroken Pinyin accepts written spellings that a longest-syllable split misreads', () => {
  for (const [input, expected] of [
    ['fanguan', ['fan4', 'guan3']],
    ['keneng', ['ke3', 'neng2']],
    ['danao', ['da4', 'nao3']],
    ['bangongshi', ['ban4', 'gong1', 'shi4']],
    ['fangan', ['fan3', 'gan3']],
    // A missing apostrophe stays accepted wherever it already was.
    ['fangan', ['fang1', 'an4']],
    ['pingan', ['ping2', 'an1']],
  ] as const)
    assert.equal(mandarin.evaluate(input, [...expected]), true, input);
  for (const input of ['kěnéng', 'ke3neng2', 'kě néng', "kě'néng"])
    assert.equal(mandarin.evaluate(input, ['ke3', 'neng2'], true), true, input);
  assert.equal(mandarin.evaluate('kènéng', ['ke3', 'neng2'], true), false);
  for (const [input, expected] of [
    ['xia n', ['xi1', 'an1']],
    ["xia'n", ['xi1', 'an1']],
    ['xiang', ['xi1', 'an1']],
    ['fanguang', ['fan4', 'guan3']],
  ] as const)
    assert.equal(mandarin.evaluate(input, [...expected]), false, input);
});

test('the apostrophe is optional where Pinyin writes one', () => {
  for (const [spellings, expected] of [
    [
      ["xi'an", 'xian', 'xi an'],
      ['xi1', 'an1'],
    ],
    [
      ['nüer', 'nver', "nü'er"],
      ['nü3', 'er2'],
    ],
    [['jie'], ['ji1', 'e4']],
    [['tuan'], ['tu2', 'an4']],
  ] as const)
    for (const input of spellings)
      assert.equal(mandarin.evaluate(input, [...expected]), true, input);
  for (const input of ['xīān', 'xi1an1', "xī'ān"])
    assert.equal(mandarin.evaluate(input, ['xi1', 'an1'], true), true, input);
  for (const input of ['xiān', 'xian1', 'xian', 'xīan'])
    assert.equal(mandarin.evaluate(input, ['xi1', 'an1'], true), false, input);
  assert.equal(mandarin.evaluate('xīān', ['xian1'], true), false);
});

test('Pinyin spelling focus uses written initials and finals, with exact tones', () => {
  for (const [value, focus, expected] of [
    ['zhong1', 'initials', 'zh1'],
    ['shui3', 'finals', 'ui3'],
    ['yuan2', 'initials', 'y2'],
    ['ai4', 'initials', '-4'],
    ['lü4', 'finals', 'ü4'],
  ] as const)
    assert.equal(pinyinSpelling(value, focus), expected);
  assert.equal(mandarin.evaluate('n3 h3', ['n3', 'h3'], true, 'initials'), true);
  assert.equal(mandarin.evaluate('n h', ['n3', 'h3'], true, 'initials'), false);
  assert.equal(mandarin.evaluate('ǐ ǎo', ['i3', 'ao3'], true, 'finals'), true);
});

function mandarinWords() {
  return Array.from({ length: 240 }, (_, i) => ({
    id: 'cmn-' + i,
    pronunciationId: 'reading-' + i,
    text: i < 80 ? '你' : '你好',
    audio: 'fixture.mp3',
    syllables:
      i < 80
        ? [{ text: '你', transcription: 'ni' + ((i % 4) + 1), tone: (i % 4) + 1 }]
        : [
            { text: '你', transcription: 'ni3', dictionaryTone: 3, tone: (i % 5) + 1 },
            { text: '好', transcription: 'hao3', dictionaryTone: 3, tone: 3 },
          ],
  }));
}
test('both Mandarin challenges can be completed with the correct profile progression', () => {
  for (const challenge of ['tone', 'tide'] as const) {
    const run = createRun(
      { challenge, variant: challenge === 'tide' ? 'full' : 'normal' },
      mandarinWords(),
      { profile: mandarin, random: () => 0.31 },
    );
    const used = new Set();
    const { length } = challenges[challenge];
    for (let i = 0; i < length; i++) {
      assert.ok(!used.has(run.word.id));
      used.add(run.word.id);
      if (challenge === 'tone')
        assert.equal(run.choices.length, [2, 3, 4, 5, 5][Math.floor(i / 20)]);
      else {
        assert.equal(run.word.syllables.length, i < 20 ? 1 : 2);
        assert.equal(run.timeLimit(), [12, 11, 10, 8, 7, 6][Math.floor(i / 20)] * 1000);
      }
      assert.equal(run.answer(challenge === 'tone' ? run.word.tone : run.expected()).correct, true);
      if (i < length - 1) run.next();
    }
    assert.equal(run.status, 'won');
  }
});

test('common catalog separates dictionary spelling, heard tones, scripts and contextual references', () => {
  const catalog = {
    version: 2 as const,
    language: 'cmn',
    transcriptionSystem: 'pinyin',
    entries: [
      { id: 'greeting', forms: { simplified: '你好', traditional: '你好' }, gloss: 'hello' },
    ],
    pronunciations: [
      {
        id: 'greeting-reading',
        entryId: 'greeting',
        syllables: [
          { text: '你', transcription: 'ni3', tone: 3 },
          { text: '好', transcription: 'hao3', tone: 3 },
        ],
      },
    ],
    recordings: [
      {
        id: 'voice',
        pronunciationId: 'greeting-reading',
        audio: 'fixture.mp3',
        realizedTones: [2, 3],
      },
    ],
    references: [{ tone: 2, recordingId: 'voice', targetIndex: 0 }],
  };
  for (const availability of [
    { ready: 'false' },
    { ready: true, mode: 'unknown' },
    { ready: false, missing: [3] },
  ])
    assert.throws(() => catalogRows({ ...catalog, availability }, mandarin), /availability/);
  assert.throws(
    () =>
      catalogRows(
        { ...catalog, references: [{ recordingId: 'voice', targetIndex: 999 }] },
        mandarin,
      ),
    /tone reference/,
  );
  assert.throws(
    () =>
      catalogRows(
        {
          ...catalog,
          recordings: [
            { ...catalog.recordings[0], toneEvidence: { status: ['reviewed'], basis: 'test' } },
          ],
        },
        mandarin,
      ),
    /tone evidence/,
  );
  const rows = catalogRows(catalog, mandarin);
  assert.deepEqual(
    rows[0].syllables.map((s) => s.tone),
    [2, 3],
  );
  assert.deepEqual(
    rows[0].syllables.map((s) => s.dictionaryTone),
    [3, 3],
  );
  assert.equal(referenceRows(catalog, rows)[0].targetIndex, 0);
  const tone = createRun(
    { ...defaultPractice('tone', mandarin), content: 'multi', focusIds: ['voice'], tones: [2, 4] },
    rows,
    { profile: mandarin, random: () => 0 },
  );
  assert.equal(tone.word.tone, 2);
  assert.equal(tone.answer(2).correct, true);
  const spelling = createRun(
    { ...defaultPractice('tide', mandarin), variant: 'full', content: 'multi', target: 'whole' },
    rows,
    { profile: mandarin },
  );
  assert.equal(spelling.answer('ni2 hao3').correct, false);
  spelling.next();
  assert.equal(spelling.answer('nǐ hǎo').correct, true);
  assert.throws(() => catalogRows(catalog, cantonese), /Unsupported/);
  assert.throws(
    () =>
      catalogRows(
        { ...catalog, recordings: [{ ...catalog.recordings[0], realizedTones: [] }] },
        mandarin,
      ),
    /spoken tone/,
  );
});

test('language saves, tone confusions, and script settings are isolated', () => {
  const data = new Map(),
    storage = {
      getItem: (key: string) => data.get(key),
      setItem: (key: string, value: string) => data.set(key, value),
    };
  const yue = emptyProgress(cantonese),
    cmn = emptyProgress(mandarin);
  yue.records.tone.normal.best = 35;
  cmn.records.tone.normal.best = 80;
  cmn.settings.script = 'traditional';
  cmn.confusions = { '2-5': 3, '5-6': 2 };
  saveProgress(cantonese, yue, storage);
  saveProgress(mandarin, cmn, storage);
  assert.equal(loadProgress(cantonese, storage).records.tone.normal.best, 35);
  assert.equal(loadProgress(mandarin, storage).settings.script, 'traditional');
  assert.deepEqual(loadProgress(mandarin, storage).confusions, { '2-5': 3 });

  assert.equal(loadProgress(mandarin, storage).records.tone.normal.best, 80);
});

test('five doors have distinct hit regions and spatial keyboard choices', () => {
  const doors = doorSlots(5);
  assert.equal(doors.length, 5);
  for (let i = 0; i < doors.length; i++) {
    const [x, y, w, h] = doors[i];
    assert.ok(x >= 0 && y >= 0 && x + w <= 480 && y + h <= 240);
    for (const [a, b, c, d] of doors.slice(i + 1))
      assert.ok(x + w <= a || a + c <= x || y + h <= b || b + d <= y);
  }
  assert.equal(arrowChoiceIndex(5, 'ArrowUp'), 0);
  assert.equal(arrowChoiceIndex(5, 'ArrowLeft'), 2);
  assert.equal(arrowChoiceIndex(5, 'ArrowDown'), 3);
  assert.equal(arrowChoiceIndex(5, 'ArrowRight'), 4);
});

test('an additional language uses non-Han text and named tones without core branches', () => {
  const profile: LanguageProfile = {
    ...mandarin,
    id: 'test-language',
    transcriptionSystem: 'native-writing',
    tones: ['level', 'rising'],
    stageChoices: [2, 2, 2, 2, 2],
    choiceCounts: [2],
    practiceToneContent: 'single',
    evaluate: (value, expected) =>
      String(value).normalize('NFC') === expected.join(' ').normalize('NFC'),
    practiceSpelling: (value) => value,
    format: (value) => value,
    withoutTones: (value) => value,
  };
  const rows = [
    {
      id: 'one',
      audio: 'one.mp3',
      text: 'má',
      syllables: [{ text: 'má', transcription: 'má', tone: 'rising' }],
    },
    {
      id: 'two',
      audio: 'two.mp3',
      text: 'ma',
      syllables: [{ text: 'ma', transcription: 'ma', tone: 'level' }],
    },
  ];
  const run = createRun(defaultPractice('tone', profile), rows, { profile });
  assert.equal(run.answer(run.word.tone).correct, true);
  const spelling = createRun(defaultPractice('tide', profile), rows, { profile });
  assert.equal(spelling.answer(spelling.expected()).correct, true);
  assert.equal(validatePractice(defaultPractice('tone', profile), rows, profile).valid, true);
  assert.throws(() => Reflect.apply(createRun, undefined, [{}, rows]), /explicit language/);
});

test('tone exercises skip ineligible targets without losing their spelling practice', () => {
  const row = {
    id: 'triple',
    audio: 'triple.mp3',
    text: '我很好',
    syllables: [
      { text: '我', transcription: 'wo3', tone: 3, toneEligible: false },
      { text: '很', transcription: 'hen3', tone: 3, toneEligible: false },
      { text: '好', transcription: 'hao3', tone: 3, toneEligible: true },
    ],
  };
  const tone = createRun(
    { ...defaultPractice('tone', mandarin), content: 'multi', tones: [2, 3], focusIds: ['triple'] },
    [row],
    { profile: mandarin, random: () => 0 },
  );
  assert.deepEqual(tone.targets, [2]);
  const spelling = createRun(
    { ...defaultPractice('tide', mandarin), content: 'multi', target: 'whole', variant: 'full' },
    [row],
    { profile: mandarin },
  );
  assert.equal(spelling.answer('wo3 hen3 hao3').correct, true);
});

import { splitTone, toneCarrier } from '../../src/languages/vietnamese.ts';
import { toneLabel } from '../../src/ui/tone-presentation.ts';
test('Vietnamese spelling separates the tone from the letters and finds the marked vowel', () => {
  for (const [written, base, tone, carrier] of [
    ['được', 'đươc', 'nặng', 'ơ'],
    ['ma', 'ma', 'ngang', 'a'],
    ['quyển', 'quyên', 'hỏi', 'ê'],
    ['quả', 'qua', 'hỏi', 'a'],
    ['gì', 'gi', 'huyền', 'i'],
    ['giữa', 'giưa', 'ngã', 'ư'],
    ['hòa', 'hoa', 'huyền', 'o'],
    ['thủy', 'thuy', 'hỏi', 'u'],
    ['toán', 'toan', 'sắc', 'a'],
    ['ngoài', 'ngoai', 'huyền', 'a'],
    ['người', 'ngươi', 'huyền', 'ơ'],
    ['ĐƯỢC', 'đươc', 'nặng', 'ơ'],
  ]) {
    assert.deepEqual(splitTone(written), { base, tone }, written);
    assert.equal([...base][toneCarrier(base)], carrier, written);
    assert.equal(vietnamese.withoutTones(written), base);
  }
  // Decomposed input and the toneless spelling point at the same letter as the marked word.
  assert.deepEqual(vietnamese.concealTone!('được'.normalize('NFD')), { base: 'đươc', index: 2 });
  assert.deepEqual(vietnamese.concealTone!('đươc'), vietnamese.concealTone!('được'));
  for (const invalid of ['', 'ma1', 'mạ́', 'xin chào'])
    assert.equal(vietnamese.concealTone!(invalid), null);
  // A meaning hides the tones of any Vietnamese it quotes and leaves other words alone.
  for (const [meaning, hidden] of [
    ['to be allowed', 'to be allowed'],
    ['lifesaving (áo cứu sinh)', 'lifesaving (ao cưu sinh)'],
    ['to celebrate Tết', 'to celebrate Têt'],
    ['color (variant of màu sắc)'.normalize('NFD'), 'color (variant of mau săc)'],
    ['(hà thủ ô = fo-ti herb)', '(ha thu ô = fo-ti herb)'],
    ['attaché; coup d’état; lamé', 'attaché; coup d’état; lamé'],
    ['in a … way', 'in a … way'],
  ])
    assert.equal(vietnamese.concealMeaning!(meaning), hidden);
  assert.equal(vietnamese.evaluate('Được', ['được'], true), true);
  assert.equal(vietnamese.evaluate('đươc', ['được'], true), false);
  assert.equal(vietnamese.evaluate('đươc', ['được']), true);
  assert.equal(vietnamese.evaluate('', ['được']), null);
  assert.equal(toneLabel(vietnamese, 'ngang'), 'không dấu');
  assert.ok(toneLabel(cantonese, 3).startsWith('Tone 3'));
});

function vietnameseWords() {
  return Array.from({ length: 180 }, (_, i) => {
    const parts = [['má', 'mà', 'mả', 'mã', 'mạ', 'ma'][i % 6], ['mơ', 'mờ', 'mở'][i % 3]];
    return {
      id: 'vi-' + i,
      pronunciationId: 'reading-' + i,
      text: parts.join(' '),
      audio: 'fixture.mp3',
      syllables: parts.map((text) => ({
        text,
        transcription: text,
        tone: splitTone(text)?.tone ?? assert.fail(),
      })),
    };
  });
}
test('a Vietnamese climb uses named tones, and two to six doors', () => {
  const run = createRun({ challenge: 'tone' }, vietnameseWords(), {
    profile: vietnamese,
    random: () => 0.31,
  });
  for (let i = 0; i < 100; i++) {
    assert.equal(run.choices.length, [2, 3, 4, 6, 6][Math.floor(i / 20)]);
    assert.ok(run.choices.every((tone) => vietnamese.tones.includes(tone)));
    assert.equal(run.word.syllables.length, 2);
    assert.equal(
      run.word.tone,
      splitTone(run.word.syllables[run.targets[0]].text)?.tone ?? assert.fail(),
    );
    if (run.choices.length > 2)
      assert.deepEqual(
        run.choices,
        vietnamese.tones.filter((tone) => run.choices.includes(tone)),
      );
    assert.equal(run.answer(run.word.tone).correct, true);
    if (i < 99) run.next();
  }
  assert.equal(run.status, 'won');
  // Practice draws on the same whole words as the climb.
  assert.equal(defaultPractice('tone', vietnamese).content, 'mixed');
  assert.equal(
    validatePractice(defaultPractice('tone', vietnamese), vietnameseWords(), vietnamese).valid,
    true,
  );
  assert.deepEqual(
    vietnamese.toneDefinitions.map((tone) => tone.value),
    vietnamese.tones,
  );
  // Five tones have a written mark; the level tone shows an empty slot.
  assert.deepEqual(
    vietnamese.toneDefinitions.map((tone) => Boolean(tone.markPath)),
    [true, true, true, true, true, false],
  );
});

test('Vietnamese records keep named tone confusions apart from other languages', () => {
  const data = new Map(),
    storage = {
      getItem: (key: string) => data.get(key),
      setItem: (key: string, value: string) => data.set(key, value),
    };
  const run = createRun(
    { ...defaultPractice('tone', vietnamese), tones: ['hỏi', 'ngã'] },
    vietnameseWords(),
    { profile: vietnamese, random: () => 0 },
  );
  run.answer(run.choices.find((tone) => tone !== run.word.tone));
  const progress = emptyProgress(vietnamese);
  Object.assign(progress.confusions, run.confusions, { '2-5': 4 });
  saveProgress(vietnamese, progress, storage);
  assert.deepEqual(loadProgress(vietnamese, storage).confusions, { '["hỏi","ngã"]': 1 });
  assert.deepEqual(loadProgress(cantonese, storage).confusions, {});
  assert.equal(loadProgress(vietnamese, storage).settings.script, 'latin');
});

test('Skyrail checks only the stages a practice run reaches', () => {
  const syllable = { text: '你', transcription: 'ni3', tone: 3 };
  const single = [{ id: 'single', audio: 'single.mp3', text: '你', syllables: [syllable] }];
  const multi = [
    { id: 'multi', audio: 'multi.mp3', text: '你你', syllables: [syllable, syllable] },
  ];
  const config: RunInput = {
    ...defaultPractice('tide', mandarin),
    target: 'stage',
    content: 'mixed',
  };
  for (const [settings, words, valid] of [
    [{ length: 10 }, single, true],
    [{ length: 20 }, single, true],
    [{ length: 50 }, single, false],
    [{ length: 'endless' }, multi, false],
    [{ format: 'rehearsal', start: 21 }, multi, true],
    [{ format: 'rehearsal', start: 20 }, multi, false],
    [{ length: 50 }, [...single, ...multi], true],
  ] satisfies [RunInput, ExerciseRow[], boolean][]) {
    const input = { ...config, ...settings };
    assert.equal(validatePractice(input, words, mandarin).valid, valid);
    const start = () => createRun(input, words, { profile: mandarin });
    if (valid) assert.doesNotThrow(start);
    else assert.throws(start, /syllable recordings/);
  }
  assert.throws(
    () => createRun({ challenge: 'tide' }, single, { profile: mandarin }),
    /multi-syllable/,
  );
});

test('Vietnamese answers accept keyboards, Telex, VNI and spellings that sound the same', () => {
  const accepts = (typed: string, word: string, full = true) =>
    vietnamese.evaluate(typed, word.split(' '), full);
  for (const typed of [
    'thị trường',
    'thị trường'.normalize('NFD'),
    'thịtrường',
    'THỊ  TRƯỜNG',
    'thij truwowngf',
    'thij truongwf',
    'thijtruwowngf',
    'thi5 tru7o7ng2',
    'thi5 truong72',
    'thị chường',
  ])
    assert.equal(accepts(typed, 'thị trường'), true, typed);
  for (const typed of ['thi trương', 'thị trướng', 'thị', 'trường', 'thị truờn', 'thị trường a'])
    assert.equal(accepts(typed, 'thị trường'), false, typed);
  assert.equal(accepts('thi trương', 'thị trường', false), true);
  assert.equal(accepts('thi truong', 'thị trường', false), false);
  assert.equal(accepts('ddieenj', 'điện'), true);
  assert.equal(accepts('dieenj', 'điện'), false);
  assert.equal(accepts('hoà', 'hòa'), true);
  assert.equal(accepts('ngoawnf ngoeof', 'ngoằn ngoèo'), true);
  for (const [typed, word] of [
    ['xử rụng', 'sử dụng'],
    ['da đình', 'gia đình'],
    ['hi vọng', 'hy vọng'],
  ])
    assert.equal(accepts(typed, word), true, typed);
  assert.equal(accepts('dì', 'gì'), true);
  assert.equal(accepts('zì', 'gì'), false);
  assert.equal(accepts('đa', 'da'), false);
  assert.equal(accepts('thúi', 'thúy'), false);
});

test('Vietnamese tone buttons mark the syllable at the caret and undo themselves', () => {
  const press = (value: string, tone: string, caret = value.length) =>
    vietnamese.typingHelpers.find((helper) => helper.value === tone)!.apply!(value, caret, caret);
  assert.deepEqual(press('thị trương', 'huyền'), { value: 'thị trường', caret: 10 });
  assert.equal(press('thịtrương', 'huyền').value, 'thịtrường');
  assert.equal(press('thi trường', 'nặng', 3).value, 'thị trường');
  assert.equal(press('trường', 'huyền').value, 'trương');
  assert.equal(press('trường', 'sắc').value, 'trướng');
  assert.equal(press('', 'sắc').value, '');
});

test('a meaning leaves a gap where it quotes the Skyrail word', () => {
  assert.equal(
    vietnamese.concealWord!('lifesaving (áo cứu sinh)', 'cứu sinh'),
    'lifesaving (áo …)',
  );
  assert.equal(vietnamese.concealWord!('to renovate; Doi Moi', 'đổi mới'), 'to renovate; …');
  assert.equal(vietnamese.concealWord!('to use', 'sử dụng'), 'to use');
  // A spelling that sounds the same is an answer too.
  assert.equal(
    vietnamese.concealWord!('to share (variant of chia sẻ)', 'chia xẻ'),
    'to share (variant of …)',
  );
  assert.equal(vietnamese.concealWord!('extremely (= cực kỳ)', 'cực kì'), 'extremely (= …)');
});

test('Vietnamese Skyrail crosses all bridges with two-syllable words, one syllable at first', () => {
  const words = vietnameseWords().map((word, i) => ({
    ...word,
    practiceTier: i < 130 ? ('easy' as const) : ('hard' as const),
  }));
  const long = {
    ...words[0],
    id: 'long',
    syllables: [...words[0].syllables, words[0].syllables[0]],
  };
  const run = createRun(
    { challenge: 'tide', variant: 'full', difficulty: 'easy' },
    [...words, long],
    {
      profile: vietnamese,
    },
  );
  for (let i = 0; i < 120; i++) {
    assert.equal(run.word.syllables.length, 2);
    assert.equal(run.word.practiceTier, 'easy');
    assert.equal(run.targets.length, i < 40 ? 1 : 2);
    if (i === 50) {
      const restored = createRun(run.config, [...words, long], {
        profile: vietnamese,
        snapshot: run.snapshot(),
      });
      assert.equal(restored.expected(), run.expected());
    }
    assert.equal(run.answer(run.expected()).correct, true);
    if (i < 119) run.next();
  }
  assert.equal(run.status, 'won');
  // The tower keeps the whole collection on every difficulty.
  const tower = createRun({ challenge: 'tone', variant: 'easy' }, words.slice(130), {
    profile: vietnamese,
  });
  assert.equal(tower.word.practiceTier, 'hard');
  assert.equal(
    validatePractice(defaultPractice('tide', vietnamese), words, vietnamese).valid,
    true,
  );
});
