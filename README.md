# FangFah

FangFah connects farmers selling crop residue with buyers and pools nearby listings to make collection viable. This repository contains the web app, API, LINE integration, and offline geospatial seed pipeline for the Takhli demo.

## Local development

See [AGENTS.md](AGENTS.md) for repository ownership and conventions, [docs/SPEC.md](docs/SPEC.md) for the build specification, and [docs/api-contract.md](docs/api-contract.md) for the frontend/backend boundary.

- Backend: Python 3.11, FastAPI, SQLite, port 8000.
- Frontend: Vite, React, TypeScript, port 5173. Mock fixtures are the default.
- Secrets belong in `backend/.env` and must never be committed or included in the frontend.

This is an initial architecture scaffold. Feature work is tracked in `tickets/neil.md` and `tickets/rio.md`.
