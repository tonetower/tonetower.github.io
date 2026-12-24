import { test, expect, type Page } from '@playwright/test';
import { pausePageClock } from '../helpers/fake-time.ts';

const win = { runs: 1, wins: 1, best: 100, fewest: 0 };
const saved = {
  version: 3,
  records: {
    tone: { easy: win, normal: win, hard: win, extreme: win },
    tide: { spelling: { extreme: win }, full: { hard: win, extreme: win } },
  },
};
const visit = (page: Page, name: string) =>
  page.getByRole('button', { name: 'Visit the ' + name, exact: true });
// The seat of honour changes every New Year, so the tests stay in one.
const YEAR = new Date('2026-12-23T12:00:00Z');

test('the story waits behind its button', async ({ page }) => {
  await page.goto('/cantonese/');
  const caption = page.locator('.story-caption');
  await expect(page.locator('#start-adventure')).toBeEnabled();
  await expect(caption).toBeHidden();
  await page.locator('#open-story').click();
  await expect(page.locator('#next-story')).toBeFocused();
  await expect(caption).toContainText('twelve animals race to the gate of heaven');
  await expect(caption).toBeInViewport({ ratio: 0.99 });
  await page.locator('#next-story').click();
  await expect(caption).toContainText('the New Year is late');
  await page.locator('#next-story').click();
  await expect(caption).toContainText('A lantern only lights up');
  await page.locator('#next-story').click();
  await expect(caption).toBeHidden();
  await page.locator('#open-story').click();
  await expect(caption).toContainText('twelve animals');
  await page.locator('#skip-story').click();
  await expect(caption).toBeHidden();
  await expect(page.locator('#open-story')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the Story button tells the story of the chosen game', async ({ page }) => {
  await page.goto('/cantonese/');
  await expect(page.locator('#start-adventure')).toBeEnabled();
  const caption = page.locator('.story-caption');
  const dot = page.locator('#open-story .news-dot');
  const next = page.locator('#next-story');
  await expect(page.locator('#open-story')).toHaveCount(1);
  await page.locator('[data-destination="rail"]').click();
  await expect(dot).toBeVisible();
  await page.locator('#open-story').click();
  await expect(caption).toContainText('Winter won’t end');
  await expect(caption).toHaveAccessibleName('The last train');
  await expect(caption).toBeInViewport({ ratio: 0.99 });
  await next.click();
  await expect(caption).toContainText('made of words');
  // The other game brings its own story, from the beginning.
  await page.locator('[data-destination="tone"]').click();
  await expect(caption).toContainText('twelve animals race');
  await page.locator('[data-destination="rail"]').click();
  await expect(caption).toContainText('Winter won’t end');
  await next.click();
  await next.click();
  await expect(caption).toContainText('leave nobody behind');
  await expect(next).toHaveText('All aboard');
  await next.click();
  await expect(caption).toBeHidden();
  await expect(page.locator('#open-story')).toBeFocused();
  await expect(dot).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('saved completions fill the home, persist, and stay separate for each language', async ({
  page,
}) => {
  await page.clock.setFixedTime(YEAR);
  await page.goto('/cantonese/');
  await expect(page.locator('.mode-cards')).toBeVisible();
  // Nobody has moved in yet, but the sprout is there and knows how to change that.
  await expect(page.locator('.home-friend')).toHaveCount(1);
  await visit(page, 'sprout').click();
  await expect(page.locator('#home-reward-status')).toContainText('on Easy');
  await expect(page.locator('.guest-portrait')).toHaveCount(4);
  await page.evaluate(
    (progress) => localStorage.setItem('soundbound-cantonese-v1', JSON.stringify(progress)),
    saved,
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'Records', exact: true })).toHaveCount(0);
  await expect(page.locator('.site-header [data-nav-page="about"]')).toHaveText('About');
  await expect(page.locator('.home-friend')).toHaveCount(14);
  await expect(page.locator('#map-variants')).not.toContainText('✦');
  await expect(page.locator('#reward-hint')).toHaveCount(0);
  await expect(page.locator('.home-world')).not.toContainText('Saved for');
  await expect(page.locator('.home-world')).not.toContainText('Tower windows remember');
  const home = page.locator('.home-world');
  const homeHeight = () =>
    home.evaluate((node) => (node instanceof HTMLElement ? node.offsetHeight : 0));
  const beforeDialogue = await homeHeight();
  const caption = home.locator('.stage #home-reward-status');
  await visit(page, 'rabbit').click();
  await expect(caption).toContainText('from the moon');
  await expect(caption).toHaveCSS('opacity', '1');
  expect(await homeHeight()).toBe(beforeDialogue);
  const canvas = await page.locator('.map-canvas').elementHandle();
  await page.getByRole('radio', { name: 'Simplified' }).check();
  expect(await canvas.evaluate((node) => node.isConnected)).toBe(true);
  await expect(caption).toContainText('from the moon');
  await visit(page, 'horse').click();
  await expect(caption).toContainText('This is my year');
  await visit(page, 'horse').click();
  await expect(caption).toContainText('A thousand miles');
  expect(await homeHeight()).toBe(beforeDialogue);
  await visit(page, 'dragon').focus();
  await page.keyboard.press('Enter');
  await expect(caption).toContainText('turns its pearl');
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'home');
  await page.locator('[data-destination="rail"]').click();
  await expect(page.locator('#map-variants')).not.toContainText('✦');
  await expect(page.locator('.guest-portrait')).toHaveCount(4);
  // Everybody can be reached with a pointer, however small the picture is.
  for (const [name, line] of [
    ['goat', 'letter'],
    ['monkey', 'peach'],
    ['rooster', 'gong'],
    ['dog', 'lantern'],
    ['pig', 'Dumplings'],
    ['rat', 'list'],
    ['ox', 'drum'],
    ['tiger', 'cymbals'],
    ['snake', 'flute'],
    ['Nian', 'lantern'],
    ['sprout', 'Everybody is home'],
  ]) {
    await visit(page, name).click();
    await expect(caption).toContainText(line);
  }
  await page.locator('#setup-practice').click();
  await page.reload();
  await expect(page.locator('.home-friend')).toHaveCount(14);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/mandarin/');
  await expect(page.locator('.mode-cards')).toBeVisible();
  await expect(page.locator('.home-friend')).toHaveCount(1);
});

test('targets follow drifting friends, hold still for focus, and respect reduced motion', async ({
  page,
}) => {
  await page.clock.install({ time: YEAR });
  await pausePageClock(page);
  await page.addInitScript((progress) => {
    localStorage.setItem('soundbound-cantonese-v1', JSON.stringify(progress));
  }, saved);
  await page.goto('/cantonese/');
  const monkey = visit(page, 'monkey');
  await expect(monkey).toBeVisible();
  const position = () => monkey.evaluate((button) => button.style.left);
  const first = await position();
  await page.clock.runFor(5000);
  expect(await position()).not.toBe(first);
  await monkey.focus();
  const focused = await position();
  await page.clock.runFor(3000);
  expect(await position()).toBe(focused);
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('peach');
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('three thousand years');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(50);
  const still = await position();
  await page.clock.runFor(3000);
  expect(await position()).toBe(still);
});
