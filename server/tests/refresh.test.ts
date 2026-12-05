import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    beach: { findMany: vi.fn() },
    conditions: { upsert: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("../src/db.js", () => ({ prisma: mocks.prisma }));

import { refreshConditions } from "../src/conditions/refresh.js";

const now = new Date("2026-11-21T13:20:00Z");
const beaches = [
  { id: 1, latitude: 28.09, longitude: -16.74, marineLatitude: null, marineLongitude: null },
  { id: 2, latitude: 28.5, longitude: -16.18, marineLatitude: null, marineLongitude: null },
];
const times = ["2026-11-21T12:00", "2026-11-21T13:00"];
const marineBody = beaches.map(() => ({
  hourly: {
    time: times,
    wave_height: [0.4, 0.5],
    wave_period: [9, 9],
    wave_direction: [310, 310],
    sea_surface_temperature: [22, 22],
  },
}));
const weatherBody = beaches.map(() => ({
  hourly: {
    time: times,
    wind_speed_10m: [9, 10],
    wind_gusts_10m: [15, 16],
    wind_direction_10m: [45, 45],
    temperature_2m: [24, 24],
    uv_index: [5, 6],
    cloud_cover: [20, 30],
  },
}));

// fetch falso: responde según la URL (marine-api.open-meteo.com o api.open-meteo.com)
function stubOpenMeteo({ marineFails = false, weatherFails = false } = {}) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const isMarine = url.includes("marine-api");
    const fails = isMarine ? marineFails : weatherFails;
    return { ok: !fails, status: fails ? 500 : 200, json: async () => (isMarine ? marineBody : weatherBody) };
  }));
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.prisma.beach.findMany.mockResolvedValue(beaches);
  mocks.prisma.conditions.upsert.mockImplementation((args) => args);
  mocks.prisma.$transaction.mockResolvedValue([]);
  mocks.prisma.conditions.deleteMany.mockResolvedValue({ count: 3 });
});

afterEach(() => vi.unstubAllGlobals());

describe("refreshConditions", () => {
  it("saves every hour of every beach and deletes the old ones", async () => {
    stubOpenMeteo();

    const result = await refreshConditions(now);

    expect(result).toEqual({ beaches: 2, saved: 4, deleted: 3, errors: [] });
    expect(mocks.prisma.$transaction).toHaveBeenCalledTimes(2); // una por playa
    expect(mocks.prisma.conditions.upsert).toHaveBeenCalledTimes(4);
    expect(mocks.prisma.conditions.deleteMany).toHaveBeenCalledWith({
      where: { time: { lt: new Date("2026-11-19T13:20:00Z") } }, // hace 2 días
    });
  });

  it("upserts by beach and hour and refreshes fetchedAt on update", async () => {
    stubOpenMeteo();

    await refreshConditions(now);

    const args = mocks.prisma.conditions.upsert.mock.calls[0]![0];
    expect(args.where).toEqual({ beachId_time: { beachId: 1, time: new Date("2026-11-21T12:00:00Z") } });
    expect(args.create).toMatchObject({ beachId: 1, waveHeight: 0.4, windSpeed: 9 });
    expect(args.update).toMatchObject({ waveHeight: 0.4, windSpeed: 9, fetchedAt: now });
    expect(args.update).not.toHaveProperty("beachId");
  });

  it("keeps the weather when the marine source fails, without overwriting waves with null", async () => {
    stubOpenMeteo({ marineFails: true });

    const result = await refreshConditions(now);

    expect(result.errors).toEqual([expect.stringContaining("oleaje")]);
    expect(result.saved).toBe(4);
    const args = mocks.prisma.conditions.upsert.mock.calls[0]![0];
    expect(args.update).toMatchObject({ windSpeed: 9 });
    expect(args.update).not.toHaveProperty("waveHeight");
  });

  it("throws and saves nothing when both sources fail", async () => {
    stubOpenMeteo({ marineFails: true, weatherFails: true });

    await expect(refreshConditions(now)).rejects.toThrow("Open-Meteo no respondió");
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
    expect(mocks.prisma.conditions.deleteMany).not.toHaveBeenCalled();
  });
});
