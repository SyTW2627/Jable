import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  schedule: vi.fn(),
  refreshConditions: vi.fn(),
  prisma: { conditions: { findFirst: vi.fn() } },
}));

vi.mock("node-cron", () => ({ default: { schedule: mocks.schedule } }));
vi.mock("../src/conditions/refresh.js", () => ({ refreshConditions: mocks.refreshConditions }));
vi.mock("../src/db.js", () => ({ prisma: mocks.prisma }));

import { startConditionsCron } from "../src/conditions/cron.js";

const result = { beaches: 40, saved: 4800, deleted: 0, errors: [] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date("2026-11-21T13:20:00Z"), toFake: ["Date"] });
  mocks.refreshConditions.mockResolvedValue(result);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// run() no se espera desde fuera (void): dejamos que terminen las promesas pendientes
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("startConditionsCron", () => {
  it("schedules the refresh at minute 5 of every hour", async () => {
    mocks.prisma.conditions.findFirst.mockResolvedValue({ fetchedAt: new Date("2026-11-21T13:05:00Z") });

    await startConditionsCron();

    expect(mocks.schedule).toHaveBeenCalledWith("5 * * * *", expect.any(Function), expect.objectContaining({ noOverlap: true }));
  });

  it("refreshes at startup when there is no data", async () => {
    mocks.prisma.conditions.findFirst.mockResolvedValue(null);

    await startConditionsCron();
    await flush();

    expect(mocks.refreshConditions).toHaveBeenCalledTimes(1);
  });

  it("refreshes at startup when the data is more than an hour old", async () => {
    mocks.prisma.conditions.findFirst.mockResolvedValue({ fetchedAt: new Date("2026-11-21T11:05:00Z") });

    await startConditionsCron();
    await flush();

    expect(mocks.refreshConditions).toHaveBeenCalledTimes(1);
  });

  it("does not refresh at startup when the data is recent", async () => {
    mocks.prisma.conditions.findFirst.mockResolvedValue({ fetchedAt: new Date("2026-11-21T13:05:00Z") });

    await startConditionsCron();
    await flush();

    expect(mocks.refreshConditions).not.toHaveBeenCalled();
  });

  it("logs a failed refresh instead of crashing the server", async () => {
    mocks.prisma.conditions.findFirst.mockResolvedValue({ fetchedAt: new Date("2026-11-21T13:05:00Z") });
    mocks.refreshConditions.mockRejectedValue(new Error("Open-Meteo no respondió"));
    await startConditionsCron();

    const scheduledTask = mocks.schedule.mock.calls[0]![1] as () => Promise<void>;
    await expect(scheduledTask()).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("no se pudo refrescar"), expect.any(Error));
  });

  it("logs a summary, including the source that failed", async () => {
    mocks.prisma.conditions.findFirst.mockResolvedValue({ fetchedAt: new Date("2026-11-21T13:05:00Z") });
    mocks.refreshConditions.mockResolvedValue({ ...result, errors: ["oleaje: Open-Meteo respondió 500"] });
    await startConditionsCron();

    const scheduledTask = mocks.schedule.mock.calls[0]![1] as () => Promise<void>;
    await scheduledTask();

    expect(console.log).toHaveBeenCalledWith(expect.stringContaining("4800 horas de 40 playas"));
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining("oleaje: Open-Meteo respondió 500"));
  });
});
