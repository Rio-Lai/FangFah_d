import { describe, expect, it } from "vitest";
import { fmtRange } from "./format";

describe("fmtRange", () => {
  it("formats a range with grouped values and its unit", () => {
    expect(fmtRange(15_120, 28_080, "฿")).toBe("≈15,100–28,100 ฿");
  });
});
