export interface MapHit {
  kind: "plot" | "group" | "buyer";
  id: string;
  label: string;
  x: number;
  y: number;
}

export type HoverHandler = (hit: MapHit | null) => void;
export type SelectHandler = (id: string) => void;
