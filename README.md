# Tone Tower

Listening games for Cantonese, Mandarin and Vietnamese. No account needed.

**[Play in your browser](https://tonetower.github.io/)**

[Cantonese](https://tonetower.github.io/cantonese/) · [Mandarin](https://tonetower.github.io/mandarin/) · [Vietnamese](https://tonetower.github.io/vietnamese/)

[![A Mandarin Tone Tower round with 难度 and two Pinyin tone doors](docs/images/tone-tower-gameplay.jpg)](https://tonetower.github.io/)

In **Tone Tower**, listen to a word and choose its tone to climb the tower. In **Skyrail**, type what you hear in Cantonese Jyutping, Mandarin Pinyin or written Vietnamese.

[Report a problem](https://github.com/tonetower/tonetower.github.io/issues/new?template=bug-report.yml) · [Share an idea or feedback](https://github.com/tonetower/tonetower.github.io/discussions/new?category=ideas-feedback) · [Browse discussions](https://github.com/tonetower/tonetower.github.io/discussions)

Feedback and contributions are welcome. GitHub issues and discussions are public.

## Development

Built with vanilla TypeScript, the Canvas API, and Vite. Progress is stored separately for each language in the browser.

Use Node.js 22.12 or later.

```sh
npm ci
npm start
```

Open http://127.0.0.1:4173. Starting the development server generates the recording catalog first.

## Project structure

```text
src/
  app.ts            Application entry point and navigation
  audio/            Browser playback
  content/          Runtime catalog adapters
  game/             Typed rules, input/playback controller, and game markup
  persistence/      Browser progress and settings
  styles/           Ordered CSS imports in style.css and worlds.css
  ui/               Settings, guide, credits, and map controls
  world/            Canvas rendering and animation

tests/
  browser/          Playwright journeys, layout, navigation and published routes
  game/             Vitest rules/rendering tests and real-browser controller tests
  tooling/          Content, catalog, audio-import, and publishing tests

tools/
  audio/            Discovery, import, download, and validation
  catalog/          Catalog assembly and word registry synchronization
  content/          Dictionary curation, optional listening review, and coverage tools
  publishing/       Generated language pages, Vite build, and distribution checks
  server/           Local development and publication preview server

docs/               Gameplay, audio workflow, and publishing reference
audio/              Credited speech recordings
assets/             Fonts and their licences
data/audio/         Imported inventory, stable word IDs, queue, and corrections
data/content/       Language content, listening decisions, and audio measurements
```

Vite bundles browser code from `src/`. Shared contracts live in `src/types.ts`. Run `npm run typecheck` to check the app, tools, tests, and test configuration in strict mode. Runtime JSON is validated separately. Pure rules live in `src/game/game-core.ts`. The controller handles input, playback and lifecycle, with timing in `countdown.ts` and presentation in `game-markup.ts` and `game-feedback.ts`. Rendering and animation live in `src/world/`. Language profiles live under `src/languages/cantonese/` and `src/languages/mandarin/` and `src/languages/vietnamese/`, with a shared registry in `src/languages/profiles.ts`. The engine depends on the profile contract rather than concrete languages; tone symbols, typing helpers and writing-system metadata come from the selected profile. Progress and settings live in `src/persistence/progress.ts`. Only the current save format is supported; older formats start fresh.

Versioned recording metadata lives in `data/audio/`: `content.json` is the imported inventory, `words.json` stores stable word identities, and `corrections.json` stores manual corrections. The selected queue and durable rejection reasons are versioned alongside them. API caches, raw discovery results, and CSV exports stay in the ignored `.audio-import-cache/` directory. Run `npm run clean` between builds to remove generated `catalogs/` and `dist/` while keeping the import cache and recordings. See [the catalog reference](docs/AUDIO-CATALOG.md) before editing content.

Read [AGENTS.md](AGENTS.md) for implementation boundaries and required checks. Keep only current source, assets, content and documentation in the repository. Use the operating system's temporary directory for browser profiles, screenshots and one-off scripts, then delete them after review. Remove superseded implementations and assets instead of adding ignore rules or compatibility layers. Deleting tracked files removes them from future commits; it does not shrink existing Git history.

To resume downloads, run `npm run audio:download`. After downloading stops, run `npm run audio:sync` before playing or building. `npm run audio:status` shows progress without starting downloads. See [the download instructions](docs/AUDIO-DOWNLOAD.md).

Download the separate Mandarin archive with `npm run audio:download:mandarin`;
check it with `npm run audio:status:mandarin`. It resumes safely and preserves
source credits across speakers. The playable Mandarin catalog uses unambiguous dictionary matches and common tone changes; incorrect clips can be corrected or excluded afterward. Existing Cantonese recordings do not need to
move. See [the Mandarin download instructions](docs/MANDARIN-DOWNLOAD.md).

The root is a language chooser. Open `/cantonese/`, `/mandarin/` or `/vietnamese/` for the independent language sites. Vietnamese uses a synthetic voice and conceals tone marks, and in Skyrail the word itself, until the answer is known; see [Vietnamese tones](docs/VIETNAMESE.md). The Mandarin site includes Tone Tower, Skyrail, practice, and a Pinyin guide using real downloaded audio. See [language architecture and Mandarin](docs/MANDARIN-WEBSITE.md) for the content workflow and future language integration.

## Checks

For day-to-day edits, run `npm run test:quick` once or keep `npm run test:watch` open to rerun affected game and controller tests as you save. Both use Chromium and skip the audio tooling and production build.

For layout and navigation changes, run a focused spec such as `npm run test:ui -- game-layout`. This starts only the development server and uses the existing catalogs. Run `npm run catalog` first on a fresh checkout or after changing content. Add `--project=phone` to focus on one viewport.

```sh
npm test                # Vitest Node game tests; no FFmpeg required
npm run test:controllers # Controller tests in real Chromium DOM
npm run test:tooling     # Content/tooling tests; FFmpeg + FFprobe required
npm run test:all         # Vitest Node + browser, then Node tooling tests
npm run typecheck        # Strict TypeScript checks
npm run test:browser     # Build, then desktop/phone and production-route checks
npm run check:dist       # Verify both deployment paths and published catalog examples
npm run format:check    # Consistent source formatting
npm run format          # Apply formatting
```

If you already ran `npm run build` for the current changes, use `npx playwright test` to run the full browser suite against that build. See the [test audit](docs/TEST-AUDIT.md) for coverage by suite and how to select viewports.

TypeScript, Vite, Vitest, tsx, Playwright and Prettier are development dependencies only. CI installs the lockfile and Chromium, checks types and formatting, runs all tests, enforces Mandarin and Vietnamese readiness, builds the site, and verifies distribution and browser behavior before deploying passing changes on `main` to GitHub Pages.

For controller and browser suites, install the browsers once with `npx playwright install chromium firefox webkit`, then run `npm run test:browser` before a release or after changing game controls or layout. It starts Vite and built-site preview servers and checks desktop (1280 × 800), phone (390 × 844) and small phone (360 × 640) layouts, including reduced viewport space for a phone keyboard. Tests tagged `@engines` also run in WebKit, the engine of Safari, and in Firefox. Interaction tests use a small fixture catalog and simulated playback. Production checks also load the real catalogs and verify selected audio URLs at root and nested deployment paths. Failure screenshots and traces go to `tone-tower-browser-results` in the operating system’s temporary directory. Use `npm run test:browser -- --project=phone --headed` to watch a run.

These checks cover the main flows and layout regressions. A quick real-phone check of audio and the on-screen keyboard is still useful before publishing; viewport emulation cannot reproduce every mobile browser behavior. End-to-end checks stay separate from the fast Node tests, and both are required in CI.

## Build and preview

```sh
npm run build
npm run check:dist
npm run preview
```

Open http://127.0.0.1:4173/. To test a nested deployment, run `npm run preview -- --base /preview/nested/` and open http://127.0.0.1:4173/preview/nested/. Publish only `dist/`. Vite bundles modules, CSS, fonts and artwork. Content tooling adds only selected recordings and required credits. A publication manifest verifies output files and hashes, and unexpected files fail validation.

See [publishing](docs/PUBLISHING.md) for setup and release checks. Stop audio downloads before preparing a release, run `npm run audio:sync`, and commit the matching metadata and MP3s. Ordinary builds validate the registry and leave versioned metadata unchanged.

## Reference

- [Games, controls, and visual behavior](docs/GAMEPLAY.md)
- [Audio catalog and manual corrections](docs/AUDIO-CATALOG.md)
- [Optional listening review, speaker coverage, and audio measurements](docs/AUDIO-REVIEW.md)
- [Downloading recordings](docs/AUDIO-DOWNLOAD.md)
- [Language architecture and Mandarin](docs/MANDARIN-WEBSITE.md)
- [Downloading the separate Mandarin archive](docs/MANDARIN-DOWNLOAD.md)
- [Mandarin sources and multilingual audio design](docs/MULTILINGUAL-AUDIO.md)
- [Publishing and rollback](docs/PUBLISHING.md)
- [Recording, dictionary, and typography attribution](THIRD_PARTY_NOTICES.md)

Application code is MIT licensed. Recordings, dictionary adaptations, and fonts retain their individual licences. Progress is stored only in the browser; closing or reloading the page ends the current run.
