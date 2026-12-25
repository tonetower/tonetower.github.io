import { cantoneseCatalog } from '../../tools/catalog/runtime.ts';
import { required } from '../helpers/required.ts';
import { test, expect } from '@playwright/test';
import { openHeaderMenu } from '../helpers/header-menu.ts';
import { catalog, setupGamePage, singles, start, currentTone, errors } from './game-page.ts';

setupGamePage();

test('Cantonese character style updates the current prompt and carries over to the guide', async ({
  page,
}) => {
  const traditional = page.getByRole('radio', { name: 'Traditional' });
  const simplified = page.getByRole('radio', { name: 'Simplified' });
  await expect(traditional).toBeChecked();
  await page.locator('#setup-practice').click();
  for (const tone of [1, 2, 5, 6]) await page.locator(`[data-practice-tone="${tone}"]`).click();
  await page.locator('#start-adventure').click();
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'game');
  await page.clock.runFor(150);

  const character = page.locator('.word-prompt .prompt-character');
  await expect(character).toHaveAttribute('lang', 'yue-Hant');
  await expect(character).toHaveText(/^[試時]$/);
  const written = await character.innerText();
  const tone = await currentTone(page);
  const door = await page.locator('.tone-door').first().elementHandle();
  const plays = await page.evaluate(() => window.__audioPlays.length);
  await simplified.check();
  await expect(character).toHaveAttribute('lang', 'yue-Hans');
  await expect(character).toHaveText(written === '試' ? '试' : '时');
  expect(await door.evaluate((node) => node.isConnected)).toBe(true);
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(plays);
  await expect(page.locator('.game-layout')).toBeFocused();
  const shortcuts = page.locator('.keyboard, .door-key');
  for (const shortcut of await shortcuts.all()) {
    if (required(page.viewportSize()).width <= 700) await expect(shortcut).toBeHidden();
    else await expect(shortcut).toBeVisible();
  }
  await expect(page.locator('.keyboard')).toHaveText(
    'Choose a tone with the keys shown on its door. Replay with Space or R.',
  );
  for (const key of await page.locator('.keyboard kbd').all()) {
    await expect(key).toHaveCSS('margin-inline-start', '0px');
  }
  await page.keyboard.press(tone);
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
  await expect(page.locator('.tone-door.is-correct')).toHaveCount(1);
  await expect(page.locator('#audio-status')).toHaveText('Correct.');
  await expect(page.locator('.tower-feedback')).toBeHidden();

  await page.goto('/cantonese/guide/');
  await expect(simplified).toBeChecked();
  const reference = page.locator('.guide-tones [data-guide-tone="5"] span[lang]');
  await expect(reference).toHaveText('妇');
  await expect(reference).toHaveAttribute('lang', 'yue-Hans');
  await traditional.check();
  await expect(reference).toHaveText('婦');
  await expect(reference).toHaveAttribute('lang', 'yue-Hant');
});

test('pause and resume buttons keep keyboard activation', async ({ page }) => {
  await start(page, 'tide');
  await page.clock.runFor(150);
  await expect(page.locator('.rail-feedback')).toBeHidden();
  const pause = page.getByRole('button', { name: 'Pause game' });
  await expect(pause).toBeInViewport({ ratio: 1 });
  const { width, height } = required(await pause.boundingBox());
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  await expect(page.locator('.game-readout')).toHaveCSS('clip-path', 'inset(50%)');
  const plays = () => page.evaluate(() => window.__audioPlays.length);
  const before = await plays();
  await pause.press('Space');
  await expect(page.locator('#resume-game')).toBeFocused();
  expect(await plays()).toBe(before);
  await page.locator('#resume-game').press('Enter');

  await expect(page.locator('#transcription-answer')).toBeFocused();
});

test('header navigation pauses an unfinished run and confirms the full destination @engines', async ({
  page,
}) => {
  await start(page, 'tide');
  await page.clock.runFor(150);
  const input = page.locator('#transcription-answer');
  await input.fill('zz');
  const clock = page.locator('#countdown');
  const remaining = await clock.textContent();
  const resume = page.getByRole('button', { name: 'Resume' });

  await page.locator('#replay-word').focus();
  await page.keyboard.down('Space');
  await page.locator('.brand').click();
  await page.keyboard.up('Space');
  await expect(page.getByRole('heading', { name: 'Go to Home?' })).toBeVisible();
  await expect(resume).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'End run & go to Home' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(resume).toBeFocused();
  await page.clock.runFor(5000);
  await expect(clock).toHaveText(`${Number.parseInt(required(remaining), 10) - 5}s`);
  await expect(page).toHaveURL(/cantonese\/$/);
  await resume.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('zz');

  await openHeaderMenu(page);
  await page.locator('#learn').press('Enter');
  await expect(page.getByRole('heading', { name: 'Go to Jyutping guide?' })).toBeVisible();
  await page.getByRole('button', { name: 'End run & go to Jyutping guide' }).press('Enter');
  await expect(page).toHaveURL(/cantonese\/guide\/$/);
  await expect(page.getByRole('heading', { name: 'Jyutping guide', exact: true })).toBeFocused();
});

