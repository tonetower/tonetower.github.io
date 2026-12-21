import type { Transcription } from '../types.ts';
// Chữ Quốc ngữ writes the tone on the syllable itself: one of five marks, or none.
type VietnameseTone = 'sắc' | 'huyền' | 'hỏi' | 'ngã' | 'nặng' | 'ngang';
const marks: Readonly<Record<string, VietnameseTone>> = {
  '́': 'sắc',
  '̀': 'huyền',
  '̉': 'hỏi',
  '̃': 'ngã',
  '̣': 'nặng',
};
const vowels = 'aăâeêioôơuưy';
const lower = (value: unknown) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

export function splitTone(value: unknown): { base: string; tone: VietnameseTone } | null {
  let tone: VietnameseTone = 'ngang';
  let base = '';
  for (const ch of lower(value).normalize('NFD')) {
    if (!marks[ch]) base += ch;
    else if (tone !== 'ngang') return null;
    else tone = marks[ch];
  }
  base = base.normalize('NFC');
  return base && !/[^a-zăâêôơưđ]/.test(base) ? { base, tone } : null;
}

// A syllable has one run of vowels, which sets it apart from a borrowed word in an
// English meaning, such as attaché.
const syllable = new RegExp('^[^' + vowels + ']*[' + vowels + ']+[^' + vowels + ']*$');
const toneMarks = new RegExp('[' + Object.keys(marks).join('') + ']', 'g');

// The letter that carries the mark depends only on the toneless spelling, so a
// cover placed there never hints at the answer.
export function toneCarrier(base: string): number {
  const letters = [...base],
    vowel = (i: number) => i < letters.length && vowels.includes(letters[i]);
  let start = letters.findIndex((_, i) => vowel(i));
  if (start < 0) return -1;
  // qu and gi are onsets when another vowel follows: quả, già.
  if (vowel(start + 1) && ['qu', 'gi'].includes(letters.slice(start - 1, start + 1).join('')))
    start++;
  let end = start;
  while (vowel(end)) end++;
  // A letter with its own diacritic takes the mark; the last one wins: ươ → ơ.
  for (let i = end - 1; i >= start; i--) if ('ăâêôơư'.includes(letters[i])) return i;
  // Before a final consonant the last vowel takes it: toán. Otherwise the first of two
  // and the middle of three: mái, ngoài. Open oa, oe and uy follow the traditional
  // placement used by the word list: hòa, khỏe, thủy.
  if (end < letters.length) return end - 1;
  return end - start === 3 ? start + 1 : start;
}

const hats: Readonly<Record<string, string>> = { a: 'â', e: 'ê', o: 'ô' };
const horns: Readonly<Record<string, string>> = { a: 'ă', o: 'ơ', u: 'ư' };
const vniTones: Readonly<Record<string, VietnameseTone>> = {
  0: 'ngang',
  1: 'sắc',
  2: 'huyền',
  3: 'hỏi',
  4: 'ngã',
  5: 'nặng',
};
const telexTones: Readonly<Record<string, VietnameseTone>> = {
  z: 'ngang',
  s: 'sắc',
  f: 'huyền',
  r: 'hỏi',
  x: 'ngã',
  j: 'nặng',
};

