import { test, expect, type Page } from '@playwright/test';
import { required } from '../helpers/required.ts';
import { setupGamePage, start } from './game-page.ts';

setupGamePage();

const leave = (page: Page) => page.getByRole('heading', { name: 'Go to Home?' });

test('Back asks before it leaves a run, as often as it is pressed @engines', async ({ page }) => {
  await start(page, 'tide');
  await page.clock.runFor(150);
  await page.locator('#transcription-answer').fill('zz');
  for (let press = 0; press < 3; press++) {
    await page.evaluate(() => history.back());
    await expect(leave(page)).toBeVisible();
    await expect(page).toHaveURL(/cantonese\/$/);
  }
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('#transcription-answer')).toHaveValue('zz');

  // The question also comes back after a reload.
  await page.reload();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.evaluate(() => history.back());
  await expect(leave(page)).toBeVisible();
  await page.getByRole('button', { name: 'End run & go to Home' }).click();
  await expect(page.locator('.mode-cards')).toBeVisible();
});

test('after a run, one press of Back leaves Home for the page before it @engines', async ({
  page,
}) => {
  await page.goto('/cantonese/about/');
  await page.locator('.brand').click();
  await expect(page.locator('.mode-cards')).toBeVisible();
  for (let runs = 0; runs < 2; runs++) {
    await start(page, 'tide');
    await page.clock.runFor(150);
    await page.getByRole('button', { name: 'Pause game' }).click();
    await page.getByRole('button', { name: 'End run & return' }).click();
    await expect(page.locator('.mode-cards')).toBeVisible();
  }
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/cantonese\/about\/$/);
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'about');
});

test('Back from a practice asks, then returns to its settings', async ({ page }) => {
  await page.locator('#setup-practice').click();
  await expect(page).toHaveURL(/cantonese\/practice\//);
  await page.locator('#start-adventure').click();
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'game');
  await page.evaluate(() => history.back());
  await page.getByRole('button', { name: 'End run & go to Practice' }).click();
  await expect(page).toHaveURL(/cantonese\/practice\//);
  await expect(page.locator('#start-adventure-label')).toHaveText('Start Practice');
});

test('nothing covers Start at any width, upright or sideways @engines', async ({ page }) => {
  for (const [width, height] of [
    [320, 568],
    [667, 375],
    [701, 900],
    [851, 393],
    [873, 393],
    [900, 412],
    [932, 430],
    [956, 440],
    [961, 700],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    const start = page.locator('#start-adventure');
    await start.scrollIntoViewIfNeeded();
    const box = required(await start.boundingBox());
    for (const share of [0.05, 0.5, 0.95])
      expect(
        await start.evaluate(
          (button, x) => {
            const { top, height } = button.getBoundingClientRect();
            return button.contains(document.elementFromPoint(x, top + height / 2));
          },
          box.x + box.width * share,
        ),
        `${width} pixels wide, at ${share} of the button`,
      ).toBe(true);
  }
});

test('a phone held sideways is asked to turn, and goes on when it is upright @touch @engines', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Playwright cannot turn the screen of Firefox.');
  const upright = required(page.viewportSize());
  const turned = { width: upright.height, height: upright.width };
  const notice = page.getByRole('heading', { name: 'Turn your phone upright' });
  await page.setViewportSize(turned);
  await start(page, 'tide');
  await expect(notice).toBeVisible();
  for (const name of ['Play sideways', 'End run & return'])
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize(upright);
  await expect(notice).toBeHidden();
  await page.clock.runFor(150);
  await expect(page.locator('#transcription-answer')).toBeEnabled();
  await page.setViewportSize(turned);
  await page.getByRole('button', { name: 'Play sideways' }).click();
  await expect(notice).toBeHidden();
});

test('text on a phone is large enough to read @touch', async ({ page }) => {
  await start(page, 'tone');
  await page.clock.runFor(2200);
  for (const selector of ['.target-label', '.prompt-gloss span', '.brand .site-language']) {
    const size = await page
      .locator(selector)
      .first()
      .evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    expect(size, selector).toBeGreaterThanOrEqual(11);
  }
});

for (const [device, width, height] of [
  ['tablet', 1133, 744],
  ['small tablet', 960, 600],
  ['opened foldable', 720, 619],
  ['wide opened foldable', 841, 701],
  ['nearly square cover screen', 393, 373],
] as const) {
  test(`a sideways ${device} is not asked to turn @touch`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, 'tide');
    await page.clock.runFor(150);
    await expect(page.locator('#transcription-answer')).toBeEnabled();
    await expect(page.locator('.pause-overlay')).toHaveCount(0);
  });
}
