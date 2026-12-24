import { worldFrame } from '../helpers/world-frame.ts';
import { test } from 'vitest';
import { assert } from 'vitest';
import { drawFloorGauge, drawFloorSign } from '../../src/world/tower-details.ts';
import { P } from '../../src/world/palette.ts';
test('the full tower stays visible and lights exactly one window per completed floor', () => {
  for (const progress of [0, 1, 19, 20, 59, 80, 100]) {
    const windows: string[] = [],
      labels: string[] = [];
    const ctx = Object.assign(document.createElement('canvas').getContext('2d')!, {
      fillRect(x: number, y: number, w: number, h: number) {
        assert.ok([x, y, w, h].every(Number.isFinite));
        assert.ok(w >= 0 && h >= 0);
        if (w === 2 && h === 3) windows.push(String(ctx.fillStyle));
      },
      fillText(value: string) {
        labels.push(value);
      },
    });
    const frame = worldFrame({ progress, floor: Math.min(99, progress) });
    drawFloorGauge(ctx, frame);
    drawFloorSign(ctx, frame);
    assert.equal(windows.length, 100);
    assert.equal(windows.filter((color) => color !== P.shade).length, progress);
    assert.ok(labels.length > 0 && labels.every((label) => !label.includes('/')));
  }
});