// Reads one typed syllable as written Vietnamese, Telex or VNI. The three can be told
// apart because no syllable ends in s, r or x, or contains f, j, w or z. A modifier may
// follow any later letter, as keyboards allow, so `truongw` has more than one reading.
export function readTypedSyllable(text: string): { bases: string[]; tone: VietnameseTone } | null {
  let tone: VietnameseTone = 'ngang',
    marked = false,
    bases = [''];
  const change = (from: Readonly<Record<string, string>>, only?: string) => {
    bases = [
      ...new Set(
        bases.flatMap((base) => {
          const results = [];
          for (let i = 0; i < base.length; i++) {
            if (!from[base[i]] || (only && base[i] !== only)) continue;
            results.push(base.slice(0, i) + from[base[i]] + base.slice(i + 1));
            // One horn covers both letters: uo → ươ.
            if (from.o === 'ơ' && base.slice(i, i + 2) === 'uo')
              results.push(base.slice(0, i) + 'ươ' + base.slice(i + 2));
          }
          return results;
        }),
      ),
    ];
  };
  const hasVowel = () => [...bases[0]].some((letter) => vowels.includes(letter));
  for (const ch of lower(text).normalize('NFD')) {
    if (marks[ch]) {
      if (marked) return null;
      marked = true;
      tone = marks[ch];
    } else if (/[\u0302\u0306\u031b]/.test(ch))
      bases = bases.map((base) => (base + ch).normalize('NFC'));
    else if (vniTones[ch]) tone = vniTones[ch];
    else if (ch === '6') change(hats);
    else if (ch === '7') change({ o: 'ơ', u: 'ư' });
    else if (ch === '8') change({ a: 'ă' });
    else if (ch === '9') change({ d: 'đ' });
    else if (telexTones[ch] && hasVowel()) tone = telexTones[ch];
    else if (ch === 'w') {
      const before = bases;
      change(horns);
      // With nothing to change, w is ư itself.
      if (!bases.length) bases = before.map((base) => base + 'ư');
    } else if (hats[ch] && bases.some((base) => base.includes(ch))) {
      // Usually a hat, but ngoèo writes the letter twice.
      const appended = bases.map((base) => base + ch);
      change(hats, ch);
      bases.push(...appended);
    } else if (ch === 'd' && bases[0].startsWith('d')) change({ d: 'đ' });
    else if (/[a-eg-ik-vxyđ]/.test(ch)) bases = bases.map((base) => base + ch);
    else return null;
    if (!bases.length) return null;
  }
  return bases[0] ? { bases, tone } : null;
}

// Northern speech, which the recordings follow, does not separate d, gi and r, s and x,
// or ch and tr. An answer may use any spelling of the sound that was heard. Open i and y
// are two conventions for one spelling: hy vọng, hi vọng.
export function soundOf(base: string): string {
  let sound = base;
  if (sound.startsWith('gi')) {
    const rest = sound.slice(2);
    sound = !rest || rest[0] === 'ê' || !vowels.includes(rest[0]) ? 'zi' + rest : 'z' + rest;
  } else sound = sound.replace(/^[dr]/, 'z').replace(/^s/, 'x').replace(/^tr/, 'ch');
  return sound.replace(/^([^aăâeêioôơuưy]*|qu)y$/, '$1i');
}

function matchesTyped(value: string, expected: string[], full: boolean): boolean {
  const syllables = expected.map(splitTone);
  // Spaces are optional, so every division into the expected syllables is tried.
  const matches = (text: string, index: number): boolean => {
    const target = syllables[index];
    if (!target) return !text && index === syllables.length;
    const last = index === syllables.length - 1;
    for (let end = last ? text.length : 1; end <= text.length; end++) {
      const typed = readTypedSyllable(text.slice(0, end));
      if (
        typed &&
        (!full || typed.tone === target.tone) &&
        typed.bases.some((base) => soundOf(base) === soundOf(target.base)) &&
        matches(text.slice(end), index + 1)
      )
        return true;
    }
    return false;
  };
  return matches(
    lower(value)
      .normalize('NFC')
      .replace(/[\s-]+/g, ''),
    0,
  );
}

const isVowel = (letter: string) => vowels.includes(splitTone(letter)?.base ?? ' ');

