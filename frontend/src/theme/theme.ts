export type RgbaColor = [number, number, number, number];

const colorNames = [
  "forest",
  "forest-2",
  "forest-3",
  "gold",
  "gold-deep",
  "cream",
  "paper",
  "ink",
  "muted",
  "leaf",
  "fire",
  "crop-sugarcane",
  "crop-rice",
  "crop-maize",
  "crop-cassava",
  "plot-estimated-outline",
  "plot-estimated-fill",
  "plot-listed-fill",
  "plot-listed-outline",
  "plot-grouped-fill",
  "plot-group-hull",
  "plot-requested-pulse",
  "plot-accepted-fill",
  "plot-collected-fill",
] as const;

export type ThemeColorName = (typeof colorNames)[number];
export type ThemeColors = Record<ThemeColorName, RgbaColor>;

function parseColor(value: string): RgbaColor {
  const normalized = value.trim();
  const hexMatch = /^#([\da-f]{3,8})$/i.exec(normalized);
  if (hexMatch) {
    const hex = hexMatch[1] ?? "";
    const expanded = hex.length <= 4 ? [...hex].map((part) => `${part}${part}`).join("") : hex;
    const channels = expanded.match(/[\da-f]{2}/gi)?.map((part) => Number.parseInt(part, 16)) ?? [];
    return [channels[0] ?? 0, channels[1] ?? 0, channels[2] ?? 0, (channels[3] ?? 255) / 255];
  }

  const channels = normalized.match(/[\d.]+/g)?.map(Number) ?? [];
  if (normalized.startsWith("rgb") && channels.length >= 3) {
    const [red = 0, green = 0, blue = 0, alpha = 1] = channels;
    return [red, green, blue, alpha];
  }
  throw new Error(`Unsupported theme color: ${normalized}`);
}

/** Read CSS custom properties so tokens.css remains the only color source. */
export function getThemeColors(element: HTMLElement = document.documentElement): ThemeColors {
  const styles = getComputedStyle(element);
  const colors = Object.fromEntries(
    colorNames.map((name) => [name, parseColor(styles.getPropertyValue(`--${name}`))]),
  ) as ThemeColors;
  const opacity = (name: string) => Number.parseFloat(styles.getPropertyValue(name));
  colors["plot-estimated-outline"][3] = Math.round(opacity("--plot-estimated-outline-opacity") * 255);
  colors["plot-estimated-fill"][3] = Math.round(opacity("--plot-estimated-fill-opacity") * 255);
  colors["plot-listed-fill"][3] = Math.round(opacity("--plot-listed-fill-opacity") * 255);
  return colors;
}
