import { challenges, RAIL_DIFFICULTIES, RAIL_PACE, TONE_VARIANTS } from '../game/game-core.ts';
import { textLanguage } from '../languages/text-language.ts';
import type { LanguageProfile, Progress, Challenge } from '../types.ts';
import { queryAll, required, escape } from './dom.ts';

const titleCase = (value: string) => value[0].toUpperCase() + value.slice(1);
const difficultyName = (d: string) => titleCase(d || 'normal');
const heartPreview = (count: number) =>
  '<span class="difficulty-hearts" role="img" aria-label="' +
  count +
  ' ' +
  (count === 1 ? 'life' : 'lives') +
  '">' +
  Array.from(
    { length: count },
    () =>
      '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M10 20C4 15.5 1 12 1 7.6 1 4 3.3 2 5.8 2 7.7 2 9.2 3 10 4.7 10.8 3 12.3 2 14.2 2 16.7 2 19 4 19 7.6 19 12 16 15.5 10 20Z"/></svg>',
  ).join('') +
  '</span>';

// What makes one level of Skyrail harder than the other
function railPace(difficulty: string) {
  const { seconds, wholeFrom } = RAIL_PACE[difficulty];
  return `${seconds[0]} seconds for a word at first, ${seconds.at(-1)} near the end. ${
    wholeFrom ? `Whole words after bridge ${wholeFrom}.` : 'Whole words from the first bridge.'
  }`;
}

export function bindGameSetup(
  variants: HTMLElement,
  challenge: Challenge,
  profile: LanguageProfile,
  settings: Progress['settings'],
  refresh: () => void,
) {
  const rail = challenge === 'tide';
  const key = rail ? 'tideVariant' : 'toneVariant';
  const variant = settings[key];
  const selectedDifficulty = rail ? settings.tideDifficulty : variant;
  variants.innerHTML = /* HTML */ `<div
      class="difficulty-options"
      role="group"
      aria-label="${rail ? 'Skyrail difficulty' : 'Tower difficulty'}"
    >
      ${Object.entries(rail ? RAIL_DIFFICULTIES : TONE_VARIANTS)
        .map(
          ([difficulty, lives]) =>
            `<button type="button" ${rail ? 'data-difficulty' : 'data-variant'}="${difficulty}" aria-pressed="${difficulty === selectedDifficulty}">${difficultyName(difficulty)}${heartPreview(lives)}</button>`,
        )
        .join('')}
    </div>
    ${
      rail
        ? /* HTML */ `<p class="rail-pace">${railPace(selectedDifficulty)}</p>
            <div class="answer-variants" role="group" aria-label="Answer style">
              ${challenges.tide.variants
                .map(
                  (v) =>
                    `<button type="button" data-variant="${v}" aria-pressed="${v === variant}">${v === 'full' ? 'With tones' : 'Without tones'}</button>`,
                )
                .join('')}
            </div>
            <div class="skyrail-example">
              ${profile.concealWord ? 'Hear' : ''}
              <span lang="${escape(textLanguage(profile, settings.script))}"
                >${escape(profile.example.text)}</span
              ><span>
                → ${profile.concealWord ? 'type' : ''}
                ${
                  variant === 'full'
                    ? profile.format(profile.example.parts.join(' '))
                    : profile.example.parts.map((part) => profile.withoutTones(part)).join(' ')
                }
              </span>
            </div>`
        : ''
    }`;
  queryAll(variants, '[data-variant]').forEach(
    (b) =>
      (b.onclick = () => {
        settings[key] = b.dataset.variant ?? 'normal';
        refresh();
        required(variants, '[data-variant="' + b.dataset.variant + '"]').focus({
          preventScroll: true,
        });
      }),
  );
  queryAll(variants, '[data-difficulty]').forEach(
    (b) =>
      (b.onclick = () => {
        settings.tideDifficulty = b.dataset.difficulty ?? 'normal';
        refresh();
        required(variants, '[data-difficulty="' + b.dataset.difficulty + '"]').focus({
          preventScroll: true,
        });
      }),
  );
}
