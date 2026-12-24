import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

const developmentServer = {
  command: 'node --import tsx tools/server/serve.ts --port 4175',
  url: 'http://127.0.0.1:4175',
  reuseExistingServer: !process.env.CI,
};

const config = defineConfig({
  testDir: './tests/browser',
  outputDir: path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), 'tone-tower-browser-results'),
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: developmentServer.url,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      grepInvert: /@touch\b/,
      testIgnore: '**/publication.spec.ts',
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'phone',
      grepInvert: /@desktop\b/,
      testIgnore: '**/publication.spec.ts',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'small-phone',
      // The phone project already covers tests that set their own mobile viewport.
      grepInvert: /@desktop\b|@fixed-mobile\b/,
      testIgnore: '**/publication.spec.ts',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } },
    },
    // The engines of Safari and Firefox run the tests that depend on the browser.
    {
      name: 'safari-phone',
      grep: /@engines\b/,
      testIgnore: '**/publication.spec.ts',
      use: { ...devices['iPhone 15'] },
    },
    {
      name: 'firefox-phone',
      grep: /@engines\b/,
      testIgnore: '**/publication.spec.ts',
      // Playwright cannot emulate a mobile Firefox, so this is a window of the same size.
      use: { browserName: 'firefox', viewport: { width: 390, height: 844 }, hasTouch: true },
    },
    {
      name: 'production',
      testMatch: '**/publication.spec.ts',
      use: { baseURL: 'http://127.0.0.1:4176', viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    developmentServer,
    {
      command: 'node --import tsx tools/server/serve.ts --dist --port 4176',
      url: 'http://127.0.0.1:4176',
      reuseExistingServer: !process.env.CI,
    },
    {
      command:
        'node --import tsx tools/server/serve.ts --dist --base /release-check/renamed-project/ --port 4177',
      url: 'http://127.0.0.1:4177/release-check/renamed-project/',
      reuseExistingServer: !process.env.CI,
    },
  ],
});

export const developmentConfig = defineConfig({
  ...config,
  projects: config.projects?.filter((project) => project.name !== 'production'),
  webServer: developmentServer,
});

export default config;
