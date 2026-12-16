import type { Transcription, SpellingFocus } from '../types.ts';
const normalizeAnswer = (value: unknown, full = false) =>
  String(value ?? '')
    .replace(/[–—]/g, '-')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(full ? /$^/g : /[1-6]/g, '');

export function practiceSpelling(transcription: string, focus: SpellingFocus = 'full') {
  const tone = transcription.match(/[1-6]$/)?.[0] || '';
  const letters = transcription.replace(/[1-6]$/, '');
  const initial = /^(?:m|ng)$/.test(letters)
    ? ''
    : letters.match(/^(gw|kw|ng|[bpmfdtnlgkhwzcsj])/)?.[0] || '';
  return (
    (focus === 'initials'
      ? initial || '-'
      : focus === 'finals'
        ? letters.slice(initial.length)
        : letters) + tone
  );
}

export const jyutping: Transcription = {
  normalizeAnswer,
  evaluate(value, expected, full = false, focus = 'full', alternatives = []) {
    const actual = Array.isArray(value) ? value.join(' ') : String(value ?? '');
    if (!actual.trim()) return null;
    const answer = normalizeAnswer(actual, full);
    const matches = (parts: string[]) => answer === normalizeAnswer(parts.join(' '), full);
    return matches(expected) || (focus === 'full' && alternatives.some(matches));
  },
  practiceSpelling,
  format: (value) => value,
  withoutTones: (value) => value.replace(/[1-6]/g, ''),
};

export function validateRecordedJyutping(
  language: string,
  tones: readonly unknown[],
  recorded: unknown,
  alternatives: unknown,
) {
  if (recorded === undefined && alternatives === undefined) return;
  const valid = (parts: unknown): parts is string[] =>
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.length === tones.length &&
    parts.every(
      (s, i) => typeof s === 'string' && /^[a-z]+[1-6]$/.test(s) && Number(s.at(-1)) === tones[i],
    );
  if (language !== 'yue' || !valid(recorded))
    throw Error('Recorded Jyutping must match the Cantonese listening tones.');
  if (alternatives === undefined) return;
  if (
    !Array.isArray(alternatives) ||
    !alternatives.length ||
    !alternatives.every(valid) ||
    new Set([recorded, ...alternatives].map((parts) => parts.join(' '))).size !==
      alternatives.length + 1
  )
    throw Error('Alternate Jyutping must be distinct complete readings with the recorded tones.');
}
