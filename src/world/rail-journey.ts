import type { ControllerPhase, FailureReason, WorldState } from '../types.ts';
export const RAIL_SPAN = 180;
export const RAIL_CROSSING_SECONDS = 0.85;
const crossed = (p: ControllerPhase | null) => p === 'correct' || p === 'landing';
const settled = (p: ControllerPhase | null) => crossed(p) || p === 'review';
const smooth = (p: number) => p * p * (3 - 2 * p);
// Physical route state survives prompts. A missed car coasts until its rear wheel leaves support.
export function createRailJourney(start = 0) {
  const checkpoint = Math.floor(start / 20) * 20;
  let segment = Math.max(0, start),
    camera = segment * RAIL_SPAN,
    phase: ControllerPhase | null = null,
    reason: FailureReason | null = null,
    progress = start,
    celebration = 0,
    rescue = 0,
    elapsed = 0,
    from = camera,
    station = checkpoint > 0 ? checkpoint * RAIL_SPAN + 65 : null,
    region = Math.min(4, Math.floor(start / 20));
  const repaired = new Set<number>(),
    failed = new Set<number>();
  return {
    update(next: Pick<WorldState, 'phase' | 'reason' | 'progress'>) {
      if (next.phase !== phase) {
        const arrived = crossed(next.phase ?? null);
        // A restored answered prompt already includes its completed span in the saved count.
        if (phase === null && arrived && segment > 0) segment--;
        from = camera;
        elapsed = 0;
        if (next.phase === 'landing') station = (segment + 1) * RAIL_SPAN + 65;
        if (arrived && !crossed(phase)) {
          repaired.add(segment);
          celebration = 1.65;
        }
        if (next.phase === 'listening' && settled(phase)) {
          if (phase === 'review') {
            failed.add(segment);
            rescue = reason === 'timeout' ? 1.5 : 0;
          }
          segment++;
          for (const set of [repaired, failed])
            for (const i of set) if (i < segment - 16) set.delete(i);
        }
        phase = next.phase ?? null;
        reason = next.reason ?? null;
      }
      progress = next.progress ?? progress;
    },
    tick(dt: number, { paused = false, reduced = false } = {}) {
      const previousCamera = camera;
      if (!paused) {
        dt = Math.max(0, dt);
        elapsed += dt;
        const crossing = crossed(phase),
          missed = phase === 'review' && reason === 'timeout';
        const target =
          (segment + (crossing ? 1 : 0)) * RAIL_SPAN +
          (missed ? 132 + Math.min(4, Math.floor(progress / 20)) * 3 : 0);
        // Hold the entire view still while the player listens and types.
        // Countdown feedback lives on the signal; travel is reserved for outcomes.
        if (phase !== 'answering') {
          if (reduced) camera = Math.max(camera, target);
          else if (crossing || missed)
            camera = Math.max(
              camera,
              from +
                (target - from) *
                  smooth(Math.min(1, elapsed / (missed ? 0.55 : RAIL_CROSSING_SECONDS))),
            );
          else camera += Math.max(0, target - camera) * (1 - Math.exp(-14 * dt));
        }
        region = reduced
          ? Math.min(4, Math.floor(progress / 20))
          : region + (Math.min(4, Math.floor(progress / 20)) - region) * (1 - Math.exp(-2 * dt));
        celebration = Math.max(0, celebration - dt);
        rescue = Math.max(0, rescue - dt);
      }
      return {
        camera,
        moving: camera - previousCamera > 0.1,
        segment,
        progress,
        repaired,
        failed,
        celebration,
        rescue,
        station,
        region,
        elapsed,
        fall:
          phase === 'review' && reason === 'timeout'
            ? reduced
              ? 1
              : Math.max(0, Math.min(1, (elapsed - 0.55) / 0.85))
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
