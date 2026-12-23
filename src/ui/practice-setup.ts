import type { LanguageProfile, ExerciseConfig, Progress, Challenge } from '../types.ts';
import { requireProfile } from '../languages/profile.ts';
import { toneDefinition, toneLabel, toneSymbolMarkup } from './tone-presentation.ts';
import { defaultPractice } from '../game/game-core.ts';
import { escape, query, queryAll } from './dom.ts';

function practiceSetupMarkup(config: ExerciseConfig, profile: LanguageProfile) {
  requireProfile(profile);
  const options = (entries: (readonly [string | number, string])[], value: string | number) =>
    entries
      .map(
        ([key, label]) =>
          /* HTML */ `<option value="${key}" ${String(key) === String(value) ? 'selected' : ''}>
            ${label}
          </option>`,
      )
      .join('');
  const tone = config.challenge === 'tone';
  const numbered = profile.toneNotation === 'numbers';
  // What has to be typed for the example word. A single syllable is one that has a tone to type.
  const toned = Math.max(
    0,
    profile.example.parts.findIndex((part) => profile.withoutTones(part) !== part),
  );
  const typed = (variant: string, target: string) => {
    const parts = profile.example.parts.map((part) => {
      const value = profile.practiceSpelling(part, config.spellingFocus);
      if (variant === 'full') return value;
      return profile.concealWord ? profile.withoutTones(value) : value.replace(/[0-9]/g, '');
    });
    return target === 'whole' ? parts.join(' ') : parts[toned];
  };
  const choice = (setting: 'variant' | 'target', value: string, label: string, example: string) =>
    `<button type="button" data-practice-choice="${setting}" value="${value}" aria-pressed="${config[setting] === value}">${label} <small>${escape(example)}</small></button>`;
  const answerStyle = `<div class="answer-variants" role="group" aria-label="Answer style">${choice('variant', 'spelling', 'Without tones', typed('spelling', config.target))}${choice('variant', 'full', 'With tones', typed('full', config.target))}</div>`;
  const wordLength = `<div class="answer-variants" role="group" aria-label="Word length">${choice('target', 'whole', 'Whole words', typed(config.variant, 'whole'))}${choice('target', 'highlighted', 'One syllable', typed(config.variant, 'highlighted'))}</div>`;
  return /* HTML */ `<div class="practice-setup">
    ${
      tone
        ? /* HTML */ `<fieldset class="practice-tones">
              <legend>Tones to practise</legend>
              <div
                class="practice-tone-options${numbered ? ' practice-tone-options--numbered' : ''}"
              >
                ${profile.tones
                  .map((t, index) => {
                    const definition = toneDefinition(profile, t);
                    return /* HTML */ `<button
                      type="button"
                      data-practice-tone="${t}"
                      aria-label="${escape(toneLabel(profile, t))}"
                      aria-pressed="${config.tones.includes(t)}"
                      ${numbered ? `aria-describedby="practice-pitch-${index}"` : ''}
                      ${config.tones.length === 2 && config.tones.includes(t) ? 'disabled' : ''}
                    >
                      ${numbered ? '' : toneSymbolMarkup(profile, t)}
                      <span class="practice-tone-label">${escape(definition.label)}</span>
                      ${numbered ? `<span class="practice-tone-description" id="practice-pitch-${index}">${escape(definition.description)}</span>` : ''}
                    </button>`;
                  })
                  .join('')}
              </div>
              <p>Select at least two tones.</p>
            </fieldset>
            <label
              >Doors per question<select data-practice-setting="choices">
                ${options(
                  profile.choiceCounts
                    .filter((n) => n <= config.tones.length)
                    .map((n) => [n, n + ' doors']),
                  config.choices,
                )}
              </select></label
            >`
        : /* HTML */ `${
            profile.spellingFocuses.length > 1
              ? /* HTML */ `<label
                  >What to practise<select data-practice-setting="spellingFocus">
                    ${options(
                      [
                        ...profile.spellingFocuses.map(
                          (focus) =>
                            [
                              focus,
                              focus === 'full'
                                ? 'Full spelling'
                                : focus === 'initials'
                                  ? 'Initials only'
                                  : 'Finals only',
                            ] as const,
                        ),
                      ],
                      config.spellingFocus,
                    )}
                  </select></label
                >`
              : ''
          }`
    }<label class="practice-session-length"
      >Session length<select data-practice-setting="length">
        ${options(
          [
            [10, '10'],
            [20, '20'],
            [50, '50'],
            ['endless', 'Unlimited'],
          ],
          config.length,
        )}
      </select></label
    >${tone ? '' : answerStyle + wordLength}
  </div>`;
}

