import { describe, expect, it } from "vitest";
import { fmtNumber, fmtRange } from "./format";

describe("fmtRange", () => {
  it("formats a range with grouped values and its unit", () => {
    expect(fmtRange(15_120, 28_080, "฿")).toBe("≈15,100–28,100 ฿");
  });
});

describe("fmtNumber", () => {
  it("uses grouped three-significant-figure values for detail rows", () => {
    expect(fmtNumber(82_000)).toBe("82,000");
  });
});
