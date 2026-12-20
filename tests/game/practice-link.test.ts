import { expect, test } from 'vitest';
import { linkedPractice, practiceSearch } from '../../src/practice-link.ts';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';

test('published tone comparisons keep their meaning across profiles', () => {
  for (const [profile, query, tones] of [
    [cantonese, 'mode=tone&tones=2,5', [2, 5]],
    [mandarin, 'mode=tone&tones=2,3', [2, 3]],
    [vietnamese, 'mode=tone&tones=h%E1%BB%8Fi,ng%C3%A3', ['hỏi', 'ngã']],
  ] as const) {
    const config = linkedPractice(new URLSearchParams(query), profile);
    expect(config).toMatchObject({ challenge: 'tone', tones, length: 20, choices: 2 });
    expect(linkedPractice(new URLSearchParams(practiceSearch('', config)), profile)).toEqual(
      config,
    );
  }
});

test('practice options round-trip without leaking stale settings', () => {
  const params = new URLSearchParams(
    'mode=spelling&focus=initials&includeTones=1&single=1&length=endless',
  );
  const config = linkedPractice(params, mandarin);
  expect(config).toMatchObject({
    challenge: 'tide',
    spellingFocus: 'initials',
    variant: 'full',
    target: 'highlighted',
    length: 'endless',
  });
  const search = practiceSearch('?source=teacher&mode=tone&tones=2,3', config);
  expect(search).toBe('source=teacher&' + params.toString());
  expect(practiceSearch(search)).toBe('source=teacher');
  expect(linkedPractice(new URLSearchParams(search), mandarin)).toEqual(config);
  expect(linkedPractice(params, vietnamese)).toBeUndefined();
});

test('invalid links fall back to normal practice setup', () => {
  for (const query of [
    'mode=unknown',
    'mode=tone&tones=2,2',
    'mode=tone&tones=2,6',
    'mode=tone&tones=2',
    'mode=tone&tones=2,3&choices=3',
    'mode=tone&length=-1',
    'mode=tone&mode=spelling',
    'mode=spelling&focus=unknown',
    'mode=spelling&single=maybe',
  ]) {
    expect(linkedPractice(new URLSearchParams(query), mandarin)).toBeUndefined();
  }
});
