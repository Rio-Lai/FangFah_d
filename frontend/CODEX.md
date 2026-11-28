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

## FE-12 — Map layers and live status

- Prompt: Render plots, groups, and buyers as pickable deck.gl layers; show hover details and listing pulses; keep map data current from API events.
- Files produced: `src/map/layers/types.ts`, `src/map/layers/plots.ts`, `src/map/layers/groups.ts`, `src/map/layers/buyers.ts`; updated `src/map/MapView.tsx` and `src/theme/tokens.css`; added `@deck.gl/extensions` for dashed group hulls.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed. Vite reports the existing large MapLibre and deck.gl chunk advisory.
- Human corrections: none recorded.

## FE-13 — View switcher

- Prompt: Add Satellite, Map, and 3D energy selection in the header, cycle them with `V`, and update the map legend for each view.
- Files produced: `src/map/Legend.tsx`; updated `src/App.tsx`, `src/map/MapView.tsx`, and `src/theme/tokens.css`.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed. Vite reports the existing large MapLibre and deck.gl chunk advisory.
- Human corrections: none recorded.

## FE-11 — National layer and province selection

- Prompt: Render sample province data, an energy legend, the Nakhon Sawan pilot focus, and a province detail card; clicking the pilot province flies to its tile.
- Files produced: `src/map/layers/provinces.ts`; updated `src/state/store.ts`, `src/map/MapView.tsx`, `src/map/Legend.tsx`, `src/App.tsx`, and `src/theme/tokens.css`.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed. Vite reports the existing large MapLibre and deck.gl chunk advisory.
- Human corrections: none recorded.

## FE-40 — Farm view

- Prompt: Add a plot farm inset/modal with Satellite, NDVI, and Energy modes, harvest markers, and a selectable twelve-month NDVI timeline.
- Files produced: `src/farm3d/FarmView.tsx`; updated `src/map/layers/plots.ts`, `src/map/MapView.tsx`, `src/state/store.ts`, `src/App.tsx`, and `src/theme/tokens.css`.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed. Vite reports the existing large MapLibre and deck.gl chunk advisory.
- Human corrections: none recorded.

## FE-80 — Demo controls and replay

- Prompt: Add `?demo=1` and `D` demo mode, Space/Shift+Space replay, keyboard help, and keep map shortcuts available.
- Files produced: updated `src/App.tsx`, `src/api/client.ts`, `src/map/MapView.tsx`, and `src/theme/tokens.css`.
- Checks: `npm run lint`, `npm run build`, `npm test`, and `git diff --check` passed. Vite reports the existing large MapLibre and deck.gl chunk advisory.
- Human corrections: none recorded.

## FE-90 — Visual polish and handoff

- Prompt: Polish the demo handoff, capture the 1440×900 demo beats, and record the checks and visual verification.
- Review feedback considered: guarded missing energy estimates, made map gestures scroll-friendly, extracted the province detail card, and added shared number formatting. Updated deck.gl alpha conversion so CSS opacity values map to RGBA byte alpha.
- Files produced: `scripts/capture-shots.mjs` captures overview, demo steps 3–6, keyboard help, and the Satellite → Map → 3D → Satellite cycle; updated `package.json`, `src/App.tsx`, `src/api/types.ts`, `src/farm3d/FarmView.tsx`, `src/lib/format.ts`, `src/lib/format.test.ts`, `src/map/MapView.tsx`, `src/map/layers/plots.ts`, `src/map/layers/provinces.ts`, `src/theme/theme.ts`; added `src/panels/right/ProvinceCard.tsx`.
- Visual verification: inspected the 1440×900 browser preview and confirmed Satellite → Map → 3D → Satellite, the view legends, and the Sentinel imagery badge after returning to Satellite. The automated script checks active views and imagery-badge visibility across that cycle.
- Screenshots produced: `docs-shots/00-demo-overview.png`, `03-live-listing.png`, `04-pickup-group.png`, `05-buyer-request.png`, `06-farmer-acceptance.png`, `07-keyboard-help.png`, `08-map-view.png`, `09-3d-energy-view.png`, and `10-satellite-return.png` (all 1440×900). In this workspace, capture used `FANGFAH_SHOTS_URL=http://127.0.0.1:5174` because port 5173 served a stale app, plus `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for the installed Playwright browser.
- Checks: `npm run shots`, `npm run lint`, `npm run build`, `npm test` (2 tests), and `git diff --check` passed. Vite reports the existing large MapLibre and deck.gl chunk advisory.
