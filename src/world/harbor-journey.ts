import type { Destination, Point } from '../types.ts';
const crossingStart = 0.27;
const crossingEnd = 0.73;
const travelSeconds = 1.85;

export const destinations = {
  tone: { x: 146, y: 195 },
  rail: { x: 342, y: 195 },
};
export const ferryBerths = {
  tone: { x: 205, y: 219 },
  rail: { x: 273, y: 219 },
};
// The single-destination harbor frames the tower quay. Hit targets use this same camera.
export const towerQuayView = { top: 40, zoom: 1.55 };
const route: [number, Point][] = [
  [0, destinations.tone],
  [0.12, { x: 181, y: 195 }],
  [crossingStart, ferryBerths.tone],
  [crossingEnd, ferryBerths.rail],
  [0.88, { x: 300, y: 195 }],
  [1, destinations.rail],
];

function between(from: Point, to: Point, t: number) {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

export function harborPose(position = 0, direction = 1, moving = false) {
  const water = Math.max(
    0,
    Math.min(1, (position - crossingStart) / (crossingEnd - crossingStart)),
  );
  const ease = water * water * (3 - 2 * water);
  const ferry = between(ferryBerths.tone, ferryBerths.rail, ease);
  ferry.y += Math.sin(ease * Math.PI) * 33;
  const aboard = position >= crossingStart && position <= crossingEnd;
  let actor = ferry;
  if (!aboard) {
    const index = route.findIndex(([end]) => position <= end && end > 0);
    const [start, from] = route[index - 1];
    const [end, to] = route[index];
    actor = between(from, to, (position - start) / (end - start));
  }
  return { actor, ferry, direction, walking: moving && !aboard, sailing: moving && aboard };
}

export function createHarborJourney(destination?: Destination) {
  let position = destination === 'rail' ? 1 : 0;
  let target = position;
  let direction = position === 0 ? 1 : -1;

  return {
    sail(destination: Destination, reduced: boolean) {
      if (destination !== 'tone' && destination !== 'rail') return;
      target = destination === 'rail' ? 1 : 0;
      if (target !== position) direction = Math.sign(target - position);
      if (reduced) position = target;
    },
    tick(dt: number, reduced: boolean) {
      const distance = target - position;
      const step = dt / travelSeconds;
      position = reduced || Math.abs(distance) <= step ? target : position + direction * step;
      return harborPose(position, direction, position !== target);
    },
  };
}
