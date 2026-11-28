import { useEffect, useMemo, useRef, useState } from "react";
import { Map, NavigationControl } from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import type { Buyer, Group, NationalResponse, PlotFeature, PlotsResponse, ProvinceProps, Tile } from "../api/types";
import { apiAsset, apiGet, connectEvents } from "../api/client";
import { useAppStore } from "../state/store";
import { getThemeColors } from "../theme/theme";
import { addTerrain, styleForBasemap } from "./basemaps";
import { cameraPadding, cameraPresets, flyToPreset, playIntro } from "./camera";
import { FarmView } from "../farm3d/FarmView";
import { Legend } from "./Legend";
import { createBuyerLayer } from "./layers/buyers";
import { createGroupLayers } from "./layers/groups";
import { createProvinceLayer } from "./layers/provinces";
import type { MapHit } from "./layers/types";
import { createPlotLayers } from "./layers/plots";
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
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const cancelIntroRef = useRef<(() => void) | null>(null);
  const paddingRef = useRef(cameraPadding(false, false));
  const currentBasemapRef = useRef(basemapForView(useAppStore.getState().view));
  const [isLoaded, setIsLoaded] = useState(false);
  const [isTileZoom, setIsTileZoom] = useState(false);
  const [tile, setTile] = useState<Tile | null>(null);
  const [national, setNational] = useState<NationalResponse | null>(null);
  const [isNationalView, setIsNationalView] = useState(true);
  const [plots, setPlots] = useState<PlotFeature[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [hovered, setHovered] = useState<MapHit | null>(null);
  const [pulsePlotId, setPulsePlotId] = useState<string | null>(null);
  const [presets, setPresets] = useState<ReturnType<typeof cameraPresets> | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const view = useAppStore((state) => state.view);
  const leftCollapsed = useAppStore((state) => state.leftCollapsed);
  const rightCollapsed = useAppStore((state) => state.rightCollapsed);
  const select = useAppStore((state) => state.select);
  const setSelectedProvince = useAppStore((state) => state.setSelectedProvince);
  const farmPlotId = useAppStore((state) => state.farmPlotId);
  const openFarmView = useAppStore((state) => state.openFarmView);
  const closeFarmView = useAppStore((state) => state.closeFarmView);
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
      cooperativeGestures: false,
      preserveDrawingBuffer: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    const deckOverlay = new MapboxOverlay({ interleaved: true, layers: [] });
    overlayRef.current = deckOverlay;
    map.addControl(deckOverlay);
    map.addControl(new NavigationControl({ visualizePitch: true }), "bottom-right");

    const handleLoad = () => {
      addTerrain(map, usesTerrain(initialView));
      setIsNationalView(map.getZoom() < 7.5);
      setIsLoaded(true);
    };
    map.once("load", handleLoad);

    return () => {
      cancelIntroRef.current?.();
      map.off("load", handleLoad);
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handleDemoReset = () => {
      window.setTimeout(() => {
        void Promise.all([apiGet<PlotsResponse>("/api/plots"), apiGet<Group[]>("/api/groups")])
          .then(([plotsResponse, groups]) => {
            setPlots(plotsResponse.features);
            setGroups(groups);
            setPulsePlotId(null);
          });
      }, 0);
    };
    window.addEventListener("fangfah:demo-reset", handleDemoReset);
    return () => window.removeEventListener("fangfah:demo-reset", handleDemoReset);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    void Promise.all([
      apiGet<NationalResponse>("/api/national"),
      apiGet<Tile>("/api/tile"),
      apiGet<PlotsResponse>("/api/plots"),
      apiGet<Group[]>("/api/groups"),
      apiGet<Buyer[]>("/api/buyers"),
    ])
      .then(([national, tile, plotsResponse, groups, buyers]) => {
        if (cancelled) return;
        setNational(national);
        setTile(tile);
        setPlots(plotsResponse.features);
        setGroups(groups);
        setBuyers(buyers);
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
    let pulseTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = connectEvents((event) => {
      if (event.type === "plot.listed") {
        setPlots((current) => current.map((plot) =>
          plot.properties.id === event.plot.properties.id ? event.plot : plot,
        ));
        setPulsePlotId(event.plot.properties.id);
        if (pulseTimer) clearTimeout(pulseTimer);
        pulseTimer = setTimeout(() => setPulsePlotId(null), 650);
      } else if (event.type === "group.formed" || event.type === "group.updated") {
        setGroups((current) => current.some(({ id }) => id === event.group.id)
          ? current.map((group) => group.id === event.group.id ? event.group : group)
          : [...current, event.group],
        );
        if (event.type === "group.formed") {
          setPlots((current) => current.map((plot) => event.group.plot_ids.includes(plot.properties.id)
            ? { ...plot, properties: { ...plot.properties, group_id: event.group.id, status: "grouped" } }
            : plot,
          ));
        } else if (event.group.status === "accepted" || event.group.status === "collected") {
          const status: "accepted" | "collected" = event.group.status === "accepted" ? "accepted" : "collected";
          setPlots((current) => current.map((plot) => event.group.plot_ids.includes(plot.properties.id)
            ? { ...plot, properties: { ...plot.properties, status } }
            : plot,
          ));
        }
      }
    });
    return () => {
      unsubscribe();
      if (pulseTimer) clearTimeout(pulseTimer);
    };
  }, []);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !isLoaded) return;
    const colors = getThemeColors();
    const onSelect = (id: string) => {
      select(id);
      setSelectedProvince(null);
    };
    const onSelectProvince = (province: ProvinceProps) => {
      select(province.code);
      setSelectedProvince(province);
      if (province.name_en === "Nakhon Sawan" && presets && mapRef.current) {
        cancelIntroRef.current?.();
        flyToPreset(mapRef.current, "tile", presets, paddingRef.current);
      }
    };
    overlay.setProps({
      layers: [
        ...(national ? createProvinceLayer(
          national,
          view === "3d_energy" ? "3d_energy" : view === "map" ? "map" : "satellite",
          isNationalView,
          colors,
          setHovered,
          onSelectProvince,
        ) : []),
        ...createPlotLayers(plots, view === "3d_energy" ? "3d_energy" : view === "map" ? "map" : "satellite", colors, pulsePlotId, setHovered, onSelect, openFarmView),
        ...createGroupLayers(groups, colors, setHovered, onSelect),
        createBuyerLayer(buyers, colors, setHovered, onSelect),
      ],
    });
  }, [buyers, groups, isLoaded, isNationalView, national, openFarmView, plots, presets, pulsePlotId, select, setSelectedProvince, view]);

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
    const updateTileZoom = () => {
      setIsNationalView(map.getZoom() < 7.5);
      setIsTileZoom(map.getZoom() >= 10 && view !== "map");
    };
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
      <Legend view={view} national={isNationalView} />
      <div className="map-canvas" ref={containerRef} aria-label="Interactive FangFah map" />
      {tile && isTileZoom && (
        <div className="imagery-badge">Sentinel-2 · {tile.imagery_date ?? "SAMPLE"}</div>
      )}
      {hovered && (
        <div className="map-tooltip" style={{ left: hovered.x + 12, top: hovered.y + 12 }} role="status">
          {hovered.label}
        </div>
      )}
      {mapError && <div className="map-error card" role="status">Map data unavailable: {mapError}</div>}
      {farmPlotId && <FarmView plotId={farmPlotId} onClose={closeFarmView} />}
    </section>
  );
}
