import type { Point, Run, Tone, ToneDefinition } from '../types.ts';
import { languagePages, site } from '../site.ts';
import { drawWorld, P } from '../world/pixel-world.ts';
import { drawFinale } from '../world/world-finale.ts';
import { createRailJourney } from '../world/rail-journey.ts';
import { sceneMotion } from '../world/world-motion.ts';
import { doorSlots, progressUnit } from '../world/worlds.ts';
import { required } from './dom.ts';
import { BLANK_MARK_PATH, toneDefinition } from './tone-presentation.ts';

const SIZE = 480;
const PANEL_TOP = 318;
const CHALLENGE = 'Can you beat me?';
// The pixel scene is enlarged, with its left and top edges cropped to frame the player.
const SCENE_SCALE = 1.5;
const SCENE_LEFT = 60;
// A lost tower run shows the whole room at its original size, below the title.
const ROOM_TOP = 78;

function missedWord(run: Run) {
  if (run.status !== 'lost') return null;
  const { text } = run.word;
  const spelling = run.word.syllables.map((s) => run.profile.format(s.transcription)).join(' ');
  return { text: text || spelling, spelling: text && text !== spelling ? spelling : '' };
}

// The doors as they stood when the last life was lost.
function lostRoom(run: Run) {
  if (run.status !== 'lost' || run.world !== 'tone') return null;
  const { profile, word, choices } = run;
  const target = word.syllables[run.targets[0]];
  const name = (tone: Tone) => toneDefinition(profile, tone).label.toLowerCase();
  const picked = choices.find((tone) => tone === run.lastAnswer);
  // Spoken tones can differ from the spelling. Say so, or the lit door looks like a mistake.
  const spoken = target.dictionaryTone !== undefined && target.dictionaryTone !== target.tone;
  return {
    doors: choices.map((tone) => toneDefinition(profile, tone)),
    picked: picked === undefined ? undefined : choices.indexOf(picked),
    answer: choices.indexOf(target.tone),
    target: run.targets[0],
    floor: run.opened,
    practice: run.config.practice,
    syllables: word.syllables.map((s) => ({
      text: s.text ?? '',
      spelling: profile.format(s.transcription),
    })),
    note: spoken ? `Said with ${name(target.tone)}` : '',
    summary: picked === undefined ? '' : `Picked ${name(picked)} instead of ${name(target.tone)}`,
  };
}
type Room = NonNullable<ReturnType<typeof lostRoom>>;

