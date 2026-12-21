import type { Run } from '../types.ts';
import { languagePages, site } from '../site.ts';
import { destinations, drawWorld, P } from '../world/pixel-world.ts';
import { createRailJourney } from '../world/rail-journey.ts';
import { sceneMotion } from '../world/world-motion.ts';
import { progressUnit } from '../world/worlds.ts';
import { required } from './dom.ts';

const SIZE = 480;
const SCENE_TOP = 62;
const PANEL_TOP = 318;

function scoreDetails(run: Run) {
  const { practice } = run.config;
  const rail = run.world === 'tide';
  const difficulty = rail ? run.config.difficulty : run.config.variant;
  const facts = practice
    ? [rail ? 'Spelling practice' : 'Tone practice']
    : [rail ? 'Skyrail' : 'Tower', difficulty[0].toUpperCase() + difficulty.slice(1)];
  if (rail) facts.push(run.config.variant === 'full' ? 'With tones' : 'Without tones');
  if (!practice) facts.push(run.mistakes + (run.mistakes === 1 ? ' miss' : ' misses'));
  const page = new URL(languagePages(run.profile).home.path, site.siteUrl);
  return {
    rail,
    language: run.profile.label,
    facts,
    count: practice ? run.cleared : run.opened,
    unit: practice ? `of ${run.attempts} correct` : progressUnit(run.world, run.opened),
    milestone: run.status === 'won' ? (rail ? 'Reached the final station' : 'Reached the top') : '',
    // Practice has no height, so its tower lights up with the share of correct answers.
    progress: practice
      ? rail
        ? 0
        : Math.round((run.cleared / Math.max(1, run.attempts)) * 100)
      : run.opened,
    address: (page.host + page.pathname).replace(/\/$/, ''),
    filename: `tone-tower-${run.profile.slug}-${practice ? 'practice' : rail ? 'skyrail' : 'tower'}.png`,
  };
}
type ScoreDetails = ReturnType<typeof scoreDetails>;

function drawScene(ctx: CanvasRenderingContext2D, { rail, progress }: ScoreDetails) {
  ctx.save();
  ctx.translate(0, SCENE_TOP);
  drawWorld(ctx, {
    ...sceneMotion({}),
    scene: rail ? 'rail' : 'hub',
    progress,
    result: 'success',
    count: 2,
    actor: destinations.tone,
    entry: 0,
    time: 0,
    homeTime: 0,
    direction: 1,
    walking: false,
    reduced: true,
    elapsed: 0,
    journey: rail ? createRailJourney(progress).tick(0, { reduced: true }) : null,
    towerCamera: 0,
  });
  ctx.restore();
  // Each Skyrail region has its own sky, so continue the scene's color behind the title.
  const [red, green, blue] = ctx.getImageData(2, SCENE_TOP * 2 + 2, 1, 1).data;
  ctx.fillStyle = `rgb(${red} ${green} ${blue})`;
  ctx.fillRect(0, 0, SIZE, SCENE_TOP);
}

// The same lockup as the site header: sprout, wordmark and right-aligned language.
function drawLogo(ctx: CanvasRenderingContext2D, language: string) {
  ctx.font = 'bold 32px DM, sans-serif';
  ctx.letterSpacing = '-1.4px';
  const width = ctx.measureText('Tone Tower').width;
  const left = Math.round((SIZE - width - 48) / 2);
  ctx.save();
  ctx.translate(left, 17);
  ctx.scale(1.8, 1.8);
  for (const [shape, color] of [
    ['M9 7V3H5V0h5v3h5V0h4v4h-6v4', '#80b79a'],
    ['M4 8h12v3h3v9h-3v3H4v-3H1v-9h3Z', '#edbd76'],
    ['M5 13h2v3H5m8-3h2v3h-2m-5 5h4v1H8', '#19293d'],
  ]) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(shape));
  }
  ctx.restore();
  ctx.fillStyle = P.cream;
  ctx.fillText('Tone Tower', left + 48, 42);
  ctx.font = 'bold 12px DM, sans-serif';
  ctx.letterSpacing = '2.2px';
  ctx.textAlign = 'right';
  ctx.fillStyle = P.glass;
  ctx.fillText(language.toUpperCase(), left + 48 + width, 60);
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';
}

