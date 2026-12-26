import { expectNoOverflow } from '../helpers/game-browser.ts';
import { required } from '../helpers/required.ts';
import { cantonese } from '../../src/languages/profiles.ts';
import { cantoneseCatalog } from '../../tools/catalog/runtime.ts';
import { test, expect } from '@playwright/test';
import { setupGamePage, start, currentTone, catalog, singles, words } from './game-page.ts';

setupGamePage();

test('Tower recovery flies into the meter and clears before the next prompt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    Math.random = () => 0;
    window.__heartLabels = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
      if (value === '+1') window.__heartLabels.push(args.slice(0, 2));
      return fillText.call(this, value, ...args);
    };
  });
  await start(page, 'tone');
  await page.clock.runFor(2300);
  const first = await currentTone(page);
  const wrong = await page
    .locator(`.tone-door:not([data-tone="${first}"])`)
    .getAttribute('data-tone');
  await page.keyboard.press(required(wrong));
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  const status = await page.locator('#audio-status').elementHandle();
  await page.keyboard.press(await currentTone(page));
  await expect(page.locator('#audio-status')).toHaveText('Heart restored. 4 of 4 lives remaining.');
  expect(await status.evaluate((node) => node.isConnected)).toBe(true);
  await page.clock.runFor(1000);
  expect(await page.evaluate(() => window.__heartLabels.length)).toBe(0);
  await expect(page.locator('.tone-door.has-heart-drop .tone-name')).toHaveCSS('opacity', '0');
  await page.clock.runFor(300);
  expect(await page.evaluate(() => window.__heartLabels.length)).toBeGreaterThan(0);
  await page.clock.runFor(1600);
  const before = await page.evaluate(() => window.__heartLabels.length);
  await page.clock.runFor(500);
  expect(await page.evaluate(() => window.__heartLabels.length)).toBe(before);
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'answering');
  await expectNoOverflow(page);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`Skyrail shows the recovery badge with reduced motion set to ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.evaluate(() => {
      Math.random = () => 0;
      window.__railHeartLabels = [];
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
        if (value === '+1' || value === '+ LIFE') window.__railHeartLabels.push(value);
        return fillText.call(this, value, ...args);
      };
    });
    await start(page, 'tide');
    await page.clock.runFor(200);
    await page.clock.fastForward(15000);
    await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'timeout');
    await page.locator('#continue-game').click();
    await page.clock.runFor(200);
    await expect(page.locator('.prompt-syllable.is-target .target-label')).toHaveText(
      'Listen here',
    );
    await expect(page.locator('#audio-status')).toContainText(
      'Build this bridge to restore a heart.',
    );
    await page.locator('#transcription-answer').fill('si');
    await expect(page.locator('#audio-status')).toHaveText(
      'Heart restored. 4 of 4 lives remaining.',
    );
    await page.clock.runFor(950);
    await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
    const labels = () => page.evaluate(() => [...new Set(window.__railHeartLabels)]);
    expect(await labels()).toEqual(reducedMotion === 'reduce' ? ['+1'] : []);
    await page.clock.runFor(350);
    expect(await labels()).toEqual(['+1']);
    await page.clock.runFor(600);
    await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'answering');
    await expectNoOverflow(page);
  });
}

test('a Tower door can be activated while the recording is still playing', async ({
  page,
  hasTouch,
}) => {
  await page.evaluate(() => {
    window.__audioEndDelay = 10000;
  });
  await start(page, 'tone');
  await page.clock.runFor(2000);
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'listening');
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(1);
  const door = page.locator(`[data-tone="${await currentTone(page)}"]`);
  await expect(door).toBeEnabled();
  if (hasTouch) await door.tap();
  else await door.click();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
  await expect(page.locator('.tone-door:enabled')).toHaveCount(0);
});

test('Tower returns pointer replay focus to gameplay and keeps arrow shortcuts off buttons', async ({
  page,
}) => {
  await start(page, 'tone');
  await page.clock.runFor(2200);
  const game = page.locator('.game-layout');
  const replay = page.locator('#replay-word');
  await expect(game).toBeFocused();
  await expect(page.locator('#pause-run')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.pause-overlay')).toHaveCount(0);
  await replay.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.tone-door:enabled')).not.toHaveCount(0);
  await expect(replay).toBeFocused();
  await replay.click();
  await expect(game).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.tone-door:enabled')).toHaveCount(0);
});

test('a ready Tower door scores on one tap after the room stops moving @touch @engines', async ({
  page,
}) => {
  await start(page, 'tone');
  const doors = page.locator('.tone-door');
  await expect(doors.first()).toBeDisabled();
  await page.clock.runFor(2200);
  await page.locator(`[data-tone="${await currentTone(page)}"]`).tap();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
  await page.clock.runFor(1850);
  await expect(page.locator('.world-scene')).toHaveAttribute('data-moving', '');
  await expect(page.locator('.scene-content')).toHaveAttribute('inert', '');
  await page.keyboard.press(await currentTone(page));
  await expect(page.locator('.is-correct')).toHaveCount(0);
  await page.clock.runFor(600);
  await expect(page.locator('.scene-content')).not.toHaveAttribute('inert', '');
  const correct = await currentTone(page);
  await page.locator(`[data-tone]:not([data-tone="${correct}"])`).first().tap();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'wrong');
  await expect(page.locator('.tone-door.is-answer')).toHaveAttribute('data-tone', correct);
  await expect(page.locator('.game-readout')).toContainText('3 of 4 lives remaining');
});

test('Tower intro, crossing, mistake review and failed-run practice @engines', async ({ page }) => {
  await start(page, 'tone');
  await page.clock.runFor(1900);
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(0);
  await expect(page.locator('[data-tone]').first()).toBeDisabled();
  await page.clock.runFor(300);
  await expect(page.locator('[data-tone]').first()).toBeEnabled();
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(1);
  const tone = await currentTone(page);
  await page.locator(`[data-tone="${tone}"]`).click();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
  await expect(page.getByRole('link', { name: 'Report recording' })).toHaveCount(0);
  await page.clock.runFor(2700);
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(2);
  await expect(page.locator('[data-tone]').first()).toBeEnabled();
  for (let miss = 1; miss <= 4; miss++) {
    const correct = await currentTone(page);
    await page.locator(`[data-tone]:not([data-tone="${correct}"])`).first().click();
    if (miss < 4) {
      await expect(page.locator('#practise-mistakes')).toHaveCount(0);
      await expect(page.locator('.scene-review-action .recording-report')).toBeVisible();
      const solution = page.locator('.tone-door.is-answer');
      await expect(solution.locator('.tone-name')).toHaveText('✓ Correct');
      const symbol = required(await solution.locator('.tone-symbol').boundingBox());
      const label = required(await solution.locator('.tone-name').boundingBox());
      const door = required(await solution.boundingBox());
      expect(symbol.y + symbol.height).toBeLessThanOrEqual(label.y);
      expect(label.y + label.height).toBeLessThanOrEqual(door.y + door.height);
      await page.locator('#continue-game').click();
      await page.clock.runFor(150);
    }
  }
  await page.clock.runFor(2900);
  await expect(page.locator('.run-score')).toHaveText('1 floor climbed');
  // A first run has no earlier best result.
  await expect(page.locator('.best-flag')).toHaveCount(0);
  const words = page.locator('.missed-word');
  await expect(words.first()).toBeHidden();
  await page.locator('.missed-words summary').click();
  const played = await page.evaluate(() => window.__audioPlays.length);
  await words.last().click();
  expect(await page.evaluate(() => window.__audioPlays.length)).toBe(played + 1);
  // The report follows the word heard last.
  const report = page.locator('.missed-words').getByRole('link', { name: 'Report' });
  await expect(report).toContainText(
    required(await words.last().locator('.missed-word-text').textContent()),
  );
  expect(new URL(required(await report.getAttribute('href'))).searchParams.get('context')).toMatch(
    /^Where: Tone Tower\n/,
  );
  await expect(page.getByRole('button', { name: 'Practice your mistakes' })).toBeEnabled();
  await page.evaluate(() => {
    const show = async (image: Blob, text: string) => {
      const { width, height } = await createImageBitmap(image);
      document.title = `${image.type} ${width}x${height} ${text}`;
    };
    navigator.canShare = ({ files } = {}) => files?.[0]?.type === 'image/png';
    navigator.share = async ({ files, text } = {}) => {
      document.body.dataset.menu = files?.[0].name;
      if (files) await show(files[0], text ?? '');
    };
    navigator.clipboard.write = async ([item]) =>
      show(await item.getType('image/png'), await (await item.getType('text/plain')).text());
  });
  const share = page.locator('#share-score');
  await expect(share).toHaveText('Share');
  await share.click();
  await expect(page).toHaveTitle(
    'image/png 960x960 I climbed 1 floor on Normal in Tone Tower (Cantonese). Can you beat me? https://tonetower.github.io/cantonese/',
  );
  // Touch devices open their share menu, computers copy.
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    await expect(page.locator('body')).toHaveAttribute(
      'data-menu',
      'tone-tower-cantonese-tower.png',
    );
    await expect(share).toHaveText('Share');
  } else {
    await expect(page.locator('body')).not.toHaveAttribute('data-menu');
    await expect(share).toHaveText('Copied');
    await page.clock.runFor(2600);
    await expect(share).toHaveText('Share');
  }
  const missed = await words.count();
  await page.getByRole('button', { name: 'Practice your mistakes' }).click();
  await expect(page.getByRole('heading', { name: 'Practice tones' })).toBeVisible();
  await expect(page.locator('.game-progress-label')).toHaveText(`0 / ${missed}`);
  await expectNoOverflow(page);
});

test('Cantonese practice labels all six tones and uses the selected pair', async ({ page }) => {
  await page.locator('#setup-practice').click();
  const tones = page.getByRole('group', { name: 'Tones' });
  await expect(tones.locator('.practice-tone-description')).toHaveText([
    'High and level',
    'Rises high',
    'Middle and level',
    'Low and falling',
    'Rises from low',
    'Low and level',
  ]);
  for (const tone of [1, 4, 5, 6]) {
    const choice = tones.getByRole('button', { name: 'Tone ' + tone, exact: true });
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await choice.click();
    await expect(choice).toHaveAttribute('aria-pressed', 'false');
  }
  await page.locator('#start-adventure').click();
  await page.clock.runFor(150);
  const choices = await page
    .locator('[data-tone]')
    .evaluateAll((doors) => doors.map((door) => door.dataset.tone).sort());
  expect(choices).toEqual(['2', '3']);
  const correct = await currentTone(page);
  await page.locator(`[data-tone]:not([data-tone="${correct}"])`).first().click();
  const report = page.locator('.scene-review-action .recording-report');
  await expect(report).toBeVisible();
  expect(new URL(required(await report.getAttribute('href'))).searchParams.get('context')).toMatch(
    /^Where: Tone Tower Practice\n/,
  );
  await expectNoOverflow(page);
});

test('first completion reveals a permanent friend at home @desktop', async ({ page }) => {
  test.setTimeout(90000);
  const extraWords = Array.from({ length: 120 }, (_, i) => ({
    ...singles[i % singles.length],
    id: 'journey-' + i,
  }));
  await page.route('**/catalogs/yue.json', (route) =>
    route.fulfill({
      json: cantoneseCatalog({
        ...catalog,
        words: [...words, ...extraWords],
        recordings: [
          ...catalog.recordings,
          ...extraWords.map((word) => ({
            id: word.id,
            wordId: word.id,
            audio: 'audio/' + word.id + '.mp3',
          })),
        ],
      }),
    }),
  );
  await page.reload();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 'tone');
  await page.clock.runFor(2200);
  for (let floor = 1; floor <= 100; floor++) {
    const stops = floor < 100 && floor % 20 === 0;
    // The later stops are seen on a phone.
    if (floor === 60) await page.setViewportSize({ width: 390, height: 664 });
    const window = () =>
      Promise.all(['.scene-question', '.world-canvas'].map((q) => page.locator(q).boundingBox()));
    const before = await window();
    await page.locator('[data-tone="' + (await currentTone(page)) + '"]').click();
    await page.clock.fastForward(1800);
    await page.clock.runFor(150);
    if (stops) {
      await expect(page.locator('.stop-talk #landing-title')).toBeFocused();
      // The word and the picture stay where they were, and the guests talk in the box of the word.
      expect(await window()).toEqual(before);
      const box = required(before[0]);
      await expect(page.locator('.round-prompt')).toBeHidden();
      const lines = page.locator('.stop-line :is(h2, p)');
      expect(await lines.count()).toBeGreaterThan(1);
      for (const line of await lines.all()) {
        const { y, height } = required(await line.boundingBox());
        expect(y).toBeGreaterThan(box.y);
        expect(y + height).toBeLessThan(box.y + box.height);
        expect(height).toBeLessThan(44);
      }
      await expect(page.locator('#continue-game')).toBeInViewport({ ratio: 1 });
      await page.locator('#continue-game').click();
      await page.clock.runFor(150);
    }
  }
  await expect(page.locator('.homecoming-message')).toHaveText(
    'New at home: the rabbit and the rat.',
  );
  await page.locator('#ending-home').click();
  await expect(page.getByRole('button', { name: 'Visit the rabbit' })).toBeVisible();
  await expect(page.locator('#home-reward-status')).toContainText('New at home: the rabbit');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Visit the rabbit' })).toBeVisible();
  await expect(page.locator('.home-friend')).toHaveCount(3);
});

test('Backspace outside of the answer never reaches the browser', async ({ page }) => {
  await start(page, 'tide');
  const field = page.locator('#transcription-answer');
  await expect(field).toBeEnabled();
  await page.evaluate(() => {
    document.body.dataset.swallowed = '';
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Backspace')
        document.body.dataset.swallowed += event.defaultPrevented ? 'y' : 'n';
    });
  });
  await field.fill('ab');
  await field.press('Backspace');
  await expect(field).toHaveValue('a');
  await field.evaluate((input) => input.blur());
  await page.keyboard.press('Backspace');
  await expect(page.locator('body')).toHaveAttribute('data-swallowed', 'ny');
});

for (const challenge of ['tone', 'tide'] as const) {
  test(`the ${challenge} scene fills a large window without scrolling`, async ({ page }) => {
    test.skip(required(page.viewportSize()).width < 701, 'Phones have a layout of their own.');
    await page.setViewportSize({ width: 1920, height: 950 });
    await start(page, challenge);
    const scene = required(await page.locator('.world-scene').boundingBox());
    expect(scene.width).toBeGreaterThan(1050);
    expect(scene.height).toBeGreaterThan(480);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(950);
  });
}

test('missed-sound practice retains multi-syllable recordings from the tower', async ({ page }) => {
  // Force every missed recording to be a word, so the default single-syllable filter cannot hide it.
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
  await start(page, 'tone');
  await page.clock.runFor(2200);
  const missed = [];
  const prompt = () =>
    page.evaluate(() => ({
      audio: window.__audioPlays.at(-1) ?? '',
      target: [...document.querySelectorAll('.prompt-syllable')].findIndex((item) =>
        item.classList.contains('is-target'),
      ),
      tones: [...document.querySelectorAll<HTMLElement>('[data-tone]')].map(
        (door) => door.dataset.tone,
      ),
    }));
  for (let miss = 0; miss < 4; miss++) {
    missed.push(await prompt());
    const correct = await currentTone(page);
    await page
      .locator('[data-tone]:not([data-tone="' + correct + '"])')
      .first()
      .click();
    if (miss < 3) {
      await page.locator('#continue-game').click();
      await page.clock.runFor(150);
    }
  }
  await page.clock.runFor(2900);
  await page.locator('.missed-words summary').click();
  await page.getByRole('button', { name: 'Practice your mistakes' }).click();
  await expect(page.getByRole('heading', { name: 'Practice tones' })).toBeVisible();
  await expect(page.locator('.game-progress-label')).toHaveText('0 / 4');
  for (let i = 0; i < missed.length; i++) {
    await page.clock.runFor(800);
    expect(await prompt()).toEqual(missed[i]);
    await page
      .locator('[data-tone]')
      .nth(i % 2)
      .click();
    if (i < missed.length - 1) {
      if ((await page.locator('#app').getAttribute('data-outcome')) === 'wrong')
        await page.locator('#continue-game').click();
      else await page.clock.runFor(1700);
    }
  }
  await page.clock.runFor(100);
  await page.getByRole('button', { name: 'See practice results' }).click();
  await expect(page.getByRole('heading', { name: 'Practice complete' })).toBeVisible();
  // Browsers without a share menu or picture copying still copy the score and link.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    navigator.clipboard.write = async () => {
      throw new DOMException('No pictures', 'NotAllowedError');
    };
    navigator.clipboard.writeText = async (text) => {
      document.title = text;
    };
  });
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeFocused();
  await expect(page).toHaveTitle(
    /^I got \d of 4 right .* Can you beat me\? https:\/\/tonetower\.github\.io\/cantonese\/$/,
  );
  await expectNoOverflow(page);
  await expect(page.getByText('One to listen to again')).toHaveCount(0);
  await expect(page.getByText('Copy session summary')).toHaveCount(0);
  await page.getByRole('button', { name: 'Practice again' }).click();
  await expect(page.locator('.game-progress-label')).toHaveText('0 / 4');
  await expectNoOverflow(page);
});

test('Skyrail and practice results lead to a review of the missed words', async ({ page }) => {
  await start(page, 'tide');
  const input = page.locator('#transcription-answer');
  const review = page.getByRole('button', { name: 'Practice your mistakes' });
  const prompt = () => page.locator('.is-target .prompt-character').innerText();
  const missed: string[] = [];
  for (let miss = 0; miss < 4; miss++) {
    await page.clock.runFor(150);
    missed.push(await prompt());
    // Only the deadline matters here, so the pictures on the way to it are skipped.
    await page.clock.fastForward(16000);
    if (miss < 3) await page.locator('#continue-game').click();
  }
  await page.locator('.missed-words summary').click();
  await expect(review).toBeEnabled();
  await expectNoOverflow(page);
  await review.click();
  await expect(page.getByRole('heading', { name: 'Practice spelling' })).toBeVisible();
  await expect(page.locator('.game-progress-label')).toHaveText('0 / 4');
  for (const [i, character] of missed.entries()) {
    await page.clock.runFor(150);
    expect(await prompt()).toBe(character);
    if (i === 1) {
      await input.fill('wrong');
      await page.locator('#check-answer').click();
      await page.locator('#continue-game').click();
    } else {
      await input.fill('si');
      if (i < 3) await page.clock.runFor(1050);
    }
  }
  await page.getByRole('button', { name: 'See results' }).click();
  await expect(page.getByRole('heading', { name: 'Practice complete' })).toBeVisible();
  await expectNoOverflow(page);
  // Only the word missed during the review is left.
  await review.click();
  await page.clock.runFor(150);
  await expect(page.locator('.game-progress-label')).toHaveText('0 / 1');
  expect(await prompt()).toBe(missed[1]);
  await input.fill('si');
  await page.getByRole('button', { name: 'See results' }).click();
  await expect(page.getByRole('heading', { name: 'Practice complete' })).toBeVisible();
  await expect(review).toHaveCount(0);
});

test('the end of a run marks the best earlier result on the small tower', async ({ page }) => {
  await page.evaluate((key) => {
    const record = { runs: 2, wins: 0, best: 34, fewest: null };
    localStorage.setItem(
      key,
      JSON.stringify({ version: 3, records: { tone: { normal: record } } }),
    );
  }, cantonese.storageKey);
  await page.reload();
  await start(page, 'tone');
  await page.clock.runFor(2300);
  for (let miss = 1; miss <= 4; miss++) {
    const correct = await currentTone(page);
    await page.locator(`[data-tone]:not([data-tone="${correct}"])`).first().click();
    if (miss < 4) await page.locator('#continue-game').click();
    await page.clock.runFor(miss < 4 ? 150 : 2900);
  }
  await expect(page.locator('.run-score')).toHaveText('0 floors climbed');
  await page.locator('.missed-words summary').click();
  await expect(page.locator('.missed-word-picked').first()).toContainText('You picked');
  const flag = page.locator('.best-flag');
  await expect(flag).toHaveText('Your best: 34');
  const box = required(await flag.boundingBox());
  const scene = required(await page.locator('.world-scene').boundingBox());
  expect(box.x).toBeGreaterThan(scene.x);
  expect(box.x + box.width).toBeLessThan(scene.x + scene.width * 0.97);
  await expectNoOverflow(page);
});
