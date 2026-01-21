import { describe, expect, it } from "vitest";
import {
  countDigits,
  formatDisplayValue,
  formatFixed,
  roundToPlaces,
} from "../src/utils/format";

describe("format utils", () => {
  it("counts digits only", () => {
    expect(countDigits("12.3-4")).toBe(4);
  });

  it("formats display value", () => {
    expect(formatDisplayValue("   ")).toBe("");
    expect(formatDisplayValue("-")).toBe("-");
    expect(formatDisplayValue(" 12 ")).toBe("12");
  });

  it("rounds fixed decimals", () => {
    expect(formatFixed("1.234", 2)).toBe("1.23");
    expect(formatFixed("1.235", 2)).toBe("1.24");
    expect(formatFixed("9.995", 2)).toBe("10.00");
    expect(formatFixed("-2.5", 0)).toBe("-3");
  });

  it("rounds with carry across integer digits", () => {
    expect(roundToPlaces("99", "999", 2)).toBe("100.00");
  });
});
