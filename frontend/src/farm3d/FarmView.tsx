import { useEffect, useMemo, useRef, useState } from "react";
import { bbox, buffer } from "@turf/turf";
import { Map } from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import type { PlotFeature } from "../api/types";
import { apiGet } from "../api/client";
import { styleForBasemap } from "../map/basemaps";

type FarmMode = "satellite" | "ndvi" | "energy";
const MODE_LABELS: Record<FarmMode, string> = { satellite: "Satellite", ndvi: "NDVI", energy: "Energy" };

function cssRgb(token: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const color = getComputedStyle(document.documentElement).getPropertyValue(value.startsWith("var(") ? value.slice(4, -1) : token).trim() || value;
  const match = /^#([\da-f]{6})$/i.exec(color);
  if (!match?.[1]) return "rgb(217 168 69)";
  const hex = match[1];
  const channels = [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  return `rgb(${channels[0]} ${channels[1]} ${channels[2]})`;
}

function timelineIndex(months: PlotFeature["properties"]["ndvi_series"], date: string | null) {
  if (!date || months.length === 0) return -1;
  const exact = months.findIndex(({ month }) => month === date.slice(0, 7));
  if (exact >= 0) return exact;
  return months.findIndex(({ month }) => month.slice(5) === date.slice(5, 7));
}

function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

function energyLabel(value: number) {
  return `≈${new Intl.NumberFormat("en-GB", { maximumSignificantDigits: 3 }).format(value)} MWh`;
}

export function FarmView({ plotId, onClose }: { plotId: string; onClose: () => void }) {
  const mapNode = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const orbitRef = useRef<number | null>(null);
  const [plot, setPlot] = useState<PlotFeature | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<FarmMode>("satellite");
  const [monthIndex, setMonthIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const months = useMemo(() => plot?.properties.ndvi_series ?? [], [plot]);
  const month = months[monthIndex];
  const monthValueRef = useRef(month?.ndvi);
  const linePoints = useMemo(() => {
    if (months.length < 2) return "";
    const values = months.map(({ ndvi }) => ndvi);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return values.map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 26 - ((value - min) / Math.max(0.01, max - min)) * 21;
      return `${x},${y}`;
    }).join(" ");
  }, [months]);

  useEffect(() => {
    let cancelled = false;
    void apiGet<{ features: PlotFeature[] }>("/api/plots")
      .then((response) => {
        if (cancelled) return;
        const selected = response.features.find(({ properties }) => properties.id === plotId) ?? null;
        setPlot(selected);
        setMonthIndex(Math.max(0, (selected?.properties.ndvi_series.length ?? 1) - 1));
        setLoadError(null);
        if (!selected) setLoadError(`Plot ${plotId} is unavailable.`);
      })
      .catch(() => { if (!cancelled) setLoadError("The farm view data could not be loaded."); });
    return () => { cancelled = true; };
  }, [plotId]);

  useEffect(() => {
    const node = mapNode.current;
    if (!node || !plot) return;
    const satellite = mode !== "ndvi";
    const map = new Map({
      container: node,
      style: styleForBasemap(satellite ? "satellite" : "map"),
      center: [100.3, 15.23],
      zoom: 14,
      pitch: mode === "ndvi" ? 0 : 60,
      attributionControl: { compact: true },
      cooperativeGestures: true,
    });
    mapRef.current = map;
    map.once("load", () => {
      const buffered = buffer(plot, 150, { units: "meters" });
      const [west, south, east, north] = bbox(buffered ?? plot);
      map.fitBounds([[west, south], [east, north]], { padding: 42, duration: 0, maxZoom: 17, pitch: mode === "ndvi" ? 0 : 60 });
      map.addSource("farm-plot", {
        type: "geojson",
        data: {
          ...plot,
          properties: {
            ...plot.properties,
            ndvi: monthValueRef.current ?? 0,
            mwh: plot.properties.est?.mwh_electric ?? 0,
          },
        },
      });
      if (mode === "energy") {
        map.addLayer({
          id: "farm-energy",
          type: "fill-extrusion",
          source: "farm-plot",
          paint: {
            "fill-extrusion-color": cssRgb("--gold"),
            "fill-extrusion-height": ["*", ["get", "mwh"], 12],
            "fill-extrusion-base": 0,
            "fill-extrusion-opacity": 0.82,
          },
        });
      } else {
        const gold = cssRgb(mode === "ndvi" ? "--gold-deep" : "--gold");
        const leaf = cssRgb("--leaf");
        map.addLayer({
          id: "farm-plot-fill",
          type: "fill",
          source: "farm-plot",
          paint: {
            "fill-color": mode === "ndvi" ? ["interpolate", ["linear"], ["get", "ndvi"], 0, gold, 0.7, leaf] : cssRgb("--cream"),
            "fill-opacity": mode === "ndvi" ? 0.88 : 0.2,
          },
        });
        map.addLayer({
          id: "farm-plot-outline",
          type: "line",
          source: "farm-plot",
          paint: { "line-color": cssRgb("--gold"), "line-width": 2 },
        });
      }
      if (mode === "satellite" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        let bearing = map.getBearing();
        orbitRef.current = window.setInterval(() => {
          bearing += 0.25;
          map.rotateTo(bearing, { duration: 100 });
        }, 100);
        const stopOrbit = () => {
          if (orbitRef.current !== null) window.clearInterval(orbitRef.current);
          orbitRef.current = null;
          map.off("mousedown", stopOrbit);
          map.off("touchstart", stopOrbit);
          map.off("wheel", stopOrbit);
        };
        map.on("mousedown", stopOrbit);
        map.on("touchstart", stopOrbit);
        map.on("wheel", stopOrbit);
      }
    });
    return () => {
      if (orbitRef.current !== null) window.clearInterval(orbitRef.current);
      orbitRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [mode, plot]);

  useEffect(() => {
    if (!plot || month?.ndvi === undefined) return;
    const source = mapRef.current?.getSource("farm-plot") as GeoJSONSource | undefined;
    source?.setData({
      ...plot,
      properties: { ...plot.properties, ndvi: month.ndvi, mwh: plot.properties.est?.mwh_electric ?? 0 },
    });
  }, [month?.ndvi, plot]);

  useEffect(() => {
    const resize = window.setTimeout(() => mapRef.current?.resize(), 80);
    return () => window.clearTimeout(resize);
  }, [expanded]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key.toLowerCase() === "f" && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        setExpanded((value) => !value);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const satelliteIndex = plot ? timelineIndex(months, plot.properties.harvest.satellite) : -1;
  const declaredIndex = plot ? timelineIndex(months, plot.properties.harvest.declared) : -1;
  const markerLeft = (index: number) => `${(Math.max(0, index) / Math.max(1, months.length - 1)) * 100}%`;

  return (
    <section className={`farm-view${expanded ? " is-expanded" : ""}`} role={expanded ? "dialog" : undefined} aria-modal={expanded || undefined} aria-label={`Farm view for ${plotId}`}>
      <header className="farm-view-header">
        <div><span className="eyebrow">Farm digital twin</span><strong>{plotId}</strong></div>
        <div className="farm-view-actions">
          <button type="button" className="farm-icon-button" aria-label={expanded ? "Restore farm inset" : "Expand farm view"} title="Expand / restore (F)" onClick={() => setExpanded(!expanded)}>{expanded ? "↙" : "↗"}</button>
          <button type="button" className="farm-icon-button" aria-label="Close farm view" title="Close (Esc)" onClick={onClose}>×</button>
        </div>
      </header>
      <nav className="farm-modes" aria-label="Farm view mode">
        {(Object.keys(MODE_LABELS) as FarmMode[]).map((option) => (
          <button key={option} type="button" aria-pressed={mode === option} onClick={() => setMode(option)}>{MODE_LABELS[option]}</button>
        ))}
        {mode === "energy" && plot && <span className="farm-energy-value">{plot.properties.est ? energyLabel(plot.properties.est.mwh_electric) : "Energy estimate unavailable"}</span>}
      </nav>
      <div className="farm-map" ref={mapNode} aria-label={`${MODE_LABELS[mode]} plot view`}>
        {!plot && <span className="farm-loading" role={loadError ? "alert" : "status"}>{loadError ?? "Loading plot sample…"}</span>}
      </div>
      <div className="farm-timeline">
        <div className="farm-timeline-heading"><span className="eyebrow">Satellite greenness · NDVI</span><strong>{month?.month ?? "—"} · {month?.ndvi.toFixed(2) ?? "—"}</strong></div>
        <svg className="farm-sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Monthly NDVI trend">
          <polyline points={linePoints} fill="none" stroke="var(--leaf)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {month && <line x1={markerLeft(monthIndex)} x2={markerLeft(monthIndex)} y1="0" y2="30" stroke="var(--gold-deep)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
          {satelliteIndex >= 0 && <line x1={markerLeft(satelliteIndex)} x2={markerLeft(satelliteIndex)} y1="0" y2="30" stroke="var(--leaf)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
          {declaredIndex >= 0 && <line x1={markerLeft(declaredIndex)} x2={markerLeft(declaredIndex)} y1="0" y2="30" stroke="var(--gold-deep)" strokeWidth="1" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />}
        </svg>
        <input
          aria-label="Select satellite month"
          type="range"
          min={0}
          max={Math.max(0, months.length - 1)}
          value={monthIndex}
          onChange={(event) => setMonthIndex(Number(event.target.value))}
          disabled={months.length === 0}
        />
        <div className="farm-month-ticks">{months.map(({ month: monthName }, index) => <button type="button" key={monthName} aria-label={`Show ${monthName}`} aria-current={index === monthIndex ? "date" : undefined} onClick={() => setMonthIndex(index)}>{monthName.slice(5)}</button>)}</div>
        <div className="farm-harvest-labels">
          <span>Satellite harvest: {plot?.properties.harvest.satellite ? shortDate(plot.properties.harvest.satellite) : "—"}</span>
          <span>Declared: {plot?.properties.harvest.declared ? shortDate(plot.properties.harvest.declared) : "—"}</span>
        </div>
        <p>NDVI is a satellite greenness index; it helps indicate crop growth and harvest timing.</p>
      </div>
    </section>
  );
}
