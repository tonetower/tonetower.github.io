# Tone Tower test audit

## What to run

| Changed behavior                     | First check                                                          | What it catches                                                                     |
| ------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Game rules, language profiles, saves | `npm test`                                                           | Scoring, valid answers, isolation between languages, recovery from malformed saves  |
| Controller, input, canvas            | `npm run test:controllers`                                           | Focus, composition, deadlines, animation state and audio recovery in Chromium       |
| Both of the above                    | `npm run test:quick`                                                 | Both Vitest projects in one process                                                 |
| Layout or navigation                 | `npm run test:ui -- game-layout` or the relevant spec                | Actual geometry, keyboard and touch interactions with existing catalogs             |
| Importers and content tools          | `npm run test:tooling`                                               | Source integrity, fixture imports, review decisions, locks and recovery             |
| Catalog content or publication       | `npm run build`, then `npm run check:dist` and `npx playwright test` | Published examples, game readiness, files, attribution, routes and browser behavior |

For the full sequence, run type checking, formatting checks and `npm run test:all` before the publication checks. The two published catalog tests require a fresh build. They run in `check:dist`, including in CI. Running `test:all` alone does not establish release readiness.

## Decisions

- **Reuse the build.** A guide test built the entire Mandarin catalog to inspect a handful of examples. A Vietnamese readiness test also built the complete collection. Both now validate the published JSON in `tests/distribution`. This retains the real recording IDs, author, pronunciation, gloss and tone checks. Small importer fixtures still exercise invalid source data and failed writes.
- **Keep distinct failure modes.** A simulated playback failure tests the retry interface. Native audio tests establish that the real files decode and finish playing. Likewise, controller tests with controlled time and browser tests with real navigation cover different failures.
- **Check meaning over markup.** The About test checks which games are actually named for each language. Card counts and fixed promotional wording were fragile. The guide already checks the third tone in its four-tone loop.
- **Fill gaps.** The door subset test omitted five choices. It now covers every count from two through the pool size. Separate deterministic cases check that either side can be correct and that a reordered practice pool follows the profile's tone order.

## Browser coverage

The original 202 listed cases included six runtime skips. Selecting the projects before setup removes those six, six duplicate mobile viewport runs and six repeated reload scenarios. The resulting 184 cases include all 22 production checks.

By default, development specs run on desktop and both phone sizes. Use these Playwright tags in test titles only when a narrower scope is justified.

| Tag             | Projects          | Reason                                                                                       |
| --------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `@touch`        | Both phones       | Touch gestures or phone keyboard behavior                                                    |
| `@desktop`      | Desktop           | Desktop sizing, or a lifecycle scenario whose assertions are independent of viewport         |
| `@fixed-mobile` | Desktop and phone | The test sets its own mobile dimensions, so both phone projects would exercise the same size |

Three reload scenarios now run on desktop only. Reopening an unfinished run from Home still runs on all three devices. Keep responsive layout, focus, touch and keyboard checks at their relevant sizes. Production checks still exercise both root and nested deployments.
