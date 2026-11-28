# FangFah (ฟางฟ้า) — Complete Build Specification

**For:** Codex (and any AI or engineer with no previous context)  
**Purpose:** explain what we are building, then specify the frontend, backend and every external integration in enough detail that Codex can generate a clash-free ticket list for two developers.  
**Event:** TSIN × OpenAI Codex Hackathon · Imperial College London · Saturday 28 November 2026 · **code freeze 17:30**  
**Track:** Smart Cities and Global Connectivity → sub-challenge **Smart Urban Services**  
**Team:** **Rio** builds the frontend · **Neil** builds the backend (including the LINE bot and the satellite script) · **Ake** is the farmer on stage, using his phone in LINE

---

## 0. Instructions to Codex (read first)

1. Read this whole document before generating anything.
2. Your job is to produce a **ticket list** ("tokens") that Rio and Neil work through in parallel until 17:30. Section 12 gives the required ticket format, the ownership rules and a proposed ticket list to start from.
3. **The two developers must never edit the same file.** Every ticket has exactly one owner (Rio or Neil) and touches only paths that owner owns (Section 4). If work would need both, split it into two tickets joined by the API contract in Section 10.
4. The API contract (Section 10) is the **only** coupling between frontend and backend. Rio builds against mock fixtures from the first minute; Neil builds the real API to the same shapes. Neither waits for the other.
5. **The first backend ticket must start the satellite script** (`build_tile.py`, Section 8.3) with the exact run command given there, because it takes time and everything real depends on its output.
6. Never invent numbers, prices, names or URLs in code or UI. Use the values in Section 5. Anything not sourced is labelled `"source": "SAMPLE"` and shown with a sample badge.
7. Keep scope to this document. Section 14 lists what is out of scope.

---

## 1. The idea in one page

**One line:** *FangFah is a platform that pools crop residue from neighbouring farms and connects farmers who would otherwise burn it with biofuel buyers, so selling residue pays better than burning it.*

### The problem
- Every dry season (December–April) Thai farmers burn crop residue left after harvest: rice straw, sugarcane leaves and tops, maize stalks and cobs, cassava stalks.
- The smoke is a major driver of the PM2.5 haze that Thai cities breathe each year.
- Farmers burn because **collecting residue costs about as much as buyers pay for it** (baling plus hauling rice straw ≈ 900–1,375 ฿/t against a price of ~1,000–1,250 ฿/t), and there is a short window before replanting. In a 2025 survey of 542 farmers, the top reasons for burning were saving time and labour (52.6%) and saving cost (22.1%); only 2.4% said they had no alternative.
- Buyers exist: sugar mills and biomass power plants already pay for residue (e.g. 900 ฿/t for sugarcane leaves). But a single small plot (average ~17 rai) is not worth a truck trip.

