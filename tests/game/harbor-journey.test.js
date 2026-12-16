import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createHarborJourney, destinations, ferryBerths } from '../../src/world/harbor-journey.ts';

test('a harbor crossing boards from one pier and disembarks at the other', () => {
  const crossing = createHarborJourney('tone');
  assert.deepEqual(crossing.tick(0).actor, destinations.tone);
  crossing.sail('rail');

  const boarding = crossing.tick(0.24);
  assert.equal(boarding.walking, true);
  assert.deepEqual(boarding.ferry, ferryBerths.tone);

  const channel = crossing.tick(0.68);
  assert.equal(channel.walking, false);
  assert.equal(channel.sailing, true);
  assert.deepEqual(channel.actor, channel.ferry);
  assert.ok(channel.ferry.y > ferryBerths.tone.y);

  const landing = crossing.tick(0.56);
  assert.equal(landing.walking, true);
  assert.deepEqual(landing.ferry, ferryBerths.rail);
  assert.deepEqual(crossing.tick(1).actor, destinations.rail);
});

test('changing destinations reverses the ferry without jumping and reduced motion settles at the dock', () => {
  const crossing = createHarborJourney('rail');
  crossing.sail('tone');
  const midway = crossing.tick(0.92);
  crossing.sail('rail');
  const turned = crossing.tick(0);
  assert.deepEqual(turned.ferry, midway.ferry);
  assert.equal(turned.direction, 1);
  assert.deepEqual(crossing.tick(1).actor, destinations.rail);

  crossing.sail('tone', true);
  assert.deepEqual(crossing.tick(0).ferry, ferryBerths.tone);
  crossing.sail('rail');
  crossing.tick(0.1);
  const settled = crossing.tick(0, true);
  assert.equal(settled.sailing || settled.walking, false);
  assert.deepEqual(settled.actor, destinations.rail);
});
