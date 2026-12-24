import { expectNoOverflow } from '../helpers/game-browser.ts';
import { required } from '../helpers/required.ts';
import { cantoneseCatalog } from '../../tools/catalog/runtime.ts';
import { test, expect } from '@playwright/test';
import { setupGamePage, start, currentTone, catalog, singles } from './game-page.ts';

setupGamePage();

test('Tower and Skyrail share an equal-sized difficulty grid and save keyboard selections', async ({
  page,
}) => {
  const group = page.getByRole('group', { name: 'Tower difficulty' });
  const railGroup = page.getByRole('group', { name: 'Skyrail difficulty' });
  const entry = page.getByRole('button', { name: 'Enter Tone Tower', exact: true });
  await expect(entry).toBeVisible();
  const tower = page.locator('.mode-card[data-destination="tone"]');
  const rail = page.locator('.mode-card[data-destination="rail"]');
  const viewport = required(page.viewportSize());
  const buttonBoxes = async (difficultyGroup: import('@playwright/test').Locator) => {
    const modes = difficultyGroup.getByRole('button');
    await expect(modes).toHaveCount(4);
    return modes.evaluateAll((buttons) =>
      buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        if (!button.parentElement || !button.firstChild)
          throw Error('Missing difficulty button content');
        const grid = button.parentElement.getBoundingClientRect();
        const range = document.createRange();
        range.selectNode(button.firstChild);
        const label = range.getBoundingClientRect();
        const hearts = [...button.querySelectorAll('.difficulty-hearts svg')];
        return {
          x: rect.left - grid.left,
          y: rect.top - grid.top,
          width: rect.width,
          height: rect.height,
          fits:
            label.left >= rect.left &&
            label.right <= rect.right &&
            hearts.every((heart) => {
              const bounds = heart.getBoundingClientRect();
              return bounds.left >= rect.left && bounds.right <= rect.right;
            }),
        };
      }),
    );
  };
  for (const width of [viewport.width, 760, 320]) {
    await page.setViewportSize({ ...viewport, width });
    await page.evaluate(() => document.fonts.ready);
    await tower.click();
    const boxes = await buttonBoxes(group);
    await expectNoOverflow(page);
    await rail.click();
    expect(await buttonBoxes(railGroup)).toEqual(boxes);
    const widths = boxes.map((box) => box.width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.1);
    expect(new Set(boxes.map((box) => box.height)).size).toBe(1);
    for (const { width, height, fits } of boxes) {
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
      expect(fits).toBe(true);
    }
    await expectNoOverflow(page);
  }
  const railHard = railGroup.getByRole('button', { name: /^Hard/ });
  await railHard.focus();
  await page.keyboard.press('Space');
  await expect(railHard).toBeFocused();
  await expect(railHard).toHaveAttribute('aria-pressed', 'true');
  await tower.click();
  const towerExtreme = group.getByRole('button', { name: /Extreme/ });
  await towerExtreme.focus();
  await page.keyboard.press('Space');
  await expect(towerExtreme).toBeFocused();
  await expect(towerExtreme).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(towerExtreme).toHaveAttribute('aria-pressed', 'true');
  await expect(entry).toBeVisible();
  await rail.click();
  await expect(railHard).toHaveAttribute('aria-pressed', 'true');
});

function layoutBoxes(page: import('@playwright/test').Page, selectors: string[]) {
  return page.evaluate(
    (items) =>
      items.map((selector) => {
        const { x, y, width, height } = document.querySelector(selector)!.getBoundingClientRect();
        return { x: x + scrollX, y: y + scrollY, width, height };
      }),
    selectors,
  );
}

const skyrailLayout = [
  '.prompt-character',
  '.prompt-romanization',
  '.prompt-gloss',
  '#replay-word',
  '.rail-answer-controls',
  '.scene-frame',
];

