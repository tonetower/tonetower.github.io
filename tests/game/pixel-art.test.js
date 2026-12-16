import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createRailJourney } from '../../src/world/rail-journey.ts';
import { drawRepairSpan } from '../../src/world/pixel-art.js';
import { harborPose } from '../../src/world/harbor-journey.ts';
import { drawTraveler } from '../../src/world/traveler.js';
import { drawWorld, P } from '../../src/world/pixel-world.js';

function recordingContext() {
  const pixels = [];
  const transforms = [];
  return {
    pixels,
    transforms,
    fillRect(...rect) {
      pixels.push([...rect, this.fillStyle]);
    },
    fillText() {},
    save() {},
    restore() {},
    translate(...values) {
      transforms.push(values);
    },
    scale(...values) {
      assert.ok(values.every(Number.isInteger), 'no fractional sprite scaling');
    },
  };
}

test('pixel geometry stays on the integer grid across animated scene samples', () => {
  for (const scene of ['hub', 'tone', 'tower-entry', 'tower-rest', 'rail']) {
    for (const time of [0, 0.15, 0.37, 0.58, 1.2, 4.6]) {
      const ctx = recordingContext();
      drawWorld(ctx, {
        scene,
        time,
        harbor: harborPose(Math.min(time / 1.85, 1), 1, time < 1.85),
        count: 6,
        selected: 0,
        result: 'success',
        open: 0.65,
        walk: 0.38,
        elapsed: time,
        lives: 3,
        maxLives: 4,
        rewards: {
          tone: { easy: true, normal: true, hard: true, extreme: true },
          tide: { easy: true, normal: true, hard: true, extreme: true },
        },
        rewardInteraction: 'tone-extreme',
      });
      assert.ok(ctx.pixels.length > 0);
      for (const pixel of ctx.pixels) {
        assert.ok(pixel.slice(0, 4).every(Number.isInteger), scene + ' contains a partial pixel');
        assert.ok(pixel[2] >= 0 && pixel[3] >= 0);
      }
    }
  }
});

test('reduced motion keeps ambient artwork and the explorer still as time changes', () => {
  const views = [
    ['hub', 0],
    ['tone', 0],
    ['tower-rest', 20],
    ['tower-rest', 40],
    ['tower-rest', 60],
    ['tower-rest', 80],
    ['rail', 0],
  ];
  for (const [scene, progress] of views) {
    const samples = [0, 1.7, 4.6].map((time) => {
      const ctx = recordingContext();
      drawWorld(ctx, {
        scene,
        time,
        restTime: time,
        progress,
        reduced: true,
        count: 2,
        rewards: {
          tone: { easy: true, normal: true, hard: true, extreme: true },
          tide: { easy: true, normal: true, hard: true, extreme: true },
        },
        rewardInteraction: 'tone-extreme',
      });
      return ctx.pixels;
    });
    assert.deepEqual(samples[0], samples[1], scene);
    assert.deepEqual(samples[0], samples[2], scene);
  }
});

test('walking and facing have distinct poses without moving the ground shadow', () => {
  const draw = (time, direction = 1) => {
    const ctx = recordingContext();
    drawTraveler(ctx, 100, 200, { time, walking: true, direction });
    return ctx.pixels;
  };
  const a = draw(0),
    b = draw(0.31),
    left = draw(0, -1);
  assert.notDeepEqual(a, b);
  assert.notDeepEqual(a, left);
  assert.deepEqual(a[0], b[0]);
});

test('bridge construction settles and reduced motion shows the completed span immediately', () => {
  const draw = (age, reduced = false) => {
    const ctx = recordingContext();
    drawRepairSpan(ctx, 200, P, { age, reduced });
    return ctx.pixels;
  };
  assert.notDeepEqual(draw(0.06), draw(1));
  const centerRail = (pixels) =>
    pixels.findLast(([x, y, w, h]) => x <= 229 && x + w > 229 && y <= 207 && y + h > 207)?.[4];
  assert.equal(centerRail(draw(0.06)), undefined);
  assert.equal(centerRail(draw(0.28)), P.cream);
  assert.deepEqual(draw(1), draw(8));
  assert.deepEqual(draw(0, true), draw(1));
});

function scenePixel(state, x, y) {
  const ctx = recordingContext();
  drawWorld(ctx, { reduced: true, count: 2, ...state });
  return ctx.pixels.findLast(
    ([left, top, width, height]) => x >= left && x < left + width && y >= top && y < top + height,
  )?.[4];
}

test('stone door frames leave the floor gauge in front of the room', () => {
  assert.equal(scenePixel({ scene: 'tone', count: 3, floor: 20 }, 47, 178), P.edge);
  assert.equal(scenePixel({ scene: 'tone', floor: 0 }, 28, 47), P.dark);
});

test('the two leaves slide apart to reveal a staircase and a lit exit', () => {
  const state = { scene: 'tone', result: 'success', selected: 0 };
  assert.equal(scenePixel({ ...state, open: 0 }, 140, 111), '#315952');
  assert.equal(scenePixel({ ...state, open: 0.5 }, 140, 111), P.dark);
  for (const x of [105, 179]) {
    assert.equal(scenePixel({ ...state, open: 0.5 }, x, 111), '#315952');
    assert.equal(scenePixel({ ...state, open: 1 }, x, 111), P.dark);
  }
  assert.equal(scenePixel({ ...state, open: 1 }, 140, 178), P.edge);
  assert.equal(scenePixel({ ...state, open: 1 }, 180, 140), P.cream);
});

test('a mistake marks the choice and solution without opening either door', () => {
  const state = { scene: 'tone', result: 'wrong', selected: 0, answer: 1, open: 1 };
  assert.equal(scenePixel(state, 140, 111), '#713e46');
  assert.equal(scenePixel(state, 334, 111), '#446851');
});

test('the sea shows through a missing span until the crossing is repaired', () => {
  const journey = createRailJourney();
  journey.update({ phase: 'answering', progress: 0 });
  const state = { scene: 'rail', progress: 0, journey: journey.tick(0) };
  const sea = scenePixel(state, 296, 196);
  assert.ok(sea);
  assert.equal(scenePixel(state, 299, 207), sea);
  assert.notEqual(scenePixel(state, 260, 207), sea);
  journey.update({ phase: 'correct', progress: 1 });
  // Hold the camera still while the bridge settles to compare the same point.
  const repaired = { ...state, journey: journey.tick(0, { paused: true }) };
  assert.equal(scenePixel(repaired, 299, 207), '#ffe8b8');
});

test('upper lookouts have solid sandstone under the traveler', () => {
  for (const [progress, x, sandstone] of [
    [40, 260, '#f8dab0'],
    [60, 299, '#f8dab0'],
    [80, 260, '#d9bea2'],
  ])
    assert.equal(scenePixel({ scene: 'tower-rest', progress }, x, 190), sandstone);
});

test('the locomotive and station stay aligned when the next prompt opens', () => {
  const journey = createRailJourney(19);
  journey.update({ phase: 'answering', progress: 19 });
  journey.update({ phase: 'landing', progress: 20 });
  const arrived = {
    scene: 'rail',
    phase: 'landing',
    progress: 20,
    journey: journey.tick(0, { reduced: true }),
  };
  journey.update({ phase: 'listening', progress: 20 });
  const next = { ...arrived, phase: 'listening', journey: journey.tick(0, { reduced: true }) };
  for (const state of [arrived, next]) {
    // The headlamp stays on the running line and the edge of the berth stays beside it.
    assert.equal(scenePixel(state, 224, 158), P.cream);
    assert.equal(scenePixel(state, 248, 199), '#c69976');
  }
});
