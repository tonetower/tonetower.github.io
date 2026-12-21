import { chooser, pages, site } from '../../src/site.ts';
import { validateCatalog } from '../../src/content/catalog.ts';
import { vietnamese } from '../../src/languages/profiles.ts';
import { test, expect } from '@playwright/test';
import { openHeaderMenu } from '../helpers/header-menu.ts';
for (const base of [
  'http://127.0.0.1:4176/',
  'http://127.0.0.1:4177/release-check/renamed-project/',
]) {
  test(
    'shared practice links preselect without starting or changing saved settings at ' + base,
    async ({ page }) => {
      const route = base + 'cantonese/practice/';
      const selected = page.locator('[data-practice-tone][aria-pressed="true"]');
      const tones = () =>
        selected.evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute('data-practice-tone')),
        );
      await page.goto(route + '?mode=tone&tones=2,5&source=teacher');
      await expect.poll(tones).toEqual(['2', '5']);
      await expect(page.locator('#start-adventure')).toBeEnabled();
      await expect(page.locator('.tone-door')).toHaveCount(0);
      await page.locator('.skip-link').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#app')).toBeFocused();
      await expect.poll(tones).toEqual(['2', '5']);
      expect(new URL(page.url()).search).toContain('source=teacher');
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        site.siteUrl + 'cantonese/practice/',
      );
      await page.goto(route);
      await expect(selected).toHaveCount(6);
      await page.locator('[data-practice-tone="1"]').click();
      await expect.poll(tones).toEqual(['2', '3', '4', '5', '6']);
      expect(new URL(page.url()).searchParams.get('tones')).toBe('2,3,4,5,6');
      await page.goto(route + '?mode=spelling&focus=initials&source=teacher');
      await expect(page.locator('[data-practice-setting="spellingFocus"]')).toHaveValue('initials');
      await page.locator('#setup-game').click();
      expect(new URL(page.url()).search).toBe('?source=teacher');
      await page.goBack();
      await expect(page.locator('[data-practice-setting="spellingFocus"]')).toHaveValue('initials');
    },
  );
  test('public metadata without JavaScript at ' + base, async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: false });
    try {
      const titles = new Set<string>(),
        descriptions = new Set<string>();
      for (const entry of [chooser, ...Object.values(pages)]) {
        const { path, title, description } = entry;
        const url = new URL(path, site.siteUrl).href;
        await page.goto(base + path);
        await expect(page).toHaveTitle(title);
        titles.add(title);
        descriptions.add(description);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute(
          'content',
          description,
        );
        for (const prefix of ['property="og:', 'name="twitter:']) {
          await expect(page.locator('meta[' + prefix + 'title"]')).toHaveAttribute(
            'content',
            title,
          );
          await expect(page.locator('meta[' + prefix + 'description"]')).toHaveAttribute(
            'content',
            description,
          );
        }
        const data: unknown = JSON.parse(
          (await page.locator('script[type="application/ld+json"]').textContent()) ?? '',
        );
        const type = !path
          ? 'WebSite'
          : path.endsWith('about/')
            ? 'AboutPage'
            : path.split('/').length === 2
              ? 'WebApplication'
              : 'LearningResource';
        expect(data).toMatchObject({
          '@context': 'https://schema.org',
          '@type': type,
          url,
          description,
          isAccessibleForFree: true,
        });
      }
      expect(titles.size).toBe(13);
      expect(descriptions.size).toBe(13);
    } finally {
      await page.close();
    }
  });
  test('metadata follows in-app navigation at ' + base, async ({ page }) => {
    await page.goto(base + 'cantonese/?source=test');
    await expect(page.locator('#welcome-heading')).toBeVisible();
    await openHeaderMenu(page);
    await page.locator('#about').click();
    const about = pages['yue:about'];
    await expect(page).toHaveTitle(about.title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      'content',
      about.description,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      site.siteUrl + about.path,
    );
    const schema = async (): Promise<unknown> =>
      JSON.parse((await page.locator('#page-schema').textContent()) ?? '');
    await expect.poll(schema).toMatchObject({
      '@type': 'AboutPage',
      url: site.siteUrl + about.path,
      description: about.description,
    });
    await page.goBack();
    await expect.poll(schema).toMatchObject({
      '@type': 'WebApplication',
      url: site.siteUrl + pages['yue:home'].path,
    });
  });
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
        const errors: string[] = [],
          failed: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('response', (r) => {
          if (r.status() >= 400) failed.push(r.url());
        });
        await page.addInitScript(() => {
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
              pause() {
                clearTimeout(this.end);
              }
              play() {
                window.__audioPlays.push(this.src);
                this.end = window.setTimeout(() => this.onended?.(), 30);
                return Promise.resolve();
              }
            },
          });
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
        const iconURLs = () =>
          icons.evaluateAll((nodes) =>
            nodes.map((icon) =>
              icon.getAttribute('href')
                ? new URL(icon.getAttribute('href')!, location.href).href
                : '',
            ),
          );
        const guideIcons = await iconURLs();
        expect(guideIcons).toHaveLength(2);
        for (const url of guideIcons) expect((await page.request.get(url)).ok()).toBe(true);
        if (language === 'mandarin') {
          await expect(page.locator('.info-page h1')).toHaveText('Pinyin guide');
          await page.locator('[data-guide-word="commons-124599289"]').click();
          const guideAudio = await page.evaluate(() => window.__audioPlays.at(-1) ?? '');
          expect(guideAudio).toBe(base + 'audio/cmn/commons-124599289.mp3');
          expect((await page.request.get(guideAudio)).status()).toBe(200);
          for (const tone of [1, 2, 3, 4]) {
            await page.locator('.guide-tones [data-guide-tone="' + tone + '"]').click();
            await expect
              .poll(() => page.evaluate(() => window.__audioPlays.at(-1) ?? ''))
              .toContain(base + 'audio/cmn/commons-83387745-ma' + tone + '-');
            const toneAudio = await page.evaluate(() => window.__audioPlays.at(-1) ?? '');
            const response = await page.request.get(toneAudio);
            expect(response.status()).toBe(200);
            expect(response.headers()['content-type']).toMatch(/^audio\/mpeg/);
          }
        }
        if (language === 'vietnamese') {
          await expect(page.getByRole('heading', { name: 'Six tones, five marks' })).toBeVisible();
          await page.locator('[data-guide-tone="ngã"]').click();
          const guideAudio = await page.evaluate(() => window.__audioPlays.at(-1) ?? '');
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
        const audio = await page.evaluate(() => window.__audioPlays.at(-1) ?? '');
        expect(audio.startsWith(base + 'audio/')).toBe(true);
        const response = await page.request.get(audio);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toMatch(/^audio\/mpeg/);
        expect((await response.body()).length).toBeGreaterThan(1000);
        if (language === 'vietnamese') {
          const catalog = validateCatalog(
            await (await page.request.get(base + 'catalogs/vi.json')).json(),
            vietnamese,
          );
          const recording = catalog.recordings.find((row) => base + row.audio === audio);
          if (!recording) throw Error('Unknown recording ' + audio);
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
const endpoint = 'https://gateway.umami.is/api/send';
async function analyticsSite(
  page: import('@playwright/test').Page,
  { blocked = false, disabled = false } = {},
) {
  const requests: { url: string; name?: string; data?: unknown; id?: string }[] = [];
  await page.addInitScript(() => {
    const original = window.fetch;
    window.delivery = [];
    window.fetch = (url, init) => {
      if (url === 'https://gateway.umami.is/api/send') {
        window.delivery.push([init?.keepalive, init?.credentials, init?.referrerPolicy]);
      }
      return original(url, init);
    };
    Object.assign(window, {
      Audio: class {
        src: string = '';
        end?: number;
        onended?: () => void;
        load() {}
        pause() {}
        play() {
          queueMicrotask(() => this.onended?.());
          return Promise.resolve();
        }
      },
    });
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://tonetower.github.io') {
      const response = await page.request.get('http://127.0.0.1:4176' + url.pathname);
      return route.fulfill({ response });
    }
    const request = route.request();
    expect(url.href).toBe(endpoint);
    expect(request.method()).toBe('POST');
    expect(request.headers().cookie).toBeUndefined();
    expect(request.headers().referer).toBeUndefined();
    const { type, payload } = request.postDataJSON();
    expect(type).toBe('event');
    requests.push(payload);
    if (blocked) return route.abort();
    return route.fulfill({
      json: { disabled },
      headers: { 'Access-Control-Allow-Origin': 'https://tonetower.github.io' },
    });
  });
  return requests;
}

test('analytics uses canonical routes and no privacy dialog', async ({ page }) => {
  const requests = await analyticsSite(page);
  await page.goto('https://tonetower.github.io/cantonese/practice/?secret=1#private', {
    referer: 'https://example.org/private?token=1',
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect
    .poll(() => requests)
    .toEqual([
      {
        website: 'c89ff4a2-9cbe-46ea-b422-e618252db175',
        hostname: 'tonetower.github.io',
        language: expect.any(String),
        screen: expect.any(String),
        url: '/cantonese/practice/',
        referrer: 'https://example.org',
      },
    ]);
  expect(await page.evaluate(() => window.delivery)).toEqual([[true, 'omit', 'no-referrer']]);
  await openHeaderMenu(page);
  await page.locator('#about').click();
  await expect.poll(() => requests).toHaveLength(2);
  await expect(page.locator('[data-privacy]')).toHaveCount(0);
  await expect(
    page.getByRole('checkbox', { name: 'Link my visits for game statistics' }),
  ).not.toBeChecked();
  expect(requests[1].url).toBe('/cantonese/about/');
  await page.goto('https://tonetower.github.io/');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-privacy]')).toHaveCount(0);
  await expect
    .poll(() => requests.map((r) => r.url))
    .toEqual(['/cantonese/practice/', '/cantonese/about/', '/']);
});

for (const signal of ['globalPrivacyControl', 'doNotTrack']) {
  test(signal + ' prevents analytics requests', async ({ page }) => {
    const requests = await analyticsSite(page);
    await page.addInitScript(
      (key) => Object.defineProperty(navigator, key, { value: key === 'doNotTrack' ? '1' : true }),
      signal,
    );
    await page.goto('https://tonetower.github.io/');
    await expect(page.locator('.language-card--mandarin')).toBeVisible();
    expect(requests).toEqual([]);
  });
}

test('a blocked tracker cannot prevent a game start', async ({ page }) => {
  const requests = await analyticsSite(page, { blocked: true });
  await page.goto('https://tonetower.github.io/cantonese/');
  await page.locator('#start-adventure').click();
  await expect(page.locator('.tone-door').first()).toBeVisible();
  await expect.poll(() => requests.map((r) => r.name)).toEqual([undefined, 'game_started']);
});

test('playing sends a start and a first answer without identifying the prompt', async ({
  page,
}) => {
  const requests = await analyticsSite(page);
  await page.goto('https://tonetower.github.io/cantonese/');
  await page.locator('#start-adventure').click();
  await page.locator('.tone-door:enabled').first().click();
  await expect
    .poll(() => requests.filter((e) => e.name).map((e) => [e.name, e.data]))
    .toEqual([
      ['game_started', { language: 'yue', mode: 'tower', difficulty: expect.any(String) }],
      ['game_played', { language: 'yue', mode: 'tower', difficulty: 'normal' }],
    ]);
});

for (const key of ['umami.disabled', 'tone-tower:analytics-disabled']) {
  test(key + ' prevents direct submissions', async ({ page }) => {
    const requests = await analyticsSite(page);
    await page.addInitScript((key) => localStorage.setItem(key, '1'), key);
    await page.goto('https://tonetower.github.io/');
    await page.locator('.language-card--mandarin').click();
    await expect(page.locator('#start-adventure')).toBeVisible();
    expect(requests).toEqual([]);
  });
}

test('server disable response stops subsequent events', async ({ page }) => {
  const requests = await analyticsSite(page, { disabled: true });
  const sent = page.waitForResponse(endpoint);
  await page.goto('https://tonetower.github.io/cantonese/');
  await (await sent).finished();
  await openHeaderMenu(page);
  await page.locator('#about').click();
  await expect(page.locator('.about-page h1')).toBeVisible();
  expect(await page.evaluate(() => window.delivery)).toHaveLength(1);
  expect(requests).toHaveLength(1);
});

test('linked visits use one random browser ID only after opt-in and stop on withdrawal', async ({
  page,
}) => {
  const requests = await analyticsSite(page);
  const stored = () => page.evaluate(() => localStorage.getItem('tone-tower:linked-player-v1'));
  const toggle = page.getByRole('checkbox', { name: 'Link my visits for game statistics' });
  await page.goto('https://tonetower.github.io/cantonese/about/');
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).not.toHaveProperty('id');
  expect(await stored()).toBeNull();
  await toggle.check();
  const id = await stored();
  expect(id).toMatch(/^[a-f0-9-]{36}$/);
  await page.goto('https://tonetower.github.io/mandarin/about/');
  await expect(toggle).toBeChecked();
  await expect.poll(() => requests[1]?.id).toBe(id);
  await toggle.uncheck();
  expect(await stored()).toBeNull();
  await page.goto('https://tonetower.github.io/');
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[2]).not.toHaveProperty('id');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('unexpected storage data is never forwarded as an ID', async ({ page }) => {
  const requests = await analyticsSite(page);
  await page.addInitScript(() =>
    localStorage.setItem('tone-tower:linked-player-v1', 'unexpected text'),
  );
  await page.goto('https://tonetower.github.io/');
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).not.toHaveProperty('id');
});
