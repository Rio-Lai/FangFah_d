# FangFah

FangFah connects farmers selling crop residue with buyers and pools nearby listings to make collection viable. This repository contains the web app, API, LINE integration, and offline geospatial seed pipeline for the Takhli demo.

## Local development

See [AGENTS.md](AGENTS.md) for repository ownership and conventions, [docs/SPEC.md](docs/SPEC.md) for the build specification, and [docs/api-contract.md](docs/api-contract.md) for the frontend/backend boundary.

- Backend: Python 3.11+, FastAPI, SQLite, port 8000 (seed pipeline verified with Python 3.13).
- Frontend: Vite, React, TypeScript, port 5173. Mock fixtures are the default.
- Secrets belong in `backend/.env` and must never be committed or included in the frontend.

Feature work is tracked in `tickets/neil.md`, `tickets/rio.md`, and `tickets/ake.md`.

## Run locally

Backend (Python 3.11):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-offline.txt
```

Build the demo data once before starting the API (from `backend/`):

```powershell
python scripts/build_tile.py --center-lat 15.2615395 --center-lon 100.3497755 --size-km 10 --start 2025-10-01 --end 2026-10-31 --max-cloud 20 --out seed/
python scripts/make_national.py --out seed/national.geojson
```

Then start the API (still from `backend/`):

```powershell
uvicorn app.main:app --reload --port 8000
```

The supplied coordinates are the OpenStreetMap geocoded Takhli town centre. The seed builder labels fallback plot geometry and estimates as `SAMPLE`; a real KTIS coordinate is required to report a measured distance from the mill.

Frontend (Node.js):

```powershell
cd frontend
npm install
npm run dev
```

For live integrations, copy `backend/.env.example` to `backend/.env` and enter values after `=` with no quotes or spaces. For example, `OPENAI_API_KEY=sk-...` and `LINE_CHANNEL_SECRET=...`. `DEMO_RESET_TOKEN` is a separate local secret required by the demo-reset endpoint. `FIRMS_MAP_KEY` is optional; blank means no hotspot rows. `NGROK_AUTHTOKEN` configures the separate ngrok program and is not needed for local web/API use. Keep populated `.env` files local and never commit them or paste secrets into team chats.

Start the API from `backend/` so it loads `backend/.env`. Live LINE/OpenAI rehearsal still requires valid service credentials, an externally reachable LINE webhook URL, and Ake's phone.
