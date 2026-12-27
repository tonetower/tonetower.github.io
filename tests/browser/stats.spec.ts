import { test, expect, type Page } from '@playwright/test';

const ALL = 0b111111;
const pack = (picked: number, doors = ALL) => doors * 8 + picked;
const times = (n: number, value: number) => Array.from({ length: n }, () => value);
const stats = {
  version: 1,
  answers: [
    times(100, pack(0)),
    [...times(60, pack(1)), ...times(40, pack(4)), ...times(90, pack(1)), ...times(10, pack(4))],
    times(8, pack(2)),
    [],
    [...times(60, pack(4)), ...times(30, pack(1)), ...times(10, pack(2))],
    times(20, pack(5)),
  ],
  times: {
    // Tenths of a second; words that ran out of time are negative.
    spelling: {
      syllable: [...times(100, 52), ...times(70, 34), ...times(30, -80)],
      word: times(9, 40),
    },
    full: { syllable: times(30, 46), word: [...times(10, 50), ...times(20, -60)] },
  },
  startedFromRecords: true,
  floors: 1480,
  bridges: 1,
  words: ['a', 'b'],
};
const progress = {
  version: 3,
  records: {
    tone: {
      easy: { runs: 9, wins: 1, best: 100, fewest: 2 },
      hard: { runs: 1, wins: 0, best: 47, fewest: null },
    },
  },
};
async function openStats(page: Page, saved = true) {
  await page.goto('/cantonese/');
  if (saved) {
    await page.evaluate(
      ([first, second]) => {
        localStorage.setItem('soundbound-cantonese-v1', JSON.stringify(first));
        localStorage.setItem('soundbound-cantonese-v1:stats', JSON.stringify(second));
      },
      [progress, stats],
    );
    await page.reload();
  }
  await page.locator('#open-stats').click();
  await expect(page.getByRole('dialog', { name: 'Your stats' })).toBeVisible();
}

test('a new player sees what to do, and nothing that looks like a result', async ({ page }) => {
  await openStats(page, false);
  await expect(page.getByText('Play Tone Tower to see your score')).toHaveCount(6);
  await expect(page.locator('.stats-row[aria-expanded]')).toHaveCount(0);
  await expect(page.locator('.stats-times')).not.toContainText(/\d/);
  await expect(page.locator('.stats-note')).toHaveCount(0);
  await expect(page.locator('#share-stats')).toHaveCount(0);
  await expect(page.locator('.stats-journey')).toHaveText(/0\s*floors climbed/);
  await expect(page.locator('.stats-journey')).toHaveText(/0\s*different words heard/);
  await page.locator('#close-dialog').click();
  await expect(page.locator('#open-stats')).toBeFocused();
});

test('scores, changes, best runs and totals come from the saves', async ({ page }) => {
  await openStats(page);
  const rows = page.locator('.stats-tones > li');
  await expect(rows.nth(0)).toContainText('Tone 1');
  await expect(rows.nth(0).locator('strong')).toHaveText('100');
  await expect(rows.nth(0)).not.toContainText('–');
  await expect(rows.nth(1).locator('.stats-change')).toContainText(/up\s*(2|3)\d/);
  await expect(rows.nth(2)).toContainText('Play Tone Tower to see your score');
  await expect(rows.nth(4).locator('small').first()).toHaveText(/^range \d+–\d+$/);
  await expect(page.locator('.stats-note')).toContainText('older runs don’t count here');
  const speed = page.locator('.stats-times');
  await expect(speed.getByRole('row', { name: /^One syllable/ })).toHaveText(
    /3\.4 s3\.4–3\.4 s▼ 1\.8 s faster\s*4\.6 s4\.6–4\.6 s$/,
  );
  await expect(speed.getByRole('row', { name: /^Whole words/ })).toHaveText(
    /–Play Skyrail\s*over 6\.0 s5\.0 s or more$/,
  );
  const tower = page.getByRole('row', { name: /^Tone Tower/ });
  await expect(tower).toContainText('9 runs');
  await expect(tower).toContainText('1 run');
  await expect(page.locator('.stats-journey')).toContainText('1,480floors climbed');
  await expect(page.locator('.stats-journey')).toContainText('1bridge built');
  await expect(page.locator('.stats-journey')).toContainText('2different words heard');
  // Nothing sticks out of the popup or the page.
  expect(
    await page.evaluate(() => {
      const dialog = document.querySelector('dialog')!;
      return [dialog, document.documentElement].every((e) => e.scrollWidth <= e.clientWidth);
    }),
  ).toBe(true);

  const explanation = page.locator('#stats-score-explanation');
  await expect(explanation).toBeHidden();
  await page.getByRole('button', { name: 'How the tone score works' }).click();
  await expect(explanation).toContainText('all six doors');
  await expect(explanation).toContainText('every other tone must have been one of the other doors');
  await expect(explanation.getByRole('link', { name: 'choice model by Luce' })).toHaveAttribute(
    'href',
    'https://en.wikipedia.org/wiki/Luce%27s_choice_axiom',
  );
  await page.getByRole('button', { name: 'How the tone score works' }).click();
  await expect(explanation).toBeHidden();
});

