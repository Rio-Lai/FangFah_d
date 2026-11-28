# Ticket status — backend wave 1

Status reflects `codex/backend-wave1` after local completion and credential smoke checks on 2026-11-28. The local `.env` is ignored by Git; no credential values are recorded here.

| Ticket | Status | Remaining work |
|---|---|---|
| BE-00 | Implemented and locally started | FastAPI startup and `/healthz` verified. |
| BE-01 | Implemented and seed built | 30 plots and 77 provinces generated. Planetary Computer tile preview built; Overpass/KTIS geocoding were unavailable, so plot boundaries and approximate KTIS location are labelled SAMPLE/approx. Fallback plots use ESA WorldCover cropland pixels. FIRMS returned 406 hotspots and all 30 plots have a `fire_check`. |
| BE-02 | Partially verified; webhook setup pending | LINE bot access token passed the read-only bot-info API check. Configure the public webhook URL and verify webhook/follow with Ake; ngrok is not installed in this environment. Never commit secrets. |
| BE-03 | OpenAI smoke checks passed | Text assistant request and image Responses request both succeeded with the configured model. |
| BE-10 | Implemented and locally verified | Seed load and national, tile, plots, groups, buyers, hotspots, state, and health endpoints checked against generated data. |
| BE-11 | Implemented and acceptance-checked | 20 rai sugarcane returns 24 t midpoint, 25 MWh electric, and 21,600 baht midpoint; unknown crop returns `est: null`. |
| BE-12 | Implemented and locally verified | NS-014 listing forms a group with NS-021; search, pickup plan update, and demo `group.updated` flow verified. |
| BE-13 | Implemented and locally verified | Request/answer, threads, demo auto-accept, and replay steps 3–6 verified locally. |
| BE-20 | Integrated, awaiting live webhook rehearsal | LINE credentials are configured; webhook/follow/text/image/list flow still needs a reachable callback and Ake's phone. |
| BE-21 | Implemented, awaiting live webhook rehearsal | Buyer request push and farmer answer postbacks need a reachable callback and Ake's phone. |
| BE-22 | Implemented and smoke-checked | Text assistant endpoint and image Responses API request succeeded using the local key. |
| BE-30 | Implemented and locally verified | Demo reset and replay steps 3–6 verified. Reset requires `DEMO_RESET_TOKEN` in `backend/.env` and the matching `X-Demo-Reset-Token` header. |
| BE-31 | Not complete — human rehearsal required | Run the end-to-end LINE flow with Ake twice and record outcomes/recovery notes. This cannot be completed without a real LINE setup and Ake's phone. |

## Cross-team follow-ups

- Rio: FE-02 must sync `PlotProps.est: Estimate | null` and unknown-crop UI behavior from CT-01; then continue frontend tickets in `tickets/rio.md`.
- Ake: follow `tickets/ake.md`; begin with farmer-flow rehearsal and record only non-sensitive observations under `demo/`.
- Neil: service credentials are in ignored `backend/.env`; never copy their values to Git. `NGROK_AUTHTOKEN` is present in `.env`, but ngrok itself is not installed, so LINE still needs a public webhook tunnel or another public URL. Ake's phone rehearsal remains outstanding.

## Review note from FangFah_Codex_Review.pdf

Rio's pushed FE-00 branch owns frontend/src/lib/format.ts. That file was removed from codex/backend-wave1 to prevent a merge conflict; FE-20 formatting belongs to Rio. Rio's FE-12 branch currently dereferences properties.est without a null guard, so CT-01 requires FE-02 before those branches are integrated. The backend branch remains separate from main until a PR is opened and reviewed.
