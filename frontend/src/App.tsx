export function App() {
  return (
    <main className="app-shell">
      <header className="topbar">
        <strong>FangFah <span lang="th">ฟางฟ้า</span></strong>
        <span className="sample-badge">SAMPLE DATA</span>
        <span className="persona">View as: Buyer</span>
      </header>
      <aside className="community panel"><h2>Community</h2><p>Activity and pickup groups</p></aside>
      <section className="map-placeholder" aria-label="Map workspace">
        <div className="map-label">Thailand <span>›</span> Nakhon Sawan <span>›</span> Takhli pilot</div>
        <div className="pilot-tile"><span>TAKHLI PILOT</span><strong>Map layers connect here</strong></div>
      </section>
      <aside className="details panel"><h2>Details</h2><p>Select a plot, group, or province to inspect its estimate.</p></aside>
    </main>
  );
}
