import type { WorldState, Point } from '../types.ts';
import { homePlaces } from './home-rewards.ts';
import { drawFinale } from './world-finale.ts';
import { createRailJourney } from './rail-journey.ts';
import {
  CLIMB_SECONDS,
  createTowerJourney,
  leaveRoom,
  TOWER_FLOOR_HEIGHT,
} from './tower-journey.ts';
import { HEART_PREVIEW_SECONDS, REST_AFTER_SECONDS, sceneMotion } from './world-motion.ts';
import { drawCloudCurtain } from './finale-parts.ts';
import { FINE, districtOf, ease, regionOf } from './paint.ts';
import { drawWorld, destinations } from './pixel-world.ts';
// Preserve scene dimensions when a run restarts on the same mounted canvas.
const canvasSizes = new WeakMap<HTMLCanvasElement, { width: number; height: number }>();

const ENTRY_SECONDS = 1.8;
// When the clouds close at the end of a run, and how long they take to come and to go
const CURTAIN = { closed: 1.5, travel: 0.9 };

export function animateWorld(canvas: HTMLCanvasElement, initial: Partial<WorldState> = {}) {
  if (
    !canvas ||
    typeof canvas.getContext !== 'function' ||
    typeof globalThis.requestAnimationFrame !== 'function'
  )
    return { update() {}, dispose() {}, canvas };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { update() {}, dispose() {}, canvas };
  const scene = canvas.parentElement;
  const sceneContent = canvas.nextElementSibling;
  const { width: logicalWidth, height: logicalHeight } = canvasSizes.get(canvas) ?? {
    width: canvas.width,
    height: canvas.height,
  };
  canvasSizes.set(canvas, { width: logicalWidth, height: logicalHeight });
  canvas.width = logicalWidth * FINE;
  canvas.height = logicalHeight * FINE;
  ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let state: WorldState = {
      scene: 'hub',
      progress: 0,
      count: 2,
      actor: { ...destinations.tone },
      ...initial,
    },
    time = 0,
    homeTime = 0,
    last = 0,
    effect = 0,
    entry = 0,
    id = 0,
    disposed = false,
    actor = { ...(initial.actor || destinations.tone) },
    direction = 1,
    target: Point | null = null,
    waypoints: Point[] = [],
    journey: ReturnType<typeof createRailJourney> | null = null;
  let tower: ReturnType<typeof createTowerJourney> | null = null;
  // Skyrail keeps the lower part of its picture when the page is short, so signs follow the crop.
  let top = 0;
  const crop = new ResizeObserver(() => {
    if (!scene || !canvas.clientWidth) return;
    top = Math.max(0, logicalHeight - (scene.clientHeight / canvas.clientWidth) * logicalWidth);
  });
  if (scene) crop.observe(scene);
  function update(next: Partial<WorldState>) {
    if (next.rewardInteraction !== undefined || 'story' in next) effect = 0;
    if (next.scene === 'rail' && !journey) journey = createRailJourney(next.progress || 0);
    if (journey && (next.scene === 'rail' || state.scene === 'rail'))
      journey.update({ ...state, ...next });
    if (next.scene === 'tone' && !tower) tower = createTowerJourney(next.progress || 0);
    if (tower && next.scene === 'tone') tower.update({ ...state, ...next });
    if (next.phase !== undefined && next.phase !== state.phase) {
      effect = 0;
      if (state.heartDrop) scene?.style.removeProperty('--heart-door-label-opacity');
    }
    if (next.scene !== undefined && next.scene !== state.scene) {
      entry = 0;
      effect = 0;
    }
    if (next.destination && next.destination !== state.destination) {
      target = destinations[next.destination];
      if (Math.hypot(actor.x - target.x, actor.y - target.y) < 2) {
        target = null;
        waypoints = [];
        next.onTravel?.(false);
      } else {
        waypoints = [{ x: 237, y: target.y - 1 }, { ...target }];
        next.onTravel?.(true);
      }
    }
    state = { ...state, ...next };
    if (reduced.matches && target) {
      actor = { ...target };
      target = null;
      waypoints = [];
      state.onTravel?.(false);
    }
  }
  const frame = (now: number) => {
    if (disposed) return;
    if (!canvas.isConnected) {
      dispose();
      return;
    }
    // Home only drifts along, so while nobody walks every second picture is enough.
    if (state.scene === 'hub' && !target && last && now - last < 30) {
      id = requestAnimationFrame(frame);
      return;
    }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (!state.paused) {
      if (!reduced.matches) {
        time += dt;
        if (!state.friendsPaused) homeTime += dt;
      }
      effect += dt;
      entry += dt;
      if (target) {
        const p = waypoints[0],
          dx = p.x - actor.x,
          dy = p.y - actor.y,
          dist = Math.hypot(dx, dy),
          step = 120 * dt;
        if (Math.abs(dx) > 1) direction = dx < 0 ? -1 : 1;
        if (dist <= step || reduced.matches) {
          actor = { ...p };
          waypoints.shift();
          if (!waypoints.length) {
            target = null;
            state.onTravel?.(false);
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
      }
    }
    const motion = sceneMotion(
      { phase: state.phase, reason: state.reason },
      effect,
      reduced.matches,
    );
    if (state.scene === 'tone' && state.heartDrop) {
      const opacity = reduced.matches ? 0 : Math.max(0, 1 - effect / HEART_PREVIEW_SECONDS);
      scene?.style.setProperty('--heart-door-label-opacity', String(opacity));
    }
    const rail =
      state.scene === 'rail'
        ? journey?.tick(dt, {
            paused: state.paused,
            reduced: reduced.matches,
          })
        : null;
    const entering = state.entry && entry < ENTRY_SECONDS && !reduced.matches;
    if (canvas.parentElement) canvas.parentElement.dataset.entering = String(entering);
    const climb =
      state.scene === 'tone'
        ? tower?.tick(dt, { paused: state.paused, reduced: reduced.matches })
        : null;
    if (climb && scene) {
      const moving = climb.offset !== 0;
      if (moving !== (scene.dataset.moving !== undefined)) {
        if (moving) scene.dataset.moving = '';
        else delete scene.dataset.moving;
        // Native activation stays unavailable while the artwork and its hit targets travel.
        sceneContent?.toggleAttribute('inert', moving);
      }
    }
    const snapshot: import('../types.ts').WorldFrame = {
      ...state,
      scene: entering ? 'tower-entry' : state.scene,
      entry: Math.min(1, entry / 1.65),
      time,
      homeTime,
      actor,
      direction,
      walking: Boolean(target),
      reduced: reduced.matches,
      ...motion,
      fall: rail?.fall ?? motion.fall,
      elapsed: effect,
      journey: rail,
      approach: state.approach || 0,
      top,
      climb: climb?.offset,
      cameFrom: climb?.cameFrom,
      arrival: climb && Number.isFinite(climb.arrival) ? climb.arrival : undefined,
    };
    if (state.scene === 'hub') state.onHomeFriends?.(homePlaces(snapshot));
    const resting =
      state.scene === 'tone' &&
      state.phase === 'landing' &&
      (reduced.matches || effect >= REST_AFTER_SECONDS);
    // The controls ride the same storey as the artwork, including across new door counts.
    canvas.parentElement?.style.setProperty(
      '--tower-offset',
      (climb && !resting && !entering ? climb.offset / 2.4 : 0) + '%',
    );
    const ended = state.ending === 'won';
    if (ended && (effect > CURTAIN.closed || reduced.matches)) {
      const elapsed = Math.max(0, effect - CURTAIN.closed);
      drawFinale(ctx, { ...snapshot, scene: state.scene, elapsed });
    } else if (resting) {
      const restTime = reduced.matches ? 99 : effect - REST_AFTER_SECONDS;
      drawWorld(ctx, {
        ...snapshot,
        scene: 'tower-rest',
        restTime,
        climb: (ease(restTime / CLIMB_SECONDS) - 1) * TOWER_FLOOR_HEIGHT,
        cameFrom: { ...leaveRoom(state), scene: 'tone' },
      });
    } else drawWorld(ctx, snapshot);
    // The last step leads through a bank of cloud, and behind it lies the ending.
    if (ended && !reduced.matches && Math.abs(effect - CURTAIN.closed) < CURTAIN.travel)
      drawCloudCurtain(ctx, (effect - CURTAIN.closed) / CURTAIN.travel, {
        district: state.scene === 'rail' ? regionOf(state.progress) : districtOf(state.progress),
        rising: state.scene === 'tone',
      });
    if (state.entry && !reduced.matches) {
      // The light behind the door fills the view, and the first room appears out of it.
      const light = entering ? (entry - 1.45) / 0.35 : 1 - (entry - ENTRY_SECONDS) / 0.4;
      if (light > 0) {
        ctx.globalAlpha = Math.min(1, light);
        ctx.fillStyle = '#ffdf9f';
        ctx.fillRect(0, 0, logicalWidth, logicalHeight);
        ctx.globalAlpha = 1;
      }
    }
    id = requestAnimationFrame(frame);
  };
  function dispose() {
    disposed = true;
    crop.disconnect();
    cancelAnimationFrame(id);
  }
  update(initial);
  id = requestAnimationFrame(frame);
  return { update, dispose, canvas };
}
