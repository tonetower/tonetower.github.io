import type { WorldFrame, WorldState, Point } from '../types.ts';
import { homePlaces } from './home-rewards.ts';
import { drawFinale } from './world-finale.ts';
import { RAIL_SPAN, createRailJourney } from './rail-journey.ts';
import {
  CLIMB_SECONDS,
  createTowerJourney,
  leaveRoom,
  TOWER_FLOOR_HEIGHT,
} from './tower-journey.ts';
import { HEART_PREVIEW_SECONDS, REST_AFTER_SECONDS, sceneMotion } from './world-motion.ts';
import { drawCloudCurtain } from './finale-parts.ts';
import {
  FINE,
  districtOf,
  ease,
  fineFor,
  forgetPictures,
  paintAt,
  regionOf,
  rehearse,
  snap,
} from './paint.ts';
import { drawWorld, destinations } from './pixel-world.ts';
import { stageOf, towerView } from './tower-layout.ts';
// Preserve scene dimensions when a run restarts on the same mounted canvas.
const canvasSizes = new WeakMap<HTMLCanvasElement, { width: number; height: number }>();

const ENTRY_SECONDS = 1.8;
// When the clouds close at the end of a run, and how long they take to come and to go
const CURTAIN = { closed: 1.5, travel: 0.9 };

// How long a picture may stand still, in milliseconds: while a run is paused only its clock goes on,
// and with reduced motion there is little to see between two events
const STILL = { paused: 1000, reduced: 200 };

// The controller sends the whole scene at every tick of its clock. The tones are a new list each time,
// but they only change together with the phase.
const CLOCK: ReadonlySet<string> = new Set(['remaining', 'approach', 'tones']);
const onlyClock = (before: WorldState, next: Partial<WorldState>) => {
  const old = new Map<string, unknown>(Object.entries(before));
  return Object.entries(next).every(([key, value]) => CLOCK.has(key) || old.get(key) === value);
};