function scoreDetails(run: Run) {
  const { practice } = run.config;
  const rail = run.world === 'tide';
  const won = run.status === 'won';
  const difficulty = rail ? run.config.difficulty : run.config.variant;
  const facts = practice
    ? [rail ? 'Spelling practice' : 'Tone practice']
    : [difficulty[0].toUpperCase() + difficulty.slice(1)];
  if (rail) facts.push(run.config.variant === 'full' ? 'With tones' : 'Without tones');
  if (!practice) facts.push(run.mistakes + (run.mistakes === 1 ? ' miss' : ' misses'));
  const page = new URL(languagePages(run.profile).home.path, site.siteUrl);
  const place = `Tone Tower (${run.profile.label})`;
  const [unit, verb] = progressUnit(run.world, run.opened).split(' ');
  const achievement = practice
    ? `I got ${run.cleared} of ${run.attempts} right practising in ${place}.`
    : `I ${verb} ${run.opened} ${unit} on ${facts[0]} in ${place}.`;
  return {
    rail,
    won,
    language: run.profile.label,
    facts,
    count: practice ? run.cleared : run.opened,
    unit: practice ? `of ${run.attempts} correct` : progressUnit(run.world, run.opened),
    milestone: [
      run.newBest && 'New best',
      won && (rail ? 'Reached the final station' : 'Reached the top'),
    ]
      .filter(Boolean)
      .join(' · '),
    challenge: `${achievement} ${CHALLENGE}`,
    link: page.href,
    missed: missedWord(run),
    room: lostRoom(run),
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

function drawToneSymbol(
  ctx: CanvasRenderingContext2D,
  tone: ToneDefinition,
  { x, y, size, color }: Point & { size: number; color: string },
) {
  ctx.save();
  ctx.translate(x, y);
  if (tone.markPath === undefined) {
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(tone.symbol || tone.label, 0, 1);
  } else {
    ctx.scale(size / 30, size / 30);
    ctx.translate(-20, -20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(tone.markPath || BLANK_MARK_PATH));
  }
  ctx.restore();
}

function drawRoom(ctx: CanvasRenderingContext2D, room: Room, progress: number) {
  const { doors, picked, answer } = room;
  // Late enough for the door to be open and the explorer to be back at the entrance.
  const elapsed = 1.9;
  ctx.fillStyle = P.night;
  ctx.fillRect(0, 0, SIZE, ROOM_TOP);
  ctx.save();
  ctx.translate(0, ROOM_TOP);
  drawWorld(ctx, {
    ...sceneMotion({ phase: 'review', reason: 'tone' }, elapsed),
    scene: 'tone',
    progress,
    floor: room.floor,
    practice: room.practice,
    selected: picked,
    answer,
    count: doors.length,
    actor: { x: 0, y: 0 },
    entry: 0,
    time: 0,
    homeTime: 0,
    direction: 1,
    walking: false,
    reduced: false,
    elapsed,
    journey: null,
    towerCamera: 0,
  });
  doorSlots(doors.length).forEach(([x, y, w, h], i) => {
    const center = x + w / 2;
    if (i === picked)
      drawToneSymbol(ctx, doors[i], { x: center, y: y + h * 0.23, size: h * 0.26, color: P.red });
    else
      drawToneSymbol(ctx, doors[i], {
        x: center,
        y: y + h * 0.46,
        size: Math.min(52, h * 0.44),
        color: i === answer ? P.night : P.cream,
      });
  });
  ctx.restore();
}

function drawFirework(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  tip: string,
) {
  const rays = radius > 30 ? 16 : 12;
  for (let ray = 0; ray < rays; ray++) {
    const angle = (ray * Math.PI * 2) / rays;
    const reach = ray % 2 ? radius * 0.72 : radius;
    for (let step = 6; step <= reach; step += 5) {
      const last = step + 5 > reach;
      const size = last ? 3 : 2;
      ctx.fillStyle = last ? tip : color;
      // Sparks sag a little as they travel.
      ctx.fillRect(
        Math.round(x + Math.cos(angle) * step - size / 2),
        Math.round(y + Math.sin(angle) * step + (step * step) / 400 - size / 2),
        size,
        size,
      );
    }
  }
}

// The game's own victory scene, with its sky continued behind the title.
function drawVictory(ctx: CanvasRenderingContext2D, { rail, progress }: ScoreDetails) {
  ctx.fillStyle = '#1b2945';
  ctx.fillRect(0, 0, SIZE, ROOM_TOP);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 3 ? P.mist : P.cream;
    ctx.fillRect((i * 97 + 31) % SIZE, (i * 29 + 5) % ROOM_TOP, 1, 1);
  }
  ctx.save();
  ctx.translate(0, ROOM_TOP);
  drawFinale(
    ctx,
    {
      ...sceneMotion({}),
      scene: rail ? 'rail' : 'tone',
      progress,
      count: 2,
      actor: { x: 0, y: 0 },
      entry: 0,
      time: 0,
      homeTime: 0,
      direction: 1,
      walking: false,
      reduced: false,
      elapsed: 6.4,
      journey: null,
      towerCamera: 0,
    },
    P,
  );
  ctx.restore();
  drawFirework(ctx, 388, 62, 46, P.gold, P.cream);
  drawFirework(ctx, 76, 136, 34, P.teal, P.glass);
  drawFirework(ctx, 304, 34, 20, P.red, P.gold);
  drawFirework(ctx, 444, 142, 22, P.teal, P.cream);
}

function drawScene(ctx: CanvasRenderingContext2D, details: ScoreDetails): Point {
  const { rail, progress } = details;
  const top = rail ? 12 : 6;
  const actor = rail ? { x: 160, y: 164 } : { x: 214, y: 207 };
  ctx.save();
  ctx.scale(SCENE_SCALE, SCENE_SCALE);
  ctx.translate(-SCENE_LEFT, -top);
  drawWorld(ctx, {
    ...sceneMotion({}),
    scene: rail ? 'rail' : 'hub',
    progress,
    result: details.missed ? '' : 'success',
    count: 2,
    actor,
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
  return { x: (actor.x - SCENE_LEFT) * SCENE_SCALE, y: (actor.y - top) * SCENE_SCALE };
}

// The same lockup as the site header: sprout, wordmark and right-aligned language.
function drawLogo(ctx: CanvasRenderingContext2D, language: string, plain: boolean) {
  ctx.font = 'bold 32px DM, sans-serif';
  ctx.letterSpacing = '-1.4px';
  const width = ctx.measureText('Tone Tower').width;
  const left = plain ? 16 : Math.round(SIZE - width - 48 - 28);
  if (!plain) {
    // A plaque, like the game's own signs, keeps the moon and clouds away from the letters.
    ctx.fillStyle = P.stone;
    ctx.fillRect(left - 15, 12, SIZE - left + 3, 66);
    ctx.fillStyle = P.night;
    ctx.fillRect(left - 12, 15, SIZE - left - 3, 60);
  }
  ctx.save();
  ctx.translate(left, 20);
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
  ctx.fillText('Tone Tower', left + 48, 45);
  ctx.font = 'bold 12px DM, sans-serif';
  ctx.letterSpacing = '2.2px';
  ctx.textAlign = 'right';
  ctx.fillStyle = P.glass;
  ctx.fillText(language.toUpperCase(), left + 48 + width, 63);
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';
}

function drawMissedWord(ctx: CanvasRenderingContext2D, { missed }: ScoreDetails, explorer: Point) {
  if (!missed) return;
  const lines = [
    { text: 'This one got me', weight: '', size: 14, color: P.wood, gap: 22 },
    { text: missed.text, weight: 'bold ', size: 36, color: P.night, gap: 40 },
    ...(missed.spelling
      ? [{ text: missed.spelling, weight: 'bold ', size: 19, color: P.wood, gap: 25 }]
      : []),
  ].map((line) => {
    const font = (size: number) => `${line.weight}${size}px DM, sans-serif`;
    ctx.font = font(line.size);
    const size = Math.min(
      line.size,
      Math.floor((line.size * 196) / ctx.measureText(line.text).width),
    );
    ctx.font = font(size);
    return { ...line, font: ctx.font, width: ctx.measureText(line.text).width };
  });
  const width = Math.ceil(Math.max(...lines.map((line) => line.width))) + 32;
  const height = lines.reduce((sum, line) => sum + line.gap, 0) + 18;
  const left = Math.max(18, Math.round(explorer.x - width / 2));
  const top = explorer.y - height - 16;
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  box(left, top + 3, width, height - 6, P.night);
  box(left + 3, top, width - 6, height, P.night);
  box(left + 3, top + 3, width - 6, height - 6, P.cream);
  // A stepped tail keeps the bubble on the game's pixel grid.
  for (let step = 0; step < 4; step++) {
    box(explorer.x - 12 + step * 3, top + height - 3 + step * 3, 24 - step * 6, 3, P.night);
    if (step < 3)
      box(explorer.x - 9 + step * 3, top + height - 3 + step * 3, 18 - step * 6, 3, P.cream);
  }
  ctx.textAlign = 'center';
  let y = top + 4;
  for (const line of lines) {
    y += line.gap;
    ctx.font = line.font;
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, left + width / 2, y);
  }
  ctx.textAlign = 'left';
}

// The word sits beside the logo, so every door stays visible.
function drawRoomWord(ctx: CanvasRenderingContext2D, { syllables, target, note }: Room) {
  const left = 240;
  const width = SIZE - left - 14;
  ctx.fillStyle = P.cream;
  ctx.fillRect(left, 10, width, 60);
  const chinese = syllables.some(({ text, spelling }) => text !== spelling);
  const parts = [
    ...syllables.map(({ text }, i) => ({
      text,
      size: 32,
      space: chinese || !i ? 0 : 7,
      color: i === target ? P.wood : P.night,
      underline: i === target && syllables.length > 1,
    })),
    ...(chinese
      ? syllables.map(({ spelling }, i) => ({
          text: spelling,
          size: 21,
          space: i ? 5 : 10,
          color: i === target ? P.wood : P.shade,
          underline: false,
        }))
      : []),
  ];
  const measure = (scale: number) =>
    parts.map((part) => {
      ctx.font = `bold ${part.size * scale}px DM, sans-serif`;
      return { ...part, font: ctx.font, width: ctx.measureText(part.text).width };
    });
  const total = (items: ReturnType<typeof measure>) =>
    items.reduce((sum, part) => sum + part.width + part.space, 0);
  let line = measure(1);
  if (total(line) > width - 20) line = measure((width - 20) / total(line) - 0.03);
  let x = left + (width - total(line)) / 2;
  const baseline = note ? 40 : 51;
  for (const part of line) {
    x += part.space;
    ctx.font = part.font;
    ctx.fillStyle = part.color;
    ctx.fillText(part.text, x, baseline);
    if (part.underline) ctx.fillRect(x, baseline + 5, part.width, 2);
    x += part.width;
  }
  ctx.textAlign = 'center';
  ctx.font = '14px DM, sans-serif';
  ctx.fillStyle = P.night;
  ctx.fillText(note, left + width / 2, 63, width - 16);
  ctx.textAlign = 'left';
}

function drawCard(canvas: HTMLCanvasElement, details: ScoreDetails) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.scale(2, 2);
  if (details.room) {
    drawRoom(ctx, details.room, details.progress);
    drawLogo(ctx, details.language, true);
    drawRoomWord(ctx, details.room);
  } else if (details.won) {
    drawVictory(ctx, details);
    drawLogo(ctx, details.language, true);
  } else {
    const explorer = drawScene(ctx, details);
    drawLogo(ctx, details.language, false);
    drawMissedWord(ctx, details, explorer);
  }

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
  const challengeWidth = ctx.measureText(CHALLENGE + '  ').width;
  const footerLeft = (SIZE - challengeWidth - ctx.measureText(details.address).width) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(details.address, footerLeft + challengeWidth, 458);
  ctx.fillStyle = P.cream;
  ctx.fillText(CHALLENGE, footerLeft, 458);
  ctx.textAlign = 'center';

  if (details.milestone) {
    ctx.font = 'bold 16px DM, sans-serif';
    const width = Math.ceil(ctx.measureText(details.milestone).width) + 32;
    ctx.fillStyle = P.night;
    // In the tower room the explorer stands in the middle.
    const labelLeft = details.room ? SIZE - width - 22 : (SIZE - width) / 2;
    ctx.fillRect(labelLeft - 3, PANEL_TOP - 21, width + 6, 34);
    ctx.fillStyle = P.gold;
    ctx.fillRect(labelLeft, PANEL_TOP - 18, width, 28);
    ctx.fillStyle = P.night;
    ctx.fillText(details.milestone, labelLeft + width / 2, PANEL_TOP + 2);
  }
  return true;
}

export function showScoreCard(
  run: Run,
  textLanguage: string,
  body: HTMLElement,
  openDialog: (html: string) => void,
) {
  const details = scoreDetails(run);
  openDialog(
    /* HTML */ `<h2 id="dialog-title">Share your score</h2>
      <canvas class="score-card" width="960" height="960" role="img"></canvas>
      <div class="results-actions">
        <button type="button" class="primary" id="share-image" hidden>Share</button>
        <button type="button" class="primary" id="share-whatsapp" hidden>WhatsApp</button>
        <button type="button" class="primary" id="share-reddit" hidden>Reddit</button>
        <button type="button" class="secondary" id="copy-image" hidden>Copy image</button>
        <button type="button" class="secondary" id="save-image" hidden>Save image</button>
      </div>
      <p id="share-hint" hidden>
        Your score and the link are filled in. The picture is copied too, so you can paste it.
      </p>
      <p role="status">Preparing image…</p>`,
  );
  const canvas = body.querySelector('canvas')!;
  // Browsers pick regional character shapes from the canvas language.
  canvas.lang = textLanguage;
  const status = required(body, '[role="status"]');
  const message = `${details.challenge} ${details.link}`;
  const summary = [
    `Tone Tower ${details.language}`,
    ...details.facts,
    `${details.count} ${details.unit}`,
    details.milestone,
    details.missed && `Missed ${details.missed.text} ${details.missed.spelling}`.trim(),
    details.room?.summary,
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
    const show = (id: string, action: () => void) => {
      const button = required(body, id);
      button.hidden = false;
      button.onclick = action;
    };
    const save = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = details.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    };
    // Browsers that cannot copy pictures save them instead, so there is always one to add.
    const copy = async () => {
      try {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
        return true;
      } catch {
        save();
        return false;
      }
    };
    const openApp = async (app: string, address: string) => {
      status.textContent = (await copy())
        ? 'Picture copied. Paste it to add it.'
        : 'Picture saved. Add it if you like.';
      const tab = window.open(address);
      if (tab) {
        tab.opener = null;
        return;
      }
      // Pop-up blockers can stop the new tab, so leave a link to it.
      const link = document.createElement('a');
      link.href = address;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = `Open ${app}`;
      status.append(' ', link);
    };
    show('#save-image', () => {
      save();
      status.textContent = 'Picture saved.';
    });

    const picture = { files: [new File([blob], details.filename, { type: blob.type })] };
    // The link travels inside the text: a separate URL makes some apps drop the picture.
    const challenge = { ...picture, text: message };
    const data = navigator.canShare?.(challenge) ? challenge : picture;
    if (navigator.canShare?.(data)) {
      show('#share-image', async () => {
        status.textContent = '';
        try {
          await navigator.share(data);
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          status.textContent = 'Couldn’t share the picture. Save it to share it yourself.';
        }
      });
      // A phone's own share menu already lists its apps and hands them the picture.
      if (matchMedia('(pointer: coarse)').matches) return;
    }
    show('#share-whatsapp', () =>
      openApp('WhatsApp', `https://wa.me/?text=${encodeURIComponent(message)}`),
    );
    const post = new URLSearchParams({ url: details.link, title: details.challenge });
    show('#share-reddit', () => openApp('Reddit', `https://www.reddit.com/submit?${post}`));
    show('#copy-image', async () => {
      status.textContent = (await copy())
        ? 'Picture copied. Paste it anywhere.'
        : 'This browser can’t copy pictures, so it was saved instead.';
    });
    required(body, '#share-hint').hidden = false;
  });
}
