import type { WorldState } from '../types.ts';
import { homeFriendPositions } from './home-rewards.js';
import { drawFinale } from './world-finale.js';
import { createRailJourney } from './rail-journey.ts';
import { createTowerJourney } from './tower-journey.ts';
import { FINALE_REVEAL_SECONDS, HEART_PREVIEW_SECONDS, sceneMotion } from './world-motion.js';
import { drawWorld } from './pixel-world.js';
import { createHarborJourney } from './harbor-journey.ts';
import { drawVaultFloorJoint } from './stone-tower.js';
// Preserve scene dimensions when a run restarts on the same mounted canvas.
const canvasSizes = new WeakMap<HTMLCanvasElement, { width: number; height: number }>();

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
  canvas.width = logicalWidth * 2;
  canvas.height = logicalHeight * 2;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const harbor = createHarborJourney(initial.destination);
  let state: WorldState = { scene: 'hub', progress: 0, count: 2, ...initial },
    time = 0,
    homeTime = 0,
    last = 0,
    effect = 0,
    entry = 0,
    id = 0,
    disposed = false,
    journey: ReturnType<typeof createRailJourney> | null = null;
  let tower: ReturnType<typeof createTowerJourney> | null = null;
  function update(next: Partial<WorldState>) {
    if (next.rewardInteraction !== undefined) effect = 0;
    if (next.scene === 'rail' && !journey) journey = createRailJourney(next.progress || 0);
    if (journey && (next.scene === 'rail' || state.scene === 'rail'))
      journey.update({ ...state, ...next });
    if (next.scene === 'tone' && !tower) tower = createTowerJourney(next.progress || 0);
    if (tower && next.scene === 'tone') tower.update({ ...state, ...next });
    if (next.phase !== undefined && next.phase !== state.phase) {
      effect = 0;
      if (state.scene === 'tone') scene?.style.removeProperty('--door-label-opacity');
    }
    if (next.scene !== undefined && next.scene !== state.scene) {
      entry = 0;
      effect = 0;
    }
    if (next.destination && next.destination !== state.destination)
      harbor.sail(next.destination, reduced.matches);
    state = { ...state, ...next };
  }
  const frame = (now: number) => {
    if (disposed) return;
    if (!canvas.isConnected) {
      dispose();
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
    }
    const motion = sceneMotion(
      { phase: state.phase, reason: state.reason },
      effect,
      reduced.matches,
    );
    if (state.scene === 'tone' && motion.result === 'success') {
      const previewOpacity = state.heartDrop ? Math.max(0, 1 - effect / HEART_PREVIEW_SECONDS) : 1;
      const opacity = Math.min(previewOpacity, Math.max(0, 1 - 2.5 * motion.open));
      scene?.style.setProperty('--door-label-opacity', String(opacity));
    }
    const rail =
      state.scene === 'rail'
        ? journey?.tick(dt, {
            paused: state.paused,
            reduced: reduced.matches,
          })
        : null;
    const entering = state.entry && entry < 1.8 && !reduced.matches;
    if (canvas.parentElement) canvas.parentElement.dataset.entering = String(entering);
    if (entering) {
      ctx.save();
      ctx.translate(0, -38);
    }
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
    const snapshot = {
      ...state,
      scene: entering ? 'tower-entry' : state.scene,
      entry: Math.min(1, entry / 1.65),
      time,
      homeTime,
      harbor: state.scene === 'hub' ? harbor.tick(state.paused ? 0 : dt, reduced.matches) : null,
      reduced: reduced.matches,
      ...motion,
      fall: rail?.fall ?? motion.fall,
      elapsed: effect,
      journey: rail,
      approach: state.approach || 0,
      towerCamera: climb?.camera || 0,
    };
    if (state.scene === 'hub') state.onHomeFriends?.(homeFriendPositions(snapshot));
    const resting =
      state.scene === 'tone' && state.phase === 'landing' && (reduced.matches || effect >= 1.25);
    if (state.ending === 'won' && (effect > FINALE_REVEAL_SECONDS || reduced.matches)) {
      canvas.parentElement?.style.setProperty('--tower-offset', '0%');
      const elapsed = Math.max(0, effect - FINALE_REVEAL_SECONDS);
      drawFinale(ctx, { ...snapshot, scene: state.scene, elapsed });
      if (!reduced.matches && elapsed < 0.7) {
        ctx.fillStyle = 'rgba(25,41,61,' + (1 - elapsed / 0.7) + ')';
        ctx.fillRect(0, 0, 480, 240);
      }
    } else if (resting) {
      canvas.parentElement?.style.setProperty('--tower-offset', '0%');
      drawWorld(ctx, {
        ...snapshot,
        scene: 'tower-rest',
        restTime: reduced.matches ? 99 : Math.max(0, effect - 1.25),
      });
    } else if (climb && !entering) {
      // The controls ride the same room as the artwork, including across new door counts.
      canvas.parentElement?.style.setProperty('--tower-offset', climb.offset / 2.4 + '%');
      ctx.clearRect(0, 0, 480, 240);
      if (climb.previous) {
        ctx.save();
        ctx.translate(0, climb.offset + 240);
        ctx.beginPath();
        ctx.rect(0, 0, 480, 240);
        ctx.clip();
        drawWorld(ctx, { ...snapshot, ...climb.previous, time, reduced: reduced.matches });
        ctx.restore();
      }
      ctx.save();
      ctx.translate(0, climb.offset);
      ctx.beginPath();
      ctx.rect(0, 0, 480, 240);
      ctx.clip();
      drawWorld(ctx, snapshot);
      ctx.restore();
      if (climb.previous?.scene === 'tone') drawVaultFloorJoint(ctx, climb.offset + 240);
    } else drawWorld(ctx, snapshot);
    if (entering) ctx.restore();
    id = requestAnimationFrame(frame);
  };
  function dispose() {
    disposed = true;
    cancelAnimationFrame(id);
  }
  update(initial);
  id = requestAnimationFrame(frame);
  return { update, dispose, canvas };
}
