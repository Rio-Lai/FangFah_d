# FangFah Codex team handoff

Use this note as the kickoff for Codex sessions working on FangFah. The source specification is [`docs/SPEC.md`](../docs/SPEC.md); the API boundary is [`docs/api-contract.md`](../docs/api-contract.md).

## Neil — orchestrator and backend

- Coordinate backend tickets, contract decisions, merges, and supervisor reviews.
- Backend contributors use separate branches and PRs. Keep credentials in ignored `backend/.env`; never share API keys or LINE/ngrok secrets in chat, tickets, or GitHub.
- Work sequence: BE-01 seed pipeline and BE-11 estimator; then BE-10 persistence/read API; then BE-12/13 listing, pooling, requests, and messaging; then BE-20/21/22 LINE and AI; finally BE-30/31 replay and rehearsal.
- Do not start dependent tickets until prerequisites are available. Resolve domain or contract ambiguities through Neil.

## Rio — frontend owner

- Rio owns `frontend/` only. Use mocks until FE-70. Do not edit root files, `docs/`, `backend/`, or credentials.
- Start with FE-01 fixtures/client/mock events, then FE-10 map core and FE-20 details/formatting, then FE-11/12/13 and FE-21. See [`tickets/rio.md`](../tickets/rio.md).
- Work on `fe/<ticket-id>-<slug>`, commit, and push a PR to `main`. Neil’s supervisor reviews each contribution for correctness, contract compatibility, and path clashes. Neil relays actionable findings to Rio.
- Report contract mismatches to Neil; do not edit the contract.

## Ake — beginner-friendly demo and acceptance owner

- Ake owns the isolated `demo/` directory and does not need to write application code. See [`tickets/ake.md`](../tickets/ake.md).
- Start with AKE-00: rehearse the six demo beats with Neil, mark each step and record what appeared, without changing backend behavior.
- Then AKE-01: maintain a simple stage run card and recovery steps using the replay fallback in the spec. AKE-02 is copy/usability observations only.
- Ask Neil if expected behavior is unclear. Do not guess business figures or credentials.

## Review and synchronization

- The high-effort supervisor reviews isolated changes and reports blockers/clashes to Neil; it does not silently rewrite another owner’s code.
- Rio pushes are not merged automatically. Neil’s Codex reviews each incoming PR/commit; `main` remains the integration point.
- Contract changes require a Neil-owned CONTRACT ticket and a separate Rio follow-up.
- Credential placeholders are empty. Each human obtains and stores their own authorized secrets locally; no collaborator API keys are created in this repository.
- Neil keeps API/LINE/ngrok secrets and `DEMO_RESET_TOKEN` in ignored `backend/.env`; the demo reset endpoint requires the reset token and it must not be shipped in browser code.