// The picture that follows a right answer: the next stretch of rail or the next storey
function nextStep(s: WorldFrame): WorldFrame {
  const progress = s.progress + 1;
  const rests = s.scene === 'tone' && progress % 20 === 0;
  return {
    ...s,
    progress,
    floor: progress,
    ...(rests && { scene: 'tower-rest', restTime: 0 }),
    journey: s.journey && {
      ...s.journey,
      progress,
      segment: s.journey.segment + 1,
      camera: s.journey.camera + RAIL_SPAN,
      region: regionOf(progress),
      moving: true,
    },
  };
}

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
  // Skyrail keeps the lower part of its picture when the page is short, so signs follow the crop.
  // A narrow tower shows a part of its width, and the view glides along with the sprout.
  let top = 0,
    shown = logicalWidth,
    left = 0,
    resized = false;
  const measure = () => {
    if (!scene || !canvas.clientWidth || !canvas.clientHeight) return;
    if (scene.dataset.world === 'tone')
      shown = Math.min(
        logicalWidth,
        Math.round((canvas.clientWidth / canvas.clientHeight) * logicalHeight),
      );
    top = Math.max(0, logicalHeight - (scene.clientHeight / canvas.clientWidth) * shown);
  };
  const fit = () => {
    paintAt(fineFor(canvas.clientWidth));
    // A canvas is empty after a change of its size, until the picture is drawn right behind it.
    if (canvas.width !== shown * FINE) {
      canvas.width = shown * FINE;
      canvas.height = logicalHeight * FINE;
    }
    ctx.setTransform(FINE, 0, 0, FINE, (0 - snap(left)) * FINE, 0);
    // The answers are placed in shares of what can be seen.
    scene?.style.setProperty('--view-left', String(snap(left)));
    scene?.style.setProperty('--view-width', String(shown));
  };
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
    // Something other than the clock has changed since the last picture
    changed = true,
    actor = { ...(initial.actor || destinations.tone) },
    direction = 1,
    target: Point | null = null,
    waypoints: Point[] = [],
    ahead: WorldFrame | null = null,
    prepared = false,
    journey: ReturnType<typeof createRailJourney> | null = null;
  let tower: ReturnType<typeof createTowerJourney> | null = null;
  const viewOf = (resting: boolean) => {
    if (state.scene !== 'tone' || shown === logicalWidth) return 0;
    const place = stageOf(state.floor ?? state.progress);
    return towerView(resting ? 'terrace' : state.ending === 'won' ? 'room' : place, shown);
  };
  measure();
  left = viewOf(false);
  fit();
  const crop = new ResizeObserver(() => {
    measure();
    resized = true;
    wake();
  });
  if (scene) crop.observe(scene);
  crop.observe(canvas);
  // The canvas itself may come back empty and without its scale, even while the run is paused.
  const repaint = () => {
    prepared = false;
    resized = true;
    wake();
  };
  const restored = () => {
    forgetPictures();
    repaint();
  };
  const returned = () => {
    if (!document.hidden) repaint();
  };
  canvas.addEventListener('contextrestored', restored);
  document.addEventListener('visibilitychange', returned);
  function wake() {
    if (!id && !disposed) id = requestAnimationFrame(frame);
  }
  function update(next: Partial<WorldState>) {
    const clockOnly = next.phase !== undefined && onlyClock(state, next);
    if (next.rewardInteraction !== undefined || 'story' in next) effect = 0;
    if (next.scene === 'rail' && !journey) journey = createRailJourney(next.progress || 0);
    if (journey && (next.scene === 'rail' || state.scene === 'rail'))
      journey.update({ ...state, ...next });
    if (next.scene === 'tone' && !tower) tower = createTowerJourney(next.progress || 0);
    if (tower && next.scene === 'tone') tower.update({ ...state, ...next });
    if (next.phase !== undefined && next.phase !== state.phase) {
      effect = 0;
      if (next.phase === 'listening') {
        ahead = null;
        prepared = false;
      }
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
    if (!clockOnly) changed = true;
    if (!state.paused || !clockOnly || performance.now() - last >= STILL.paused) wake();
    if (reduced.matches && target) {
      actor = { ...target };
      target = null;
      waypoints = [];
      state.onTravel?.(false);
    }
  }
  const frame = (now: number) => {
    id = 0;
    if (disposed) return;
    if (!canvas.isConnected) {
      dispose();
      return;
    }
    // Fast screens would ask for 120 pictures a second. Home only drifts along, so while nobody
    // walks half as many are enough.
    const still = reduced.matches && !changed && !resized;
    if (last && now - last < (still ? STILL.reduced : state.scene === 'hub' && !target ? 30 : 10)) {
      wake();
      return;
    }
    const longest = reduced.matches ? STILL.reduced / 1000 : 0.05;
    const dt = last ? Math.min(longest, (now - last) / 1000) : 0;
    last = now;
    changed = false;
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
    if (scene && scene.dataset.entering !== String(Boolean(entering)))
      scene.dataset.entering = String(Boolean(entering));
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
    const arrived = state.phase === 'landing' && (reduced.matches || effect >= REST_AFTER_SECONDS);
    if (scene && arrived !== (scene.dataset.arrived !== undefined)) {
      if (arrived) scene.dataset.arrived = '';
      else delete scene.dataset.arrived;
    }
    const resting = state.scene === 'tone' && arrived;
    const goal = viewOf(resting);
    if (goal !== left) {
      const glides = entry > 0 && !reduced.matches && Math.abs(goal - left) > 0.3;
      left = glides ? left + (goal - left) * (1 - Math.exp(-7 * dt)) : goal;
      resized = true;
    }
    if (resized) fit();
    resized = false;
    const snapshot: WorldFrame = {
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
      left: snap(left),
      climb: climb?.offset,
      cameFrom: climb?.cameFrom,
      arrival: climb && Number.isFinite(climb.arrival) ? climb.arrival : undefined,
    };
    if (state.scene === 'hub') state.onHomeFriends?.(homePlaces(snapshot));
    // The controls ride the same storey as the artwork, including across new door counts.
    const offset = (climb && !resting && !entering ? climb.offset / 2.4 : 0) + '%';
    if (scene?.style.getPropertyValue('--tower-offset') !== offset)
      scene?.style.setProperty('--tower-offset', offset);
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
    // While the player listens and types, the way ahead is painted piece by piece.
    const waits = state.phase === 'listening' || state.phase === 'answering';
    if (waits && !prepared && !entering && !climb?.offset && !rail?.moving) {
      const next = (ahead ??= nextStep(snapshot));
      prepared = rehearse((unseen) => drawWorld(unseen, next));
    }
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
    // A paused picture stands still until update() or a new size wakes it.
    if (!state.paused) wake();
  };
  function dispose() {
    disposed = true;
    crop.disconnect();
    canvas.removeEventListener('contextrestored', restored);
    document.removeEventListener('visibilitychange', returned);
    cancelAnimationFrame(id);
  }
  update(initial);
  return { update, dispose, canvas };
}
