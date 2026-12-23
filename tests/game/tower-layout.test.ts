import { assert, test } from 'vitest';
import { LANDING_START, doorSlots, roomStart, towerView } from '../../src/world/tower-layout.ts';

// As wide as a phone shows it, see phone-game.css
const SHOWN = 340;
test.each(['room', 'landing'] as const)(
  'a phone shows every answer and the sprout: %s',
  (place) => {
    const left = towerView(place, SHOWN);
    for (const count of [2, 3, 4, 5, 6]) {
      const start = place === 'landing' ? LANDING_START : roomStart(count);
      assert.ok(start - 14 > left && start + 14 < left + SHOWN);
      for (const [x, , width] of doorSlots(count, place === 'landing' ? 60 : 0)) {
        assert.ok(x - 4 >= left, `${count} answers, from the left`);
        assert.ok(x + width + 4 <= left + SHOWN, `${count} answers, from the right`);
      }
    }
  },
);

test('a whole picture is never moved', () => {
  for (const place of ['room', 'landing', 'terrace'] as const)
    assert.equal(towerView(place, 480), 0);
});
