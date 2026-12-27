import { LEVELS, type Way } from '../game/homecoming.ts';
import { medianTime } from '../game/median-time.ts';
import { toneScore } from '../game/tone-score.ts';
import { RAIL_TASKS, RAIL_WAYS, type Stats } from '../persistence/stats.ts';
import { languagePages, site } from '../site.ts';
import type { LanguageProfile, Progress, Tone } from '../types.ts';
import { drawGuest } from '../world/guests.ts';
import { P } from '../world/palette.ts';
import { drawHeaven } from '../world/sky.ts';
import { drawSprout } from '../world/sprout.ts';
import { homeRewards } from './home-rewards.ts';
import {
  PICTURE_WIDTH,
  drawLogo,
  drawToneSymbol,
  pictureOf,
  sharePicture,
} from './share-picture.ts';
import { TASK_NAMES, recordsOf, secondsText, waysOf } from './stats-dialog.ts';
import { toneDefinition, usesMarks } from './tone-presentation.ts';

type Context = CanvasRenderingContext2D;
const EDGE = 24;
const RIGHT = PICTURE_WIDTH - EDGE;
const SKY = 135;
const ROW = 30;
const TITLE = 44;
const COLUMNS = 24;
const FOOTER = 58;
const NONE = '–';

const WAY_NAMES: Record<Way, readonly [string, string]> = {
  tone: ['Tone Tower', ''],
  spelling: ['Skyrail', 'without tones'],
  full: ['Skyrail', 'with tones'],
};

/** Everything that there is to share. A part without any result is left out. */
function resultsOf(profile: LanguageProfile, progress: Progress, stats: Stats) {
  const scores = profile.tones.map((tone, asked) => ({
    tone,
    result: toneScore(asked, stats.answers[asked], profile.tones.length),
  }));
  const speeds = RAIL_TASKS.map((task) => ({
    task,
    times: RAIL_WAYS.map((way) => medianTime(stats.times[way][task])),
  }));
  const best = waysOf(profile)
    .map((way) => ({
      way,
      levels: LEVELS.map((level) => {
        const record = recordsOf(progress, way)[level];
        return record.runs ? { best: record.best, won: record.wins > 0 } : null;
      }),
    }))
    .filter(({ levels }) => levels.some((level) => level !== null));
  return {
    scores: scores.some(({ result }) => result) ? scores : [],
    speeds: speeds.some(({ times }) => times.some(Boolean)) ? speeds : [],
    best,
  };
}
type Results = ReturnType<typeof resultsOf>;
export function hasStatsToShare(...saves: Parameters<typeof resultsOf>) {
  return Object.values(resultsOf(...saves)).some((part) => part.length > 0);
}

