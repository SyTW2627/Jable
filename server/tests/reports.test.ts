import { describe, expect, it } from "vitest";
import { CREATABLE_TYPES, expiresAt, parseNewReport, shortName, toPublicReport } from "../src/reports.js";

describe("report durations", () => {
  const now = new Date("2026-12-05T12:00:00Z");

  it("sets the expiry from the type", () => {
    expect(expiresAt("PARKING_FULL", now)).toEqual(new Date("2026-12-05T14:00:00Z")); // 2 h
    expect(expiresAt("JELLYFISH", now)).toEqual(new Date("2026-12-05T18:00:00Z"));    // 6 h
    expect(expiresAt("DIRTY", now)).toEqual(new Date("2026-12-06T00:00:00Z"));        // 12 h
  });

  it("does not let the app create the old OTHER type", () => {
    expect(CREATABLE_TYPES).not.toContain("OTHER");
    expect(CREATABLE_TYPES).toContain("ALL_GOOD");
  });
});

describe("shortName", () => {
  it("publishes the first name and the initial of the surname", () => {
    expect(shortName("Carla Rodríguez Pérez")).toBe("Carla R.");
    expect(shortName("  ana  lópez ")).toBe("ana L.");
    expect(shortName("Iván")).toBe("Iván");
  });
});

describe("parseNewReport", () => {
  it("accepts a valid report and cleans it", () => {
    expect(parseNewReport({ type: "ROUGH_SEA", comment: "  olas en la orilla " }))
      .toEqual({ type: "ROUGH_SEA", level: null, comment: "olas en la orilla" });
  });

  it("gives jellyfish a level from 1 to 3 (1 by default) and ignores it in other types", () => {
    expect(parseNewReport({ type: "JELLYFISH" })).toMatchObject({ level: 1 });
    expect(parseNewReport({ type: "JELLYFISH", level: 3 })).toMatchObject({ level: 3 });
    expect(parseNewReport({ type: "CROWDED", level: 3 })).toMatchObject({ level: null });
  });

  it.each([
    [{ type: "OTHER" }, "Tipo de reporte no válido"],
    [{ type: "TSUNAMI" }, "Tipo de reporte no válido"],
    [{}, "Tipo de reporte no válido"],
    [{ type: "JELLYFISH", level: 5 }, "Nivel de medusas no válido"],
    [{ type: "DIRTY", comment: "x".repeat(141) }, "El detalle puede tener como mucho 140 caracteres"],
  ])("rejects %o", (body, error) => {
    expect(parseNewReport(body)).toEqual({ error });
  });
});

describe("toPublicReport", () => {
  const row = {
    id: 3, type: "JELLYFISH" as const, level: 2, comment: null,
    createdAt: new Date("2026-12-05T10:00:00Z"), expiresAt: new Date("2026-12-05T16:00:00Z"),
    userId: 7, user: { name: "Carla Rodríguez" }, _count: { votes: 4 }, votes: [{ userId: 1 }],
  };

  it("hides the full name and says whether it is yours and whether you marked it useful", () => {
    expect(toPublicReport(row, 1)).toMatchObject({ author: "Carla R.", usefulCount: 4, votedByMe: true, mine: false });
    expect(toPublicReport(row, 7)).toMatchObject({ mine: true });
    expect(toPublicReport(row, null)).toMatchObject({ votedByMe: false, mine: false });
    expect(toPublicReport(row, 1)).not.toHaveProperty("userId");
  });
});
