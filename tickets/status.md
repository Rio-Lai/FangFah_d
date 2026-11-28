# Ticket status — backend wave 1

Status reflects `codex/backend-wave1` after local completion work on 2026-11-28. A local Python environment and generated seed outputs are present. Live LINE/OpenAI calls were not made because the checkout had no populated credentials.

| Ticket | Status | Remaining work |
|---|---|---|
| BE-00 | Implemented and locally started | FastAPI startup and `/healthz` verified. |
| BE-01 | Implemented and seed built | 30 plots and 77 provinces generated. Planetary Computer tile preview built; Overpass/KTIS geocoding were unavailable, so plot boundaries and KTIS location are visibly labelled SAMPLE/approx. Fallback plots were placed on ESA WorldCover cropland pixels. FIRMS was skipped because no map key was configured; hotspots are empty and plot fire checks null. |
| BE-02 | Awaiting Neil setup | Create/configure LINE OA, enter local channel credentials, set the public webhook URL, verify webhook and Ake's account. Never commit secrets. |
| BE-03 | Awaiting Neil setup | Enter a real OpenAI project API key locally and smoke-test text/image calls. The `.env` in this checkout was initialized from the example and has blank credential fields. |
| BE-10 | Implemented and locally verified | Seed load and national, tile, plots, groups, buyers, hotspots, state, and health endpoints checked against generated data. |
| BE-11 | Implemented and acceptance-checked | 20 rai sugarcane returns 24 t midpoint, 25 MWh electric, and 21,600 baht midpoint; unknown crop returns `est: null`. |
| BE-12 | Implemented and locally verified | NS-014 listing forms a group with NS-021; search, pickup plan update, and demo `group.updated` flow verified. |
| BE-13 | Implemented and locally verified | Request/answer, threads, demo auto-accept, and replay steps 3–6 verified locally. |
| BE-20 | Integrated, awaiting live credentials | LINE webhook, text/image parser and farmer flow are wired. Verify with Ake's phone; confirm LINE follow mapping and image response. |
| BE-21 | Implemented, awaiting live credentials | Buyer request push and farmer answer postbacks need live rehearsal. |
| BE-22 | Implemented, awaiting live credentials | Assistant endpoint uses the server-side API key; smoke-test after adding a real key locally. |
| BE-30 | Implemented and locally verified | Demo reset and replay steps 3–6 verified. Reset requires `DEMO_RESET_TOKEN` in `backend/.env` and the matching `X-Demo-Reset-Token` header. |
| BE-31 | Not complete — human rehearsal required | Run the end-to-end LINE flow with Ake twice and record outcomes/recovery notes. This cannot be completed without a real LINE setup and Ake's phone. |

## Cross-team follow-ups

- Rio: FE-02 must sync `PlotProps.est: Estimate | null` and unknown-crop UI behavior from CT-01; then continue frontend tickets in `tickets/rio.md`.
- Ake: follow `tickets/ake.md`; begin with farmer-flow rehearsal and record only non-sensitive observations under `demo/`.
- Neil: enter actual service keys into ignored `backend/.env` (never Git). This checkout had no populated credentials; the created `.env` contains the template only. No real API, LINE, ngrok, or reset token is in Git.

## Review note from FangFah_Codex_Review.pdf

Rio's pushed FE-00 branch owns frontend/src/lib/format.ts. That file was removed from codex/backend-wave1 to prevent a merge conflict; FE-20 formatting belongs to Rio. Rio's FE-12 branch currently dereferences properties.est without a null guard, so CT-01 requires FE-02 before those branches are integrated. The backend branch remains separate from main until a PR is opened and reviewed.
