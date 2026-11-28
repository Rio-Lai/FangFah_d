const numberFormat = new Intl.NumberFormat("en-GB", {
  maximumSignificantDigits: 3,
});

export function fmtRange(low: number, high: number, unit = ""): string {
  const suffix = unit ? ` ${unit}` : "";
  return `≈${numberFormat.format(low)}–${numberFormat.format(high)}${suffix}`;
}

export function fmtNumber(value: number): string {
  return numberFormat.format(value);
}
