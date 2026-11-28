import { useEffect } from "react";
import { advanceMockStep, isMockMode } from "./api/client";
import { MapView } from "./map/MapView";
import { useAppStore } from "./state/store";

export function App() {
  const leftCollapsed = useAppStore((state) => state.leftCollapsed);
  const rightCollapsed = useAppStore((state) => state.rightCollapsed);
  const setLeftCollapsed = useAppStore((state) => state.setLeftCollapsed);
  const setRightCollapsed = useAppStore((state) => state.setRightCollapsed);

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
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [leftCollapsed, rightCollapsed, setLeftCollapsed, setRightCollapsed]);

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
        <h2>Details</h2>
        <p>Select a plot, group, or province to inspect its estimate.</p>
      </aside>
    </main>
  );
}
