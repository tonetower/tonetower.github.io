import { test, expect } from '@playwright/test';
import { openHeaderMenu } from '../helpers/header-menu.js';
for (const base of [
  'http://127.0.0.1:4176/',
  'http://127.0.0.1:4177/release-check/renamed-project/',
]) {
  test(
    'static About links work with JavaScript disabled at ' + new URL(base).pathname,
    async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      try {
        const page = await context.newPage();
        await page.goto(base + 'cantonese/about/');
        await expect(page.getByRole('region', { name: 'Recordings' })).toBeVisible();
        await page
          .getByRole('region', { name: 'Other languages' })
          .getByRole('link', { name: 'Play Tone Tower in Vietnamese' })
          .click();
        await expect(page).toHaveURL(base + 'vietnamese/');
      } finally {
        await context.close();
      }
    },
  );

  for (const language of ['cantonese', 'mandarin', 'vietnamese'])
    test(
      'built ' + language + ' routes, assets and playback resolve at ' + new URL(base).pathname,
      async ({ page }) => {
        const errors = [],
          failed = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('response', (r) => {
          if (r.status() >= 400) failed.push(r.url());
        });
        await page.addInitScript(() => {
          window.__audioPlays = [];
          window.Audio = class {
            constructor(src) {
              this.src = src;
            }
            load() {}
            pause() {
              clearTimeout(this.end);
            }
            play() {
              window.__audioPlays.push(this.src);
              this.end = setTimeout(() => this.onended?.(), 30);
              return Promise.resolve();
            }
          };
        });
        await page.goto(base);
        await expect(page.locator('.language-card--mandarin')).toBeVisible();
        expect(
          await page.evaluate(
            () =>
              performance
                .getEntriesByType('resource')
                .filter(({ name }) => /\/(?:app-[^/]+\.js|catalogs\/|audio\/)|umami\.is/.test(name))
                .length,
          ),
        ).toBe(0);
        await expect(page.locator('.language-card--vietnamese')).toBeVisible();
        await page.goto(base + language + '/guide/');
        await expect(page.locator('.info-page h1')).toBeVisible();
        const icons = page.locator('link[rel="icon"]');
        const iconURLs = () => icons.evaluateAll((nodes) => nodes.map((icon) => icon.href));
        const guideIcons = await iconURLs();
        expect(guideIcons).toHaveLength(2);
        for (const url of guideIcons) expect((await page.request.get(url)).ok()).toBe(true);
        if (language === 'mandarin') {
          await expect(page.locator('.info-page h1')).toHaveText('Pinyin guide');
          await page.locator('[data-guide-word="commons-124599289"]').click();
          const guideAudio = await page.evaluate(() => window.__audioPlays.at(-1));
          expect(guideAudio).toBe(base + 'audio/cmn/commons-124599289.mp3');
          expect((await page.request.get(guideAudio)).status()).toBe(200);
          for (const tone of [1, 2, 3, 4]) {
            await page.locator('.guide-tones [data-guide-tone="' + tone + '"]').click();
            await expect
              .poll(() => page.evaluate(() => window.__audioPlays.at(-1)))
              .toContain(base + 'audio/cmn/commons-83387745-ma' + tone + '-');
            const toneAudio = await page.evaluate(() => window.__audioPlays.at(-1));
            const response = await page.request.get(toneAudio);
            expect(response.status()).toBe(200);
            expect(response.headers()['content-type']).toMatch(/^audio\/mpeg/);
          }
        }
        if (language === 'vietnamese') {
          await expect(page.getByRole('heading', { name: 'Six tones, five marks' })).toBeVisible();
          await page.locator('[data-guide-tone="ngã"]').click();
          const guideAudio = await page.evaluate(() => window.__audioPlays.at(-1));
          expect(guideAudio).toBe(base + 'audio/vi/tuananh-mai4-mai4.mp3');
          expect((await page.request.get(guideAudio)).status()).toBe(200);
        }
        await page.locator('.brand').click();
        await expect(page.locator('#start-adventure')).toBeVisible();
        expect(await iconURLs()).toEqual(guideIcons);
        await expect(page.locator('.site-header [data-nav-page="about"]')).toHaveText('About');
        await expect(page.locator('#progress, #reward-hint')).toHaveCount(0);
        await expect(page.locator('.home-world')).not.toContainText('Tower windows remember');
        await expect(page.locator('.home-world')).not.toContainText('Saved for');
        await page.evaluate((language) => {
          localStorage.setItem(
            'soundbound-' + language + '-v1',
            JSON.stringify({
              version: 3,
              records: { tone: { normal: { runs: 1, wins: 1, best: 100, fewest: 0 } } },
            }),
          );
        }, language);
        await page.reload();
        await expect(page.getByRole('button', { name: 'Pet the rooftop cat' })).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(base + language + '/guide/');
        await page.goForward();
        await expect(page).toHaveURL(base + language + '/');
        expect(await iconURLs()).toEqual(guideIcons);
        await openHeaderMenu(page);
        await page.locator('.site-header [data-nav-page="about"]').click();
        await expect(page).toHaveURL(base + language + '/about/');
        expect(await iconURLs()).toEqual(guideIcons);
        await page.goto(base + language + '/about/');
        expect(await iconURLs()).toEqual(guideIcons);
        await expect(page.locator('.about-page h1')).toHaveText('About Tone Tower');
        await page.getByText('Data and software credits').click();
        const license = page.getByRole('link', { name: 'MIT licensed code' });
        await expect(license).toHaveAttribute('href', base + 'LICENSE');
        await expect(page.getByRole('link', { name: 'DM Sans font licence' })).toHaveAttribute(
          'href',
          base + 'assets/fonts/DMSans-LICENSE.txt',
        );
        const otherLanguages = page.getByRole('region', { name: 'Other languages' });
        for (const other of ['cantonese', 'mandarin', 'vietnamese'].filter(
          (value) => value !== language,
        ))
          await expect(
            otherLanguages.getByRole('link', { name: new RegExp(other, 'i') }),
          ).toHaveAttribute('href', base + other + '/');
        await page.goto(base + language + '/practice/');
        await expect(page.locator('#start-adventure')).toBeVisible();
        if (language !== 'vietnamese')
          await page.locator('[data-mode-card][data-destination="rail"]').click();
        else await expect(page.locator('[data-destination="rail"]:visible')).toHaveCount(0);
        await page.locator('#setup-practice').click();
        await page.locator('#start-adventure').click();
        await expect(
          page.locator(language === 'vietnamese' ? '.tone-door' : '#check-answer').first(),
        ).toBeEnabled();
        const audio = await page.evaluate(() => window.__audioPlays.at(-1));
        expect(audio.startsWith(base + 'audio/')).toBe(true);
        const response = await page.request.get(audio);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toMatch(/^audio\/mpeg/);
        expect((await response.body()).length).toBeGreaterThan(1000);
        if (language === 'vietnamese') {
          const catalog = await (await page.request.get(base + 'catalogs/vi.json')).json();
          const recording = catalog.recordings.find((row) => base + row.audio === audio);
          const target = await page
            .locator('.prompt-syllable')
            .evaluateAll((nodes) =>
              nodes.findIndex((node) => node.classList.contains('is-target')),
            );
          await page
            .locator('.tone-door[data-tone="' + recording.realizedTones[target] + '"]')
            .click();
          await expect(page.locator('.game-progress-label')).toContainText('1 / 20');
          await expect(page.locator('.recording-report')).toHaveCount(0);
        }
        expect(errors).toEqual([]);
        expect(failed).toEqual([]);
      },
    );
}

