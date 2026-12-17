export type Timer = number | ReturnType<typeof setTimeout>;
export interface CountdownOptions {
  now?: () => number;
  setTimeout?: (callback: () => void, delay: number) => Timer;
  clearTimeout?: (timer: Timer) => void;
  onTick?: (left: number, total: number) => void;
  onExpire?: () => void;
}

// One authoritative clock drives both the deadline and the approaching rail gap.
// Playback and rendering never create a second, competing deadline.
export function createCountdown({
  now = () => Date.now(),
  setTimeout: later = globalThis.setTimeout,
  clearTimeout: cancel = globalThis.clearTimeout,
  onTick = () => {},
  onExpire = () => {},
}: CountdownOptions = {}) {
  let left = 0,
    total = 0,
    deadline = 0,
    handle: Timer | null = null,
    running = false,
    expired = false;
  const remaining = () => (running ? Math.max(0, deadline - now()) : left);
  function clearHandle() {
    if (handle !== null) cancel(handle);
    handle = null;
  }
  function tick() {
    handle = null;
    if (!running) return;
    left = remaining();
    onTick(left, total);
    if (left <= 0) {
      running = false;
      if (!expired) {
        expired = true;
        onExpire();
      }
      return;
    }
    handle = later(tick, Math.min(50, left));
  }
  return {
    start(ms: number, endsAt = now() + ms) {
      clearHandle();
      total = left = Math.max(0, ms);
      deadline = endsAt;
      expired = false;
      running = total > 0;
      if (running) tick();
      else onTick(left, total);
    },
    pause() {
      left = remaining();
      running = false;
      clearHandle();
      onTick(left, total);
    },
    resume() {
      if (running || expired || !total) return;
      deadline = now() + left;
      running = true;
      tick();
    },
    clear() {
      clearHandle();
      running = false;
      left = total = 0;
      expired = false;
    },
    get remaining() {
      return remaining();
    },
    get total() {
      return total;
    },
    get deadline() {
      return total ? deadline : null;
    },
    get running() {
      return running;
    },
  };
}
