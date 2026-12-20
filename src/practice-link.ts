import type { ExerciseConfig, LanguageProfile } from './types.ts';
import { defaultPractice } from './game/game-core.ts';

// Public vocabulary and defaults are independent of saved preferences and UI labels.
const keys = ['mode', 'tones', 'choices', 'focus', 'includeTones', 'single', 'length'];
export function linkedPractice(
  params: URLSearchParams,
  profile: LanguageProfile,
): ExerciseConfig | undefined {
  if (keys.some((key) => params.getAll(key).length > 1)) return;
  const mode = params.get('mode');
  if (mode !== 'tone' && mode !== 'spelling') return;
  const challenge = mode === 'tone' ? 'tone' : 'tide';
  if (!profile.challenges.includes(challenge)) return;
  const config = defaultPractice(challenge, profile);
  const length = params.get('length') ?? '20';
  if (!['10', '20', '50', 'endless'].includes(length)) return;
  config.length = length === 'endless' ? length : Number(length);
  if (mode === 'tone') {
    if (params.has('tones')) {
      const requested = params.get('tones')?.normalize().split(',') ?? [];
      config.tones = profile.tones.filter((tone) => requested.includes(String(tone)));
      if (config.tones.length < 2 || config.tones.length !== requested.length) return;
    }
    const choices = params.get('choices') ?? '2';
    const count = profile.choiceCounts.find((n) => String(n) === choices);
    if (!count || count > config.tones.length) return;
    config.choices = count;
  } else {
    const focus = params.get('focus') ?? 'full';
    const selected = profile.spellingFocuses.find((value) => value === focus);
    if (!selected) return;
    const includeTones = params.get('includeTones') ?? '0';
    const single = params.get('single') ?? '0';
    if (!['0', '1'].includes(includeTones) || !['0', '1'].includes(single)) return;
    config.content = 'mixed';
    config.spellingFocus = selected;
    config.variant = includeTones === '1' ? 'full' : 'spelling';
    config.singleSyllableOnly = single === '1';
    config.target = config.singleSyllableOnly ? 'highlighted' : 'whole';
  }
  return config;
}

export function practiceSearch(search: string, config?: ExerciseConfig) {
  const params = new URLSearchParams(search);
  for (const key of keys) params.delete(key);
  if (config) {
    if (config.challenge === 'tone') {
      params.set('mode', 'tone');
      params.set('tones', config.tones.join(','));
      if (config.choices !== 2) params.set('choices', String(config.choices));
    } else {
      params.set('mode', 'spelling');
      if (config.spellingFocus !== 'full') params.set('focus', config.spellingFocus);
      if (config.variant === 'full') params.set('includeTones', '1');
      if (config.singleSyllableOnly) params.set('single', '1');
    }
    if (config.length !== 20) params.set('length', String(config.length));
  }
  return params.toString().replaceAll('%2C', ',');
}