for (const world of ['tone', 'tide']) {
  test(`${world} centers the word and keeps the meaning in a stable slot @fixed-mobile`, async ({
    page,
  }) => {
    const phone = required(page.viewportSize()).width <= 700;
    if (phone) await page.setViewportSize({ width: 320, height: 640 });
    await start(page, world);
    const selectors = [
      '.prompt-syllables',
      '.prompt-gloss',
      '.prompt-actions',
      '.round-prompt',
      '.scene-question',
    ];
    const boxes = await layoutBoxes(page, selectors);
    const [syllables, meaningBox, actions, prompt] = boxes;
    const gloss = page.locator('.prompt-gloss > span');
    // The tower stacks word, meaning and Replay on a tall phone. Skyrail keeps them side by side.
    const lineCount = phone ? 4 : 3;
    await expect(gloss).toHaveCSS('-webkit-line-clamp', String(lineCount));
    const lineHeight = parseFloat(
      await gloss.evaluate((node) => getComputedStyle(node).lineHeight),
    );
    expect(meaningBox.height).toBeCloseTo(lineHeight * lineCount, 1);
    expect(syllables.x + syllables.width / 2).toBeCloseTo(prompt.x + prompt.width / 2, 1);
    const middle = syllables.y + syllables.height / 2;
    expect(meaningBox.x + meaningBox.width).toBeLessThan(syllables.x);
    expect(syllables.x + syllables.width).toBeLessThan(actions.x);
    expect(meaningBox.y + meaningBox.height / 2).toBeCloseTo(middle, 1);
    expect(actions.y + actions.height / 2).toBeCloseTo(middle, 1);
    const [scene, character] = await layoutBoxes(page, ['.world-scene', '.prompt-character']);
    await expect(page.locator('.world-scene')).toBeInViewport({ ratio: 1 });
    // The doors are the choice to make, so they are larger than the word.
    if (world === 'tone')
      for (const door of await page.locator('.tone-door').all()) {
        const { x, width, height } = required(await door.boundingBox());
        expect(width).toBeGreaterThan(character.width * 1.4);
        expect(height).toBeGreaterThan(character.height * 1.4);
        expect(x).toBeGreaterThan(scene.x);
        expect(x + width).toBeLessThan(scene.x + scene.width);
      }
    await expect(page.locator('.word-prompt')).toHaveCSS('min-height', '120px');
    await expect(page.locator('.prompt-character').first()).toHaveCSS(
      'font-size',
      phone ? '48px' : '50px',
    );
    if (world === 'tide') {
      const replay = required(await page.locator('#replay-word').boundingBox());
      const pause = required(await page.locator('#pause-run').boundingBox());
      expect(pause.height).toBe(replay.height);
      if (phone) expect(pause.width).toBe(replay.width);
      else expect(pause.y).toBe(replay.y);
    }
    for (const meaning of [
      '',
      'short meaning',
      'An expression with two common uses, with both meanings in view',
      'An example of an unusually long dictionary definition. '.repeat(6).trim(),
    ]) {
      await gloss.evaluate((node, text) => (node.textContent = text), meaning);
      await expect(gloss).toHaveText(meaning);
      await expect(gloss).toHaveCSS('text-align', 'center');
      const [glossText] = await layoutBoxes(page, ['.prompt-gloss > span']);
      expect(glossText.y + glossText.height / 2).toBeCloseTo(
        meaningBox.y + meaningBox.height / 2,
        1,
      );
      expect(await layoutBoxes(page, selectors)).toEqual(boxes);
    }
    expect(await gloss.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
    await expectNoOverflow(page);
  });
}

test('a long Tower word fits with Replay and leaves space for Listen here @fixed-mobile', async ({
  page,
}) => {
  const phone = required(page.viewportSize()).width <= 600;
  if (phone) await page.setViewportSize({ width: 320, height: 640 });
  const phrase = {
    id: 'long',
    gloss: 'Cantonese language class',
    syllables: ['廣', '東', '話', '班'].map((character, i) => ({
      character,
      jyutping: ['gwong2', 'dung1', 'waa2', 'baan1'][i],
      tone: [2, 1, 2, 1][i],
    })),
  };
  await page.route('**/catalogs/yue.json', (route) =>
    route.fulfill({
      json: cantoneseCatalog({
        ...catalog,
        words: [...singles, phrase],
        recordings: [
          ...catalog.recordings.filter((recording) => 'anchor' in recording && recording.anchor),
          { id: phrase.id, wordId: phrase.id, audio: 'audio/long.mp3' },
        ],
      }),
    }),
  );
  await page.reload();
  await start(page, 'tone');
  await page.clock.runFor(2200);
  await expect(page.locator('.prompt-character')).toHaveText(['廣', '東', '話', '班']);
  const [label, target, character, word, replay] = await layoutBoxes(page, [
    '.target-label',
    '.prompt-syllable.is-target',
    '.is-target .prompt-character',
    '.prompt-syllables',
    '#replay-word',
  ]);
  const text = await page.locator('.target-label').evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const { left, right } = range.getBoundingClientRect();
    return { left: left + scrollX, right: right + scrollX };
  });
  expect(text.left).toBeGreaterThanOrEqual(target.x);
  expect(text.right).toBeLessThanOrEqual(target.x + target.width);
  expect(label.y + label.height).toBeLessThan(character.y);
  expect(word.x + word.width).toBeLessThan(replay.x);
  expect(replay.y + replay.height / 2).toBeGreaterThan(word.y);
  const characters = await page.locator('.prompt-character').evaluateAll((nodes) =>
    nodes.map((node) => {
      const { left, right, top } = node.getBoundingClientRect();
      return { left: left + scrollX, right: right + scrollX, top };
    }),
  );
  expect(new Set(characters.map(({ top }) => Math.round(top))).size).toBe(1);
  expect(characters[0].left).toBeGreaterThanOrEqual(word.x);
  expect(required(characters.at(-1)).right).toBeLessThanOrEqual(word.x + word.width);
  expect(character.height).toBeGreaterThan(phone ? 32 : 48);
  const question = page.locator('.scene-question');
  const height = required(await question.boundingBox()).height;
  await page.locator('.tone-door:enabled').first().click();
  expect(required(await question.boundingBox()).height).toBe(height);
  await expectNoOverflow(page);
});

