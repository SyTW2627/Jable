import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchMarine,
  fetchWeather,
  toConditionRows,
  type BeachLocation,
  type MarineResponse,
  type WeatherResponse,
} from "../src/conditions/openMeteo.js";

const beaches: BeachLocation[] = [
  { id: 1, latitude: 28.09, longitude: -16.74, marineLatitude: null, marineLongitude: null },
  { id: 2, latitude: 28.5, longitude: -16.18, marineLatitude: 28.52, marineLongitude: -16.16 },
];

function marine(waveHeight: number | null, times = ["2026-11-21T12:00", "2026-11-21T13:00"]): MarineResponse {
  return {
    hourly: {
      time: times,
      wave_height: times.map(() => waveHeight),
      wave_period: times.map(() => 9),
      wave_direction: times.map(() => 312.6),
      sea_surface_temperature: times.map(() => 22.4),
    },
  };
}

function weather(windSpeed: number, times = ["2026-11-21T12:00", "2026-11-21T13:00"]): WeatherResponse {
  return {
    hourly: {
      time: times,
      wind_speed_10m: times.map(() => windSpeed),
      wind_gusts_10m: times.map(() => 15),
      wind_direction_10m: times.map(() => 44.5),
      temperature_2m: times.map(() => 24),
      uv_index: times.map(() => 5.5),
      cloud_cover: times.map(() => 37.6),
    },
  };
}

describe("toConditionRows", () => {
  it("joins marine and weather data into one row per beach and hour", () => {
    const rows = toConditionRows(beaches, [marine(0.4), marine(1.2)], [weather(9), weather(18)]);

    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual({
      beachId: 1,
      time: new Date("2026-11-21T12:00:00Z"),
      waveHeight: 0.4,
      wavePeriod: 9,
      waveDirection: 313, // grados redondeados (Int en la BD)
      waterTemperature: 22.4,
      windSpeed: 9,
      windGusts: 15,
      windDirection: 45,
      airTemperature: 24,
      uvIndex: 5.5,
      cloudCover: 38,
    });
    expect(rows[2]).toMatchObject({ beachId: 2, waveHeight: 1.2, windSpeed: 18 });
  });

  it("reads hours as UTC", () => {
    const [row] = toConditionRows([beaches[0]!], [marine(0.4, ["2026-11-21T00:00"])], null);
    expect(row?.time.toISOString()).toBe("2026-11-21T00:00:00.000Z");
  });

  it("keeps null when a value is missing", () => {
    const [row] = toConditionRows([beaches[0]!], [marine(null)], [weather(9)]);
    expect(row?.waveHeight).toBeNull();
    expect(row?.windSpeed).toBe(9);
  });

  it("leaves out the fields of a source that failed, so old data is not overwritten", () => {
    const [row] = toConditionRows([beaches[0]!], null, [weather(9)]);
    expect(row).not.toHaveProperty("waveHeight");
    expect(row).not.toHaveProperty("waterTemperature");
    expect(row).toMatchObject({ windSpeed: 9, cloudCover: 38 });
  });

  it("still creates rows for hours that only one source has", () => {
    const rows = toConditionRows([beaches[0]!], [marine(0.4, ["2026-11-21T12:00"])], [weather(9, ["2026-11-21T13:00"])]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).not.toHaveProperty("windSpeed");
    expect(rows[1]).not.toHaveProperty("waveHeight");
  });
});

describe("Open-Meteo requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubFetch(body: unknown, ok = true) {
    const fetchMock = vi.fn().mockResolvedValue({ ok, status: ok ? 200 : 503, json: async () => body });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function requestedUrl(fetchMock: ReturnType<typeof vi.fn>) {
    return new URL(fetchMock.mock.calls[0]![0] as string);
  }

  it("asks for all beaches in one request, using the offshore point when there is one", async () => {
    const fetchMock = stubFetch([marine(0.4), marine(1.2)]);

    const result = await fetchMarine(beaches);

    const url = requestedUrl(fetchMock);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(url.searchParams.get("latitude")).toBe("28.09,28.52");
    expect(url.searchParams.get("longitude")).toBe("-16.74,-16.16");
    expect(url.searchParams.get("timezone")).toBe("GMT");
    expect(result).toHaveLength(2);
  });

  it("asks for wind in km/h at the beach itself", async () => {
    const fetchMock = stubFetch([weather(9), weather(18)]);

    await fetchWeather(beaches);

    const url = requestedUrl(fetchMock);
    expect(url.searchParams.get("latitude")).toBe("28.09,28.5");
    expect(url.searchParams.get("wind_speed_unit")).toBe("kmh");
  });

  it("wraps a single-location response in a list", async () => {
    stubFetch(marine(0.4));
    await expect(fetchMarine([beaches[0]!])).resolves.toHaveLength(1);
  });

  it("throws when Open-Meteo answers with an error", async () => {
    stubFetch({ error: true }, false);
    await expect(fetchWeather(beaches)).rejects.toThrow("Open-Meteo respondió 503");
  });
});