// Serve local build bytes under the production origin. No request leaves this fixture.
async function analyticsSite(page, { blocked = false } = {}) {
  const requests = [];
  await page.addInitScript(() => {
    window.Audio = class {
      load() {}
      pause() {}
      play() {
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
    };
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://tonetower.github.io') {
      const response = await page.request.get('http://127.0.0.1:4176' + url.pathname);
      return route.fulfill({ response });
    }
    requests.push(url.href);
    if (blocked || url.href !== 'https://cloud.umami.is/script.js') return route.abort();
    return route.fulfill({
      contentType: 'application/javascript',
      body: `
      window.events = [];
      const website = document.currentScript.dataset.websiteId;
      window.umami = {track: async prepare => window.events.push(prepare({
        website,
        url: location.href, referrer: document.referrer, id: 'excluded', title:'private'
      }))};`,
    });
  });
  return requests;
}

test('analytics sends only canonical routes and opt-out persists across languages', async ({
  page,
}) => {
  const requests = await analyticsSite(page);
  await page.goto('https://tonetower.github.io/cantonese/practice/?secret=1#private', {
    referer: 'https://example.org/private?token=1',
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const events = () => page.evaluate(() => window.events);
  await expect.poll(events).toEqual([
    {
      website: 'c89ff4a2-9cbe-46ea-b422-e618252db175',
      url: '/cantonese/practice/',
      referrer: 'https://example.org',
    },
  ]);
  const script = page.locator('script[data-website-id]');
  await expect(script).toHaveAttribute('data-salt-rotation', 'daily');
  await expect(script).toHaveAttribute('data-auto-track', 'false');
  await expect(script).toHaveAttribute('data-website-id', 'c89ff4a2-9cbe-46ea-b422-e618252db175');
  await openHeaderMenu(page);
  await page.locator('#about').click();
  await expect.poll(events).toHaveLength(2);
  await page.locator('[data-privacy]').click();
  await page.getByRole('checkbox', { name: 'Allow analytics in this browser' }).uncheck();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('.brand').click();
  await expect(page.locator('#start-adventure')).toBeVisible();
  expect(await events()).toHaveLength(2);
  await page.goto('https://tonetower.github.io/mandarin/');
  await expect(page.locator('#start-adventure')).toBeVisible();
  await page.goto('https://tonetower.github.io/');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('[data-privacy]').click();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  expect(requests).toEqual(['https://cloud.umami.is/script.js']);
});

for (const signal of ['globalPrivacyControl', 'doNotTrack']) {
  test(signal + ' prevents even the tracker download', async ({ page }) => {
    const requests = await analyticsSite(page);
    await page.addInitScript(
      (key) => Object.defineProperty(navigator, key, { value: key === 'doNotTrack' ? '1' : true }),
      signal,
    );
    await page.goto('https://tonetower.github.io/');
    await page.locator('[data-privacy]').click();
    await expect(page.getByRole('checkbox')).toBeDisabled();
    expect(requests).toEqual([]);
  });
}

test('a blocked tracker cannot prevent a game start', async ({ page }) => {
  const requests = await analyticsSite(page, { blocked: true });
  await page.goto('https://tonetower.github.io/cantonese/');
  await page.locator('#start-adventure').click();
  await expect(page.locator('.tone-door').first()).toBeVisible();
  expect(requests).toEqual(['https://cloud.umami.is/script.js']);
});

test('playing sends a start and a first answer without identifying the prompt', async ({
  page,
}) => {
  await analyticsSite(page);
  await page.goto('https://tonetower.github.io/cantonese/');
  await page.locator('#start-adventure').click();
  await page.locator('.tone-door:enabled').first().click();
  await expect
    .poll(() =>
      page.evaluate(() => window.events.filter((e) => e.name).map((e) => [e.name, e.data])),
    )
    .toEqual([
      ['game_started', { language: 'yue', mode: 'tower', difficulty: expect.any(String) }],
      ['game_played', { language: 'yue', mode: 'tower' }],
    ]);
});
