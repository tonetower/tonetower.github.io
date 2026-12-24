import { afterEach, expect, test, vi } from 'vitest';
import type { WorldFrame } from '../../src/types.ts';
import { cantonese, mandarin, vietnamese } from '../../src/languages/profiles.ts';
import { newYearGuests } from '../../src/game/new-year.ts';
import { drawFinale } from '../../src/world/world-finale.ts';
import { drawWorld } from '../../src/world/pixel-world.ts';
import { drawBridge } from '../../src/world/skyrail-world.ts';
import { drawTram } from '../../src/world/skyrail-tram.ts';
import { drawSprout, type SproutPose } from '../../src/world/sprout.ts';
import { toneStrokes } from '../../src/world/tone-light.ts';
import { stageOf } from '../../src/world/tower-layout.ts';
import { required } from '../helpers/required.ts';
import { worldFrame } from '../helpers/world-frame.ts';

const guests = newYearGuests(vietnamese, new Date('2027-03-01'));
const rewards = { guests, host: guests[11], nian: true, festival: 4 };
const tones = ['M5 30 Q60 30 95 17'];
const scenes = {
  home: { scene: 'hub', rewards, rewardInteraction: 'dragon' },
  race: { scene: 'hub', story: { world: 'tone', picture: 0 } },
  dark: { scene: 'hub', story: { world: 'tone', picture: 1 } },
  lanterns: { scene: 'hub', story: { world: 'tone', picture: 2 } },
  winter: { scene: 'hub', story: { world: 'tide', picture: 0 } },
  stranded: { scene: 'hub', story: { world: 'tide', picture: 1 } },
  departure: { scene: 'hub', story: { world: 'tide', picture: 2 } },
  room: { scene: 'tone', count: 4, floor: 44 },
  landing: { scene: 'tone', count: 6, floor: 84 },
  entry: { scene: 'tower-entry', entry: 0.5 },
  terrace: { scene: 'tower-rest', progress: 40 },
  rail: { scene: 'rail', progress: 72 },
  river: { scene: 'rail', progress: 110 },
} satisfies Record<string, Partial<WorldFrame>>;

function picture(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 400;
  const ctx = required(canvas.getContext('2d', { willReadFrequently: true }));
  draw(ctx);
  return canvas.toDataURL();
}
const scenePicture = (state: Partial<WorldFrame>) =>
  picture((ctx) => drawWorld(ctx, worldFrame({ guests, tones, ...state })));

afterEach(() => vi.restoreAllMocks());

test.each(Object.entries(scenes))(
  '%s artwork never draws at an impossible place',
  (_name, scene) => {
    const lost: unknown[][] = [];
    const context = CanvasRenderingContext2D.prototype;
    for (const method of ['fillRect', 'ellipse', 'lineTo', 'moveTo', 'drawImage'] as const) {
      const draw = context[method];
      vi.spyOn(context, method).mockImplementation(function (
        this: CanvasRenderingContext2D,
        ...values: unknown[]
      ) {
        const numbers = values.filter((value) => typeof value === 'number');
        if (!numbers.every(Number.isFinite)) lost.push([method, ...numbers]);
        Reflect.apply(draw, this, values);
      });
    }
    for (const time of [0, 0.37, 1.2, 4.6])
      scenePicture({
        ...scene,
        time,
        homeTime: time,
        elapsed: time,
        actor: { x: 237.4, y: 327.3 },
        walking: true,
        selected: 0,
        answer: 0,
        result: 'success',
        open: 0.65,
        walk: 0.38,
        lives: 3,
        maxLives: 4,
      });
    expect(lost).toEqual([]);
  },
);

test.each(Object.entries(scenes))(
  '%s stays still for people who prefer reduced motion',
  (_name, scene) => {
    const [first, ...later] = [0, 1.7, 4.6].map((time) =>
      scenePicture({ ...scene, time, homeTime: time, reduced: true }),
    );
    for (const next of later) expect(next).toBe(first);
  },
);

