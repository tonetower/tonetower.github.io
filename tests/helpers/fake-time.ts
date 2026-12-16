export async function pausePageClock(page: import('@playwright/test').Page) {
  const clientTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(clientTime + 10000);
}

export function fakeTime() {
  let time = 0,
    id = 0;
  const tasks = new Map<number, { fn: () => void; at: number }>();
  return {
    now: () => time,
    setTimeout: (fn: () => void, delay: number) => {
      tasks.set(++id, { fn, at: time + delay });
      return id;
    },
    clearTimeout: (key: number | ReturnType<typeof setTimeout>) =>
      typeof key === 'number' && tasks.delete(key),
    advance(ms: number) {
      const end = time + ms;
      while (true) {
        const next = [...tasks]
          .filter(([, task]) => task.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        time = next[1].at;
        tasks.delete(next[0]);
        next[1].fn();
      }
      time = end;
    },
    get pending() {
      return tasks.size;
    },
  };
}
