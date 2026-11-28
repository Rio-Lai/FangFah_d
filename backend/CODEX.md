# Neil's Codex log

Record each ticket's prompt, files produced, checks performed, and any human corrections below.

## 2026-11-28 — Finish backend implementation and local checks

- Prompt: finish the backend and explain where local API keys belong.
- Files changed: added `app/api/search.py` and `app/api/group_plans.py`; registered those routes and `/seed/tile_s2.png` in `app/main.py`; made database reset work without unlinking an open SQLite file in `app/repositories.py`; updated `scripts/build_tile.py` to use WorldCover cropland pixels for fallback sample plot placement and to permit explicit approximate location fallbacks; generated `seed/` outputs; updated `README.md` and `tickets/status.md`.
- Local setup: created ignored `backend/.env` from `.env.example` (credential values remain blank); installed dependencies in ignored `backend/.venv` with Python 3.13.
- Checks: seed scripts completed (30 plots, 77 provinces); `compileall` passed; local API startup, health/read routes, tile PNG, search, listing/pooling, pickup plan, reset, and demo steps 3–6 passed; estimator acceptance values passed; demo DB was reset to the seed state afterward. No pytest suite was added or run.
- Limitations: external Overpass and KTIS geocoding were unavailable, so generated plot geometries and approximate KTIS location are labelled SAMPLE/approx; the fallback plot centres use ESA WorldCover cropland pixels. FIRMS produced no hotspots because `FIRMS_MAP_KEY` is blank. No LINE/OpenAI live call or Ake phone rehearsal was possible without actual credentials and access.
- Human correction: Neil clarified that the previously pasted credential-looking strings were placeholders; no real secrets were supplied or recorded.

## 2026-11-28 — Start local app and verify configured services

- Prompt: Neil said the keys were in and asked me to run the project or explain how.
- Files changed: `scripts/build_tile.py` now loads the ignored `.env` for seed builds and writes plot `fire_check` values after retrieving FIRMS results; `app/repositories.py` now reloads the current seed file on database reset instead of reading stale rows through a second SQLite connection. Regenerated `seed/hotspots.json` and `seed/plots.geojson`; updated `tickets/status.md`.
- Checks: backend and frontend started at localhost ports 8000 and 5173; health/read routes and frontend page returned success; LINE bot-info check returned HTTP 200; FIRMS check returned HTTP 200 and the build saved 406 hotspot rows plus all 30 plot fire checks; OpenAI text assistant and image Responses requests succeeded. `compileall` passed. No credentials or response text were printed.
- Remaining manual step: ngrok is not installed, so a public LINE webhook could not be exercised; Ake's phone rehearsal is still needed. Seed builder used the documented SAMPLE fallbacks when Overpass/KTIS geocoding timed out.
