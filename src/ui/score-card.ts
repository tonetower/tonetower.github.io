import type { Point, Run, Tone } from '../types.ts';
import { languagePages, site } from '../site.ts';
import { P } from '../world/palette.ts';
import { drawWorld } from '../world/pixel-world.ts';
import { skyColor } from '../world/views.ts';
import { drawFirework } from '../world/fireworks.ts';
import { STILL, drawFinale } from '../world/world-finale.ts';
import { createRailJourney } from '../world/rail-journey.ts';
import { newYearGuests } from '../game/new-year.ts';
import { sceneMotion } from '../world/world-motion.ts';
import { answerObject, doorSlots, progressUnit } from '../world/worlds.ts';
import {
  PICTURE_WIDTH,
  drawLogo,
  drawToneSymbol,
  pictureOf,
  sharePicture,
} from './share-picture.ts';
import { toneDefinition } from './tone-presentation.ts';

const SIZE = PICTURE_WIDTH;
const PANEL_TOP = 318;
const CHALLENGE = 'Can you beat me?';
// The scene is enlarged, with its left and top edges cropped to frame the player.
const SCENE_SCALE = 1.5;
const SCENE_LEFT = 60;
// A lost tower run shows the whole room at its original size, below the title.
const ROOM_TOP = 78;
const SEAM = 44;
// The same ink as the lantern labels in game-feedback.css.
const LANTERN_INK = '#4a1f2e';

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
    guests: newYearGuests(run.profile),
    language: run.profile.label,
    facts,
    count: practice ? run.cleared : run.opened,
    unit: practice ? `of ${run.attempts} correct` : progressUnit(run.world, run.opened),
    milestone: [
      run.newBest && 'New best',
      won && (rail ? 'Reached the last gate' : 'Reached the top'),
    ]
      .filter(Boolean)
      .join(' · '),
    message: `${achievement} ${CHALLENGE} ${page.href}`,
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

function drawRoom(ctx: CanvasRenderingContext2D, room: Room, progress: number) {
  const { doors, picked, answer } = room;
  // Late enough for the way to be open and the explorer to be back where he started.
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
  });
  // Paper lanterns carry dark ink, as they do in the game.
  const lantern = answerObject(room.floor) === 'lantern';
  doorSlots(doors.length, room.floor).forEach(([x, y, w, h], i) => {
    const center = x + w / 2;
    // The creature behind a wrong door needs the lower half, so the symbol moves up.
    if (i === picked && !lantern)
      drawToneSymbol(ctx, doors[i], { x: center, y: y + h * 0.23, size: h * 0.26, color: P.red });
    else
      drawToneSymbol(ctx, doors[i], {
        x: center,
        y: y + h * 0.46,
        size: Math.min(52, h * 0.44),
        color: i === picked ? P.red : lantern ? LANTERN_INK : i === answer ? P.night : P.cream,
      });
  });
  ctx.restore();
}

// The game's own victory scene, with its sky continued behind the title.
function drawVictory(ctx: CanvasRenderingContext2D, { rail, progress, guests }: ScoreDetails) {
  ctx.save();
  ctx.translate(0, ROOM_TOP);
  drawFinale(ctx, {
    ...sceneMotion({}),
    scene: rail ? 'rail' : 'tone',
    progress,
    guests,
    count: 2,
    actor: { x: 0, y: 0 },
    entry: 0,
    time: 0,
    homeTime: 0,
    direction: 1,
    walking: false,
    reduced: false,
    elapsed: STILL[rail ? 'rail' : 'tone'],
    journey: null,
  });
  ctx.restore();
  // The title's sky sinks into the moonlight below it without an edge.
  const sky = ctx.createLinearGradient(0, ROOM_TOP, 0, ROOM_TOP + SEAM);
  for (const [at, strength] of [
    [0, 'ff'],
    [0.5, '50'],
    [1, '00'],
  ] as const)
    sky.addColorStop(at, skyColor(4, 0) + strength);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SIZE, ROOM_TOP + SEAM);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 3 ? P.mist : P.cream;
    ctx.beginPath();
    ctx.arc((i * 97 + 31) % SIZE, (i * 29 + 5) % ROOM_TOP, i % 3 ? 0.6 : 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  drawFirework(ctx, { x: 388, y: 62, reach: 46, colors: [P.gold, P.red], age: 0.8 });
  drawFirework(ctx, { x: 304, y: 34, reach: 20, colors: [P.red, P.gold], age: 0.8 });
  drawFirework(ctx, { x: 444, y: 142, reach: 22, colors: [P.teal, P.cream], age: 0.8 });
}

function drawScene(ctx: CanvasRenderingContext2D, details: ScoreDetails): Point {
  const { rail, progress } = details;
  const top = rail ? 12 : 6;
  const actor = rail ? { x: 178, y: 150 } : { x: 214, y: 207 };
  ctx.save();
  ctx.scale(SCENE_SCALE, SCENE_SCALE);
  ctx.translate(-SCENE_LEFT, -top);
  drawWorld(ctx, {
    ...sceneMotion({}),
    scene: rail ? 'rail' : 'hub',
    progress,
    guests: details.guests,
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
    // The card has its own numbers, so the bridge sign and the hearts stay out of the picture.
    top: -40,
  });
  ctx.restore();
  return { x: (actor.x - SCENE_LEFT) * SCENE_SCALE, y: (actor.y - top) * SCENE_SCALE };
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
  // One line around the bubble and its tail, which points at the traveller
  ctx.beginPath();
  ctx.roundRect(left + 1.5, top + 1.5, width - 3, height - 3, 6);
  ctx.moveTo(explorer.x - 9, top + height - 2);
  ctx.lineTo(explorer.x, top + height + 9);
  ctx.lineTo(explorer.x + 9, top + height - 2);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = P.night;
  ctx.stroke();
  ctx.fillStyle = P.cream;
  ctx.fill();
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

function drawCard(ctx: CanvasRenderingContext2D, logo: CanvasImageSource, details: ScoreDetails) {
  if (details.room) {
    drawRoom(ctx, details.room, details.progress);
    drawLogo(ctx, logo, details.language);
    drawRoomWord(ctx, details.room);
  } else if (details.won) {
    drawVictory(ctx, details);
    drawLogo(ctx, logo, details.language);
  } else {
    const explorer = drawScene(ctx, details);
    drawLogo(ctx, logo, details.language, { plaque: true });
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
    // On the tower's floors the explorer stands left of the middle, close to the edge.
    const aside = details.room || (details.won && !details.rail);
    const labelLeft = aside ? SIZE - width - 22 : (SIZE - width) / 2;
    ctx.fillRect(labelLeft - 3, PANEL_TOP - 21, width + 6, 34);
    ctx.fillStyle = P.gold;
    ctx.fillRect(labelLeft, PANEL_TOP - 18, width, 28);
    ctx.fillStyle = P.night;
    ctx.fillText(details.milestone, labelLeft + width / 2, PANEL_TOP + 2);
  }
}

export function shareScoreCard(run: Run, textLanguage: string, button: HTMLElement) {
  const details = scoreDetails(run);
  const image = pictureOf([SIZE, SIZE], textLanguage, (ctx, logo) => drawCard(ctx, logo, details));
  return sharePicture(details, image, button);
}