test('a tone opens its breakdown and starts practice with the tone it is mixed up with', async ({
  page,
}) => {
  await openStats(page);
  const rows = page.locator('.stats-row[aria-expanded]');
  await rows.nth(1).click();
  await expect(page.locator('#stats-tone-1')).toBeVisible();
  await rows.nth(2).click();
  await expect(page.locator('#stats-tone-1')).toBeHidden();
  const breakdown = page.locator('#stats-tone-4');
  await expect(breakdown).toContainText('When the tone is 5, you answer');
  const shares = await breakdown.locator('li > span:last-child').allTextContents();
  expect(shares.map((share) => parseInt(share)).reduce((a, b) => a + b, 0)).toBe(100);
  await breakdown.getByRole('button', { name: 'Practice 5 and 2' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-practice', 'true');
  await expect(page.locator('[data-tone]')).toHaveCount(2);
  expect(
    await page
      .locator('[data-tone]')
      .evaluateAll((doors) => doors.map((door) => (door as HTMLElement).dataset.tone).toSorted()),
  ).toEqual(['2', '5']);
});

test('Share sends one picture, and the numbers in words where a picture is impossible', async ({
  page,
}) => {
  await openStats(page);
  await page.evaluate(() => {
    const menu = matchMedia('(pointer: coarse)').matches;
    const show = async (image: Blob, text: string) => {
      const { width, height } = await createImageBitmap(image);
      document.title = `${image.type} ${width}x${height} ${text}`;
    };
    navigator.canShare = () => true;
    navigator.share = async ({ files, text = '' } = {}) => {
      if (files) await show(files[0], text);
      else document.title = text;
    };
    navigator.clipboard.write = async ([item]) => {
      if (menu) throw new Error('Touch devices use their share menu');
      await show(await item.getType('image/png'), await (await item.getType('text/plain')).text());
    };
  });
  const share = page.locator('#share-stats');
  await share.click();
  await expect(page).toHaveTitle(
    /^image\/png 960x\d{4} My Cantonese stats in Tone Tower https:\/\/tonetower\.github\.io\/cantonese\/$/,
  );
  await page.evaluate(() => {
    navigator.canShare = () => false;
    navigator.clipboard.write = async () => {
      throw new DOMException('No pictures', 'NotAllowedError');
    };
    navigator.clipboard.writeText = async (text) => {
      document.title = text;
    };
  });
  await share.click();
  await expect(page).toHaveTitle(
    /^My Cantonese stats in Tone Tower Tone score: Tone 1 100, Tone 2 /,
  );
  const text = await page.title();
  expect(text).toContain('Skyrail speed without tones: one syllable 3.4 s');
  expect(text).toContain('Skyrail speed with tones: one syllable 4.6 s, whole words over 6.0 s');
  expect(text).toContain('Best runs in Tone Tower: Easy 100 ✓, Hard 47');
  expect(text).not.toContain('1480');
  await expect(share).toHaveText('Share');
});

test('playing the tower fills the statistics', async ({ page }) => {
  await page.goto('/cantonese/');
  await page.locator('#start-adventure').click();
  const door = page.locator('[data-tone]:enabled').first();
  await door.click({ timeout: 15_000 });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('soundbound-cantonese-v1:stats') ?? '{}');
        return [saved.answers?.flat().length, saved.words?.length];
      }),
    )
    .toEqual([1, 1]);
});