const text = (
  ctx: Context,
  value: string,
  {
    x,
    y,
    size,
    color = P.cream,
    bold = false,
    align = 'left',
  }: {
    x: number;
    y: number;
    size: number;
    color?: string;
    bold?: boolean;
    align?: CanvasTextAlign;
  },
) => {
  ctx.font = `${bold ? 'bold ' : ''}${size}px DM, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
  const { width } = ctx.measureText(value);
  ctx.textAlign = 'left';
  return width;
};
const title = (ctx: Context, value: string, y: number) =>
  text(ctx, value, { x: EDGE, y: y + 34, size: 18, color: P.gold, bold: true });

// Vietnamese tones have names, the others numbers.
const toneText = (profile: LanguageProfile, tone: Tone) =>
  typeof tone === 'string' ? tone : toneDefinition(profile, tone).label;
function drawTone(ctx: Context, profile: LanguageProfile, tone: Tone, y: number) {
  const definition = toneDefinition(profile, tone);
  if (usesMarks(profile) && definition.symbol)
    drawToneSymbol(ctx, definition, { x: EDGE + 14, y: y + ROW / 2, size: 19, color: P.cream });
  else {
    text(ctx, usesMarks(profile) ? 'neutral' : toneText(profile, tone), {
      x: EDGE,
      y: y + 20,
      size: 16,
      bold: true,
    });
  }
}

function drawScores(ctx: Context, profile: LanguageProfile, { scores }: Results, top: number) {
  title(ctx, 'Tone score', top);
  const [start, end] = [EDGE + 72, RIGHT - 48];
  const at = (value: number) => start + ((end - start) * Math.max(0, Math.min(100, value))) / 100;
  scores.forEach(({ tone, result }, i) => {
    const y = top + TITLE + i * ROW;
    drawTone(ctx, profile, tone, y);
    const middle = y + ROW / 2;
    ctx.fillStyle = P.stone;
    ctx.fillRect(start, middle - 2, end - start, 4);
    text(ctx, result ? String(result.score) : NONE, {
      x: RIGHT,
      y: y + 22,
      size: 20,
      bold: true,
      align: 'right',
    });
    if (!result) return;
    const [low, high] = result.range ?? [result.score, result.score];
    ctx.fillStyle = P.teal;
    ctx.fillRect(at(low), middle - 2, at(high) - at(low), 4);
    ctx.beginPath();
    ctx.arc(at(result.score), middle, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

interface Cell {
  value: string;
  /** A run that made it to the end */
  won?: boolean;
}
function drawTick(ctx: Context, x: number, y: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x + 4, y - 2);
  ctx.lineTo(x + 11, y - 11);
  ctx.strokeStyle = P.gold;
  ctx.lineWidth = 2.5;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.stroke();
}
function drawTable(
  ctx: Context,
  top: number,
  columns: readonly { name: string; x: number }[],
  rows: readonly { name: string; note?: string; cells: readonly Cell[] }[],
) {
  columns.forEach(({ name, x }) =>
    text(ctx, name, { x, y: top + 16, size: 14, color: P.mist, align: 'center' }),
  );
  rows.forEach(({ name, note, cells }, i) => {
    const y = top + COLUMNS + i * ROW + 20;
    const width = text(ctx, name, { x: EDGE, y, size: 15 });
    if (note) text(ctx, note, { x: EDGE + width + 5, y, size: 13, color: P.mist });
    cells.forEach(({ value, won }, k) => {
      const { x } = columns[k];
      const color = won ? P.gold : P.cream;
      const width = text(ctx, value, { x, y, size: 18, color, bold: true, align: 'center' });
      if (won) drawTick(ctx, x + width / 2 + 4, y);
    });
  });
}

// The sprout and every animal that the player has brought home, under the evening sky of home
function drawFriends(ctx: Context, friends: ReturnType<typeof homeRewards>['guests']) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PICTURE_WIDTH, SKY);
  ctx.clip();
  drawHeaven(ctx, {
    district: 0,
    time: 0,
    view: 'stats',
    moon: [418, 46, 26],
    seaTop: 112,
    isles: [],
    lanterns: 0,
  });
  const [left, right] = [24, PICTURE_WIDTH - 32];
  const step = Math.min(50, (right - left) / Math.max(1, friends.length));
  const first = Math.min(206, right - step * friends.length);
  const ground = SKY - 9;
  drawSprout(ctx, first, ground, { reduced: true, mood: 'happy' });
  friends.forEach((name, i) =>
    drawGuest(ctx, name, { x: first + step * (i + 1), y: ground, reduced: true }),
  );
  ctx.restore();
}

/** The parts of the picture from top to bottom, with their heights */
function partsOf(profile: LanguageProfile, results: Results) {
  const { scores, speeds, best } = results;
  const table = (rows: number) => TITLE + COLUMNS + rows * ROW;
  const parts: { height: number; draw: (ctx: Context, top: number) => void }[] = [];
  if (scores.length)
    parts.push({
      height: TITLE + scores.length * ROW,
      draw: (ctx, top) => drawScores(ctx, profile, results, top),
    });
  if (speeds.length)
    parts.push({
      height: table(speeds.length),
      draw(ctx, top) {
        title(ctx, 'Skyrail speed', top);
        drawTable(
          ctx,
          top + TITLE,
          [
            { name: 'without tones', x: 270 },
            { name: 'with tones', x: 400 },
          ],
          speeds.map(({ task, times }) => ({
            name: TASK_NAMES[task],
            cells: times.map((time) => ({ value: time ? secondsText(time) : NONE })),
          })),
        );
      },
    });
  if (best.length)
    parts.push({
      height: table(best.length),
      draw(ctx, top) {
        title(ctx, 'Best runs', top);
        drawTable(
          ctx,
          top + TITLE,
          LEVELS.map((level, i) => ({ name: capital(level), x: 228 + i * 66 })),
          best.map(({ way, levels }) => ({
            name: WAY_NAMES[way][0],
            note: WAY_NAMES[way][1],
            cells: levels.map((level) =>
              level ? { value: String(level.best), won: level.won } : { value: NONE },
            ),
          })),
        );
      },
    });
  return parts;
}
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

// For apps that get no picture: the same numbers in words
function resultsText(profile: LanguageProfile, { scores, speeds, best }: Results) {
  const lines: [string, string[]][] = [
    [
      'Tone score',
      scores.flatMap(({ tone, result }) =>
        result ? [`${toneText(profile, tone)} ${result.score}`] : [],
      ),
    ],
    ...RAIL_WAYS.map((way, i): [string, string[]] => [
      `Skyrail speed ${WAY_NAMES[way][1]}`,
      speeds.flatMap(({ task, times }) => {
        const time = times[i];
        return time ? [`${TASK_NAMES[task].toLowerCase()} ${secondsText(time)}`] : [];
      }),
    ]),
    ...best.map(({ way, levels }): [string, string[]] => [
      `Best runs in ${WAY_NAMES[way].join(' ').trim()}`,
      levels.flatMap((level, i) =>
        level ? [`${capital(LEVELS[i])} ${level.best}${level.won ? ' ✓' : ''}`] : [],
      ),
    ]),
  ];
  return lines.flatMap(([name, values]) =>
    values.length ? [`${name}: ${values.join(', ')}`] : [],
  );
}

export function shareStats(
  profile: LanguageProfile,
  progress: Progress,
  stats: Stats,
  button: HTMLElement,
) {
  const results = resultsOf(profile, progress, stats);
  const parts = partsOf(profile, results);
  const page = new URL(languagePages(profile).home.path, site.siteUrl);
  const { guests } = homeRewards(progress, profile);
  const height = SKY + parts.reduce((sum, part) => sum + part.height, 0) + FOOTER;
  const image = pictureOf([PICTURE_WIDTH, height], 'en', (ctx, logo) => {
    ctx.fillStyle = P.night;
    ctx.fillRect(0, 0, PICTURE_WIDTH, height);
    drawFriends(ctx, guests);
    drawLogo(ctx, logo, profile.label);
    let top = SKY;
    for (const part of parts) {
      part.draw(ctx, top);
      top += part.height;
    }
    text(ctx, (page.host + page.pathname).replace(/\/$/, ''), {
      x: PICTURE_WIDTH / 2,
      y: height - 20,
      size: 15,
      color: P.teal,
      bold: true,
      align: 'center',
    });
  });
  const heading = `My ${profile.label} stats in Tone Tower`;
  return sharePicture(
    {
      message: `${heading} ${page.href}`,
      messageAlone: [heading, ...resultsText(profile, results), page.href].join('\n'),
      filename: `tone-tower-${profile.slug}-stats.png`,
    },
    image,
    button,
  );
}