test('Skyrail retry, crossing, pause and timeout keep the input usable @engines', async ({
  page,
}) => {
  await start(page, 'tide');
  await page.clock.runFor(150);
  await expect(page.locator('.rail-feedback')).toBeHidden();
  const input = page.locator('#transcription-answer');
  const character = await page.locator('.is-target .prompt-character').innerText();
  await expect(input).toHaveAccessibleName('Jyutping for the highlighted syllable, ' + character);
  const originalInput = await input.elementHandle();
  const before = await layoutBoxes(page, skyrailLayout);
  await expect(page.locator('.prompt-romanization').first()).toBeHidden();
  await input.fill('wrong');
  await page.locator('#check-answer').click();
  await expect(page.locator('#input-status')).toContainText('No life lost');
  await expect(input).toBeEnabled();
  expect(await layoutBoxes(page, skyrailLayout)).toEqual(before);
  await input.fill('si');
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
  await expect(page.locator('.rail-feedback')).toBeHidden();
  await expect(page.locator('.prompt-romanization')).toHaveText('si' + (await currentTone(page)));
  expect(await layoutBoxes(page, skyrailLayout)).toEqual(before);
  await page.clock.runFor(1050);
  await expect(input).toHaveValue('');
  expect(await input.evaluate((node, original) => node === original, originalInput)).toBe(true);
  await input.fill('unfinished');
  const answerLayout = await layoutBoxes(page, skyrailLayout);
  await page.getByRole('button', { name: 'Pause game' }).click();
  await expect(page.getByRole('dialog')).toContainText('The clock is still running.');
  await page.clock.runFor(20000);
  await expect(input).toHaveValue('unfinished');
  await expect(page.locator('#countdown')).toHaveText('0s');
  await page.getByRole('button', { name: 'Resume', exact: false }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'timeout');
  await expect(page.locator('.rail-feedback')).toHaveCSS('clip-path', 'inset(50%)');
  const report = page.locator('.rail-review-actions .recording-report');
  await expect(report).toBeVisible();
  expect(await layoutBoxes(page, skyrailLayout)).toEqual(answerLayout);
  const [actions, scenery] = await layoutBoxes(page, ['.rail-review-actions', '.scene-frame']);
  // The answer is typed below the picture on a phone, where the keys are, and above it elsewhere.
  if (required(page.viewportSize()).width <= 700)
    expect(actions.y).toBeGreaterThanOrEqual(scenery.y + scenery.height);
  else expect(actions.y + actions.height).toBeLessThanOrEqual(scenery.y);
  const nextCar = page.getByRole('button', { name: /Ride on/ });
  const [reportBox, nextBox] = await Promise.all([
    report.boundingBox().then(required),
    nextCar.boundingBox().then(required),
  ]);
  expect(reportBox.y + reportBox.height / 2).toBeCloseTo(nextBox.y + nextBox.height / 2, 1);
  expect((reportBox.x + nextBox.x + nextBox.width) / 2).toBeCloseTo(
    actions.x + actions.width / 2,
    1,
  );
  const toolbar = required(await page.locator('.rail-review-actions').boundingBox());
  expect(nextBox.y + nextBox.height / 2).toBeCloseTo(toolbar.y + toolbar.height / 2, 1);
  const shortcut = nextCar.locator('kbd');
  if (required(page.viewportSize()).width > 700) {
    await expect(shortcut).toBeVisible();
    await expect(shortcut).toHaveCSS(
      'color',
      await nextCar.evaluate((node) => getComputedStyle(node).color),
    );
  } else await expect(shortcut).toBeHidden();
  expect(new URL(required(await report.getAttribute('href'))).searchParams.get('context')).toMatch(
    /^Where: Skyrail\n/,
  );
  await expect(page.locator('#transcription-answer')).toBeDisabled();
  await expect(page.locator('#continue-game')).toBeVisible();
  await page.locator('#continue-game').click();
  await page.clock.runFor(150);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue('');
  await expectNoOverflow(page);
});

