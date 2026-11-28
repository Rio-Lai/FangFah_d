export type Crop = "sugarcane" | "rice" | "maize" | "cassava" | "unknown";
export type PlotStatus = "estimated" | "listed" | "grouped" | "requested" | "accepted" | "collected";
export type Source = "SATELLITE" | "SAMPLE" | string;
export interface Range { low: number; mid: number; high: number }
export interface Estimate {
  tonnes: Range;
  mwh_electric: number;
  mwh_heat: number;
  baht: Range;
  formula: string;
  price_baht_per_t: number | null;
  price_source: string;
  source: Source;
}
export interface PlotProps {
  id: string;
  crop: Crop;
  crop_confidence: number;
  area_rai: number;
  status: PlotStatus;
  group_id: string | null;
  harvest: { declared: string | null; satellite: string | null };
  ndvi_series: { month: string; ndvi: number }[];
  fire_check: { checked_at: string; hotspots_500m: number; nearest_m: number | null } | null;
  photo_check: { residue_present: boolean; looks_burned: boolean; bale_count: number | null; confidence: number } | null;
  owner_alias: string | null;
  listed_at: string | null;
  est: Estimate | null;
  source: Source;
}
export type PlotFeature = GeoJSON.Feature<GeoJSON.Polygon, PlotProps>;

export interface BuyerRequest {
  id: string;
  buyer_id: string;
  group_id: string;
  price_baht_per_t: number;
  status: "sent" | "accepted" | "declined";
  answers: Record<string, "yes" | "no" | "waiting">;
  created_at: string;
}
export interface Group {
  id: string;
  name: string;
  plot_ids: string[];
  total_tonnes: Range;
  harvest_window: [string, string];
  hull: GeoJSON.Polygon;
  centroid: [number, number];
  nearest_buyer_km: number | null;
  status: "forming" | "requested" | "accepted" | "collected";
  plan: {
    date: string | null;
    point: [number, number] | null;
    baler: "needed" | "booked";
    answers: Record<string, "yes" | "no" | "waiting">;
  } | null;
  requests: BuyerRequest[];
}
export interface Buyer {
  id: string;
  name: string;
  kind: "sugar_mill" | "cement_kiln" | "biomass_plant" | "livestock";
  lnglat: [number, number];
  crops: Crop[];
  price_baht_per_t: Partial<Record<Crop, number | null>>;
  source: string;
  location_source: "geocoded" | "approx";
}
export interface ProvinceProps {
  code: string;
  name_th: string;
  name_en: string;
  est_tonnes: Range;
  est_mwh: Range;
  by_crop: Partial<Record<Crop, number>>;
  hotspots_last_season: number;
  detailed: boolean;
  source: Source;
}
export interface Tile {
  bounds: [number, number, number, number];
  district: string;
  province: string;
  imagery_date: string | null;
  png_url: string | null;
  source: Source;
}
export interface Thread {
  id: string;
  kind: "group" | "requests" | "activity";
  ref_id: string | null;
  title: string;
  unread: number;
  last_message_at: string | null;
}
export interface Message {
  id: string;
  thread_id: string;
  author: string;
  kind: "text" | "system" | "request" | "plan";
  text: string;
  created_at: string;
  ref?: { kind: "plot" | "group" | "request"; id: string };
}
export interface Hotspot { lng: number; lat: number; date: string; frp: number | null }
export type FeatureCollection<T> = GeoJSON.FeatureCollection<GeoJSON.Geometry, T>;
export type NationalResponse = FeatureCollection<ProvinceProps>;
export type PlotsResponse = GeoJSON.FeatureCollection<GeoJSON.Polygon, PlotProps>;
export interface SearchResults {
  groups: (Group & { distance_km: number })[];
  listings: (PlotProps & { distance_km: number })[];
}
export interface AppStateResponse {
  plots: { id: string; status: PlotStatus }[];
  groups: Group[];
  last_message_id: string | null;
}
export interface AssistantRequest {
  question: string;
  mode: "click" | "hold" | "box" | "ask";
  target: { kind: "plot" | "group" | "province" | "card" | "message" | "farm_view"; id: string; label: string };
  context: {
    level: string;
    view: string;
    persona: string;
    selection: Record<string, unknown>;
    farm_view: { mode: string; month: string } | null;
    visible_text: string;
  };
  image: string | null;
  history: { role: "user" | "assistant"; text: string }[];
}
export interface AssistantResponse { answer: string; actions: { type: string; id?: string }[]; model: string }
export type ApiEvent =
  | { type: "plot.listed"; plot: PlotFeature }
  | { type: "group.formed"; group: Group }
  | { type: "group.updated"; group: Group }
  | { type: "request.created"; request: BuyerRequest; group_id: string }
  | { type: "request.answered"; request: BuyerRequest; plot_id: string; answer: "yes" | "no" }
  | { type: "message.created"; message: Message };
