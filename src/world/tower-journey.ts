import type { WorldState } from '../types.ts';
// The storey that was just left, with its door open and nobody in it.
export interface PreviousRoom extends Omit<WorldState, 'scene' | 'entry'> {
  scene: 'tower-rest' | 'tone';
  restTime: number;
  result: 'success';
  walk: number;
  open: number;
  departed: true;
}
export const leaveRoom = (state: WorldState): PreviousRoom => {
  const { entry: _entry, ...room } = state;
  return {
    ...room,
    scene: state.phase === 'landing' ? 'tower-rest' : 'tone',
    restTime: 99,
    heartDrop: false,
    result: 'success',
    walk: 1,
    open: 1,
    departed: true,
  };
};
export const TOWER_FLOOR_HEIGHT = 240;
export const CLIMB_SECONDS = 0.65;

// A wrong door, replacement recording or replay never changes the physical floor.
// Only the next prompt after a cleared floor moves the camera upstairs.
export function createTowerJourney(start = 0) {
  let floor = Math.max(0, Math.min(99, start)),
    camera = floor * TOWER_FLOOR_HEIGHT;
  let state: WorldState | null = null,
    previous: PreviousRoom | null = null,
    from = camera,
    elapsed = CLIMB_SECONDS,
    cameFrom: PreviousRoom | null = null,
    arrival = Infinity;
  return {
    update(next: WorldState) {
      // The model awards progress before clock.pause() emits its final answering tick.
      // Follow the prompt's room, so that tick cannot move us before the door animation.
      const room = next.floor ?? next.progress ?? floor;
      const target = Math.max(floor, next.practice ? room : Math.min(99, room));
      if (!['correct', 'landing', 'review'].includes(next.phase ?? '') && target > floor) {
        previous = cameFrom = state && leaveRoom(state);
        floor = target;
        from = camera;
        elapsed = 0;
        arrival = 0;
      }
      state = { ...next };
    },
    tick(dt: number, { paused = false, reduced = false } = {}) {
      if (!paused) {
        elapsed = reduced ? CLIMB_SECONDS : Math.min(CLIMB_SECONDS, elapsed + Math.max(0, dt));
        arrival = reduced ? Infinity : arrival + Math.max(0, dt);
        const p = elapsed / CLIMB_SECONDS,
          ease = p * p * (3 - 2 * p);
        camera = from + (floor * TOWER_FLOOR_HEIGHT - from) * ease;
      }
      const offset = camera - floor * TOWER_FLOOR_HEIGHT;
      if (offset === 0) previous = null;
      return { camera, floor, offset, previous, cameFrom, arrival };
    },
  };
}
