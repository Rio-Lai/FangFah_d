# FangFah

FangFah connects farmers selling crop residue with buyers and pools nearby listings to make collection viable. This repository contains the web app, API, LINE integration, and offline geospatial seed pipeline for the Takhli demo.

## Local development

See [AGENTS.md](AGENTS.md) for repository ownership and conventions, [docs/SPEC.md](docs/SPEC.md) for the build specification, and [docs/api-contract.md](docs/api-contract.md) for the frontend/backend boundary.

- Backend: Python 3.11, FastAPI, SQLite, port 8000.
- Frontend: Vite, React, TypeScript, port 5173. Mock fixtures are the default.
- Secrets belong in `backend/.env` and must never be committed or included in the frontend.

Feature work is tracked in `tickets/neil.md`, `tickets/rio.md`, and `tickets/ake.md`.

## Run locally

Backend (Python 3.11):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (Node.js):

```powershell
cd frontend
npm install
npm run dev
```

For live integrations, copy `backend/.env.example` to `backend/.env` and add credentials locally. `DEMO_RESET_TOKEN` is a separate local secret required by the destructive demo-reset endpoint. Never commit `.env` or paste secrets into team chats. The remote Git branch `codex/backend-wave1` contains the current in-progress implementation; review its ticket status before treating any integration as demo-ready.