export function practiceConfigsFor(profile: LanguageProfile, progress: Progress) {
  return Object.fromEntries(
    (['tone', 'tide'] as const).map((challenge): [Challenge, ExerciseConfig] => {
      const saved = progress.settings.practice[challenge];
      return [
        challenge,
        {
          ...defaultPractice(challenge, profile),
          ...saved,
          challenge,
          format: 'drill',
          start: 1,
          spellingFocus: saved.spellingFocus || 'full',
          content: challenge === 'tide' ? 'mixed' : profile.practiceToneContent,
          target:
            challenge === 'tide'
              ? saved.singleSyllableOnly === true
                ? 'highlighted'
                : 'whole'
              : 'highlighted',
          lives: 'unlimited',
          timer: 'off',
          focusIds: [],
        },
      ];
    }),
  );
}
export function bindPracticeSetup(
  variants: HTMLElement,
  config: ExerciseConfig,
  profile: LanguageProfile,
  save: () => void,
) {
  variants.innerHTML = practiceSetupMarkup(config, profile);
  queryAll(variants, '[data-practice-tone]').forEach(
    (button) =>
      (button.onclick = () => {
        const tone = profile.tones.find((t) => String(t) === button.dataset.practiceTone);
        if (tone === undefined) return;
        config.tones = config.tones.includes(tone)
          ? config.tones.filter((t) => t !== tone)
          : [...config.tones, tone].sort(
              (a, b) => profile.tones.indexOf(a) - profile.tones.indexOf(b),
            );
        if (config.choices > config.tones.length)
          config.choices = profile.choiceCounts.filter((n) => n <= config.tones.length).at(-1) ?? 2;
        save();
        query(variants, '[data-practice-tone="' + tone + '"]')!.focus({ preventScroll: true });
      }),
  );
  queryAll(variants, '[data-practice-choice]').forEach((button) => {
    button.onclick = () => {
      const value = button.getAttribute('value');
      if (value === 'spelling' || value === 'full') config.variant = value;
      if (value === 'whole' || value === 'highlighted') {
        config.target = value;
        config.singleSyllableOnly = value === 'highlighted';
      }
      save();
      query(variants, `[data-practice-choice][value="${value}"]`)!.focus({ preventScroll: true });
    };
  });
  queryAll(variants, '[data-practice-setting]').forEach(
    (input) =>
      (input.onchange = () => {
        const key = input.dataset.practiceSetting;
        if (key === 'length')
          config.length = input.value === 'endless' ? 'endless' : Number(input.value);
        else if (key === 'choices') config.choices = Number(input.value);
        else if (
          key === 'spellingFocus' &&
          (input.value === 'initials' || input.value === 'finals' || input.value === 'full')
        )
          config.spellingFocus = input.value;
        save();
        query(variants, '[data-practice-setting="' + key + '"]')!.focus({ preventScroll: true });
      }),
  );
}
export function practiceDrill(config: ExerciseConfig): ExerciseConfig {
  return {
    ...config,
    variant: config.challenge === 'tone' ? 'normal' : config.variant,
    practice: true,
    format: 'drill',
    start: 1,
    lives: 'unlimited',
    timer: 'off',
  };
}
