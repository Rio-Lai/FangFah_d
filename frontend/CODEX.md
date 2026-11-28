# Rio's Codex log

Record each ticket's prompt, files produced, checks performed, and any human corrections below.

## FE-00 — Frontend scaffold correction

- Prompt: Align the starter with SPEC §9.5 and §9.1; add responsive shell, design tokens, fonts, required tooling/dependencies, Vite env types, and a first real test.
- Files produced: `frontend/src/theme/tokens.css`, `frontend/src/theme/theme.ts`, `frontend/src/App.tsx`, `frontend/src/vite-env.d.ts`, `frontend/src/lib/format.ts`, `frontend/src/lib/format.test.ts`, `frontend/tailwind.config.ts`, `frontend/postcss.config.js`, `frontend/eslint.config.js`, `frontend/vitest.config.ts`; updated package scripts/dependencies, `tsconfig.json`, and `index.html`.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed.
- Human corrections: none recorded.

## FE-01 — API fixtures and mock demo stream

- Prompt: Implement the Section 10.1 API shapes, SAMPLE fixtures for every frontend endpoint, mock/real API switch, and the spacebar event replay for demo beats three through six.
- Files produced: `frontend/src/api/types.ts`, `frontend/src/api/client.ts`, `frontend/src/api/fixtures/demo.json`; updated `frontend/src/App.tsx` to wire mock replay shortcuts.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed.
- Human corrections: none recorded.

## FE-10 — Map core

- Prompt: Add MapLibre with an interleaved deck.gl overlay, Esri imagery and CARTO Positron basemaps, satellite-only Terrarium terrain, the Sentinel-2 image overlay, camera presets and intro, and panel-aware camera padding.
- Files produced: `frontend/src/map/MapView.tsx`, `frontend/src/map/basemaps.ts`, `frontend/src/map/camera.ts`, `frontend/src/map/views.ts`; updated `frontend/src/App.tsx`, `frontend/src/state/store.ts`, `frontend/src/theme/tokens.css`, `frontend/src/api/fixtures/demo.json`, and `frontend/vite.config.ts`.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed; verified live map rendering and the `[` panel shortcut in the browser.
- Human corrections: none recorded.
