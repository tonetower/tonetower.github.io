import type { ControllerPhase, FailureReason, WorldState } from '../types.ts';
import { regionOf } from './paint.ts';
export const RAIL_SPAN = 180;
const RAIL_CROSSING_SECONDS = 0.85;
const RAIL_COAST_SECONDS = 0.55;
// From its waiting place the tram can roll this far before the front wheel leaves the rails.
export const RAIL_CREEP = 92;
const crossed = (p: ControllerPhase | null) => p === 'correct' || p === 'landing';
const settled = (p: ControllerPhase | null) => crossed(p) || p === 'review';
const smooth = (p: number) => p * p * (3 - 2 * p);
// Physical route state survives prompts. A missed car coasts until its rear wheel leaves support.
export function createRailJourney(start = 0) {
  let segment = Math.max(0, start),
    camera = segment * RAIL_SPAN,
    phase: ControllerPhase | null = null,
    reason: FailureReason | null = null,
    progress = start,
    celebration = 0,
    rescue = 0,
    // The share of the koi that swims in the sky. It dives when the tram falls.
    koi = 1,
    elapsed = 0,
    from = camera,
    approach = 0,
    creep = 0,
    creptTo = 0,
    region = regionOf(start);
  const repaired = new Set<number>(),
    failed = new Set<number>(),
    halls = new Set<number>();
  return {
    update(next: Pick<WorldState, 'phase' | 'reason' | 'progress' | 'approach'>) {
      if (next.phase !== phase) {
        from = camera;
        creptTo = creep;
        elapsed = 0;
        if ((next.phase === 'correct' || next.phase === 'landing') && !crossed(phase)) {
          repaired.add(segment);
          celebration = 1.65;
        }
        if (next.phase === 'listening' && settled(phase)) {
          if (phase === 'review') {
            failed.add(segment);
            rescue = reason === 'timeout' ? 1.5 : 0;
          }
          segment++;
          for (const set of [repaired, failed, halls])
            for (const i of set) if (i < segment - 16) set.delete(i);
        }
        phase = next.phase ?? null;
        reason = next.reason ?? null;
      }
      progress = next.progress ?? progress;
      // The next bridge leads to a hall. Whoever misses it finds another one behind the next gap.
      if (!settled(phase) && (progress + 1) % 20 === 0) halls.add(segment);
      approach = next.approach ?? 0;
    },
    tick(dt: number, { paused = false, reduced = false } = {}) {
      const before = camera;
      if (!paused) {
        dt = Math.max(0, dt);
        elapsed += dt;
        const crossing = crossed(phase),
          missed = phase === 'review' && reason === 'timeout';
        const target =
          (segment + (crossing ? 1 : 0)) * RAIL_SPAN + (missed ? 132 + regionOf(progress) * 3 : 0);
        // The view stands still while the player listens and types. Only the tram rolls on,
        // so that it reaches the edge at the moment the time is up.
        const travel = smooth(
          Math.min(1, elapsed / (missed ? RAIL_COAST_SECONDS : RAIL_CROSSING_SECONDS)),
        );
        if (reduced) creep = 0;
        else if (phase === 'answering')
          creep = Math.max(
            creep,
            creep + (approach * RAIL_CREEP - creep) * (1 - Math.exp(-9 * dt)),
          );
        else if (crossing || missed) creep = creptTo * (1 - travel);
        else creep *= Math.exp(-14 * dt);
        if (phase !== 'answering') {
          if (reduced) camera = Math.max(camera, target);
          else if (crossing || missed) camera = Math.max(camera, from + (target - from) * travel);
          else camera += Math.max(0, target - camera) * (1 - Math.exp(-14 * dt));
        }
        // The next sky fades in and then is there, instead of coming ever closer.
        const ahead = regionOf(progress);
        const nearly = reduced || Math.abs(ahead - region) < 0.02;
        region = nearly ? ahead : region + (ahead - region) * (1 - Math.exp(-2 * dt));
        celebration = Math.max(0, celebration - dt);
        rescue = Math.max(0, rescue - dt);
        koi = missed || rescue > 0 ? Math.max(0, koi - dt / 0.5) : Math.min(1, koi + dt / 1.5);
      }
      return {
        camera,
        creep,
        segment,
        progress,
        repaired,
        failed,
        celebration,
        rescue,
        koi,
        halls,
        region,
        moving: Math.abs(camera - before) > 0.01,
        elapsed,
        fall:
          phase === 'review' && reason === 'timeout'
            ? reduced
              ? 1
              : Math.max(0, Math.min(1, (elapsed - RAIL_COAST_SECONDS) / 0.85))
            : 0,
      };
    },
    get camera() {
      return camera;
    },
    get segment() {
      return segment;
    },
  };
}
