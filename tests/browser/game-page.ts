import { cantoneseCatalog, withSimplifiedCantonese } from '../../tools/catalog/runtime.ts';
import { test, expect } from '@playwright/test';
import { pausePageClock } from '../helpers/fake-time.ts';

// Keep smoke tests independent of downloads and speakers. Real recording playback
// still needs a quick check on a phone, particularly for browser audio permissions.
export const singles = ['詩', '史', '試', '時', '市', '事'].map((character, i) => ({
  id: `si${i + 1}`,
  gloss: 'example',
  syllables: [{ character, jyutping: `si${i + 1}`, tone: i + 1 }],
}));
export const words = [
  ...singles,
  {
    id: 'morning',
    gloss: 'good morning',
    syllables: [
      { character: '早', jyutping: 'zou2', tone: 2 },
      { character: '晨', jyutping: 'san4', tone: 4 },
    ],
  },
];
export const catalog = {
  version: 1,
  words,
  recordings: [
    ...words.map((word) => ({ id: word.id, wordId: word.id, audio: `audio/${word.id}.mp3` })),
    ...singles.map((word) => ({
      id: `anchor-${word.id}`,
      wordId: word.id,
      audio: `audio/${word.id}.mp3`,
      anchor: true,
    })),
  ],
};
export const errors = new WeakMap<import('@playwright/test').Page, string[]>();

export function setupGamePage() {
  test.beforeEach(async ({ page }) => {
    const pageErrors: string[] = [];
    errors.set(page, pageErrors);
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.clock.install();
    await page
      .context()
      .route('**/catalogs/yue.json', (route) =>
        route.fulfill({ json: withSimplifiedCantonese(cantoneseCatalog(catalog)) }),
      );
    await page.context().addInitScript(() => {
      window.__audioPlays = [];
      Object.assign(window, {
        Audio: class {
          src: string = '';
          end?: number;
          onended?: () => void;
          constructor(src: string) {
            this.src = src;
          }
          load() {}
          removeAttribute(name: string) {
            if (name === 'src') this.src = '';
          }
          pause() {
            clearTimeout(this.end);
          }
          play() {
            window.__audioPlays.push(this.src);
            this.end = window.setTimeout(() => this.onended?.(), window.__audioEndDelay ?? 100);
            return Promise.resolve();
          }
        },
      });
    });
    await page.goto('/cantonese/');
    await expect(page.locator('.mode-cards')).toBeVisible();
    await pausePageClock(page);
  });

  test.afterEach(async ({ page }) => {
    expect(errors.get(page)).toEqual([]);
  });
}
export async function start(page: import('@playwright/test').Page, world: string) {
  await page.locator(`.mode-card[data-destination="${world === 'tide' ? 'rail' : world}"]`).click();
  await page.locator('#start-adventure').click();
  await expect(page.locator('#app')).toHaveAttribute('data-world', world);
}

export async function currentTone(page: import('@playwright/test').Page) {
  const character = await page.locator('.is-target .prompt-character').innerText();
  return String(
    words.flatMap((word) => word.syllables).find((s) => s.character === character)?.tone,
  );
}

export async function expectNoOverflow(page: import('@playwright/test').Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}
