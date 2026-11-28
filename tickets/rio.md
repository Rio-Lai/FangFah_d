# Rio — frontend tickets

Ownership: `frontend/` only. Neil owns backend, root, and docs. Use one branch per ticket (`fe/<id>-<slug>`), one PR per ticket, and log work in `frontend/CODEX.md`. Build against mock fixtures first; do not wait on the backend.

## Wave 0 — foundations

### FE-00 — Frontend scaffold — starter created

- Paths: `frontend/` only.
- Establish Vite + React + strict TypeScript, theme tokens, app shell, editor scripts, and Codex log.
- Acceptance: local app renders at 1440×900; all colors are defined in `src/theme/tokens.css`.

### FE-01 — API types, client, fixtures, mock stream — P0

- Paths: `frontend/src/api/`, frontend state/API wiring.
- Implement all contract types from `docs/api-contract.md`, fixture responses for each endpoint, mock actions and demo event stream for steps 3–6.
- Acceptance: fixture payloads match the shared contract, all fixtures carry SAMPLE provenance where appropriate, and mock mode works without a backend.

### FE-02 — Contract sync for unknown-crop estimates — P0, CONTRACT follow-up

- Paths: `frontend/src/api/types.ts`, frontend fixtures and estimate/detail rendering only.
- Update `PlotProps.est` to `Estimate | null`; ensure fixtures and UI handle unknown-crop plots without an estimate block or fabricated values.
- Acceptance: frontend types match CT-01 in `docs/api-contract.md`; unknown crop remains visible and clearly has no estimate.

## Wave 1 — core map and buyer workflow

### FE-10 — Map core — P0

- Paths: `frontend/src/map/`, shell layout in `frontend/src/`.
- Add MapLibre and deck.gl, basemap/terrain policy, camera presets, Thailand-to-Takhli intro, and panel-aware map padding.
- Acceptance: intro and camera presets 1–3 work at the demo resolution.

### FE-11 — National layer and province selection — P0

- Paths: `frontend/src/map/`, province details panel.
- Render SAMPLE province data, legend, Nakhon Sawan focus, and province detail card.
- Acceptance: province click opens details; Nakhon Sawan opens pilot tile.

### FE-12 — Plot, group, buyer layers and live status — P0

- Paths: `frontend/src/map/layers/`, `frontend/src/state/`.
- Render plots, groups, buyers, hover/click, status colours, and live listing/group pulses.
- Acceptance: a `plot.listed` event recolours NS-014 without reload.

### FE-13 — View switcher — P0

- Paths: `frontend/src/map/`, header.
- Implement Satellite, Map, and 3D energy views; reserve Heat and Fire for P1.
- Acceptance: `V` cycles P0 views and legend updates with the view.

### FE-20 — Detail cards and number formatting — P0

- Paths: `frontend/src/panels/right/`, `frontend/src/lib/format.ts`.
- Add national, province, plot, and group details; show formulas, ranges, provenance, estimate disclaimer, harvest and NDVI.
- Acceptance: worked example displays ≈17–31 t, ≈25 MWh, and ≈15,100–28,100 ฿.

### FE-21 — Buyer search and request — P0

- Paths: `frontend/src/panels/right/`, buyer-search state.
- Add crop/radius/harvest filters, 50 km ring, sorted results, and Request to buy action.
- Acceptance: mock request updates UI and reacts to request event.

## Wave 2 — community and AI UI

### FE-30 — Community panel — P0

- Paths: `frontend/src/panels/left/`.
- Add threads, messages, composer, activity feed, pickup group, and View-as persona selector.
- Acceptance: two browser windows with different personas stay synchronized in mock mode.

### FE-40 — Farm view — P1

- Paths: `frontend/src/farm3d/`.
- Add plot inset/modal with Satellite, NDVI, and Energy modes and monthly timeline.
- Acceptance: opens from plot details and date selection changes the NDVI view.

### FE-50 — Clicky assistant — P0

- Paths: `frontend/src/assistant/`.
- Add right-click contextual helper and ask bar; call only `/api/assistant`, never OpenAI from the browser.
- Acceptance: context-targeted mock response appears and respects sample/caveat text.

### FE-60 — SSE and polling recovery — P0

- Paths: `frontend/src/api/`, state/toasts.
- Add SSE event client, toasts, and polling fallback.
- Acceptance: if SSE disconnects, state recovers through polling within 5 seconds.

## Wave 3 — demo and integration

### FE-70 — Real API integration — P0

- Paths: `frontend/src/api/`, fixtures only as needed for parity.
- Switch with `VITE_USE_MOCKS=0` and `VITE_API_BASE`; report any schema mismatch to Neil as a separate CONTRACT ticket.
- Acceptance: real API and LINE listing complete the demo loop.

### FE-80 — Demo controls and replay — P0

- Paths: `frontend/src/demo/`, keyboard and shell controls.
- Add `?demo=1`, Space/Shift+Space steps, camera/view/panel shortcuts, and help overlay.
- Acceptance: steps 3–6 replay through mock stream or backend endpoint.

### FE-90 — Visual polish and handoff — P0

- Paths: `frontend/`, `frontend/docs-shots/`, `frontend/CODEX.md`.
- Polish, capture 1440×900 screenshots for demo beats, complete Codex log.
- Acceptance: screenshot set is ready for pitch use; build/lint/UI checks are clean.

### FE-14 / FE-31 / FE-41 / FE-51 — P1 extras

- Paths: `frontend/` only.
- Add Heat/Fire views, pickup-plan card, farm-view extras, then Clicky hold/box in spec cut order. Start only after P0 tasks are stable.

## Cross-team handoff

- No frontend ticket edits `docs/`, backend files, root files, or credentials.
- Until FE-70, use fixture payloads. A contract issue is reported to Neil; Rio waits for a separate follow-up ticket instead of editing the contract.
- Submit every unit of work as a branch and PR so Neil can review before merge.
