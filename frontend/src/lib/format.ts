const numberFormat = (maximumSignificantDigits: number) =>
  new Intl.NumberFormat("en-GB", {
    maximumSignificantDigits,
    minimumFractionDigits: 0,
  });

/** Format a value without changing its units or calculating domain estimates. */
export function fmtNumber(value: number, significantDigits = 3): string {
  if (!Number.isFinite(value)) return "—";
  return numberFormat(Math.max(1, Math.min(21, significantDigits))).format(value);
}

/** Format an estimated low/high interval with the spec's approximation marker. */
export function fmtRange(low: number, high: number, unit = ""): string {
  if (!Number.isFinite(low) || !Number.isFinite(high)) return "—";
  const suffix = unit ? ` ${unit}` : "";
  return `≈${fmtNumber(low)}–${fmtNumber(high)}${suffix}`;
}

/** Format tonnage ranges as whole tonnes, matching the demo's estimate card. */
export function fmtTonnes(low: number, high: number): string {
  if (!Number.isFinite(low) || !Number.isFinite(high)) return "—";
  const wholeTonnes = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
  return `≈${wholeTonnes.format(low)}–${wholeTonnes.format(high)} t`;
}

/** Display MWh rounded to a whole unit; the API supplies the energy estimate. */
export function fmtMwh(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `≈${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(value)} MWh`;
}

/** Area label plus a hectares tooltip, using 1 rai = 0.16 hectares. */
export function fmtArea(rai: number): { label: string; tooltip: string } {
  if (!Number.isFinite(rai)) return { label: "—", tooltip: "" };
  const raiText = fmtNumber(rai);
  const hectaresText = fmtNumber(rai * 0.16);
  return { label: `${raiText} rai`, tooltip: `${hectaresText} ha` };
}

/** Format an ISO date for compact cards, for example `2027-01-15` → `15 Jan`. */
export function fmtDate(value: string | Date | null | undefined): string {
  if (value == null || value === "") return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

/** Format elapsed time as a short relative label, such as `2 min ago`. */
export function fmtRelativeTime(value: string | Date | null | undefined, now = new Date()): string {
  if (value == null || value === "") return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) return "—";

  const elapsedSeconds = (date.getTime() - now.getTime()) / 1_000;
  const units: [Intl.RelativeTimeFormatUnit, number, string][] = [
    ["year", 31_557_600, "yr"],
    ["month", 2_629_800, "mo"],
    ["week", 604_800, "wk"],
    ["day", 86_400, "day"],
    ["hour", 3_600, "hr"],
    ["minute", 60, "min"],
    ["second", 1, "sec"],
  ];

  const absoluteSeconds = Math.abs(elapsedSeconds);
  const chosen = units.find(([, seconds]) => absoluteSeconds >= seconds);
  if (!chosen) return "just now";
  const [, seconds, label] = chosen;
  const amount = Math.round(absoluteSeconds / seconds);
  const suffix = elapsedSeconds <= 0 ? "ago" : "from now";
  const unit = label === "day" && amount !== 1 ? "days" : label;
  return `${amount} ${unit} ${suffix}`;
}
