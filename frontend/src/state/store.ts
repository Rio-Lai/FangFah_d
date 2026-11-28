import { create } from "zustand";
import type { ProvinceProps } from "../api/types";

export type Persona = "buyer" | "farmer" | "officer";
export type View = "satellite" | "map" | "3d_energy" | "heat" | "fire";
interface AppState {
  persona: Persona;
  view: View;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  selectedId: string | null;
  selectedProvince: ProvinceProps | null;
  farmPlotId: string | null;
  setPersona: (persona: Persona) => void;
  setView: (view: View) => void;
  setLeftCollapsed: (collapsed: boolean) => void;
  setRightCollapsed: (collapsed: boolean) => void;
  select: (id: string | null) => void;
  setSelectedProvince: (province: ProvinceProps | null) => void;
  openFarmView: (plotId: string) => void;
  closeFarmView: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  persona: "buyer",
  view: "satellite",
  leftCollapsed: typeof window !== "undefined" && window.matchMedia("(max-width: 1099px)").matches,
  rightCollapsed: false,
  selectedId: null,
  selectedProvince: null,
  farmPlotId: null,
  setPersona: (persona) => set({ persona }),
  setView: (view) => set({ view }),
  setLeftCollapsed: (leftCollapsed) => set({ leftCollapsed }),
  setRightCollapsed: (rightCollapsed) => set({ rightCollapsed }),
  select: (selectedId) => set({ selectedId }),
  setSelectedProvince: (selectedProvince) => set({ selectedProvince }),
  openFarmView: (farmPlotId) => set({ farmPlotId }),
  closeFarmView: () => set({ farmPlotId: null }),
}));
