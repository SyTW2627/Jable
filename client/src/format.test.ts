import { describe, expect, it } from "vitest";
import { formatValue } from "./format";

describe("formatValue", () => {
  it("uses a decimal comma and the requested decimals", () => {
    expect(formatValue(0.42, 1)).toBe("0,4");
    expect(formatValue(1, 1)).toBe("1,0");
    expect(formatValue(9.6)).toBe("10");
  });

  it("shows a dash when there is no value", () => {
    expect(formatValue(null)).toBe("–");
    expect(formatValue(undefined, 1)).toBe("–");
  });

  it("keeps zero as a real value", () => {
    expect(formatValue(0, 1)).toBe("0,0");
  });
});