### The solution
- **A web app** maps farmland from satellite imagery, estimates each plot's residue and energy potential, shows which farms are selling, groups neighbouring sellers into shared pickups, and lets buyers search and request supply.
- **A LINE bot** (LINE is Thailand's main messaging app) lets a farmer get a free estimate and list residue for sale by sending a message, a location pin and a photo. AI checks the photo and reads the Thai text. The farmer receives buyer requests and accepts them in LINE.
- **Pooling** is the core idea: listings within 5 km of each other with harvests within 7 days become one pickup group, so one baler and one truck run serve several farms. That is what makes collection pay.

### Why this is a Smart Urban Services project
- **Cleaner city air:** cuts PM2.5 at the source.
- **A service for city and provincial government:** a live map of where residue is sold rather than burned, alongside satellite fire hotspots. The Clean Air Bill creates provincial clean-air committees chaired by governors; this is their tool.
- **Clean energy for urban demand:** residue fuels biomass power; cities, industry and data centres can trace electricity back to unburned fields.
- **A digital twin of a city's surroundings:** each plot's boundary, 12 months of satellite greenness, harvest date, fire checks and energy potential in one 3D view.
- **Co-benefit:** new dry-season income for indebted smallholders.

### The demo (what must work at 17:30)

| # | On stage | What happens |
|---|---|---|
| 1 | Buyer opens FangFah on the laptop | Map of Thailand flies into the Takhli demo tile in Nakhon Sawan; plots show as 3D columns, height = energy potential |
| 2 | Ake (farmer) sends the LINE bot: "อ้อย 20 ไร่ ตัดสด 15 ม.ค." ("sugarcane, 20 rai, cut fresh, 15 Jan"), a location pin and a photo | Bot shows typing dots, checks the photo with AI, replies with an estimate card: ≈24 t (17–31 t), ≈25 MWh, ≈15,100–28,100 ฿, and a "List it" button |
| 3 | Ake taps "List it" | On the laptop, plot NS-014 turns gold with a pulse; a toast and an activity line appear |
| 4 | A pickup group forms with a neighbouring listed plot (seeded) | A dashed outline wraps both plots; a group card and a Community thread appear |
| 5 | Buyer searches within 50 km and taps "Request to buy" | 50 km ring, results list, request sent; Ake's phone receives a LINE message with Accept / Decline |
| 6 | Ake taps "Accept" | Group turns green (accepted) on the laptop; thread shows the acceptance |
| + | Extras if time | Farm 3D view (Satellite → NDVI → Energy → Fire); right-click anything for the AI helper "Clicky" |

**Fallback:** a demo-replay mode (space bar) replays steps 3–6 by emitting the same events, in case LINE fails on stage.

---

## 2. Locked decisions

| Topic | Decision |
|---|---|
| Demo area | **Takhli district, Nakhon Sawan province.** One **10 × 10 km tile** centred about 5 km from the KTIS (Kaset Thai) sugar mill in Nong Pho sub-district. 30–50 plots. |
| Map levels | Thailand (province estimates, labelled SAMPLE) and the Takhli tile (real plot polygons). Nobody sees plots outside the tile. |
| Farmer device | **One phone (Ake's)**, using LINE only. No second farmer phone. |
| Web app | Runs in any browser on any laptop, pointing at the one shared backend. |
| Backend host | Neil's laptop, exposed through an **ngrok free static domain** so the LINE webhook URL never changes. (Optional: deploy to Render for a permanent URL.) |
| Pin handling | **Any location pin Ake sends snaps to plot NS-014** (hard-coded, configurable by env var). |
| Plot NS-014 | 20 rai sugarcane plot about 3–5 km from the KTIS mill, harvest 15 Jan, so the demo matches the worked example. |
| Neighbour plot | NS-021, ~15–25 rai sugarcane within 2 km of NS-014, declared harvest 2027-01-18 (within 7 days), **pre-seeded as listed** with alias "Farmer B", so a group forms when Ake lists. |
| Province data | **SAMPLE values** (no real OAE download). Clearly badged. |
| Prices | Real where sourced (cane leaves 900 ฿/t; rice straw ~1,250 ฿/t); **SAMPLE** prices for maize and cassava residue. |
| AI model | OpenAI **`gpt-6-luna`** via the Responses API (text + image input), server-side only. Fallback model via env var if not enabled. |
| Crop type | Precomputed from Sentinel-2 NDVI time series with simple rules. **No AI on satellite images.** |
| Energy | Never estimated from pixels or photos. Always plot area × residue factor (Section 5). |
| Payments | Out of scope (PromptPay mentioned as roadmap). |

---

## 3. Architecture

```
                ┌──────────── OFFLINE: Neil runs once (Section 8.3) ─────────────┐
                │ backend/scripts/build_tile.py                                  │
                │   Microsoft Planetary Computer: Sentinel-2 L2A, ESA WorldCover │
                │   OpenStreetMap Overpass API: farmland polygons                │
                │   NASA FIRMS API: last dry season's fire hotspots              │
                │   geoBoundaries API: Thailand province boundaries              │
                │   → backend/seed/*.json  (committed to git)                    │
                └────────────────────────────────────────────────────────────────┘
                                         │ loaded into SQLite at startup
                                         ▼
 Ake's phone (LINE) ─► LINE Platform ─► ngrok static domain ─► FastAPI :8000 ◄─► SQLite
                                                                │  /line/webhook
 Any browser (web app :5173) ◄── REST /api/* + SSE /api/events ─┤  /api/*
                                                                ├─► OpenAI Responses API
                                                                │     (photo check, Thai text parsing, Clicky)
                                                                └─► LINE Messaging API
                                                                      (reply, push, loading animation, image download)
```

**Principle:** heavy work (satellite processing, past fire data, province estimates) is precomputed into JSON. At runtime the backend reads seed data, runs the estimator and pooling, talks to LINE and OpenAI, and streams events to every open browser.

---

## 4. Repository layout and ownership (no-clash rules)

```
fangfah/
  README.md            # NEIL (written in BE-00), Rio adds nothing here
  AGENTS.md            # NEIL (BE-00) — copy of Section 0 + Section 4 rules
  .gitignore           # NEIL (BE-00) — includes .env, node_modules, __pycache__, *.db
  docs/
    SPEC.md            # NEIL (BE-00) — this document as Markdown, read-only afterwards
    api-contract.md    # NEIL (BE-00) — copy of Section 10, the shared contract
  frontend/            # RIO ONLY
    CODEX.md           # Rio's Codex log
    package.json, vite.config.ts, tailwind.config.ts, .env.example, index.html
    src/ ...           # see Section 9.3
  backend/             # NEIL ONLY
    CODEX.md           # Neil's Codex log
    pyproject.toml or requirements.txt, .env.example
    app/ ...           # see Section 8.1
    scripts/build_tile.py
    seed/*.json        # output of build_tile.py, committed
```

**Rules**
1. **Rio edits only `frontend/`. Neil edits everything else** (`backend/`, root files, `docs/`).
2. Root files (`README.md`, `AGENTS.md`, `.gitignore`, `docs/`) are created **once** by Neil in ticket BE-00. After that, if Rio needs a change there, she asks Neil; no frontend ticket touches them.
3. Each developer keeps their **own** `CODEX.md` (`frontend/CODEX.md`, `backend/CODEX.md`) logging each ticket's prompt, files produced, and what a human fixed. ("Use of Codex" is 20% of the score.)
4. Branches: `fe/<ticket-id>-<slug>` for Rio, `be/<ticket-id>-<slug>` for Neil. One ticket per branch, one PR into `main`. Because paths never overlap, merges never conflict.
5. The contract in `docs/api-contract.md` changes only through a ticket tagged **CONTRACT**, owned by Neil, which updates the doc and the backend; Rio then gets a separate FE ticket to update `frontend/src/api/types.ts` and fixtures.
6. Rio never imports backend code; Neil never imports frontend code. The only link is HTTP.
7. No API keys anywhere in `frontend/` or in git. Keys live in `backend/.env` (git-ignored); `backend/.env.example` lists the names with empty values.

---

## 5. Domain data: formulas, constants, prices, buyers

### 5.1 Estimator (backend only; the frontend never computes numbers)

```
tonnes       = rai × residue_factor × share_collected
energy_GJ    = tonnes × heating_value_MJ_per_kg          # t × MJ/kg = GJ
mwh_heat     = energy_GJ / 3.6
mwh_electric = mwh_heat × 0.25                           # typical biomass plant efficiency
baht         = tonnes × price_baht_per_t
range        = mid × 0.7 … mid × 1.3                     # ±30% on tonnes and baht
```

| Crop residue | residue_factor (t/rai) | share_collected | heating value (MJ/kg) | price (฿/t) | price source |
|---|---|---|---|---|---|
| Sugarcane leaves and tops | 2.4 | 0.5 | 15 | **900** | Mitr Phol cane-leaf buying scheme (2024/25) |
| Rice straw | 0.4 | 0.5 | 14 | **1,250** | Bale market: ~25 ฿ per ~20 kg bale (Thai news reports, 2025–26); indicative |
| Maize stalks, husks, cobs | 1.5 | 0.5 | 16 | **600 — SAMPLE** | No published price found |
| Cassava stalks | 1.0 — SAMPLE | 0.5 | 17 | **500 — SAMPLE** | No published price or factor found |

- Residue factors: Thai open-burning life-cycle study (PMC); sugarcane leaves 15,078 kg/ha ≈ 2.4 t/rai (1 rai = 0.16 ha).
- Heating values: approximate dry-basis values; label "approx." in the knowledge file.
- Any SAMPLE value carries `"source": "SAMPLE"` in API data.

**Worked example (must be a unit test on both sides):** 20 rai sugarcane → tonnes 20 × 2.4 × 0.5 = **24 t** (range 16.8–31.2, shown "≈17–31 t"); energy 24 × 15 = 360 GJ → **100 MWh heat** → **25 MWh electric**; baht 24 × 900 = **21,600 ฿**, range **15,120–28,080**, shown "≈15,100–28,100 ฿". `est.formula` string: `"20 rai × 2.4 t/rai × 50% = 24 t"`.

### 5.2 Pooling rules
- Candidate listings: status `listed` (or already `grouped`).
- Cluster with DBSCAN (scikit-learn), haversine metric, **eps = 5 km**, `min_samples = 2`, on plot centroids.
- Within a spatial cluster, keep only plots whose harvest dates fall within **±7 days** of each other (split if needed). Use `harvest.declared` (the upcoming harvest the farmer states); if missing, use `harvest.satellite` shifted forward one year.
- Same or compatible residue type (same crop for the demo).
- Group name: `"<District> NN"`, e.g. **"Takhli 01"**. Hull = convex hull of member polygons buffered 60 m.
- Group fields: plot_ids, total_tonnes (sum of ranges), harvest_window [min, max], centroid, distance to nearest buyer (straight line, km).

### 5.3 Buyers (backend seed `buyers.json`)

| id | name | kind | crops | price ฿/t | source |
|---|---|---|---|---|---|
| B-KTIS | KTIS (Kaset Thai) sugar mill, Nong Pho, Takhli | sugar_mill | sugarcane | 900 | Real location (KTIS factory: 888 Moo 1 Nong Pho, Takhli); price is the market reference, not a KTIS quote |
| B-KTBP | Kaset Thai Bio Power (52.5 MW biomass plant) | biomass_plant | sugarcane, rice, maize | 900 / 1,250 / 600 SAMPLE | Real plant (GlobalData); prices per Section 5.1 |
| B-NBC | Nakhon Sawan Biocomplex (85 MW biomass power), Takhli | biomass_plant | sugarcane, rice, maize, cassava | per Section 5.1 | Real complex (Bangkok Post); burns bagasse and agricultural waste |
| B-DEMO | Demo Mill (labelled SAMPLE) | sugar_mill | all | per Section 5.1 | SAMPLE persona used for "View as: Buyer" |

Neil confirms coordinates by geocoding the names in OpenStreetMap / Google Maps; if not found, place them at the Takhli town centre and mark `"location_source": "approx"`.

### 5.4 Province layer (SAMPLE)
- 77 province polygons from geoBoundaries (ADM1, real geometry).
- `est_tonnes`, `est_mwh`, `by_crop`, `hotspots_last_season`: **SAMPLE** values, generated deterministically (seeded random within plausible bounds, higher for known cane/rice provinces such as Nakhon Sawan, Kamphaeng Phet, Suphan Buri, Kanchanaburi, Udon Thani, Khon Kaen). `source: "SAMPLE"`.
- Nakhon Sawan has `detailed: true`.

---

## 6. External integrations (complete list)

| # | Service | Used for | Method | Key / auth | Where to get it | Owner | When |
|---|---|---|---|---|---|---|---|
| 1 | **LINE Messaging API** | Farmer bot: receive messages, reply, push, loading dots, download photos | Webhook (inbound HTTPS POST) + REST API (outbound) | **Channel secret** + **Channel access token** | Create a LINE Official Account at manager.line.biz → Settings → enable Messaging API. Then developers.line.biz → your channel: *Basic settings* tab = Channel secret and **"Your user ID"**; *Messaging API* tab = issue Channel access token, set Webhook URL, enable "Use webhook", QR code to add the bot | Neil | Live |
| 2 | **OpenAI Responses API** (`gpt-6-luna`) | Photo check, Thai text → fields, Clicky helper | REST API (official `openai` Python SDK) | `OPENAI_API_KEY` | platform.openai.com → API keys (hackathon credits) | Neil | Live |
| 3 | **ngrok** | Public HTTPS URL for the laptop so LINE can reach the webhook | CLI tunnel | `NGROK_AUTHTOKEN` + free **static domain** | dashboard.ngrok.com → Your Authtoken; Domains → claim free static domain | Neil | Live |
| 4 | **Microsoft Planetary Computer** | Sentinel-2 L2A imagery (NDVI, true-colour PNG), ESA WorldCover cropland mask | STAC API (`pystac-client`), signed with `planetary-computer` | **None** for reading | planetarycomputer.microsoft.com | Neil | Offline (build_tile.py) |
| 5 | **OpenStreetMap Overpass API** | Farmland polygons (`landuse=farmland`) in the tile | REST API | None | overpass-api.de (fallback: draw plots in geojson.io and save the file) | Neil | Offline |
| 6 | **NASA FIRMS** | VIIRS fire hotspots for last dry season; plot fire checks | REST API (area CSV endpoint, ≤10 days per call → loop) | `FIRMS_MAP_KEY` (free, emailed) | firms.modaps.eosdis.nasa.gov/api/map_key | Neil | Offline (optional live) |
| 7 | **geoBoundaries** | Thailand ADM1 province polygons | REST API → GeoJSON download | None | geoboundaries.org API `gbOpen/THA/ADM1` | Neil | Offline |
| 8 | **Basemap tiles** (Esri World Imagery, OpenFreeMap / CARTO Positron, AWS Terrarium DEM) | Map backgrounds and terrain | Tile URLs in the browser | None | Public tile URLs (attribution required) | Rio | Live, frontend only |
| 9 | **OSRM** (optional) | Road distance to nearest buyer | REST API | None | router.project-osrm.org | Neil | Optional |

**Not used today:** payments, LINE LIFF login, Mapbox (needs a token), Google APIs.

**`backend/.env`** (git-ignored; `backend/.env.example` committed with empty values):
```
LINE_CHANNEL_SECRET=
LINE_CHANNEL_ACCESS_TOKEN=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6-luna
OPENAI_FALLBACK_MODEL=
FIRMS_MAP_KEY=
NGROK_AUTHTOKEN=
PUBLIC_BASE_URL=https://<your-static-domain>.ngrok-free.app
DEMO_SNAP_PLOT_ID=NS-014
WEB_APP_URL=http://localhost:5173
```

**`frontend/.env.example`:**
```
VITE_USE_MOCKS=1
VITE_API_BASE=          # empty = same origin via Vite proxy; or the ngrok/Render URL when the backend runs elsewhere
```

---

## 7. LINE: what is possible, and the exact flow

**Possible:** a person who has **added the bot as a friend** can message it; the bot receives every message via webhook and can reply or push to them by their LINE `userId`.
**Not possible:** messaging anyone who has not added the bot. There is no cold outreach.
**Quota:** the free Thai LINE OA plan has ~300 push messages/month. **Replies are free.** So reply wherever possible; push only for buyer requests, group formed and plan confirmed.

**LINE Official Account settings (manual, Neil, ticket BE-02):** turn **off** Auto-reply and Greeting messages; turn **on** "Use webhook"; Webhook URL = `${PUBLIC_BASE_URL}/line/webhook`; click Verify. Ake scans the QR code to add the bot.

**Conversation flow (Ake's phone):**

| # | Ake sends | Backend does | Bot replies (reply token, free) |
|---|---|---|---|
| 1 | Adds the bot | `follow` event → store `users(line_user_id, alias="Farmer A", persona="farmer_a")` | Welcome text in Thai + English with quick replies: "Free estimate", "How it works" |
| 2 | Text, e.g. "อ้อย 20 ไร่ ตัดสด 15 ม.ค." | Start loading animation; OpenAI structured output → `{crop, rai, harvest_date, method}`; save to a per-user draft | "Got it: sugarcane, 20 rai, cut fresh, 15 Jan. Send your location pin and a photo." |
| 3 | Location message (any coordinates) | **Snap to `DEMO_SNAP_PLOT_ID` (NS-014)**; attach to draft | "Matched to plot NS-014 (20 rai, sugarcane)." |
| 4 | Image | Loading animation; download image from `https://api-data.line.me/v2/bot/message/{messageId}/content`; OpenAI vision → `{crop_guess, residue_present, looks_burned, bale_count, confidence}` (10 s timeout; on failure continue with `photo_check: "pending"`); run estimator | **Flex Message estimate card**: plot ID, crop, ≈24 t (17–31 t), ≈25 MWh, ≈15,100–28,100 ฿, photo check line, buttons **"List it"** (postback `action=list&plot=NS-014`) and "Not now" |
| 5 | Taps "List it" | Same function as `POST /api/listings`: plot → `listed`, emit `plot.listed`; run pooling → if a group forms, emit `group.formed` and create a thread | "Listed. 1 neighbour is harvesting the same week; you're in pickup group Takhli 01." + link to `${WEB_APP_URL}` |
| 6 | (Buyer requests on the web) | `POST /api/requests` → **push** to every member farmer with a Flex card: buyer, price ฿/t, group, buttons **Accept** / **Decline** (postback `action=answer&request=R-1&answer=yes`) | — |
| 7 | Taps "Accept" | Same function as `POST /api/requests/{id}/answer`; emit `request.answered`; when all members (Ake + seeded NS-021 auto-accepts after 2 s for the demo) have accepted → group `accepted`, emit `group.updated` | "Accepted. The buyer will confirm the pickup date." |

- Always verify the `X-Line-Signature` header with the Channel secret (line-bot-sdk does this).
- Reply tokens expire about a minute after the event; vision is ~2–6 s, well within that.
- Free-text that doesn't parse → reply with quick-reply buttons for crop and a prompt for rai and date.
- Thai and English both accepted; reply in the language the farmer used.
- Never show the farmer's LINE name, ID or phone anywhere on the web; aliases only ("Farmer A").

---

## 8. Backend specification (Neil)

### 8.1 Stack and layout
- Python 3.11, **FastAPI** + Uvicorn, **SQLite** (via SQLModel or sqlite3), `line-bot-sdk` (v3), `openai`, `scikit-learn`, `shapely`, `pyproj`, `httpx`, `python-dotenv`, `sse-starlette` (or a plain StreamingResponse).
- Offline-only extras: `pystac-client`, `planetary-computer`, `stackstac` or `rasterio`/`odc-stac`, `numpy`, `pillow`, `geopandas` (optional).
- Runs on `:8000`. CORS allows `http://localhost:5173` and the ngrok domain.

```
backend/
  CODEX.md
  requirements.txt  .env.example
  app/
    main.py            # FastAPI app, routers, startup (load seed → SQLite)
    config.py          # env vars
    db.py              # schema + helpers
    models.py          # Pydantic models = Section 10 types
    estimator.py       # Section 5.1 (+ tests)
    pooling.py         # Section 5.2 (+ tests)
    events.py          # in-process event bus + SSE endpoint
    api/
      national.py  tile.py  plots.py  groups.py  buyers.py  search.py
      requests.py  threads.py  hotspots.py  state.py  listings.py  demo.py
    line/
      webhook.py       # /line/webhook: follow, message (text/location/image), postback
      messages.py      # Flex Message builders (estimate card, request card)
      client.py        # reply, push, loading animation, get content
    ai/
      client.py        # OpenAI Responses API wrapper, timeouts, fallback model
      parse_text.py    # Thai/English farmer text → fields (structured output)
      vision.py        # photo check
      assistant.py     # Clicky: /api/assistant
      knowledge.md     # Clicky's knowledge file (Section 8.8)
  scripts/
    build_tile.py      # Section 8.3
    make_national.py   # geoBoundaries + SAMPLE province values
  seed/                # committed outputs
    tile.json  plots.geojson  buyers.json  national.geojson  hotspots.json  tile_s2.png
  tests/
    test_estimator.py  test_pooling.py  test_contract.py
```

### 8.2 Database (SQLite, `backend/fangfah.db`, git-ignored, rebuilt from seed on startup with `--reset`)

| Table | Key fields |
|---|---|
| users | id, line_user_id, alias, persona, created_at |
| plots | id, geometry (GeoJSON), centroid_lng, centroid_lat, area_rai, crop, crop_confidence, harvest_declared, harvest_satellite, ndvi_series (JSON), fire_check (JSON), status, group_id, owner_alias, listed_at, source |
| drafts | line_user_id, crop, rai, harvest_date, method, plot_id, photo_check (JSON), updated_at |
| groups | id, name, plot_ids (JSON), hull (GeoJSON), centroid, harvest_window (JSON), status, plan (JSON) |
| buyers | id, name, kind, lng, lat, crops (JSON), prices (JSON), source, location_source |
| requests | id, buyer_id, group_id, price_baht_per_t, status, created_at, answers (JSON: plot_id → yes/no/waiting) |
| threads | id, kind (group/requests/activity), ref_id, title |
| messages | id, thread_id, author, kind (text/system/request/plan), text, ref (JSON), created_at |
| events | id, name, data (JSON), created_at (for `/api/state` and replay) |
| assistant_log | id, question, target, latency_ms, created_at |

### 8.3 The satellite script — `backend/scripts/build_tile.py` (FIRST backend ticket)

**Run command (put this verbatim in ticket BE-01):**
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-offline.txt
python scripts/build_tile.py \
  --center-lat <LAT> --center-lon <LON> \
  --size-km 10 \
  --start 2025-10-01 --end 2026-10-31 \
  --max-cloud 20 \
  --out seed/
python scripts/make_national.py --out seed/national.geojson
```
`<LAT>/<LON>`: a point about 5 km from the KTIS mill in Nong Pho, Takhli, chosen so the tile is mostly farmland. Neil geocodes the mill first (OpenStreetMap search "Kaset Thai sugar Nong Pho Takhli"); use the mill's coordinates offset ~5 km toward open fields.

**Steps the script performs:**
1. **Tile bounds:** square of `size-km` around the centre (UTM 47N, EPSG:32647, then back to WGS84). Write `seed/tile.json` `{bounds, district: "Takhli", province: "Nakhon Sawan", imagery_date, png_url}`.
2. **Plot polygons:** Overpass query for `way["landuse"="farmland"]` and `relation["landuse"="farmland"]` in the bbox. Do not split large polygons; instead **select 30–50 polygons between 5 and 60 rai** (1 rai = 1,600 m²). If Overpass returns fewer than 30 usable polygons, generate the remainder as rectangular plots (60–250 m sides) on WorldCover cropland pixels and mark `source: "SAMPLE"` for those geometries. Assign IDs `NS-001…NS-050` in a stable order (west→east, north→south).
3. **Guarantee demo plots:** ensure **NS-014** is a ~20 rai polygon 3–5 km from the KTIS mill and **NS-021** is a 15–25 rai polygon within 2 km of NS-014 (pick the best-fitting existing polygons and reassign IDs; if none fit, create rectangles and mark SAMPLE).
4. **Sentinel-2 NDVI:** search Planetary Computer `sentinel-2-l2a` in the bbox and date range with `eo:cloud_cover < max-cloud`; load bands B04, B08 and SCL at 10 m (stackstac/odc-stac, bbox-clipped); mask clouds with SCL (keep classes 4, 5); NDVI = (B08 − B04)/(B08 + B04); per plot, monthly median → 12 values `ndvi_series: [{month: "2025-11", ndvi: 0.42}, …]`. Cap at ~40 scenes for speed.
5. **Crop classification (rules):** from each plot's 12-month NDVI curve:
   - green (NDVI > 0.5) for ≥ 8 months, sharp drop Dec–Apr → **sugarcane**
   - two peaks within the year, each ≤ 4 months → **rice**
   - one 3–4 month peak in the rainy season (May–Oct) → **maize**
   - one long soft curve 8–12 months, peak NDVI < 0.7 → **cassava**
   - otherwise → **unknown**
   `crop_confidence` = how well the curve fits the rule (0–1). **Force NS-014 and NS-021 to sugarcane** (they are the demo plots; mark `crop_override: true`).
6. **Satellite harvest date:** first month after the peak where NDVI drops by > 0.25 → `harvest.satellite` (ISO date, 15th of that month; this is last season's harvest). Seed NS-021 with `harvest.declared = 2027-01-18`; NS-014's declared date (2027-01-15) arrives from Ake's LINE message.
7. **True-colour PNG:** best low-cloud scene, bands B04/B03/B02, stretched, saved as `seed/tile_s2.png` with its date and bounds in `tile.json`.
8. **WorldCover:** load `esa-worldcover` for the bbox; used only to place fallback plots on cropland.
9. **Fire hotspots:** NASA FIRMS area API, VIIRS_SNPP_NRT/VIIRS_NOAA20_NRT (or SP archive), bbox = tile buffered 20 km, loop 10-day windows from 2025-12-01 to 2026-04-30 → `seed/hotspots.json`. Per plot `fire_check = {checked_at, hotspots_500m, nearest_m}`. If no `FIRMS_MAP_KEY`, write an empty list and `fire_check: null`.
10. **Estimates:** run `estimator.py` on every plot → `est` field.
11. **Buyers:** write `seed/buyers.json` from Section 5.3.
12. Print a summary (plots, crops found, scenes used, time taken).

**Time budget:** must finish by ~13:45. If Sentinel-2 loading is slow, reduce to monthly mosaics of ≤ 2 scenes each or shrink to 6 km for NDVI while keeping the 10 km tile. **If it fails entirely**, generate `ndvi_series` from crop templates, mark `source: "SAMPLE"`, and continue — the demo must not wait.

`make_national.py`: download geoBoundaries THA ADM1 GeoJSON, simplify to < 2 MB (shapely `simplify`), add SAMPLE estimates (Section 5.4), write `seed/national.geojson`.

### 8.4 Startup
`python -m app.main --reset` (or `uvicorn app.main:app --reload --port 8000` with `RESET_DB=1`): create tables, load `seed/*`, set NS-021 to `listed` with `owner_alias: "Farmer B"`, all other plots `estimated`, create the Activity thread.

### 8.5 Endpoints (implement exactly Section 10)
- `GET /api/national`, `/api/tile`, `/api/plots?bbox=`, `/api/groups`, `/api/buyers`, `/api/hotspots?bbox=&since=`
- `GET /api/search?lng=&lat=&radius_km=50&crop=` → groups and single listings within radius, with `distance_km` (haversine), sorted by total tonnes desc.
- `POST /api/listings {plot_id, alias, harvest_declared?, crop?, rai?}` → plot `listed`, emit `plot.listed`, run pooling (emit `group.formed`/`group.updated`), add system messages. **Used by the LINE webhook internally (same function call) and available over HTTP for demo/testing.**
- `POST /api/requests {buyer_id, group_id, price_baht_per_t}` → create request, push LINE card to member farmers with a LINE user, add request message to the group thread, emit `request.created`.
- `POST /api/requests/{id}/answer {plot_id, answer: "yes"|"no"}` → record, emit `request.answered`; when all yes → group `accepted`, emit `group.updated`. Plots without a LINE user (NS-021) auto-answer "yes" 2 s after the request (demo behaviour, flag `DEMO_AUTO_ACCEPT=1`).
- `GET /api/threads?persona=`, `GET /api/threads/{id}/messages`, `POST /api/threads/{id}/messages {author, text}` → emit `message.created`. Web messages are **not** pushed to LINE.
- `PUT /api/groups/{id}/plan {date, point, baler}` → emit `group.updated`.
- `GET /api/events` (SSE) and `GET /api/state` (polling fallback: plot statuses, groups, latest message id).
- `POST /api/assistant` (Section 8.8).
- `POST /api/demo/step {n}` → replays demo step n (3–6) by calling the same functions with scripted inputs. `POST /api/demo/reset` → reload seed.
- `GET /healthz`.

### 8.6 Events (SSE)
Format: `event: <name>\ndata: <json>\n\n`. Keep-alive comment every 15 s. Names and payloads in Section 10.3. Every event is also stored in `events` for `/api/state` and debugging.

### 8.7 OpenAI usage (`app/ai/`)
- One client wrapper: Responses API, `model = OPENAI_MODEL`, fall back to `OPENAI_FALLBACK_MODEL` on model-not-found; timeout 10 s; low reasoning effort; `max_output_tokens` ~600 for Clicky, ~200 for parsing.
- **parse_text:** structured output JSON schema `{crop: enum[sugarcane,rice,maize,cassava,unknown], rai: number|null, harvest_date: string|null (ISO), method: enum[fresh,burnt,combine,hand,unknown]}`. Thai month abbreviations (ม.ค. = Jan …) and Buddhist-era years handled by the prompt; a date without a year means its next occurrence ("15 ม.ค." → 2027-01-15).
- **vision:** image as `input_image` (base64 data URL); returns `{crop_guess, residue_present: bool, looks_burned: bool, bale_count: int|null, confidence: 0–1, note}`. Prompt forbids estimating weight or moisture.
- **Smoke test first (BE-03):** one text call and one image call; if `gpt-6-luna` is not enabled on the key, set the fallback and tell the team.

### 8.8 Clicky helper — `POST /api/assistant`
- Request/response shapes in Section 10.2. Instructions = short system prompt + `app/ai/knowledge.md` + the request's context JSON (+ image for box mode).
- `knowledge.md` contains: what FangFah is; pooling rules; the estimator and factor table with sources and SAMPLE flags; crops and seasons and how NDVI shows them; buyers and the ~50 km delivery limit; policy context (burnt-cane penalties, burn-free maize imports, Clean Air Bill, MOAC relief withdrawal for burning); data caveats (what is satellite-derived, precomputed, SAMPLE, not measured).
- Rules: answer in the question's language, a few sentences; quote numbers only from context JSON or the knowledge file; say "I don't know" otherwise; no personal data. Rate limit 20 req/min per session; question ≤ 500 chars; context ≤ 8 kB; log question, target, latency.

### 8.9 Running for the demo
```bash
# terminal 1
cd backend && source .venv/bin/activate && uvicorn app.main:app --port 8000
# terminal 2
ngrok http --url=<your-static-domain>.ngrok-free.app 8000
```
Set the LINE webhook to `https://<your-static-domain>.ngrok-free.app/line/webhook` once. Any laptop can open the web app with `VITE_API_BASE` pointing at the ngrok domain (CORS must allow it).

### 8.10 Backend tests
- `test_estimator.py`: the worked example; ranges; SAMPLE flags.
- `test_pooling.py`: NS-014 + NS-021 form one group; plots > 5 km or > 7 days apart do not.
- `test_contract.py`: every endpoint's JSON validates against the Pydantic models (Section 10).

---

## 9. Frontend specification (Rio)

### 9.1 Stack
Vite + React 18 + TypeScript (strict) + Tailwind; `maplibre-gl` v4 (basemap, terrain); `@deck.gl/core`, `/layers`, `/geo-layers`, `/aggregation-layers`, `/mapbox` (`MapboxOverlay`, `interleaved: true`); `zustand` for state; `@turf/turf` for hulls, circles, centroids, bbox; hand-written SVG sparklines; `html-to-image` for Clicky box capture; `vitest` + Playwright screenshots. Fonts from `@fontsource/*` (no Google Fonts call during the demo). Runs on `:5173`, proxying `/api` to `:8000` (or `VITE_API_BASE`).

### 9.2 Mocks first
`VITE_USE_MOCKS=1` makes `src/api/client.ts` serve `src/api/fixtures/*.json` and a fake event stream that plays demo steps 3–6 on the space bar. Fixtures follow Section 10 exactly, carry `"source": "SAMPLE"`, and use placeholder geometry inside the Takhli area. Switching to the real API is a one-line env change (`VITE_USE_MOCKS=0`).

### 9.3 Layout of `frontend/src/`
```
main.tsx  App.tsx                       # shell: header + panels + map
theme/tokens.css  theme.ts              # the only place colours live
state/store.ts                          # zustand: selection, view, level, panels, persona, live events
api/types.ts  client.ts  sse.ts  fixtures/*.json
map/MapView.tsx  camera.ts  basemaps.ts  views.ts  Legend.tsx  Toasts.tsx
map/layers/national.ts  plots.ts  groups.ts  buyers.ts  hotspots.ts  heat.ts
farm3d/FarmView.tsx  modes.ts  Timeline.tsx
panels/left/Community.tsx  ThreadList.tsx  Thread.tsx  PickupPlan.tsx  Composer.tsx
panels/right/Details.tsx  NationalCard.tsx  ProvinceCard.tsx  PlotCard.tsx  GroupCard.tsx  BuyerSearch.tsx  EstimateBlock.tsx  Sparkline.tsx
assistant/Clicky.tsx  AskBar.tsx  select.ts  capture.ts  context.ts
demo/DemoMode.tsx  script.json
lib/format.ts  (+ format.test.ts)
```

### 9.4 Screen layout (desktop, demoed at 1440 × 900)

| Region | Size | Contents |
|---|---|---|
| Header | 40 px | Logo "FangFah ฟางฟ้า"; view switcher (Satellite · Map · 3D energy · Heat · Fire); breadcrumb Thailand ▸ Nakhon Sawan ▸ Takhli tile; "View as" persona switcher (Buyer · Demo Mill / Farmer A / Farmer B / Province officer); demo-mode badge; sample-data badge when any SAMPLE data is shown |
| Left panel "Community" | 320 px, collapsible (`[`) | Thread list (pickup groups, buyer requests, activity), open thread, pickup-plan card, composer |
| Map | rest | MapLibre + deck.gl; legend bottom-left; zoom/compass bottom-right; Clicky ask bar bottom-centre; farm-view inset bottom-left |
| Right panel "Details" | 360 px, collapsible (`]`) | National summary / province / plot / group / buyer search |

Panels are docked; the camera always pads by open panel widths. Below 1100 px the left panel starts collapsed.

### 9.5 Theme (tokens.css)

| Token | Value | Use |
|---|---|---|
| --forest | #1F2A24 | header, panels, text on cream |
| --forest-2 | #2A3830 | thread rows, inputs |
| --forest-3 | #3A4A40 | dividers on dark |
| --gold | #D9A845 | listed plots, active tab, primary buttons |
| --gold-deep | #9C7A2C | labels on cream, plot outlines |
| --cream | #F4F0E6 | text on dark, unlisted outline |
| --paper | #FBF9F3 | cards, popovers, estimate block |
| --ink / --muted | #1E2620 / #5F665E | body / secondary text on cream |
| --leaf | #6E8B4E | accepted status, NDVI high |
| --fire | #C8553D | fire hotspots and warnings only |

Type: Space Grotesk (headings, big numbers), IBM Plex Sans + IBM Plex Sans Thai (body), IBM Plex Mono (table figures). Radius 10 px cards, pills 999 px. Status change = 600 ms gold pulse ring; camera `flyTo` 1.2–3 s; respect `prefers-reduced-motion`.

**Map colour rules:** estimated plot = cream outline 60%, fill 15%, no owner; listed = gold fill 90%, gold-deep outline; grouped = listed + dashed cream hull + forest pill label "Takhli 01 · ≈48 t"; requested = grouped + slow gold pulse on hull; accepted/collected = leaf fill + check. Crop colours (Map view): sugarcane #8FA45A, rice #C9D49A, maize #D9B45A, cassava #A8865C.

### 9.6 Map levels, camera, basemaps

| Level | Zoom | Shown |
|---|---|---|
| Thailand | < 7.5 | Province polygons shaded (or extruded in 3D energy) by `est_mwh`; hotspot heat; Nakhon Sawan outlined gold with "Detailed mapping (pilot)" pill |
| Nakhon Sawan | 7.5–11 | Province outline, tile outline, buyers, hotspots; plots fade in from 10.5 |
| Tile / plots | ≥ 11 | All plots, groups, buyer ring, labels |

Camera presets (keys 1–3): Thailand `fitBounds([[97.3,5.6],[105.7,20.5]])`; Nakhon Sawan; tile (pitch 55, bearing −15). Intro: hold Thailand 1.5 s then 3 s fly to tile (key `I` replays).
Basemaps: Satellite = Esri World Imagery tiles (attribution "Esri"), plus the backend's `tile_s2.png` as a MapLibre image source at zoom ≥ 10 labelled "Sentinel-2 · <date>"; Map = OpenFreeMap positron-style or CARTO Positron; Terrain = AWS Terrarium DEM, exaggeration 1.2, satellite view only, **off whenever extrusions are visible**.

### 9.7 Views (header; `V` cycles)

| View | Behaviour | Priority |
|---|---|---|
| Satellite | Satellite + terrain, plots flat, status colours | P0 |
| Map | Light basemap, plots coloured by crop, status as outline + icon | P0 |
| 3D energy | Plots extruded, height ∝ `est.mwh_electric` (largest ≈ 600 m at z13); provinces as columns nationally | P0 |
| Heat | deck HeatmapLayer weighted by est. tonnes | P1 |
| Fire | FIRMS hotspots + each plot's fire check (tick or red mark) | P1 |

### 9.8 Layers

| Layer | Type | Data |
|---|---|---|
| provinces | GeoJsonLayer (extruded in 3D) | `/api/national` |
| hotspots | HeatmapLayer (national) / ScatterplotLayer (local) | `/api/hotspots` |
| tile | MapLibre line | `/api/tile` |
| plots | GeoJsonLayer (+ extruded) — pickable, autoHighlight, `updateTriggers` on status | `/api/plots` |
| groups | PolygonLayer + TextLayer (hull = turf convex, buffered 60 m) | `/api/groups` |
| buyers | IconLayer | `/api/buyers` |
| buyerRing | MapLibre line (turf circle 50 km) | computed |
| pulse | ScatterplotLayer, animated radius 1.2 s | live events |

Interactions: hover tooltip (plot ID, crop, status, tonnes range); click selects → right panel; empty click clears; double-click plot → farm view; right-click → Clicky; map rotate = Shift + right-drag.

### 9.9 Farm 3D view (Nakhon Sawan plots only)
Separate small `maplibre-gl` instance, inset ~420 × 300 px bottom-left, expandable to modal (`F`). `fitBounds` plot + 150 m, pitch 60, slow orbit until interaction. Modes: Satellite (P0), NDVI heat for the month on the timeline (P0), Energy extrusion with "≈25 MWh" label (P0), Residue heat (P1), Crop + confidence chip (P1), Fire check with 500 m ring (P1). Timeline strip: 12 monthly ticks + NDVI sparkline, draggable month handle, harvest marker (satellite) and dashed declared marker, one-line explanation of the curve. Pitch line: "the farm's digital twin: boundary, a year of satellite greenness, harvest date, fire checks and energy potential" — never claim a scanned 3D model or energy measured from pixels.

### 9.10 Right panel "Details"

| Selection | Card |
|---|---|
| Nothing | National summary (estimated residue and energy range, hotspots last season, top 5 provinces, "Province crop area × residue factors; SAMPLE"), button "Go to Nakhon Sawan pilot" |
| Province | Name TH/EN, residue by crop bars, MWh range, hotspots; Nakhon Sawan adds tile stats and "Open demo tile"; others say "Plot-level mapping not available yet" |
| Plot | ID, crop + confidence, area (rai), status; **Estimate block**: tonnes range (big), MWh, baht range, formula line from `est.formula`; harvest declared vs satellite; NDVI sparkline; fire check; listed time; owner alias if listed; buttons Open farm view / Show pickup group / Ask Clicky |
| Group | Name, member plots (alias, crop, tonnes), total tonnes range, harvest window, distance to nearest buyer, status timeline Forming → Requested → Accepted → Collected; buyer persona sees "Request to buy", farmer persona sees "Open group thread" |
| Buyer search | Crop filter, radius slider (default 50, 10–100 km), harvest month; results inside the ring sorted by tonnes with distance and window; "Request to buy" → `POST /api/requests`; button becomes "Requested · waiting for farmers" and updates live |

Footer on every card: data source line, e.g. "Estimate from plot area × Thai residue factors · ±30%".

**Formatting (`lib/format.ts`, unit-tested):** ranges rounded to 3 significant figures: `fmtRange(15120, 28080, "฿")` → "≈15,100–28,100 ฿"; tonnes "≈17–31 t"; MWh one rounded figure "≈25 MWh"; areas in rai with hectares in tooltip; dates "15 Jan"; relative "2 min ago". Test must include the worked example.

### 9.11 Left panel "Community"
Threads: pickup group (created by backend when a group forms), buyer requests, activity feed (always present; click a line to fly to it). Pickup-plan card (P1) pinned on group threads: date (within harvest window), meeting point (click "Set on map"), baler and truck needed/booked, each member's answer. Composer: text, Enter to send, Shift+Enter newline, Thai IME safe; optimistic send. Messages and system lines arrive via SSE `message.created`, so two browser windows stay in sync. Never show phone numbers or LINE IDs. "View as" persona switcher decides which buttons appear and whose name goes on messages (no sign-in today).

### 9.12 Clicky (right-click AI helper)
Right-click anything (plot, group, province, card, message, farm view) → popover with a chip naming the target, an automatic first answer to "What is this and what does it mean for me?", a follow-up box and two suggestion chips (P0). Ask bar `/` (P0). Right-hold 400 ms on text and right-drag box with image capture (P1). Map actions in answers (`fly_to`, `select`, `highlight`, `set_view`) shown as a "Show me" button (P2). The frontend only calls `POST /api/assistant`; it never calls OpenAI. Map capture needs `preserveDrawingBuffer: true` only while the box tool is active.

### 9.13 Demo mode, keys, recording
`?demo=1` or `D`: hides dev chrome, step counter, space bar = next step (`POST /api/demo/step` or mock stream), Shift+Space back. Keys: 1/2/3 camera, V views, [ ] panels, F farm view, / Clicky, I intro, D demo, Esc close, ? key overlay. Playwright `npm run shots` saves 1440 × 900 screenshots of each step to `frontend/docs-shots/` (inside `frontend/`, so it never clashes with Neil's `docs/`).

### 9.14 Frontend rules
No hex codes outside `tokens.css`; no figures typed into JSX (all numbers come from the API and go through `format.ts`); no keys in the bundle; fixtures labelled SAMPLE; aliases only; `npm run build`, `npm run lint`, `npm test` pass before each PR with a 1440 × 900 screenshot attached.

---

## 10. API contract (the only coupling between Rio and Neil)

### 10.1 Types (TypeScript; Neil mirrors them as Pydantic models)
```ts
type Crop = "sugarcane" | "rice" | "maize" | "cassava" | "unknown";
type PlotStatus = "estimated" | "listed" | "grouped" | "requested" | "accepted" | "collected";
type Source = "SATELLITE" | "SAMPLE" | string;
interface Range { low: number; mid: number; high: number }          // backend applies ±30%

interface Estimate {
  tonnes: Range; mwh_electric: number; mwh_heat: number; baht: Range;
  formula: string;                         // "20 rai × 2.4 t/rai × 50% = 24 t"
  price_baht_per_t: number | null; price_source: string; source: Source;
}

interface PlotProps {                      // GeoJSON Feature<Polygon> properties
  id: string; crop: Crop; crop_confidence: number; area_rai: number;
  status: PlotStatus; group_id: string | null;
  harvest: { declared: string | null; satellite: string | null };   // ISO dates
  ndvi_series: { month: string; ndvi: number }[];                    // 12 values, "2025-11"
  fire_check: { checked_at: string; hotspots_500m: number; nearest_m: number | null } | null;
  photo_check: { residue_present: boolean; looks_burned: boolean; bale_count: number | null; confidence: number } | null;
  owner_alias: string | null;              // "Farmer A"; null unless listed
  listed_at: string | null; est: Estimate; source: Source;
}

interface Group {
  id: string; name: string; plot_ids: string[]; total_tonnes: Range;
  harvest_window: [string, string]; hull: GeoJSON.Polygon; centroid: [number, number];
  nearest_buyer_km: number | null;
  status: "forming" | "requested" | "accepted" | "collected";
  plan: { date: string | null; point: [number, number] | null; baler: "needed" | "booked";
          answers: Record<string, "yes" | "no" | "waiting"> } | null;
  requests: BuyerRequest[];
}

interface Buyer {
  id: string; name: string; kind: "sugar_mill" | "cement_kiln" | "biomass_plant" | "livestock";
  lnglat: [number, number]; crops: Crop[]; price_baht_per_t: Partial<Record<Crop, number | null>>;
  source: string; location_source: "geocoded" | "approx";
}

interface BuyerRequest {
  id: string; buyer_id: string; group_id: string; price_baht_per_t: number;
  status: "sent" | "accepted" | "declined"; answers: Record<string, "yes" | "no" | "waiting">;
  created_at: string;
}

interface ProvinceProps {                  // GeoJSON Feature<MultiPolygon> properties
  code: string; name_th: string; name_en: string; est_tonnes: Range; est_mwh: Range;
  by_crop: Partial<Record<Crop, number>>; hotspots_last_season: number; detailed: boolean; source: Source;
}

interface Tile { bounds: [number, number, number, number]; district: string; province: string;
  imagery_date: string | null; png_url: string | null; source: Source }

interface Thread { id: string; kind: "group" | "requests" | "activity"; ref_id: string | null;
  title: string; unread: number; last_message_at: string | null }

interface Message { id: string; thread_id: string; author: string;   // alias or "system"
  kind: "text" | "system" | "request" | "plan"; text: string; created_at: string;
  ref?: { kind: "plot" | "group" | "request"; id: string } }

interface Hotspot { lng: number; lat: number; date: string; frp: number | null }
```

### 10.2 Endpoints

| Method & path | Body / query | Returns | Pri |
|---|---|---|---|
| GET /api/national | — | FeatureCollection<ProvinceProps> (< 2 MB) | P0 |
| GET /api/tile | — | Tile | P0 |
| GET /api/plots | `bbox=w,s,e,n` (optional) | FeatureCollection<PlotProps> | P0 |
| GET /api/groups | — | Group[] | P0 |
| GET /api/buyers | — | Buyer[] | P0 |
| GET /api/search | `lng, lat, radius_km=50, crop?` | `{groups: (Group & {distance_km})[], listings: (PlotProps & {distance_km})[]}` | P0 |
| POST /api/listings | `{plot_id, alias, harvest_declared?, crop?, rai?}` | PlotProps | P0 |
| POST /api/requests | `{buyer_id, group_id, price_baht_per_t}` | BuyerRequest | P0 |
| POST /api/requests/{id}/answer | `{plot_id, answer: "yes"\|"no"}` | BuyerRequest | P0 |
| GET /api/threads | `persona` | Thread[] | P0 |
| GET /api/threads/{id}/messages | — | Message[] | P0 |
| POST /api/threads/{id}/messages | `{author, text}` | Message | P0 |
| PUT /api/groups/{id}/plan | `{date?, point?, baler?, answers?}` | Group | P1 |
| GET /api/hotspots | `bbox, since` | Hotspot[] | P1 |
| GET /api/events | — | SSE stream (10.3) | P0 |
| GET /api/state | — | `{plots: {id, status}[], groups: Group[], last_message_id: string \| null}` | P0 |
| POST /api/assistant | see below | `{answer, actions, model}` | P0 |
| POST /api/demo/step | `{n}` | `{ok, step}` | P1 |
| POST /api/demo/reset | — | `{ok}` | P1 |
| GET /seed/tile_s2.png | — | image (static) | P1 |

**`POST /api/assistant` request:**
```json
{ "question": "Why is this plot worth more than its neighbour?",
  "mode": "click" | "hold" | "box" | "ask",
  "target": { "kind": "plot", "id": "NS-014", "label": "Plot NS-014 · sugarcane · listed" },
  "context": { "level": "tile", "view": "3d_energy", "persona": "buyer",
               "selection": { }, "farm_view": { "mode": "ndvi", "month": "2026-01" } | null,
               "visible_text": "max 2,000 chars" },
  "image": "data:image/jpeg;base64,..." | null,
  "history": [ { "role": "user", "text": "..." }, { "role": "assistant", "text": "..." } ] }
```
→ `200 { "answer": "...", "actions": [ { "type": "fly_to", "id": "G-01" } ], "model": "gpt-6-luna" }`

### 10.3 Live events (SSE: `event:` name + JSON `data:`)

| Event | Payload | Frontend reaction |
|---|---|---|
| plot.listed | `{plot}` (full Feature) | Replace plot, gold pulse, toast "New listing · sugarcane · ≈17–31 t", activity line |
| group.formed | `{group}` | Draw hull, open group card if nothing selected, new thread |
| group.updated | `{group}` | Update hull, card, plan card, status colours |
| request.created | `{request, group_id}` | Hull pulse, request card in thread, toast for farmer personas |
| request.answered | `{request, plot_id, answer}` | System line "Farmer A accepted"; all yes → group accepted (leaf) |
| message.created | `{message}` | Append to thread; unread dot elsewhere |

---

## 11. Seed and fixture data the demo relies on
- Plots NS-001…NS-0xx in the Takhli tile; **NS-014** (20 rai sugarcane, status `estimated` at start) and **NS-021** (sugarcane, `listed`, alias "Farmer B") as Section 2.
- Buyers per Section 5.3; the buyer persona "Demo Mill" is B-DEMO located inside or near the tile.
- Activity thread exists at start; group thread is created when Takhli 01 forms.
- Rio's fixtures copy these IDs and shapes (with SAMPLE geometry until Neil's seed is committed; then Rio may copy `backend/seed/plots.geojson` into `frontend/src/api/fixtures/` in a frontend ticket — copying, not editing Neil's file).

---

## 12. Ticket generation instructions for Codex

### 12.1 Format (one per ticket)
```
ID: BE-xx | FE-xx          Owner: Neil | Rio          Priority: P0 | P1 | P2
Wave: 0–3                  Depends on: [IDs]          Tag: CONTRACT (only if the contract changes)
Title:
Paths touched: (must be inside the owner's area, Section 4)
Spec sections: (paste the relevant sections of this document into the ticket)
Steps:
Done when: (testable acceptance criteria)
Codex log: add an entry to <owner>/CODEX.md
```

### 12.2 Hard rules
1. **Ownership:** BE tickets touch only `backend/`, root files and `docs/`; FE tickets touch only `frontend/`. Validate this for every ticket; if a ticket would cross, split it.
2. **No shared files** except read-only `docs/` (written once in BE-00).
3. **Contract-first:** FE tickets depend only on fixtures until FE-70 (switch to real API). BE tickets validate against Section 10 with `test_contract.py`.
4. **Parallel waves:** within a wave, Rio's and Neil's tickets run at the same time with no dependency between them, except the explicit integration tickets in Wave 3.
5. **BE-01 starts the satellite script with the exact command in Section 8.3**, in Wave 0, and is never blocked by anything except BE-00.
6. **Cut order if late** (drop from the end first): FE TH/EN toggle → Clicky map actions → Fire view → Heat view → farm-view P1 modes → pickup-plan card → Clicky hold/box. **Never cut:** the live gold plot, the group hull, buyer search + request, the plot estimate block, the LINE listing and accept flow, Clicky right-click.

### 12.3 Proposed ticket list (refine, don't widen)

**Wave 0 · 13:15–13:45 · Foundations**

| ID | Owner | Title | Done when |
|---|---|---|---|
| BE-00 | Neil | Repo scaffold: root README, AGENTS.md (Sections 0 + 4), .gitignore, docs/SPEC.md, docs/api-contract.md, backend skeleton, `.env.example`, requirements, empty `backend/CODEX.md` | `uvicorn app.main:app` serves `/healthz`; repo pushed |
| BE-01 | Neil | **Run `build_tile.py`** (write it, then run the Section 8.3 command); `make_national.py` | `seed/` has tile.json, plots.geojson (30–50 plots incl. NS-014, NS-021), buyers.json, national.geojson, hotspots.json, tile_s2.png; committed |
| BE-02 | Neil | LINE setup (manual): OA + Messaging API, keys in `.env`, auto-reply off, ngrok static domain, webhook set and verified, Ake adds bot | Webhook "Verify" succeeds; Ake's `follow` event logged |
| BE-03 | Neil | OpenAI smoke test (text + image) with `gpt-6-luna`; fallback model if needed | Both calls succeed; model noted in CODEX.md |
| FE-00 | Rio | Frontend scaffold in `frontend/`: Vite/React/TS/Tailwind, theme tokens, fonts, shell (header + docked panels + empty map), `frontend/CODEX.md` | App runs at 1440 × 900 with the theme; `[` `]` work |
| FE-01 | Rio | `api/types.ts` (Section 10.1), `client.ts` with mock switch, fixtures for every endpoint, mock SSE playing steps 3–6 on space | All endpoints answered from fixtures; sample badge shows |

**Wave 1 · 13:45–15:00 · Core (parallel)**

| ID | Owner | Title | Done when |
|---|---|---|---|
| BE-10 | Neil | DB schema + seed loader + `--reset`; read endpoints (national, tile, plots, groups, buyers, hotspots, state) | `test_contract.py` passes for these |
| BE-11 | Neil | `estimator.py` + tests | Worked example passes |
| BE-12 | Neil | `pooling.py` + tests; `POST /api/listings`; events bus + `GET /api/events` | Listing NS-014 emits `plot.listed` and `group.formed` (curl + SSE) |
| BE-13 | Neil | Search, requests, answers, threads/messages endpoints with events; `DEMO_AUTO_ACCEPT` | Request → answer flow works by curl; events emitted |
| FE-10 | Rio | Map core: MapLibre + deck overlay, basemaps, terrain rule, camera presets, intro fly-in, panel padding | Intro flies Thailand → tile; presets 1–3 |
| FE-11 | Rio | National layer + legend + province click | Provinces shaded by est_mwh; Nakhon Sawan pill; province card opens |
| FE-12 | Rio | Plot, group, buyer layers; hover/click; status colours; live recolour + pulse | `plot.listed` (mock) recolours without reload |
| FE-13 | Rio | View switcher: Satellite, Map, 3D energy | `V` cycles; extrusions; legend changes |
| FE-20 | Rio | Right panel: national, province, plot, group cards + `format.ts` with tests | Worked example formats correctly; estimate block shows formula |
| FE-21 | Rio | Buyer search: ring, filters, results, Request to buy | Request posts (mock) and UI updates from event |

**Wave 2 · 15:00–16:15 · LINE, AI, panels (parallel)**

| ID | Owner | Title | Done when |
|---|---|---|---|
| BE-20 | Neil | LINE webhook: follow, text (parse_text), location (snap to NS-014), image (download + vision), loading animation, estimate Flex card, "List it" postback → listings | Ake's phone gets the estimate card; tapping List it turns NS-014 `listed` and emits events |
| BE-21 | Neil | Buyer request push (Flex card with Accept/Decline) + answer postback | Request on web → Ake's phone gets card → Accept → `request.answered`, group accepted |
| BE-22 | Neil | `/api/assistant` + `knowledge.md` | Answers < ~3 s, in question language, never invents numbers, accepts an image |
| FE-30 | Rio | Community panel: threads, messages, composer, activity, View-as switcher | Two windows with different personas stay in sync (mock) |
| FE-40 | Rio | Farm 3D view: inset + modal, Satellite / NDVI / Energy, timeline | Opens from plot card and double-click; NDVI month changes |
| FE-50 | Rio | Clicky: right-click popover + ask bar | Grounded answer from mock/real `/api/assistant` |
| FE-60 | Rio | Live updates: SSE client, toasts, polling fallback | Killing SSE falls back to polling within 5 s |

**Wave 3 · 15:30–17:15 · Integration and demo**

| ID | Owner | Title | Done when |
|---|---|---|---|
| BE-30 | Neil | Demo replay `/api/demo/step`, `/api/demo/reset`; CORS for ngrok; static `tile_s2.png` | Steps 3–6 replay end to end |
| BE-31 | Neil | Full-loop rehearsal with Ake's phone; README backend section; `backend/CODEX.md` complete | Demo beats 2–6 work live twice in a row |
| FE-70 | Rio | Switch to real API (`VITE_USE_MOCKS=0`, `VITE_API_BASE`); fix shape mismatches (report any contract issue to Neil as a CONTRACT ticket) | Full demo loop runs on the real backend with a real LINE listing |
| FE-80 | Rio | Demo mode + replay keys + key overlay | Space steps through the demo on mocks or real |
| FE-90 | Rio | Polish, Playwright screenshots, `frontend/CODEX.md` complete | Screenshots of every beat saved in `frontend/docs-shots/` |
| FE-41 / FE-51 / FE-31 / FE-14 | Rio | P1 extras in cut order: farm-view P1 modes, Clicky hold/box, pickup-plan card, Heat and Fire views | Only if P0 is done |

---

## 13. Definition of done (17:30)
- The six demo beats (Section 1) run end to end on the real backend with Ake's phone, and on replay if LINE fails.
- Every figure on screen traces to an API field, is shown as a range where it is an estimate, and SAMPLE data is badged.
- No keys in git or the frontend bundle (`grep -r "sk-" frontend/dist` finds nothing); no phone numbers, LINE IDs or real names in the UI.
- `backend/CODEX.md` and `frontend/CODEX.md` list every ticket's prompt and what a human fixed.
- Screenshots of each beat saved for the pitch deck. The deck's title slide says Smart Cities and Global Connectivity.

## 14. Out of scope
Messaging anyone who hasn't added the bot; nationwide plot mapping; training a crop model; estimating tonnage, moisture or energy from photos or pixels; payments, contracts, logistics booking; sign-in (View-as personas instead; LINE LIFF login is roadmap); real OAE province statistics (SAMPLE today); scanned 3D farm models.

## 15. Sources (for the knowledge file and the pitch)
- Khon Kaen farmer survey on residue burning (Provincial Agriculture Office with OAE, LDD, PCD; March 2025, n=542).
- *Sustainable Environment Research* (2025): ~114 Mt residue a year from rice, maize and sugarcane.
- Thai open-burning life-cycle study (PMC): residue factors (sugarcane leaves 15,078 kg/ha).
- Mitr Phol 2024 Materiality report; Sugar Asia: 900 ฿/t for sugarcane leaves.
- Thai news reports 2025–26 (Bangkok Biz News, Naewna): baled rice straw ~25–38 ฿ per bale; baling service ~16 ฿ per bale.
- KTIS (SET/SEC filings, annual report): factory at Nong Pho, Takhli, Nakhon Sawan; 55,000 t cane/day mill; three mills and biomass power plants.
- GlobalData: Kaset Thai Sugar biomass power plant, 52.5 MW, Nakhon Sawan.
- Bangkok Post: Nakhon Sawan Biocomplex, Takhli — 85 MW biomass power plant.
- LINE Developers: Messaging API pricing (push counted, reply free); Thai LINE OA free plan ~300 messages/month.
- Microsoft Planetary Computer (Sentinel-2 L2A, ESA WorldCover); NASA FIRMS; OpenStreetMap; geoBoundaries.
