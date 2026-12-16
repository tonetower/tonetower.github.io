export { doorSlots } from './pixel-world.js';
/**
 * Soundbound's illustrated places.
 * All artwork is drawn locally on a shared pixel grid. The game owns controls, timing and progression;
 * these renderers only turn a snapshot into a scene.
 */
export const districts = {
  tone: [
    { id: 'root-court', name: 'Root Court', color: '#79a68a' },
    { id: 'rain-gallery', name: 'Sea Current Gallery', color: '#89b9c1' },
    { id: 'lantern-workshop', name: 'Cloud Gate', color: '#e4b46e' },
    { id: 'sky-conservatory', name: 'Sky Conservatory', color: '#a9c89a' },
    { id: 'observatory', name: 'Observatory', color: '#b4b2dc' },
  ],
  tide: [
    { id: 'intake-gardens', name: 'Shipyard Quay', color: '#8ab99b' },
    { id: 'glass-stacks', name: 'Rib-Cage Station', color: '#94c4cb' },
    { id: 'copper-channels', name: 'Salvage Harbor', color: '#d8a072' },
    { id: 'deep-cistern', name: 'Storm Reach', color: '#969bc5' },
    { id: 'grand-reservoir', name: 'Beacon Shoals', color: '#dfc983' },
  ],
};

export function worldScene(
  world,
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
    '"><span class="world-sr-only">' +
    (world === 'tone' ? 'Tower interior' : 'Skyrail sea railway') +
    ', ' +
    (world === 'tone' ? 'floor ' : 'span ') +
    position +
    '.</span><canvas class="world-canvas" width="480" height="240" aria-hidden="true"></canvas><div class="scene-content">' +
    content +
    '</div></div>'
  );
}