test('phone keyboard leaves its room to the word, the rail journey and the answer @touch', async ({
  page,
}) => {
  await start(page, 'tide');
  await page.clock.runFor(150);
  const size = required(page.viewportSize());
  const visibleHeight = size.width === 360 ? 380 : 450;
  await page.setViewportSize({ width: size.width, height: visibleHeight });
  await page.getByRole('textbox').focus();
  await expect(page.locator('body')).toHaveClass(/keyboard-room/);
  const scene = page.locator('.world-scene');
  await expect(scene).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('textbox')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Pause game' })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.game-readout')).toHaveCSS('clip-path', 'inset(50%)');
  // The site header waits just above the game, and typing on does not pull the page back down.
  const header = page.locator('.site-header');
  await expect(header).not.toBeInViewport();
  await page.waitForTimeout(800);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(header).toBeInViewport({ ratio: 1 });
  await page.locator('.script-option').nth(1).click();
  await expect(page.getByRole('textbox')).toBeFocused();
  await expect(header).not.toBeInViewport();
  const rail = required(await scene.boundingBox());
  const field = required(await page.getByRole('textbox').boundingBox());
  const before = await layoutBoxes(page, skyrailLayout);
  // The whole picture is twice as wide as it is high, and nearly all of it stays in view.
  expect(rail.height).toBeGreaterThan(size.width * 0.44);
  expect(rail.y + rail.height).toBeLessThanOrEqual(field.y);
  await page.getByRole('textbox').fill('si');
  await expect(scene).toBeInViewport({ ratio: 1 });
  expect(await layoutBoxes(page, skyrailLayout)).toEqual(before);
  await page.clock.runFor(1050);
  await expect(scene).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('textbox')).toBeFocused();
  const beforeReview = await layoutBoxes(page, skyrailLayout);
  const places = await layoutBoxes(page, ['.typing-slot', '.scene-frame']);
  await page.clock.runFor(16000);
  await expect(page.locator('.rail-review-actions .recording-report')).toBeVisible();
  expect(await layoutBoxes(page, skyrailLayout)).toEqual(beforeReview);
  await expectNoOverflow(page);
  // The keyboard closes for the review and opens again. Nothing changes its place meanwhile.
  await page.setViewportSize(size);
  expect(await layoutBoxes(page, skyrailLayout)).toEqual(beforeReview);
  await page.locator('#continue-game').click();
  await page.clock.runFor(150);
  await page.setViewportSize({ width: size.width, height: visibleHeight });
  await expect(page.getByRole('textbox')).toBeFocused();
  await expect(page.getByRole('textbox')).toBeInViewport({ ratio: 1 });
  expect((await layoutBoxes(page, ['.typing-slot', '.scene-frame'])).map(({ y }) => y)).toEqual(
    places.map(({ y }) => y),
  );
  // A phone that is turned gets a new layout.
  await page.setViewportSize({ width: 844, height: size.width });
  await expect(page.locator('body')).not.toHaveClass(/keyboard-room/);
});

