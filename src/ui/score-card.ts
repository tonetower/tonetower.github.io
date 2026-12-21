import type { Run } from '../types.ts';
import { destinations, drawWorld, P } from '../world/pixel-world.ts';
import { sceneMotion } from '../world/world-motion.ts';
import { required } from './dom.ts';

function scoreDetails(run: Run) {
  const rail = run.world === 'tide';
  const difficulty = rail ? run.config.difficulty : run.config.variant;
  const mode = run.config.practice
    ? rail
      ? 'Spelling practice'
      : 'Tone practice'
    : (rail ? 'Skyrail' : 'Tower') + ' · ' + difficulty[0].toUpperCase() + difficulty.slice(1);
  const score = run.config.practice
    ? run.cleared + ' of ' + run.attempts + ' correct'
    : run.opened +
      (rail
        ? run.opened === 1
          ? ' span crossed'
          : ' spans crossed'
        : run.opened === 1
          ? ' floor lit'
          : ' floors lit');
  const misses = run.mistakes + (run.mistakes === 1 ? ' miss' : ' misses');
  const milestone = rail ? 'Final station' : 'Summit reached';
  const category = run.config.practice ? 'practice' : rail ? 'skyrail' : 'tower';
  return {
    language: run.profile.label,
    mode,
    score,
    subtitle: run.status === 'won' ? milestone + ' · ' + misses : misses,
    floors: category === 'tower' ? run.opened : 0,
    destination: rail ? ('rail' as const) : ('tone' as const),
    filename: `tone-tower-${run.profile.slug}-${category}.png`,
  };
}

function drawCard(canvas: HTMLCanvasElement, details: ReturnType<typeof scoreDetails>) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const { language, mode, score, subtitle, destination } = details;
  ctx.scale(2, 2);
  ctx.save();
  ctx.translate(0, 40);
  drawWorld(ctx, {
    ...sceneMotion({}),
    scene: 'hub',
    progress: details.floors,
    count: 2,
    actor: destinations[destination],
    entry: 0,
    time: 0,
    homeTime: 0,
    direction: 1,
    walking: false,
    reduced: true,
    elapsed: 0,
    journey: null,
    towerCamera: 0,
  });
  ctx.restore();
  ctx.fillStyle = P.night;
  ctx.fillRect(0, 0, 480, 48);
  ctx.fillRect(0, 308, 480, 172);
  ctx.fillStyle = P.gold;
  ctx.fillRect(0, 306, 480, 2);
  ctx.textAlign = 'center';
  const line = (text: string, y: number, font: string, color: string) => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, 240, y, 440);
  };
  line('TONE TOWER', 32, 'bold 21px monospace', P.cream);
  line(language + '  /  ' + mode, 350, 'bold 20px DM, sans-serif', P.teal);
  line(score, 407, 'bold 46px DM, sans-serif', P.cream);
  line(subtitle, 449, '20px DM, sans-serif', P.glass);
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
  const summary = [details.language, details.mode, details.score, details.subtitle].join(' · ');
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
