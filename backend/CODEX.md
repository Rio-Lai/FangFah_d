# Neil's Codex log

Record each ticket's prompt, files produced, checks performed, and any human corrections below.

## 2026-11-28 — Finish backend implementation and local checks

- Prompt: finish the backend and explain where local API keys belong.
- Files changed: added `app/api/search.py` and `app/api/group_plans.py`; registered those routes and `/seed/tile_s2.png` in `app/main.py`; made database reset work without unlinking an open SQLite file in `app/repositories.py`; updated `scripts/build_tile.py` to use WorldCover cropland pixels for fallback sample plot placement and to permit explicit approximate location fallbacks; generated `seed/` outputs; updated `README.md` and `tickets/status.md`.
- Local setup: created ignored `backend/.env` from `.env.example` (credential values remain blank); installed dependencies in ignored `backend/.venv` with Python 3.13.
- Checks: seed scripts completed (30 plots, 77 provinces); `compileall` passed; local API startup, health/read routes, tile PNG, search, listing/pooling, pickup plan, reset, and demo steps 3–6 passed; estimator acceptance values passed; demo DB was reset to the seed state afterward. No pytest suite was added or run.
- Limitations: external Overpass and KTIS geocoding were unavailable, so generated plot geometries and approximate KTIS location are labelled SAMPLE/approx; the fallback plot centres use ESA WorldCover cropland pixels. FIRMS produced no hotspots because `FIRMS_MAP_KEY` is blank. No LINE/OpenAI live call or Ake phone rehearsal was possible without actual credentials and access.
- Human correction: Neil clarified that the previously pasted credential-looking strings were placeholders; no real secrets were supplied or recorded.
