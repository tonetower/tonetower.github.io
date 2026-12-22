import { test, expect } from '@playwright/test';
import { pausePageClock } from '../helpers/fake-time.ts';

const win = { runs: 1, wins: 1, best: 100, fewest: 0 };
const saved = {
  version: 3,
  records: {
    tone: { easy: win, normal: win, hard: win, extreme: win },
    tide: { spelling: { easy: win, normal: win }, full: { hard: win, extreme: win } },
  },
};

test('saved completions decorate home, persist, and stay separate for each language', async ({
  page,
}) => {
  await page.goto('/cantonese/');
  await expect(page.locator('.mode-cards')).toBeVisible();
  await page.evaluate(
    (progress) => localStorage.setItem('soundbound-cantonese-v1', JSON.stringify(progress)),
    saved,
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'Records', exact: true })).toHaveCount(0);
  await expect(page.locator('.site-header [data-nav-page="about"]')).toHaveText('About');
  await expect(page.locator('.home-friend')).toHaveCount(8);
  await expect(page.locator('#map-variants')).not.toContainText('✦');
  await expect(page.locator('#reward-hint')).toHaveCount(0);
  await expect(page.locator('.home-world')).not.toContainText('Saved for');
  await expect(page.locator('.home-world')).not.toContainText('Tower windows remember');
  const home = page.locator('.home-world');
  const homeHeight = () =>
    home.evaluate((node) => (node instanceof HTMLElement ? node.offsetHeight : 0));
  const beforeDialogue = await homeHeight();
  const caption = home.locator('.stage #home-reward-status');
  const rabbit = page.getByRole('button', { name: 'Visit the moon rabbit' });
  await rabbit.click();
  await expect(caption).toContainText('packed my mortar');
  await expect(caption).toHaveCSS('opacity', '1');
  expect(await homeHeight()).toBe(beforeDialogue);
  const canvas = await page.locator('.map-canvas').elementHandle();
  await page.getByRole('radio', { name: 'Simplified' }).check();
  expect(await canvas.evaluate((node) => node.isConnected)).toBe(true);
  await expect(page.locator('#home-reward-status')).toContainText('packed my mortar');
  await page.getByRole('button', { name: 'Pet the rooftop cat' }).click();
  await expect(page.locator('#home-reward-status')).toContainText('stretches and purrs');
  expect(await homeHeight()).toBe(beforeDialogue);
  await page.getByRole('button', { name: 'Wake the jade dragon' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('opens one eye');
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'home');
  await page.locator('[data-destination="rail"]').click();
  await expect(page.locator('#map-variants')).not.toContainText('✦');
  const conductor = page.getByRole('button', { name: 'Wave to the conductor' });
  await conductor.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('green flag');
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('part of the uniform');
  await page.getByRole('button', { name: 'Greet the stationmaster' }).click();
  await expect(page.locator('#home-reward-status')).toContainText('takes a bow');
  await page.getByRole('button', { name: 'Call the great koi' }).click();
  await expect(page.locator('#home-reward-status')).toContainText('bubble');
  await page.getByRole('button', { name: 'Talk to the cloud monkey' }).click();
  await expect(page.locator('#home-reward-status')).toContainText('Hard Skyrail');
  await page.getByRole('button', { name: 'Greet the little Nian' }).click();
  await expect(page.locator('#home-reward-status')).toContainText('Hard Tower');
  await page.locator('#setup-practice').click();
  await page.reload();
  await expect(page.locator('.home-friend')).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/mandarin/');
  await expect(page.locator('.mode-cards')).toBeVisible();
  await expect(page.locator('.home-friend')).toHaveCount(0);
});

test('cat targets follow roaming sprites, hold still for focus, and respect reduced motion', async ({
  page,
}) => {
  await page.clock.install();
  await pausePageClock(page);
  await page.addInitScript(
    (progress) => localStorage.setItem('soundbound-cantonese-v1', JSON.stringify(progress)),
    saved,
  );
  await page.goto('/cantonese/');
  const cat = page.getByRole('button', { name: 'Pet the rooftop cat' });
  await expect(cat).toBeVisible();
  const position = () => cat.evaluate((button) => button.style.left);
  const first = await position();
  await page.clock.runFor(10000);
  expect(await position()).not.toBe(first);
  // The cat is in the middle of its walk now, so a few seconds would show any step.
  await cat.focus();
  const focused = await position();
  await page.clock.runFor(3000);
  expect(await position()).toBe(focused);
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('Normal Tower');
  await page.keyboard.press('Enter');
  await expect(page.locator('#home-reward-status')).toContainText('tiny moon');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(50);
  const still = await position();
  await page.clock.runFor(3000);
  expect(await position()).toBe(still);
});
