import type { Point } from '../types.ts';
import { WIDTH } from './paint.ts';
// Where the answers hang, where the sprout waits and how it gets to each of them.
export type Slot = readonly [x: number, y: number, width: number, height: number];
type Stage = 'room' | 'landing';

// Up to here the sprout takes the stairs inside the tower. Above, sky lanterns carry it.
const LANTERN_FLOOR = 60;
export const stageOf = (floor: number): Stage => (floor >= LANTERN_FLOOR ? 'landing' : 'room');

export const GROUND = 230;
export const GALLERY = 119;
export const JETTY = 230;
export const LANDING_START = 142;

// A narrow screen shows a part of the tower's width, so that the doors are larger. Everything that
// matters lies around these places, never further than 170 to either side.
const MIDDLE = { room: 240, landing: 278, terrace: 206 };
export const towerView = (place: keyof typeof MIDDLE, width: number) =>
  Math.max(0, Math.min(WIDTH - width, MIDDLE[place] - width / 2));

const row = (xs: readonly number[], y: number, width: number, height: number): Slot[] =>
  xs.map((x) => [x, y, width, height]);
const rooms: Record<number, Slot[]> = {
  2: row([87, 321], 122, 72, 96),
  3: row([77, 207, 337], 126, 66, 92),
  4: [...row([97, 323], 54, 60, 62), ...row([97, 323], 156, 60, 62)],
  5: [...row([97, 323], 54, 60, 62), ...row([81, 210, 339], 156, 60, 62)],
  6: [...row([81, 210, 339], 54, 60, 62), ...row([81, 210, 339], 156, 60, 62)],
};
const landings: Record<number, Slot[]> = {
  2: row([186, 326], 66, 84, 90),
  3: row([162, 262, 362], 72, 76, 82),
  4: [...row([186, 316], 20, 68, 72), ...row([236, 366], 118, 68, 72)],
  5: [...row([206, 316], 20, 68, 70), ...row([164, 264, 364], 118, 68, 70)],
  6: [...row([164, 264, 364], 20, 68, 70), ...row([164, 264, 364], 118, 68, 70)],
};
export function doorSlots(count = 2, floor = 0): readonly Slot[] {
  const layouts = stageOf(floor) === 'landing' ? landings : rooms;
  return layouts[count] ?? layouts[2];
}

// The trapdoor opens where there is room to wait between the doors.
export const roomStart = (count: number) =>
  count === 3 ? 175 : count === 4 ? 290 : count > 4 ? 305 : 240;
// Four doors leave space for real stairs; five and six only for a ladder.
export const STAIRS = { from: 176, to: 268 };
export const LADDER = { from: 172, to: 184 };

export function roomPath(count: number, index: number): Point[] {
  const slots = rooms[count] ?? rooms[2];
  const [x, y, width] = slots[index] ?? slots[0];
  const start = { x: roomStart(count), y: GROUND };
  const door = { x: x + width / 2, y: y < 100 ? GALLERY : GROUND - 7 };
  if (y >= 100) return [start, door];
  const climb = count === 4 ? STAIRS : LADDER;
  return [start, { x: climb.from, y: GROUND - 6 }, { x: climb.to, y: GALLERY }, door];
}

export function alongPath(points: readonly Point[], share: number) {
  const lengths = points
    .slice(1)
    .map((point, k) => Math.hypot(point.x - points[k].x, point.y - points[k].y));
  let left = share * lengths.reduce((sum, length) => sum + length, 0);
  for (let k = 0; k < lengths.length; k++) {
    if (left > lengths[k] && k < lengths.length - 1) {
      left -= lengths[k];
      continue;
    }
    const from = points[k],
      to = points[k + 1];
    const part = lengths[k] ? Math.min(1, left / lengths[k]) : 1;
    return {
      x: from.x + (to.x - from.x) * part,
      y: from.y + (to.y - from.y) * part,
      direction: to.x < from.x ? -1 : 1,
    };
  }
  return { ...points[0], direction: 1 };
}
export const pathLength = (points: readonly Point[]) =>
  points
    .slice(1)
    .reduce((sum, point, k) => sum + Math.hypot(point.x - points[k].x, point.y - points[k].y), 0);
