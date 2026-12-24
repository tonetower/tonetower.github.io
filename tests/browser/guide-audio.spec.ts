import { required } from '../helpers/required.ts';
import { validateCatalog } from '../../src/content/catalog.ts';
import { mandarin } from '../../src/languages/profiles.ts';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { openHeaderMenu } from '../helpers/header-menu.ts';

test('the four ma buttons play real audio through to completion @engines', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Recordings do not finish here without a sound device.');
  // Observe the native elements; do not replace play(), loading or media events.
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.__nativeGuidePlayback = [];
    Object.assign(window, {
      Audio: function (...args: ConstructorParameters<typeof Audio>) {
        const audio = new NativeAudio(...args);
        const state: GuidePlayback = {
          source: audio.src,
          playing: false,
          ended: false,
          duration: 0,
          time: 0,
          error: null,
        };
        window.__nativeGuidePlayback.push(state);
        audio.addEventListener('playing', () => {
          state.playing = true;
        });
        audio.addEventListener('ended', () => {
          state.ended = true;
          state.duration = audio.duration;
          state.time = audio.currentTime;
        });
        audio.addEventListener('error', () => {
          state.error = audio.error?.code;
        });
        return audio;
      },
    });
    window.Audio.prototype = NativeAudio.prototype;
  });
  await page.goto('/mandarin/');
  await expect(page.locator('.mode-cards')).toBeVisible();
  await openHeaderMenu(page);
  await page.locator('#learn').click();
  for (const tone of [1, 2, 3, 4]) {
    await page.locator('.guide-tones [data-guide-tone="' + tone + '"]').click();
    await expect
      .poll(
        () =>
          page.evaluate((tone) => {
            return window.__nativeGuidePlayback.find((state) =>
              state.source.includes('commons-83387745-ma' + tone + '-'),
            );
          }, tone),
        { timeout: 10000 },
      )
      .toMatchObject({ playing: true, ended: true, error: null });
    const state = await page.evaluate(
      (tone) =>
        window.__nativeGuidePlayback.find((state) =>
          state.source.includes('commons-83387745-ma' + tone + '-'),
        ),
      tone,
    );
    expect(required(state).duration).toBeGreaterThan(0.5);
    expect(required(state).time).toBeCloseTo(required(state).duration, 2);
  }
});

for (const failures of [1, 2]) {
  test(
    'Mandarin practice recovers 战争 after ' +
      failures +
      ' failed request' +
      (failures === 1 ? '' : 's'),
    async ({ page }) => {
      // Keep native media playback and isolate one of the two recordings of 战争.
      const catalog = validateCatalog(
        JSON.parse(await readFile('catalogs/cmn.json', 'utf8')),
        mandarin,
      );
      const id = failures === 1 ? 'shtooka-congcong-ac186eee' : 'shtooka-tan-ac186eee';
      const ids = new Set(catalog.references.map((ref) => ref.recordingId));
      catalog.recordings = catalog.recordings
        .filter((r) => r.id === id || ids.has(r.id))
        .map((r) => ({ ...r, referenceOnly: r.id !== id }));
      const readings = new Set(catalog.recordings.map((r) => r.pronunciationId));
      catalog.pronunciations = catalog.pronunciations.filter((p) => readings.has(p.id));
      const entries = new Set(catalog.pronunciations.map((p) => p.entryId));
      catalog.entries = catalog.entries.filter((e) => entries.has(e.id));
      await page.route('**/catalogs/cmn.json', (route) => route.fulfill({ json: catalog }));
      const requests: string[] = [];
      await page.route('**/audio/cmn/*.mp3', (route) => {
        requests.push(route.request().url());
        if (requests.length <= failures) return route.abort();
        // Serve the real clip directly so cold dev-server catalog checks don't affect playback timing.
        return route.fulfill({ path: 'audio/cmn/' + id + '.mp3', contentType: 'audio/mpeg' });
      });
      await page.goto('/mandarin/');
      await page.locator('[data-mode-card][data-destination="rail"]').click();
      await page.locator('#setup-practice').click();
      await page.locator('#start-adventure').click();
      await expect(page.locator('#app')).toHaveAttribute('data-view', 'game', { timeout: 15000 });
      if (failures === 2) {
        await expect(page.locator('#replace-recording')).toBeVisible({ timeout: 10000 });
        expect(requests).toHaveLength(2);
        await page.locator('#replay-word').click();
      }
      await expect(page.locator('#audio-status')).toHaveText('Type your answer.', {
        timeout: 10000,
      });
      await expect(page.locator('#replace-recording')).toHaveCount(0);
      expect(requests.length).toBeGreaterThan(failures);
      expect(new Set(requests).size).toBe(1);
      expect(requests[0]).toContain('/audio/cmn/' + id + '.mp3');
    },
  );
}
