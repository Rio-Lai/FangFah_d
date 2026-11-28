import { bbox } from "@turf/turf";
import type { Map, PaddingOptions } from "maplibre-gl";
import type { NationalResponse, Tile } from "../api/types";

export type CameraBounds = [[number, number], [number, number]];
export interface CameraPresets {
  thailand: CameraBounds;
  province: CameraBounds;
  tile: CameraBounds;
}

export function cameraPadding(leftCollapsed: boolean, rightCollapsed: boolean): PaddingOptions {
  const tokens = getComputedStyle(document.documentElement);
  const pixels = (name: string) => Number.parseFloat(tokens.getPropertyValue(name)) || 0;
  const inset = pixels("--map-inset");
  const leftWidth = leftCollapsed ? 0 : pixels("--left-panel-width");
  const rightWidth = rightCollapsed ? 0 : pixels("--right-panel-width");
  return {
    top: pixels("--header-height") + inset,
    bottom: inset,
    left: leftWidth + inset,
    right: rightWidth + inset,
  };
}

export function cameraPresets(national: NationalResponse, tile: Tile): CameraPresets {
  const province = national.features.find(({ properties }) => properties.name_en === "Nakhon Sawan");
  if (!province) throw new Error("Nakhon Sawan is missing from the national fixture");
  const [west, south, east, north] = bbox(province);
  return {
    thailand: [[97.3, 5.6], [105.7, 20.5]],
    province: [[west, south], [east, north]],
    tile: [[tile.bounds[0], tile.bounds[1]], [tile.bounds[2], tile.bounds[3]]],
  };
}

export function flyToPreset(
  map: Map,
  preset: keyof CameraPresets,
  presets: CameraPresets,
  padding: PaddingOptions,
) {
  if (preset === "thailand") {
    map.fitBounds(presets.thailand, { duration: 1500, padding, maxZoom: 7.4, pitch: 0, bearing: 0 });
  } else if (preset === "province") {
    map.fitBounds(presets.province, { duration: 1500, padding, maxZoom: 10.5, pitch: 0, bearing: 0 });
  } else {
    map.fitBounds(presets.tile, {
      duration: 2000,
      padding,
      maxZoom: 12,
      pitch: 55,
      bearing: -15,
    });
  }
}

export function playIntro(map: Map, presets: CameraPresets, padding: PaddingOptions): () => void {
  map.fitBounds(presets.thailand, { duration: 0, padding, maxZoom: 7.4, pitch: 0, bearing: 0 });
  const timeout = window.setTimeout(() => {
    map.fitBounds(presets.tile, {
      duration: 3000,
      padding,
      maxZoom: 12,
      pitch: 55,
      bearing: -15,
    });
  }, 1500);
  return () => window.clearTimeout(timeout);
}