for (const [game, info, place, start] of [
  ['Tone Tower', 'How the tone score works', '.stats-tones', 'Enter Tone Tower'],
  ['Skyrail', 'How the Skyrail speed works', '.stats-times', 'Board Skyrail'],
] as const)
  test(`links in the stats select ${game} without starting it`, async ({ page }) => {
    const other = page.locator(`[data-destination="${game === 'Skyrail' ? 'tone' : 'rail'}"]`);
    const ready = async () => {
      await expect(page.getByRole('dialog', { name: 'Your stats' })).toBeHidden();
      await expect(page.locator('#destination-title')).toHaveText(game);
      await expect(page.getByRole('button', { name: start })).toBeFocused();
      await expect(page.getByRole('button', { name: start })).toBeInViewport();
    };
    await openStats(page, false);
    await page.getByRole('button', { name: info }).click();
    const explanation = page.locator('.stats-explanation:visible');
    await explanation.getByRole('button', { name: `Play ${game}` }).click();
    await ready();

    await other.click();
    await page.locator('#open-stats').click();
    await page
      .locator(place)
      .getByRole('button', { name: `Play ${game}` })
      .first()
      .click();
    await ready();
  });

test('a link for a Skyrail time also chooses its answer style', async ({ page }) => {
  await openStats(page, false);
  for (const [column, name] of [
    [1, 'With tones'],
    [0, 'Without tones'],
  ] as const) {
    const row = page.locator('.stats-times').getByRole('row', { name: /^Whole words/ });
    await row.getByRole('button', { name: 'Play Skyrail' }).nth(column).click();
    await expect(page.locator('#destination-title')).toHaveText('Skyrail');
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await page.locator('[data-destination="rail"]').click();
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#open-stats').click();
  }
});

for (const [language, tones, second] of [
  ['mandarin', 5, 'Tone 2'],
  ['vietnamese', 6, 'huyền'],
] as const)
  test(`the popup fits the tones of ${language}`, async ({ page }) => {
    await page.goto(`/${language}/`);
    await page.locator('#open-stats').click();
    await expect(page.locator('.stats-tones > li')).toHaveCount(tones);
    await expect(page.locator('.stats-tones > li').nth(1)).toContainText(second);
    await expect(page.locator('.stats-tones .tone-mark')).toHaveCount(
      language === 'mandarin' ? tones : 0,
    );
    expect(
      await page.evaluate(() => {
        const dialog = document.querySelector('dialog')!;
        return dialog.scrollWidth <= dialog.clientWidth;
      }),
    ).toBe(true);
  });

test('red dots point to news in the stats and to a story never opened', async ({ page }) => {
  const dot = (button: string) => page.locator(`${button} .news-dot`);
  await openStats(page, false);
  await page.keyboard.press('Escape');
  await expect(dot('#open-story')).toBeVisible();
  await expect(dot('#open-stats')).toBeHidden();
  // The dot leaves the word in the middle of the button.
  const offset = await page.locator('#open-story').evaluate((button) => {
    const text = document.createRange();
    text.selectNodeContents(button.firstChild!);
    const [word, box] = [text.getBoundingClientRect(), button.getBoundingClientRect()];
    return word.left - box.left - (box.right - word.right);
  });
  expect(Math.abs(offset)).toBeLessThan(1);

  await page.locator('#open-story').click();
  await expect(page.locator('#open-stats')).toBeHidden();
  await page.locator('#skip-story').click();
  await expect(dot('#open-story')).toBeHidden();
  // Skyrail has a story of its own, and that one is still unread.
  await page.locator('[data-destination="rail"]').click();
  await expect(dot('#open-story')).toBeVisible();
  await page.locator('[data-destination="tone"]').click();
  await expect(dot('#open-story')).toBeHidden();

  await page.evaluate(
    (saved) => localStorage.setItem('soundbound-cantonese-v1:stats', JSON.stringify(saved)),
    stats,
  );
  await page.reload();
  await expect(dot('#open-story')).toBeHidden();
  await expect(dot('#open-stats')).toBeVisible();
  await page.locator('#open-stats').click();
  await page.keyboard.press('Escape');
  await expect(dot('#open-stats')).toBeHidden();
  await page.reload();
  await expect(page.locator('#open-stats')).toBeVisible();
  await expect(dot('#open-stats')).toBeHidden();
});
