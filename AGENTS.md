# FangFah contributor rules

## Product constraints

- Follow `docs/SPEC.md`; do not expand scope without a ticket.
- `docs/api-contract.md` is the sole frontend/backend coupling. Frontend work uses fixtures first.
- Backend is the only place that estimates quantities and calls OpenAI or LINE.
- Clearly identify sample data with `source: "SAMPLE"` and a visible sample badge.
- Never expose phone numbers, LINE IDs, or secrets in the UI or repository.
- Never put keys in frontend code or version control. Use `backend/.env` locally and keep it ignored.

## Ownership and coordination

- Rio owns `frontend/` only.
- Ake owns `demo/` only (rehearsal notes and stage materials; no application code or credentials).
- Neil owns `backend/`, root files, `docs/`, `tickets/`, and `handoffs/`.
- Do not edit another owner's files. Contract changes require a Neil-owned contract ticket, followed by a Rio ticket updating TypeScript types and fixtures.
- Use one ticket per branch: `fe/<ticket-id>-<slug>` or `be/<ticket-id>-<slug>`; submit a PR to `main`.
- Log Codex prompts, changed files, and human corrections in the owner’s `CODEX.md`.

## Quality

- Preserve the API contract and established project layout.
- Do not invent domain values; use the spec and label unsourced values as SAMPLE.
- Add or run checks only when a ticket asks for them.
