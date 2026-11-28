import { useEffect } from "react";
import { advanceMockStep, isMockMode } from "./api/client";
import { fmtRange } from "./lib/format";
import { MapView } from "./map/MapView";
import { useAppStore } from "./state/store";

const P0_VIEWS = ["satellite", "map", "3d_energy"] as const;
const VIEW_LABELS = { satellite: "Satellite", map: "Map", "3d_energy": "3D" } as const;

export function App() {
  const leftCollapsed = useAppStore((state) => state.leftCollapsed);
  const rightCollapsed = useAppStore((state) => state.rightCollapsed);
  const setLeftCollapsed = useAppStore((state) => state.setLeftCollapsed);
  const setRightCollapsed = useAppStore((state) => state.setRightCollapsed);
  const view = useAppStore((state) => state.view);
  const setView = useAppStore((state) => state.setView);
  const selectedProvince = useAppStore((state) => state.selectedProvince);
  const selectedId = useAppStore((state) => state.selectedId);
  const farmPlotId = useAppStore((state) => state.farmPlotId);
  const openFarmView = useAppStore((state) => state.openFarmView);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isEditing =
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (isEditing || event.altKey || event.ctrlKey || event.metaKey) return;

      if (event.code === "Space" && isMockMode) {
        event.preventDefault();
        advanceMockStep(event.shiftKey ? -1 : 1);
      } else if (event.key === "[") {
        event.preventDefault();
        setLeftCollapsed(!leftCollapsed);
      } else if (event.key === "]") {
        event.preventDefault();
        setRightCollapsed(!rightCollapsed);
      } else if (event.key.toLowerCase() === "v") {
        const currentIndex = P0_VIEWS.indexOf(view as (typeof P0_VIEWS)[number]);
        setView(P0_VIEWS[(currentIndex + 1) % P0_VIEWS.length] ?? "satellite");
      } else if (event.key.toLowerCase() === "f" && !farmPlotId && selectedId?.startsWith("NS-")) {
        event.preventDefault();
        openFarmView(selectedId);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [farmPlotId, leftCollapsed, openFarmView, rightCollapsed, selectedId, setLeftCollapsed, setRightCollapsed, setView, view]);

  const shellClasses = [
    "app-shell",
    leftCollapsed && "left-collapsed",
    rightCollapsed && "right-collapsed",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main className={shellClasses}>
      <header className="topbar">
        <strong className="brand">
          <span className="sunset-brand-mark" aria-hidden="true" />
          <span>FangFah</span>
          <span lang="th">ฟางฟ้า</span>
        </strong>
        <span className="sample-badge">SAMPLE DATA</span>
        <nav className="view-switcher" aria-label="Map view">
          {P0_VIEWS.map((option) => (
            <button
              key={option}
              className="view-option"
              type="button"
              aria-pressed={view === option}
              title={`${VIEW_LABELS[option]} view`}
              onClick={() => setView(option)}
            >
              {VIEW_LABELS[option]}
            </button>
          ))}
        </nav>
        <span className="persona">View as: Buyer</span>
        <nav className="topbar-actions" aria-label="Panel controls">
          <button
            className="panel-toggle"
            type="button"
            aria-label={leftCollapsed ? "Open Community panel" : "Collapse Community panel"}
            aria-expanded={!leftCollapsed}
            title="Toggle Community panel ([)"
            onClick={() => setLeftCollapsed(!leftCollapsed)}
          >
            [
          </button>
          <button
            className="panel-toggle"
            type="button"
            aria-label={rightCollapsed ? "Open Details panel" : "Collapse Details panel"}
            aria-expanded={!rightCollapsed}
            title="Toggle Details panel (])"
            onClick={() => setRightCollapsed(!rightCollapsed)}
          >
            ]
          </button>
        </nav>
      </header>
      <aside className="community panel" aria-label="Community panel">
        <h2>Community</h2>
        <p>Pickup groups, buyer requests, and activity will appear here.</p>
      </aside>
      <MapView />
      <aside className="details panel" aria-label="Details panel">
        {selectedProvince ? (
          <article className="province-detail card">
            <span className="eyebrow">Province estimate · {selectedProvince.code}</span>
            <h2>{selectedProvince.name_en}</h2>
            <p lang="th">{selectedProvince.name_th}</p>
            {selectedProvince.detailed && <span className="pilot-pill">Detailed mapping (pilot)</span>}
            <div className="province-estimate">
              <span className="eyebrow">Estimated residue</span>
              <strong>{fmtRange(selectedProvince.est_tonnes.low, selectedProvince.est_tonnes.high, "t")}</strong>
            </div>
            <dl>
              <div><dt>Electricity potential</dt><dd>{fmtRange(selectedProvince.est_mwh.low, selectedProvince.est_mwh.high, "MWh")}</dd></div>
              <div><dt>Hotspots last season</dt><dd>{selectedProvince.hotspots_last_season.toLocaleString()}</dd></div>
              <div><dt>Crop mix · sugarcane</dt><dd>{(selectedProvince.by_crop.sugarcane ?? 0).toLocaleString()} t</dd></div>
              <div><dt>Crop mix · rice</dt><dd>{(selectedProvince.by_crop.rice ?? 0).toLocaleString()} t</dd></div>
              <div><dt>Crop mix · maize</dt><dd>{(selectedProvince.by_crop.maize ?? 0).toLocaleString()} t</dd></div>
            </dl>
            <p className="province-source">Indicative estimate · {selectedProvince.source}</p>
          </article>
        ) : (
          <>
            <h2>Details</h2>
            <p>Select a plot, group, or province to inspect its estimate.</p>
          </>
        )}
      </aside>
    </main>
  );
}