test('a scene moves when motion is welcome', () => {
  for (const scene of Object.values(scenes)) {
    const at = (time: number) => scenePicture({ ...scene, time, elapsed: time });
    expect(at(1)).not.toBe(at(2.7));
  }
});

test('both endings can be painted at any moment, and stand still without motion', () => {
  for (const scene of ['tone', 'rail'] as const) {
    const ending = (elapsed: number, reduced = false) =>
      picture((ctx) =>
        drawFinale(ctx, worldFrame({ scene, progress: 120, guests, elapsed, reduced })),
      );
    const moments = [0.1, 2.6, 4.2, 6, 9, 13].map((elapsed) => ending(elapsed));
    expect(new Set(moments).size).toBe(moments.length);
    expect(ending(3, true)).toBe(ending(20, true));
  }
});

test('guests wait for the train, but the guest of honour is not seen before the last gate', () => {
  const rail = (progress: number, last: number, name: 'cat' | 'pig') =>
    scenePicture({
      scene: 'rail',
      progress,
      guests: guests.map((guest, k) => (k === last ? name : guest)),
    });
  expect(rail(109, 10, 'cat')).not.toBe(rail(109, 10, 'pig'));
  for (const progress of [109, 119, 120])
    expect(rail(progress, 11, 'cat')).toBe(rail(progress, 11, 'pig'));
});

test('the story of Skyrail does not give the guest of honour away', () => {
  const at = (picture: number, last: 'cat' | 'pig') =>
    scenePicture({
      scene: 'hub',
      story: { world: 'tide', picture },
      guests: [...guests.slice(0, -1), last],
      time: 6,
      elapsed: 6,
    });
  for (const picture of [0, 1, 2]) expect(at(picture, 'cat')).toBe(at(picture, 'pig'));
});

test('the sprout has its own pose for walking, facing, sitting and every mood', () => {
  const draw = (pose: Partial<SproutPose>) =>
    picture((ctx) => drawSprout(ctx, 100, 200, { time: 0, ...pose }));
  const poses = [
    draw({}),
    draw({ walking: true }),
    draw({ walking: true, direction: -1 }),
    draw({ seated: true }),
    draw({ mood: 'happy' }),
    draw({ mood: 'sad' }),
    draw({ mood: 'listen' }),
  ];
  expect(new Set(poses).size).toBe(poses.length);
});

test('a bridge grows across the gap and the train gains something at every landing', () => {
  const bridge = (built: number) => picture((ctx) => drawBridge(ctx, 200, built));
  expect(bridge(0.4)).not.toBe(bridge(1));
  expect(bridge(1)).toBe(bridge(3));
  const trains = [0, 1, 2, 3, 4, 5].map((level) =>
    picture((ctx) =>
      drawTram(ctx, { x: 200, y: 200, level, turn: 0, speed: 0, time: 0, district: 0 }),
    ),
  );
  expect(new Set(trains).size).toBe(trains.length);
});

test('stairs lead to floor 60 and sky lanterns carry the climb from there', () => {
  expect([0, 20, 59].map(stageOf)).toEqual(['room', 'room', 'room']);
  expect([60, 80, 99, 140].map(stageOf)).toEqual(['landing', 'landing', 'landing', 'landing']);
});

test('every tone in every language can be drawn as a line of light', () => {
  for (const { toneDefinitions } of [cantonese, mandarin, vietnamese])
    for (const { path } of toneDefinitions) {
      const strokes = toneStrokes(path);
      expect(strokes.length).toBe(path.split('M').length - 1);
      const points = strokes.flat();
      expect(points.length).toBeGreaterThan(20);
      expect(points.every(({ x, y }) => x >= 0 && x <= 100 && y >= 0 && y <= 45)).toBe(true);
      for (const stroke of strokes)
        expect(stroke.every((point, k) => k === 0 || point.x >= stroke[k - 1].x)).toBe(true);
    }
});