for (const { text, parts, gloss } of [
  {
    text: '廣東話班',
    parts: ['gwong2', 'dung1', 'waa2', 'baan1'],
    gloss: 'Cantonese language class',
  },
  {
    text: '廣東話入門課',
    parts: ['gwong2', 'dung1', 'waa2', 'jap6', 'mun4', 'fo3'],
    gloss: 'introductory Cantonese class',
  },
]) {
  test(`a ${parts.length}-character Skyrail answer reveals its tones in the reserved space @fixed-mobile`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 430 });
    const phrase = {
      id: 'long',
      gloss,
      syllables: [...text].map((character, i) => ({
        character,
        jyutping: parts[i],
        tone: Number(parts[i].at(-1)),
      })),
    };
    await page.route('**/catalogs/yue.json', (route) =>
      route.fulfill({
        json: cantoneseCatalog({
          ...catalog,
          words: [...singles, phrase],
          recordings: [
            ...catalog.recordings.filter((recording) => 'anchor' in recording && recording.anchor),
            { id: phrase.id, wordId: phrase.id, audio: 'audio/long.mp3' },
          ],
        }),
      }),
    );
    await page.reload();
    await page.locator('.mode-card[data-destination="rail"]').click();
    await page.locator('#setup-practice').click();
    await page.locator('#start-adventure').click();
    await page.clock.runFor(150);
    await expect(page.locator('.prompt-syllables > .target-label')).toHaveText('Listen here');
    const selectors = [...skyrailLayout, '.prompt-syllables', '.prompt-actions'];
    const before = await layoutBoxes(page, selectors);
    await page
      .locator('#transcription-answer')
      .fill(parts.map((part) => part.slice(0, -1)).join(' '));
    await expect(page.locator('#app')).toHaveAttribute('data-outcome', 'success');
    await expect(page.locator('.prompt-romanization')).toHaveText(parts);
    expect(await layoutBoxes(page, selectors)).toEqual(before);
    const [meaning, word, controls] = await layoutBoxes(page, [
      '.prompt-gloss',
      '.prompt-syllables',
      '.prompt-actions',
    ]);
    const characters = await page.locator('.prompt-character').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { top, left, right } = node.getBoundingClientRect();
        return { top, left: left + scrollX, right: right + scrollX };
      }),
    );
    expect(new Set(characters.map(({ top }) => Math.round(top))).size).toBe(1);
    expect(characters[0].left).toBeGreaterThanOrEqual(word.x);
    expect(required(characters.at(-1)).right).toBeLessThanOrEqual(word.x + word.width);
    expect(meaning.x + meaning.width).toBeLessThan(word.x);
    expect(word.x + word.width).toBeLessThan(controls.x);
    expect(meaning.y + meaning.height / 2).toBeCloseTo(word.y + word.height / 2, 1);
    expect(controls.y + controls.height / 2).toBeCloseTo(word.y + word.height / 2, 1);
    await expectNoOverflow(page);
  });
}
