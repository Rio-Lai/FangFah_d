import { create } from "zustand";

type Persona = "buyer" | "farmer" | "officer";
type View = "satellite" | "map" | "3d_energy" | "heat" | "fire";
interface AppState {
  persona: Persona;
  view: View;
  selectedId: string | null;
  setPersona: (persona: Persona) => void;
  setView: (view: View) => void;
  select: (id: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  persona: "buyer",
  view: "satellite",
  selectedId: null,
  setPersona: (persona) => set({ persona }),
  setView: (view) => set({ view }),
  select: (selectedId) => set({ selectedId }),
}));
