import { expect, type Page } from '@playwright/test';

// Playwright serializes this function into the browser. Keep it self-contained.
export function installGameAudio() {
  window.__audioPlays = [];
  Object.assign(window, {
    Audio: class {
      src: string = '';
      end?: number;
      onended?: () => void;
      constructor(src: string) {
        this.src = src;
      }
      load() {}
      removeAttribute(name: string) {
        if (name === 'src') this.src = '';
      }
      pause() {
        clearTimeout(this.end);
      }
      play() {
        window.__audioPlays.push(this.src);
        this.end = window.setTimeout(() => this.onended?.(), window.__audioEndDelay ?? 100);
        return Promise.resolve();
      }
    },
  });
}

export async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}
