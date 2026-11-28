import { useEffect, useMemo, useRef, useState } from "react";
import { Map, NavigationControl } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import type { NationalResponse, Tile } from "../api/types";
import { apiAsset, apiGet } from "../api/client";
import { useAppStore } from "../state/store";
import { addTerrain, styleForBasemap } from "./basemaps";
import { cameraPadding, cameraPresets, flyToPreset, playIntro } from "./camera";
import { basemapForView, usesTerrain } from "./views";

function updateSentinelLayer(map: Map, tile: Tile, enabled: boolean) {
  const layerId = "fangfah-sentinel-layer";
  const sourceId = "fangfah-sentinel-source";
  if (!enabled) {
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    return;
  }
  if (map.getSource(sourceId)) return;

  const [west, south, east, north] = tile.bounds;
  map.addSource(sourceId, {
    type: "image",
    url: apiAsset("/seed/tile_s2.png"),
    coordinates: [[west, north], [east, north], [east, south], [west, south]],
  });
  map.addLayer({
    id: layerId,
    type: "raster",
    source: sourceId,
    minzoom: 10,
    paint: { "raster-opacity": 0.78 },
  });
}

export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const cancelIntroRef = useRef<(() => void) | null>(null);
  const paddingRef = useRef(cameraPadding(false, false));
  const currentBasemapRef = useRef(basemapForView(useAppStore.getState().view));
  const [isLoaded, setIsLoaded] = useState(false);
  const [isTileZoom, setIsTileZoom] = useState(false);
  const [tile, setTile] = useState<Tile | null>(null);
  const [presets, setPresets] = useState<ReturnType<typeof cameraPresets> | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const view = useAppStore((state) => state.view);
  const leftCollapsed = useAppStore((state) => state.leftCollapsed);
  const rightCollapsed = useAppStore((state) => state.rightCollapsed);
  const basemap = basemapForView(view);
  const padding = useMemo(
    () => cameraPadding(leftCollapsed, rightCollapsed),
    [leftCollapsed, rightCollapsed],
  );

  useEffect(() => {
    paddingRef.current = padding;
  }, [padding]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialView = useAppStore.getState().view;
    const initialBasemap = basemapForView(initialView);
    const map = new Map({
      container,
      style: styleForBasemap(initialBasemap),
      center: [101.5, 13.5],
      zoom: 4.5,
      maxPitch: 60,
      cooperativeGestures: true,
      preserveDrawingBuffer: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    const deckOverlay = new MapboxOverlay({ interleaved: true, layers: [] });
    map.addControl(deckOverlay);
    map.addControl(new NavigationControl({ visualizePitch: true }), "bottom-right");

    const handleLoad = () => {
      addTerrain(map, usesTerrain(initialView));
      setIsLoaded(true);
    };
    map.once("load", handleLoad);

    return () => {
      cancelIntroRef.current?.();
      map.off("load", handleLoad);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    void Promise.all([apiGet<NationalResponse>("/api/national"), apiGet<Tile>("/api/tile")])
      .then(([national, tile]) => {
        if (cancelled) return;
        setTile(tile);
        setPresets(cameraPresets(national, tile));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMapError(error instanceof Error ? error.message : "Map data could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !presets) return;
    cancelIntroRef.current?.();
    cancelIntroRef.current = playIntro(map, presets, paddingRef.current);
    return () => cancelIntroRef.current?.();
  }, [presets]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    const updateTileZoom = () => setIsTileZoom(map.getZoom() >= 10 && view !== "map");
    map.on("zoom", updateTileZoom);
    updateTileZoom();
    return () => {
      map.off("zoom", updateTileZoom);
    };
  }, [isLoaded, view]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (currentBasemapRef.current === basemap) {
      if (isLoaded) {
        addTerrain(map, usesTerrain(view));
        if (tile) updateSentinelLayer(map, tile, view !== "map");
      }
      return;
    }

    currentBasemapRef.current = basemap;
    const handleStyleLoad = () => {
      addTerrain(map, usesTerrain(view));
      if (tile) updateSentinelLayer(map, tile, view !== "map");
    };
    map.once("style.load", handleStyleLoad);
    map.setStyle(styleForBasemap(basemap));
    return () => {
      map.off("style.load", handleStyleLoad);
    };
  }, [basemap, isLoaded, tile, view]);

  useEffect(() => {
    if (!isLoaded || !presets) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isEditing =
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (isEditing || event.altKey || event.ctrlKey || event.metaKey) return;
      const map = mapRef.current;
      if (!map) return;

      if (["1", "2", "3"].includes(event.key)) {
        const preset = event.key === "1" ? "thailand" : event.key === "2" ? "province" : "tile";
        cancelIntroRef.current?.();
        flyToPreset(map, preset, presets, paddingRef.current);
      } else if (event.key.toLowerCase() === "i") {
        cancelIntroRef.current?.();
        cancelIntroRef.current = playIntro(map, presets, paddingRef.current);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLoaded, presets]);

  return (
    <section className="map-view" aria-label="Map workspace">
      <div className="map-label">
        Thailand <span>›</span> Nakhon Sawan <span>›</span> Takhli tile
      </div>
      <div className="map-canvas" ref={containerRef} aria-label="Interactive FangFah map" />
      {tile && isTileZoom && (
        <div className="imagery-badge">Sentinel-2 · {tile.imagery_date ?? "SAMPLE"}</div>
      )}
      {mapError && <div className="map-error card" role="status">Map data unavailable: {mapError}</div>}
    </section>
  );
}