test('Skyrail reload restores the game and charges an expired prompt only once @desktop', async ({
  page,
}) => {
  test.setTimeout(60000);
  await start(page, 'tide');
  await page.clock.runFor(150);
  const prompt = await page.locator('.is-target .prompt-character').innerText();
  await page.clock.runFor(5000);
  await page.reload();
  const resume = page.getByRole('button', { name: 'Resume', exact: true });
  await expect(resume).toBeFocused();
  await expect(page.locator('.is-target .prompt-character')).toHaveText(prompt);
  await expect(page.locator('#countdown')).toHaveText('7s');
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(0);
  await resume.click();
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(1);
  await expect(page.locator('#countdown')).toHaveText('7s');

  await page.reload();
  await expect(resume).toBeVisible();
  await page.clock.runFor(8000);
  await expect(resume).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'timeout');
  await expect(page.locator('#countdown')).toHaveText('0s');
  await expect(page.locator('.game-readout')).toContainText('3 of 4 lives remaining');
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'timeout');
  await expect(resume).toBeHidden();
  await expect(page.locator('.game-readout')).toContainText('3 of 4 lives remaining');

  await page.getByRole('button', { name: 'Pause game' }).click();
  await page.getByRole('button', { name: 'End run & return' }).click();
  await page.reload();
  await expect(page.locator('#start-adventure')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume run' })).toBeHidden();
});

test('reloading a Tower prompt restores the game and waits for Resume before playing @desktop', async ({
  page,
}) => {
  await start(page, 'tone');
  await page.clock.runFor(2200);
  const prompt = await page.locator('.is-target .prompt-character').innerText();
  const choices = page.locator('.tone-door');
  const originalChoices = await choices.allTextContents();

  await page.reload();
  const resume = page.getByRole('button', { name: 'Resume', exact: true });
  await expect(resume).toBeFocused();
  await expect(page.locator('.is-target .prompt-character')).toHaveText(prompt);
  await expect(choices).toHaveText(originalChoices);
  await page.clock.runFor(2200);
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(0);
  await resume.click();
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(1);
  await expect(choices.first()).toBeEnabled();
});

test('a finished Skyrail run keeps its end screen when hidden and returns Home on reload @desktop', async ({
  page,
}) => {
  // Extreme asks for whole words from the first bridge, so it needs more than one of them.
  await page.route('**/catalogs/yue.json', (route) =>
    route.fulfill({
      json: cantoneseCatalog({
        ...catalog,
        words: singles.map((word) => ({
          ...word,
          syllables: [...word.syllables, ...word.syllables],
        })),
        recordings: catalog.recordings.filter((recording) => recording.wordId !== 'morning'),
      }),
    }),
  );
  await page.reload();
  await page.locator('.mode-card[data-destination="rail"]').click();
  await page.locator('[data-difficulty="extreme"]').click();
  await page.locator('#start-adventure').click();
  await page.clock.runFor(12000);
  await page.locator('#continue-game').click();
  await page.clock.runFor(150);
  await page.getByRole('button', { name: 'Pause game' }).click();
  const pause = page.locator('.pause-overlay');
  await expect(pause).toBeVisible();
  await page.clock.runFor(12000);
  const endTitle = page.locator('#run-end-title');
  await expect(pause).toHaveCount(0);
  await expect(endTitle).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(pause).toHaveCount(0);
  await expect(endTitle).toBeFocused();
  await expect(page.locator('#ending-home')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Pause game' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(pause).toHaveCount(0);

  await page.reload();
  await expect(page.locator('.mode-cards')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume run' })).toHaveCount(0);
  await expect(pause).toHaveCount(0);
});

test('an unfinished Tower run can be reopened, kept, or discarded from Home @engines', async ({
  page,
  context,
}) => {
  await start(page, 'tone');
  await page.clock.runFor(2200);
  const tone = await currentTone(page);
  const wrong = page.locator(`[data-tone]:not([data-tone="${tone}"])`).first();
  const wrongTone = await wrong.getAttribute('data-tone');
  await wrong.click();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'wrong');
  const url = page.url();
  const pageErrors = required(errors.get(page));
  await page.close();

  const reopened = await context.newPage();
  reopened.on('pageerror', (error) => pageErrors.push(error.message));
  await reopened.goto(url);
  const resume = reopened.getByRole('button', { name: 'Resume run' });
  await expect(resume).toBeVisible();
  await reopened.locator('#start-adventure').click();
  await reopened.getByRole('button', { name: 'Keep saved run' }).click();
  await resume.click();
  await expect(reopened.locator('#app')).toHaveAttribute('data-outcome', 'wrong');
  await expect(reopened.locator('.tone-door.is-wrong')).toHaveAttribute(
    'data-tone',
    required(wrongTone),
  );
  await expect(reopened.locator('.game-readout')).toContainText('3 of 4 lives remaining');

  await reopened.goto('about:blank');
  await reopened.goto(url);
  await reopened.locator('#start-adventure').click();
  await reopened.getByRole('button', { name: 'Start new run' }).click();
  await expect(reopened.locator('.game-readout')).toContainText('4 of 4 lives remaining');
  await reopened.goto('about:blank');
  await reopened.goto(url);
  await reopened.getByRole('button', { name: 'Discard run' }).click();
  await expect(resume).toBeHidden();
  await reopened.reload();
  await expect(resume).toBeHidden();
});
