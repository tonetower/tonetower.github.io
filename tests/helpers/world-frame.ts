import type { WorldFrame } from '../../src/types.ts';
import { sceneMotion } from '../../src/world/world-motion.ts';
export function worldFrame(state: Partial<WorldFrame>): WorldFrame {
  return {
    scene: 'tone',
    progress: 0,
    count: 2,
    actor: { x: 145, y: 207 },
    entry: 0,
    time: 0,
    homeTime: 0,
    direction: 1,
    walking: false,
    reduced: false,
    elapsed: 0,
    journey: null,
    towerCamera: 0,
    ...sceneMotion({}),
    ...state,
  };
}
