import { stageOf } from './tower-layout.ts';
export { doorSlots } from './tower-layout.ts';

// Higher up the answers hang on sky lanterns instead of doors.
export const answerObject = (floor: number) => (stageOf(floor) === 'landing' ? 'lantern' : 'door');
/**
 * Tone Tower's illustrated places.
 * All artwork is drawn locally on one shared stage, 480 units wide. The game owns controls, timing and progression;
 * these renderers only turn a snapshot into a scene.
 */
export const districts = {
  tone: [
    { id: 'root-court', name: 'Root Court', color: '#79a68a' },
    { id: 'rain-gallery', name: 'Rain Gallery', color: '#89b9c1' },
    { id: 'lantern-workshop', name: 'Lantern Workshop', color: '#e4b46e' },
    { id: 'sky-conservatory', name: 'Sky Conservatory', color: '#a9c89a' },
    { id: 'observatory', name: 'Observatory', color: '#b4b2dc' },
  ],
  tide: [
    { id: 'intake-gardens', name: 'Cliffside Station', color: '#8ab99b' },
    { id: 'glass-stacks', name: 'Hanging Gardens', color: '#94c4cb' },
    { id: 'copper-channels', name: 'Copper Viaduct', color: '#d8a072' },
    { id: 'deep-cistern', name: 'Cloudline Pass', color: '#969bc5' },
    { id: 'grand-reservoir', name: 'Sunrise Terrace', color: '#dfc983' },
    { id: 'star-river', name: 'Heavenly River', color: '#b3b1f2' },
  ],
};

export function progressUnit(world: import('../types.ts').Challenge, count: number) {
  return world === 'tide'
    ? count === 1
      ? 'bridge built'
      : 'bridges built'
    : count === 1
      ? 'floor climbed'
      : 'floors climbed';
}

export function worldScene(
  world: import('../types.ts').Challenge,
  { position = 1, phase = 'answering', content = '', count = 2 } = {},
) {
  return (
    '<div class="world-scene world-scene--' +
    world +
    '" data-world="' +
    world +
    '" data-phase="' +
    phase +
    '" data-count="' +
    count +
    (world === 'tone' ? '" data-stage="' + stageOf(position - 1) : '') +
    '"><span class="world-sr-only">' +
    (world === 'tone' ? 'Tower interior' : 'Skyrail viaduct') +
    ', ' +
    (world === 'tone' ? 'floor ' : 'bridge ') +
    position +
    '.</span><canvas class="world-canvas" width="480" height="240" aria-hidden="true"></canvas><div class="scene-content">' +
    content +
    '</div></div>'
  );
}
