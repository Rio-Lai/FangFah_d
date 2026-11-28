import type { CSSProperties } from "react";
import type { View } from "../state/store";

const STATUS_COLORS = [
  ["Estimated", "var(--cream)"],
  ["Listed", "var(--gold)"],
  ["Grouped / requested", "var(--gold-deep)"],
  ["Accepted / collected", "var(--leaf)"],
] as const;

const CROP_COLORS = [
  ["Sugarcane", "var(--crop-sugarcane)"],
  ["Rice", "var(--crop-rice)"],
  ["Maize", "var(--crop-maize)"],
  ["Cassava", "var(--crop-cassava)"],
] as const;

export function Legend({ view, national = false }: { view: View; national?: boolean }) {
  const showEnergy = national || view === "3d_energy";
  const entries = view === "map" ? CROP_COLORS : STATUS_COLORS;
  return (
    <aside className="map-legend card" aria-label={`${showEnergy ? "Electricity potential" : view === "map" ? "Crop" : "Plot status"} legend`}>
      <span className="eyebrow">{showEnergy ? "Electricity potential" : view === "map" ? "Crop" : "Plot status"}</span>
      {showEnergy ? (
        <>
          <span className="legend-energy-ramp" aria-hidden="true" />
          <span className="legend-range"><span>Lower MWh</span><span>Higher MWh</span></span>
        </>
      ) : (
        <ul>
          {entries.map(([label, color]) => (
            <li key={label}><i style={{ "--legend-color": color } as CSSProperties} />{label}</li>
          ))}
        </ul>
      )}
    </aside>
  );
}
