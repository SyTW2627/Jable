import { describe, expect, it } from "vitest";
import { bestWindow, compass, currentHour, hoursOfDay, localTime, nextDays, uvLevel } from "../src/forecast";
import { defaultPreferences } from "../src/recommender";
import type { Beach, Conditions } from "../src/types";

const beach = {
  slug: "playa", name: "Playa", hasLifeguard: true, blueFlag: true, isAccessible: true, calmWater: true,
  surfSpot: false, nudism: false, hasBeachBar: true, surface: "SAND",
} as Beach;

function hour(iso: string, values: Partial<Conditions> = {}): Conditions {
  return {
    time: iso, fetchedAt: iso, waveHeight: 0.4, wavePeriod: 8, waveDirection: 315, windSpeed: 8, windGusts: 12,
    windDirection: 45, waterTemperature: 22, airTemperature: 24, uvIndex: 5, cloudCover: 20, ...values,
  };
}

// Un día entero (UTC = hora de Canarias en invierno) con el oleaje que se indique por hora
function day(date: string, waveAt: (h: number) => number) {
  return Array.from({ length: 24 }, (_, h) =>
    hour(`${date}T${String(h).padStart(2, "0")}:00:00.000Z`, { waveHeight: waveAt(h) }));
}

describe("localTime", () => {
  it("uses Canary time: UTC+0 in winter", () => {
    expect(localTime("2026-11-21T13:00:00.000Z")).toEqual({ day: "2026-11-21", hour: 13 });
  });

  it("uses Canary time: UTC+1 in summer", () => {
    expect(localTime("2026-07-15T23:00:00.000Z")).toEqual({ day: "2026-07-16", hour: 0 });
  });
});

describe("compass and uvLevel", () => {
  it("turns degrees into a compass point", () => {
    expect(compass(0)).toBe("N");
    expect(compass(44)).toBe("NE");
    expect(compass(315)).toBe("NO");
    expect(compass(359)).toBe("N");
    expect(compass(-90)).toBe("O");
  });

  it("names the UV level", () => {
    expect(uvLevel(2)).toBe("Bajo");
    expect(uvLevel(5)).toBe("Moderado");
    expect(uvLevel(6)).toBe("Alto");
    expect(uvLevel(9)).toBe("Muy alto");
    expect(uvLevel(11)).toBe("Extremo");
  });
});

describe("hours of a day", () => {
  const hours = [...day("2026-11-21", () => 0.4), ...day("2026-11-22", () => 0.4)];

  it("keeps the hours of one local day within a range", () => {
    const daytime = hoursOfDay(hours, "2026-11-21", 6, 21);
    expect(daytime).toHaveLength(16);
    expect(localTime(daytime[0]!.time).hour).toBe(6);
  });

  it("finds the current hour", () => {
    expect(currentHour(hours, new Date("2026-11-21T13:42:00Z"))?.time).toBe("2026-11-21T13:00:00.000Z");
    expect(currentHour(hours, new Date("2026-12-01T13:00:00Z"))).toBeNull();
  });
});

describe("bestWindow", () => {
  const now = new Date("2026-11-21T09:30:00Z");

  it("finds the calm hours around the best one", () => {
    // Calma de 11 a 14 (0,3 m); el resto del día, 2,5 m (puntúa mucho menos)
    const hours = day("2026-11-21", (h) => (h >= 11 && h <= 14 ? 0.3 : 2.5));
    expect(bestWindow(hours, beach, defaultPreferences, now)).toEqual({ from: 11, to: 15, score: 100 });
  });

  it("only looks between 8 and 20", () => {
    const hours = day("2026-11-21", () => 0.3);
    expect(bestWindow(hours, beach, defaultPreferences, now)).toMatchObject({ from: 8, to: 21 });
  });

  it("returns null when no hour is good enough", () => {
    // 4 m todo el día: el oleaje no suma y el viento y el agua no bastan para llegar a 50 sin características
    const hours = day("2026-11-21", () => 4).map((h) => ({ ...h, windSpeed: 45, waterTemperature: 14 }));
    expect(bestWindow(hours, beach, defaultPreferences, now)).toBeNull();
  });

  it("returns null without data for today", () => {
    expect(bestWindow(day("2026-11-25", () => 0.3), beach, defaultPreferences, now)).toBeNull();
  });
});

describe("nextDays", () => {
  it("sums up the following days between 8 and 20", () => {
    const hours = [
      ...day("2026-11-21", () => 0.3),
      ...day("2026-11-22", (h) => (h < 8 ? 3 : 0.5 + h / 100)), // de madrugada 3 m: no cuenta
    ];

    const [sunday] = nextDays(hours, new Date("2026-11-21T10:00:00Z"));

    expect(nextDays(hours, new Date("2026-11-21T10:00:00Z"))).toHaveLength(1); // hoy no entra
    expect(sunday).toMatchObject({ day: "2026-11-22", label: "domingo 22", waveMin: 0.58, waveMax: 0.7, windMax: 8, water: 22 });
  });

  it("returns at most the requested number of days", () => {
    const hours = ["22", "23", "24", "25", "26"].flatMap((d) => day(`2026-11-${d}`, () => 0.4));
    expect(nextDays(hours, new Date("2026-11-21T10:00:00Z"), 4)).toHaveLength(4);
  });
});
