import { useEffect, useState } from "react";
import { advanceMockStep, isMockMode } from "./api/client";

const narrowViewport = () =>
  typeof window !== "undefined" && window.matchMedia("(max-width: 1099px)").matches;

export function App() {
  const [leftCollapsed, setLeftCollapsed] = useState(narrowViewport);
  const [rightCollapsed, setRightCollapsed] = useState(false);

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
        setLeftCollapsed((collapsed) => !collapsed);
      } else if (event.key === "]") {
        event.preventDefault();
        setRightCollapsed((collapsed) => !collapsed);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
          <span>FangFah</span>
          <span lang="th">ฟางฟ้า</span>
        </strong>
        <span className="sample-badge">SAMPLE DATA</span>
        <span className="persona">View as: Buyer</span>
        <nav className="topbar-actions" aria-label="Panel controls">
          <button
            className="panel-toggle"
            type="button"
            aria-label={leftCollapsed ? "Open Community panel" : "Collapse Community panel"}
            aria-expanded={!leftCollapsed}
            title="Toggle Community panel ([)"
            onClick={() => setLeftCollapsed((collapsed) => !collapsed)}
          >
            [
          </button>
          <button
            className="panel-toggle"
            type="button"
            aria-label={rightCollapsed ? "Open Details panel" : "Collapse Details panel"}
            aria-expanded={!rightCollapsed}
            title="Toggle Details panel (])"
            onClick={() => setRightCollapsed((collapsed) => !collapsed)}
          >
            ]
          </button>
        </nav>
      </header>
      <aside className="community panel" aria-label="Community panel">
        <h2>Community</h2>
        <p>Pickup groups, buyer requests, and activity will appear here.</p>
      </aside>
      <section className="map-placeholder" aria-label="Map workspace">
        <div className="map-label">
          Thailand <span>›</span> Nakhon Sawan <span>›</span> Takhli pilot
        </div>
        <div className="pilot-tile">
          <span className="sunset-motif" aria-hidden="true" />
          <span>TAKHLI PILOT</span>
          <strong>Map layers connect here</strong>
        </div>
      </section>
      <aside className="details panel" aria-label="Details panel">
        <h2>Details</h2>
        <p>Select a plot, group, or province to inspect its estimate.</p>
      </aside>
    </main>
  );
}
