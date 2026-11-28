import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";

export const esriImageryStyle: StyleSpecification = {
  version: 8,
  sources: {
    esriImagery: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      attribution: "Esri",
    },
  },
  layers: [{ id: "esri-imagery", type: "raster", source: "esriImagery" }],
};

export const cartoPositronStyle =
  "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

export function styleForBasemap(basemap: "satellite" | "map"): StyleSpecification | string {
  return basemap === "map" ? cartoPositronStyle : esriImageryStyle;
}

export function addTerrain(map: MapLibreMap, enabled: boolean) {
  if (!enabled) {
    map.setTerrain(null);
    if (map.getSource("fangfah-terrain")) map.removeSource("fangfah-terrain");
    return;
  }

  if (!map.getSource("fangfah-terrain")) {
    map.addSource("fangfah-terrain", {
      type: "raster-dem",
      tiles: ["https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png"],
      tileSize: 256,
      encoding: "terrarium",
      attribution: "Terrain data courtesy of AWS Terrain Tiles",
    });
  }
  map.setTerrain({ source: "fangfah-terrain", exaggeration: 1.2 });
}
