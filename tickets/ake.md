# Ake — demo acceptance tickets

Ownership: `demo/` only. These beginner-friendly tickets require no application coding. Never record LINE IDs, phone numbers, credentials, or private data.

## AKE-00 — Farmer flow rehearsal checklist — P0

- Paths: `demo/rehearsal-checklist.md` only.
- Follow Sections 1 and 7 of `docs/SPEC.md` with Neil: add the bot, send sample Thai crop/area/harvest text, send a location pin and photo, inspect the estimate, tap List it, receive a buyer request, and accept it.
- Mark each step `Not tried`, `Works`, or `Needs help`; add approximate time and a short description of what appeared. Tell Neil which step failed.
- Acceptance: a person unfamiliar with the code can follow the checklist; it identifies when Neil should check backend logs.

## AKE-01 — Stage run card and fallback — P0

- Paths: `demo/stage-run-card.md` only.
- Write a one-page presenter/farmer sequence: what to tap/send, what should appear on the laptop, and replay recovery if LINE/network fails. Follow the spec; do not invent values or fallback behavior.
- Acceptance: Ake can rehearse the six beats from the card without needing code knowledge.

## AKE-02 — Plain-language UI and Thai copy review — P1

- Paths: `demo/copy-observations.md` only.
- During rehearsal, record confusing wording, incorrect Thai, or accessibility issues. Suggest copy without editing app source or changing numeric claims.
- Acceptance: each note names the screen/demo step and suggests a clear alternative.
