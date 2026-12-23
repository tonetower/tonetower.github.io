import { expect, test } from 'vitest';
import { STOPS } from '../../src/game/story.ts';
import { speakersAt } from '../../src/world/speakers.ts';

test.each(['tone', 'tide'] as const)(
  'at every stop of %s the two newest guests talk, from left to right',
  (world) => {
    for (const [stop, lines] of Object.entries(STOPS[world])) {
      const speakers = speakersAt(world, Number(stop));
      const newest = Number(stop) / 10 - 1;
      expect(speakers.map(({ guest }) => guest).sort()).toEqual(
        [newest - 1, newest, undefined].sort(),
      );
      // The sprout answers last. The tails need some room next to each other.
      expect(speakers[2].guest).toBeUndefined();
      expect(speakers[1].left - speakers[0].left).toBeGreaterThan(0.03);
      expect(speakers[2].left - speakers[1].left).toBeGreaterThan(0.03);
      for (const { up } of speakers) {
        expect(up).toBeGreaterThan(0.1);
        expect(up).toBeLessThan(0.6);
      }
      // One line of a phone holds this much.
      for (const line of lines) expect(line.length).toBeLessThan(35);
    }
  },
);
