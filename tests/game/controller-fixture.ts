import { cantonese } from '../../src/languages/profiles.ts';
import { afterEach } from 'vitest';
import { fakeTime } from '../helpers/fake-time.ts';
import { createGameController } from '../../src/game/game-controller.ts';
import { required } from '../../src/ui/dom.ts';

export const words = [
  ...Array.from({ length: 6 }, (_, i) => ({
    id: `single-${i}`,
    text: `字${i}`,
    transcription: `si${i + 1}`,
    tone: i + 1,
    syllables: [{ text: `字${i}`, transcription: `si${i + 1}`, tone: i + 1 }],
    audio: `${i}.mp3`,
    gloss: 'example',
  })),
  {
    id: 'word-1',
    text: '你好',
    transcription: 'nei5 hou2',
    audio: 'word-1.mp3',
    gloss: 'hello',
    syllables: [
      { text: '你', transcription: 'nei5', tone: 5 },
      { text: '好', transcription: 'hou2', tone: 2 },
    ],
  },
  {
    id: 'word-2',
    text: '早晨',
    transcription: 'zou2 san4',
    audio: 'word-2.mp3',
    gloss: 'morning',
    syllables: [
      { text: '早', transcription: 'zou2', tone: 2 },
      { text: '晨', transcription: 'san4', tone: 4 },
    ],
  },
];
export const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
type Options = Parameters<typeof createGameController>[0];
type Playback = { path: string; resolve: () => void; reject: (reason?: unknown) => void };
const mounted: {
  controller: ReturnType<typeof createGameController>;
  app: HTMLElement;
}[] = [];
afterEach(() => {
  for (const h of mounted) {
    h.controller.dispose();
    h.app.remove();
  }
  mounted.length = 0;
  Reflect.deleteProperty(document, 'hidden');
});
export function fire(
  receiver: EventTarget,
  type: string,
  options: KeyboardEventInit & { target?: EventTarget } = {},
) {
  const { target, ...init } = options;
  const event =
    type === 'keydown'
      ? new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
      : new Event(type, { bubbles: true, cancelable: true, ...init });
  (target ?? receiver).dispatchEvent(event);
  return event;
}
export function harness(
  extra: Options['environment'] = {},
  recordings: import('../../src/types.ts').ExerciseRow[] = words,
  profile = cantonese,
) {
  const time = fakeTime();
  let hidden = false;
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => hidden,
    set: (value) => {
      hidden = value;
    },
  });
  const app = document.createElement('main');
  document.body.append(app);
  let current: Playback | null = null;
  const requests: Playback[] = [];
  const player = {
    preload() {},
    stop() {
      current?.resolve();
      current = null;
    },
    play(path: string) {
      this.stop();
      return new Promise<void>((resolve, reject) => {
        current = { path, resolve, reject };
        requests.push(current);
      });
    },
  };
  const finished: import('../../src/types.ts').Run[] = [],
    homes: boolean[] = [],
    scored: (number | null)[] = [];
  const controller = createGameController({
    profile,
    app,
    player,
    words: recordings,
    onFinish: (run) => finished.push(run),
    onHome: () => homes.push(true),
    onScored: (_run, seconds) => scored.push(seconds),
    environment: {
      ...time,
      document,
      animateWorld: (canvas) => ({ canvas, update() {}, dispose() {} }),
      ...extra,
    },
  });
  mounted.push({ controller, app });
  return {
    time,
    document,
    app,
    requests,
    controller,
    finished,
    homes,
    scored,
    click(id: string) {
      required(app, id).click();
    },
    audio() {
      if (!current) time.advance(2000);
      requests[requests.length - 1].resolve();
    },
  };
}
