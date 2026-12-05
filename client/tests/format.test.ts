import { describe, expect, it } from "vitest";
import { clockTime, formatValue, timeAgo, timeLeft } from "../src/format";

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

describe("timeAgo and timeLeft", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();

  it("says how long ago something happened", () => {
    expect(timeAgo(at(0), now)).toBe("ahora mismo");
    expect(timeAgo(at(-35), now)).toBe("hace 35 min");
    expect(timeAgo(at(-130), now)).toBe("hace 2 h");
    expect(timeAgo(at(-60 * 26), now)).toBe("hace 1 día");
    expect(timeAgo(at(-60 * 72), now)).toBe("hace 3 días");
  });

  it("says how much time is left", () => {
    expect(timeLeft(at(205), now)).toBe("3 h 25 min");
    expect(timeLeft(at(120), now)).toBe("2 h");
    expect(timeLeft(at(40), now)).toBe("40 min");
    expect(timeLeft(at(-5), now)).toBe("0 min");
  });

  it("shows the time in the Canary Islands", () => {
    expect(clockTime("2026-12-05T15:10:00Z")).toBe("15:10"); // en invierno, UTC+0
    expect(clockTime("2026-07-05T15:10:00Z")).toBe("16:10"); // en verano, UTC+1
  });
});
