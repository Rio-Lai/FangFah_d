import type { View } from "../state/store";

export function basemapForView(view: View): "satellite" | "map" {
  return view === "map" ? "map" : "satellite";
}

export function showsExtrusions(view: View): boolean {
  return view === "3d_energy";
}

export function usesTerrain(view: View): boolean {
  return view === "satellite" && !showsExtrusions(view);
}
