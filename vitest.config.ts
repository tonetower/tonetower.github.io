import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
const browserTests = [
  'game-controller',
  'controller-*',
  'heart-animation',
  'map-navigation',
  'tower-details',
  'world-artwork',
  'world-motion',
  'world-paint',
  'world-runtime',
].map((name) => 'tests/game/' + name + '.test.ts');
export default defineConfig({
  test: {
    allowOnly: !process.env.CI,
    projects: [
      {
        test: {
          name: 'node',
          include: ['tests/game/*.test.ts'],
          exclude: browserTests,
        },
      },
      {
        test: {
          name: 'browser',
          include: browserTests,
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: 'chromium' }],
            screenshotFailures: false,
          },
        },
      },
    ],
  },
});
