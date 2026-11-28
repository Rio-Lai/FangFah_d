# Ticket status — backend wave 1

Status reflects code present on `codex/backend-wave1` as of 2026-11-28. No tests or live external calls have been run in this workspace.

| Ticket | Status | Remaining work |
|---|---|---|
| BE-00 | Implemented | Run local startup check. |
| BE-01 | Implemented, not run | Run with offline geospatial dependencies. Planetary Computer/FIRMS may fall back to explicitly labelled SAMPLE data; inspect generated seed and coordinates. |
| BE-02 | Awaiting Neil setup | Create/configure LINE OA and local channel credentials, set webhook, verify Ake's account. Never commit secrets. |
| BE-03 | Awaiting Neil setup | Add own OpenAI project key locally and smoke-test text/image; no key was requested or stored here. |
| BE-10 | Implemented, not runtime-verified | Verify seed load and GET endpoints against generated seed data. |
| BE-11 | Implemented | Unknown crop returns `est: null` per CT-01. |
| BE-12 | Implemented, not runtime-verified | Verify listing → pooling → SSE on the app; add any missing edge behavior. |
| BE-13 | Implemented, not runtime-verified | Verify request/answer/thread events and demo auto-accept. |
| BE-20 | Integrated, awaiting credentials | LINE webhook, parse/vision and farmer flow are wired. Verify with Ake's phone; confirm LINE follow mapping and image response. |
| BE-21 | Implemented, awaiting credentials | Buyer request push and farmer answer postbacks need live rehearsal. |
| BE-22 | Implemented, awaiting credentials | Assistant endpoint uses the server-side API key; smoke-test after adding it locally. |
| BE-30 | Implemented, not runtime-verified | Replay step and reset routes are wired. Reset requires `DEMO_RESET_TOKEN` in `backend/.env` and `X-Demo-Reset-Token` header. |
| BE-31 | Not complete | Full-loop rehearsal with Ake twice and complete backend Codex log. |

## Cross-team follow-ups

- Rio: FE-02 must sync `PlotProps.est: Estimate | null` and unknown-crop UI behavior from CT-01; then continue frontend tickets in `tickets/rio.md`.
- Ake: follow `tickets/ake.md`; begin with farmer-flow rehearsal and record only non-sensitive observations under `demo/`.
- Neil: make local `.env` values yourself when the corresponding live integration ticket starts. No real API, LINE, ngrok, or reset token is in Git.

## Review note from FangFah_Codex_Review.pdf

Rio's pushed FE-00 branch owns frontend/src/lib/format.ts. That file was removed from codex/backend-wave1 to prevent a merge conflict; FE-20 formatting belongs to Rio. Rio's FE-12 branch currently dereferences properties.est without a null guard, so CT-01 requires FE-02 before those branches are integrated. The backend branch remains separate from main until a PR is opened and reviewed.
