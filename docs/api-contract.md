# FangFah API contract

This document is the only frontend/backend interface. The source of truth is Section 10 of `docs/SPEC.md`. Changes require an explicit CONTRACT ticket owned by Neil; Rio then updates frontend types and fixtures in a separate ticket.

## Shared types

```ts
type Crop = "sugarcane" | "rice" | "maize" | "cassava" | "unknown";
type PlotStatus = "estimated" | "listed" | "grouped" | "requested" | "accepted" | "collected";
type Source = "SATELLITE" | "SAMPLE" | string;
interface Range { low: number; mid: number; high: number }
interface Estimate {
  tonnes: Range; mwh_electric: number; mwh_heat: number; baht: Range;
  formula: string; price_baht_per_t: number | null; price_source: string; source: Source;
}
interface PlotProps {
  id: string; crop: Crop; crop_confidence: number; area_rai: number;
  status: PlotStatus; group_id: string | null;
  harvest: { declared: string | null; satellite: string | null };
  ndvi_series: { month: string; ndvi: number }[];
  fire_check: { checked_at: string; hotspots_500m: number; nearest_m: number | null } | null;
  photo_check: { residue_present: boolean; looks_burned: boolean; bale_count: number | null; confidence: number } | null;
  owner_alias: string | null; listed_at: string | null; est: Estimate | null; source: Source;
}
interface Group {
  id: string; name: string; plot_ids: string[]; total_tonnes: Range;
  harvest_window: [string, string]; hull: GeoJSON.Polygon; centroid: [number, number];
  nearest_buyer_km: number | null; status: "forming" | "requested" | "accepted" | "collected";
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
interface ProvinceProps {
  code: string; name_th: string; name_en: string; est_tonnes: Range; est_mwh: Range;
  by_crop: Partial<Record<Crop, number>>; hotspots_last_season: number; detailed: boolean; source: Source;
}
interface Tile { bounds: [number, number, number, number]; district: string; province: string;
  imagery_date: string | null; png_url: string | null; source: Source }
interface Thread { id: string; kind: "group" | "requests" | "activity"; ref_id: string | null;
  title: string; unread: number; last_message_at: string | null }
interface Message { id: string; thread_id: string; author: string;
  kind: "text" | "system" | "request" | "plan"; text: string; created_at: string;
  ref?: { kind: "plot" | "group" | "request"; id: string } }
interface Hotspot { lng: number; lat: number; date: string; frp: number | null }
```

## HTTP endpoints

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/healthz` | — | `{ ok: boolean }` |
| GET | `/api/national` | — | GeoJSON FeatureCollection of provinces |
| GET | `/api/tile` | — | `Tile` |
| GET | `/api/plots` | optional `bbox=w,s,e,n` | GeoJSON FeatureCollection of plots |
| GET | `/api/groups` | — | `Group[]` |
| GET | `/api/buyers` | — | `Buyer[]` |
| GET | `/api/search` | `lng,lat,radius_km=50,crop?` | `{ groups, listings }`, with `distance_km` |
| POST | `/api/listings` | `{ plot_id, alias, harvest_declared?, crop?, rai? }` | `PlotProps` |
| POST | `/api/requests` | `{ buyer_id, group_id, price_baht_per_t }` | `BuyerRequest` |
| POST | `/api/requests/{id}/answer` | `{ plot_id, answer: "yes"|"no" }` | `BuyerRequest` |
| GET | `/api/threads` | `persona` | `Thread[]` |
| GET | `/api/threads/{id}/messages` | — | `Message[]` |
| POST | `/api/threads/{id}/messages` | `{ author, text }` | `Message` |
| PUT | `/api/groups/{id}/plan` | `{ date?, point?, baler?, answers? }` | `Group` |
| GET | `/api/hotspots` | `bbox,since` | `Hotspot[]` |
| GET | `/api/events` | — | Server-Sent Events stream |
| GET | `/api/state` | — | `{ plots, groups, last_message_id }` |
| POST | `/api/assistant` | question, mode, target, context, optional image/history | `{ answer, actions, model }` |
| POST | `/api/demo/step` | `{ n }` | `{ ok, step }` |
| POST | `/api/demo/reset` | — | `{ ok }` |

## Contract amendment CT-01 — unknown-crop estimates

For plots whose crop is `unknown`, `est` is `null`. The backend must not invent an estimate or apply another crop's factors. Frontend consumers must show the plot without rendering estimate values when `est` is null. This amendment was explicitly selected by the project owner; Rio's FE-02 ticket updates the TypeScript type and fixtures.

## Server-Sent Events

Each event is `event: <name>` followed by JSON in `data:`. Supported names and payload shapes are defined in Section 10.3 of `docs/SPEC.md`: `plot.listed`, `group.formed`, `group.updated`, `request.created`, `request.answered`, and `message.created`.