function drawCard(canvas: HTMLCanvasElement, details: ScoreDetails) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.scale(2, 2);
  drawScene(ctx, details);
  drawLogo(ctx, details.language);

  ctx.fillStyle = P.night;
  ctx.fillRect(0, PANEL_TOP, SIZE, SIZE - PANEL_TOP);
  ctx.fillStyle = P.gold;
  ctx.fillRect(0, PANEL_TOP, SIZE, 3);

  const count = String(details.count);
  const countFont = 'bold 68px DM, sans-serif';
  const unitFont = 'bold 28px DM, sans-serif';
  ctx.font = countFont;
  const countWidth = ctx.measureText(count).width;
  ctx.font = unitFont;
  const left = (SIZE - countWidth - 12 - ctx.measureText(details.unit).width) / 2;
  ctx.fillStyle = P.cream;
  ctx.fillText(details.unit, left + countWidth + 12, 388);
  ctx.font = countFont;
  ctx.fillStyle = P.gold;
  ctx.fillText(count, left, 388);

  ctx.textAlign = 'center';
  ctx.font = '18px DM, sans-serif';
  ctx.fillStyle = P.glass;
  ctx.fillText(details.facts.join('  ·  '), SIZE / 2, 420, 440);
  ctx.font = 'bold 15px DM, sans-serif';
  ctx.fillStyle = P.teal;
  ctx.fillText(details.address, SIZE / 2, 458, 440);

  if (details.milestone) {
    ctx.font = 'bold 16px DM, sans-serif';
    const width = Math.ceil(ctx.measureText(details.milestone).width) + 32;
    ctx.fillStyle = P.night;
    ctx.fillRect((SIZE - width) / 2 - 3, PANEL_TOP - 21, width + 6, 34);
    ctx.fillStyle = P.gold;
    ctx.fillRect((SIZE - width) / 2, PANEL_TOP - 18, width, 28);
    ctx.fillStyle = P.night;
    ctx.fillText(details.milestone, SIZE / 2, PANEL_TOP + 2);
  }
  return true;
}

export function showScoreCard(run: Run, body: HTMLElement, openDialog: (html: string) => void) {
  const details = scoreDetails(run);
  openDialog(
    /* HTML */ `<h2 id="dialog-title">Your score card</h2>
      <canvas class="score-card" width="960" height="960" role="img"></canvas>
      <div class="results-actions">
        <button type="button" class="primary" id="share-image" hidden>Share image</button>
        <button type="button" class="secondary" id="download-image" disabled>Download PNG</button>
      </div>
      <p role="status">Preparing image…</p>`,
  );
  const canvas = body.querySelector('canvas')!;
  const status = required(body, '[role="status"]');
  const download = body.querySelector<HTMLButtonElement>('#download-image')!;
  const share = required(body, '#share-image');
  const summary = [
    `Tone Tower ${details.language}`,
    ...details.facts,
    `${details.count} ${details.unit}`,
    details.milestone,
  ]
    .filter(Boolean)
    .join(' · ');
  canvas.setAttribute('aria-label', summary);
  function unavailable() {
    status.textContent = 'Couldn’t create the image. ' + summary;
  }
  if (!drawCard(canvas, details)) return unavailable();
  canvas.toBlob((blob) => {
    if (!blob) return unavailable();
    status.textContent = '';
    download.disabled = false;
    download.onclick = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = details.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    };
    const data = { files: [new File([blob], details.filename, { type: blob.type })] };
    if (!navigator.canShare?.(data)) return;
    share.hidden = false;
    share.onclick = async () => {
      status.textContent = '';
      try {
        await navigator.share(data);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        status.textContent = 'Couldn’t share the image. Download the PNG to share it manually.';
      }
    };
  });
}
