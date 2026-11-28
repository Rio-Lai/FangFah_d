import { IconLayer } from "@deck.gl/layers";
import type { Buyer } from "../../api/types";
import type { ThemeColors } from "../../theme/theme";
import type { HoverHandler, SelectHandler } from "./types";

function colorString(color: [number, number, number, number]) {
  return `rgb(${color[0]} ${color[1]} ${color[2]})`;
}

function buyerAtlas(colors: ThemeColors) {
  const gold = colorString(colors.gold);
  const forest = colorString(colors.forest);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="25" fill="${gold}" stroke="${forest}" stroke-width="5"/><path d="M22 24h20v17H22zM19 22h26v4H19z" fill="${forest}"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createBuyerLayer(
  buyers: Buyer[],
  colors: ThemeColors,
  onHover: HoverHandler,
  onSelect: SelectHandler,
) {
  return new IconLayer<Buyer>({
    id: "buyers",
    data: buyers,
    pickable: true,
    iconAtlas: buyerAtlas(colors),
    iconMapping: {
      buyer: { x: 0, y: 0, width: 64, height: 64, anchorY: 32, mask: false },
    },
    getIcon: () => "buyer",
    getPosition: (buyer) => buyer.lnglat,
    getSize: 28,
    sizeUnits: "pixels",
    onHover: (info) => {
      const buyer = info.object as Buyer | undefined;
      onHover(buyer ? {
        kind: "buyer",
        id: buyer.id,
        x: info.x,
        y: info.y,
        label: buyer.name,
      } : null);
    },
    onClick: (info) => {
      const buyer = info.object as Buyer | undefined;
      if (buyer) onSelect(buyer.id);
    },
  });
}
