# Neil — backend and shared repository tickets

Ownership: `backend/`, repository root, `docs/`, and `tickets/` only. Rio owns `frontend/`. Use one branch per ticket (`be/<id>-<slug>`), one PR per ticket, and log work in `backend/CODEX.md`.

## Wave 0 — foundations

### BE-00 — Repository and API foundation — scaffold created

- Paths: root files, `docs/`, `backend/`.
- Establish the repository rules, API contract, FastAPI entry point, settings, health endpoint, SSE boundary, ignored local database/secrets, and backend log.
- Acceptance: `/healthz` returns `{ "ok": true }`; contract and ticket ownership are documented.

### BE-01 — Takhli satellite and seed pipeline — P0

- Paths: `backend/scripts/`, `backend/seed/`, backend dependencies.
- Create `build_tile.py` and `make_national.py`; produce tile, plots, buyers, national provinces, hotspots, and satellite PNG using Section 8.3 of `docs/SPEC.md`.
- Guarantee NS-014 and NS-021 demo plot constraints; label fallback/generated data `SAMPLE`.
- Run command required by the source spec:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-offline.txt
python scripts/build_tile.py \
  --center-lat <LAT> --center-lon <LON> \
  --size-km 10 \
  --start 2025-10-01 --end 2026-10-31 \
  --max-cloud 20 \
  --out seed/
python scripts/make_national.py --out seed/national.geojson
```

- Acceptance: all expected seed outputs exist; 30–50 plots include demo plots; summary prints; fallback works without external keys.

### BE-02 — LINE and tunnel credentials — P0, manual setup

- Paths: `backend/` only; never commit populated `.env`.
- Neil obtains and stores LINE channel secret/token and ngrok auth token locally, configures the stable webhook, and verifies the webhook. Ake adds the bot.
- Acceptance: LINE webhook verification succeeds and follow event is handled. Credentials remain outside Git and are never shared in chat or ticket files.

### BE-03 — OpenAI smoke check — P0, manual credential setup

- Paths: `backend/` only.
- Neil supplies his own OpenAI project API key in ignored `backend/.env`; check text and image Responses API calls with the configured model and fallback.
- Acceptance: both calls succeed or the enabled fallback is recorded in `backend/CODEX.md`; no key is logged or committed.

## Wave 1 — backend core

### BE-10 — SQLite schema, seed loader, read routes — P0

- Paths: `backend/app/`, `backend/seed/`.
- Implement schema/repositories and startup seed loading/reset; add read endpoints for national, tile, plots, groups, buyers, hotspots, and state.
- Acceptance: values and response shapes follow `docs/api-contract.md`; NS-021 starts listed as Farmer B; activity thread exists.

### BE-11 — Estimator — P0

- Paths: `backend/app/estimator.py`, `backend/` estimator checks.
- Implement Section 5.1 formulas, ranges, source labels, and formula strings. Never infer energy from pixels/photos.
- Acceptance: 20 rai sugarcane yields 24 t midpoint, 25 MWh electric, and 21,600 baht midpoint; SAMPLE values are labelled.

### BE-12 — Pooling, listing, and events — P0

- Paths: `backend/app/pooling.py`, listing/event modules, backend persistence.
- Implement 5 km spatial clustering, ±7 day harvest windows, compatible crop filtering, convex hull buffered 60 m, listing mutation, thread system messages, and SSE events.
- Acceptance: NS-014 listing groups with NS-021; distant or out-of-window plots do not; event payloads match Section 10.3.

### BE-13 — Search, buyer requests, answers, community — P0

- Paths: `backend/app/api/`, backend services/storage.
- Implement search, requests/answers, threads/messages, events, and demo auto-accept configuration per contract.
- Acceptance: buyer request → answer → accepted group flow works and emits the defined events.

## Wave 2 — LINE and AI

### BE-20 — LINE farmer listing — P0

- Paths: `backend/app/line/`, backend AI parser, backend listing service.
- Handle follow, Thai/English text, location (snap to configured demo plot), image download/check, loading animation, estimate card, and List it postback.
- Acceptance: Ake receives an estimate card; List it updates NS-014 and emits normal listing events.

### BE-21 — Buyer request push and farmer answer — P0

- Paths: `backend/app/line/`, backend request service.
- Build Accept/Decline Flex card and postback handlers.
- Acceptance: web buyer request reaches Ake; accepting emits request answer and updates the group.

### BE-22 — Clicky assistant API — P0

- Paths: `backend/app/ai/`, `/api/assistant` route, backend knowledge file.
- Implement Responses API wrapper, grounded language-matched answers, limits, optional image, fallback, and request logging.
- Acceptance: contract response; answers cite only request context/knowledge; no personal data or invented figures.

## Wave 3 — integration and demo

### BE-30 — Demo replay, CORS, imagery — P1

- Paths: `backend/app/`, `backend/seed/`.
- Implement reset and step replay using the same domain functions as live flows; allow configured local and ngrok web origins; serve tile PNG.
- Acceptance: steps 3–6 replay end to end.

### BE-31 — Live rehearsal and backend handoff — P0

- Paths: `README.md`, `backend/`, `backend/CODEX.md`.
- Rehearse with Ake's phone; document local startup and webhook setup; finish backend Codex log.
- Acceptance: live beats 2–6 succeed twice or fallback/recovery steps are documented before code freeze.

## GitHub and contract change rules

- Push each branch and open a PR against `main`; do not push secrets or `.env`.
- Neil alone changes `docs/api-contract.md`. Every contract change needs a dedicated CONTRACT ticket and a Rio follow-up ticket.