// Puts a tone mark on the syllable at the caret, or removes it when it is already there.
export function applyVietnameseTone(
  value: string,
  start: number,
  end: number,
  tone: VietnameseTone,
) {
  const before = value.slice(0, end).match(/[\p{L}\p{M}]+$/u)?.[0] ?? '',
    after = value.slice(end).match(/^[\p{L}\p{M}]*/u)?.[0] ?? '';
  const letters = [...(before + after).normalize('NFC')];
  // An unspaced word can hold several syllables: keep the last run of vowels and its onset.
  let from = letters.length;
  while (from && !isVowel(letters[from - 1])) from--;
  while (from && isVowel(letters[from - 1])) from--;
  while (from && !isVowel(letters[from - 1])) from--;
  const syllableText = letters.slice(from).join(''),
    parts = splitTone(syllableText),
    index = parts ? toneCarrier(parts.base) : -1;
  if (!parts || index < 0) return { value, caret: start };
  const mark = Object.keys(marks).find((key) => marks[key] === tone) ?? '';
  const base = [...syllableText].map((letter) =>
    letter.normalize('NFD').replace(toneMarks, '').normalize('NFC'),
  );
  if (parts.tone !== tone) base[index] = (base[index] + mark).normalize('NFC');
  const word = letters.slice(0, from).join('') + base.join('');
  const wordStart = end - before.length;
  return {
    value: value.slice(0, wordStart) + word + value.slice(end + after.length),
    caret: wordStart + word.length,
  };
}

const compare = (value: unknown, full: boolean) => {
  const parts = lower(value).split(/\s+/).filter(Boolean).map(splitTone);
  return parts.length && parts.every((part) => part !== null)
    ? parts.map((part) => part.base + (full ? ' ' + part.tone : '')).join('|')
    : null;
};

export const quocNgu: Transcription & {
  splitTone: typeof splitTone;
  toneCarrier: typeof toneCarrier;
  concealTone: (text: string) => { base: string; index: number } | null;
  concealMeaning: (text: string) => string;
  concealWord: (text: string, word: string) => string;
} = {
  splitTone,
  toneCarrier,
  format: (value) => value,
  withoutTones: (value) =>
    lower(value)
      .split(/\s+/)
      .map((part) => splitTone(part)?.base ?? part)
      .join(' '),
  practiceSpelling: (value) => value,
  normalizeAnswer: (value, full = false) => compare(value, full),
  evaluate(value, expected, full = false) {
    const actual = Array.isArray(value) ? value.join(' ') : String(value ?? '');
    if (!actual.trim()) return null;
    return matchesTyped(actual, expected, full);
  },
  // The written syllable is shown without its tone until the answer is known.
  concealTone(text) {
    const parts = lower(text).split(/\s+/).map(splitTone);
    if (parts.length !== 1 || !parts[0]) return null;
    const { base } = parts[0],
      index = toneCarrier(base);
    return index < 0 ? null : { base, index };
  },
  // A meaning may quote Vietnamese: a phrase the word belongs to, or another spelling
  // of it. Those syllables lose their tones too, and keep their capitals.
  concealMeaning: (text) =>
    String(text ?? '')
      .normalize('NFC')
      .replace(/\p{L}+/gu, (word) => {
        const parts = splitTone(word);
        return parts && parts.tone !== 'ngang' && syllable.test(parts.base)
          ? word.normalize('NFD').replace(toneMarks, '').normalize('NFC')
          : word;
      }),
  // Skyrail asks for the word itself, so a meaning that quotes it leaves a gap there.
  concealWord(text, word) {
    // Another accepted spelling gives the answer away too: chia sẻ for chia xẻ.
    const plain = (value: string) =>
      soundOf(lower(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'));
    const target = lower(word).split(/\s+/).map(plain),
      tokens = String(text ?? '')
        .normalize('NFC')
        .split(/(\p{L}+)/u);
    // Letters sit at the odd positions of the split.
    for (let i = 1; i + 2 * (target.length - 1) < tokens.length; i += 2)
      if (
        target.every(
          (part, n) =>
            plain(tokens[i + 2 * n]) === part && (!n || /^[\s-]+$/.test(tokens[i + 2 * n - 1])),
        )
      )
        tokens.splice(i, 2 * target.length - 1, '…');
    return tokens.join('');
  },
};
