// Especificación del recomendador v1 (TDD: estos tests se escribieron antes que el código).
//
// Puntos (máximo 100):
//   Oleaje 40 · Viento 25 · Agua 15 · Características 20
// Valores por defecto si el usuario no pone límite:
//   ola máxima 1 m · viento máximo 20 km/h · agua mínima 19 °C
// Si falta un dato del mar, esa parte vale la mitad (ni premia ni castiga) y se avisa.
import { describe, expect, it } from "vitest";
import { defaultPreferences, rankBeaches, score } from "../src/recommender";
import type { Beach, Conditions, Preferences } from "../src/types";

function makeBeach(overrides: Partial<Beach> = {}): Beach {
  return {
    id: 1,
    name: "Playa de prueba",
    slug: "playa-de-prueba",
    municipality: "Adeje",
    latitude: 28.1,
    longitude: -16.7,
    orientation: null,
    surface: "SAND",
    hasLifeguard: true,
    isAccessible: true,
    calmWater: true,
    surfSpot: false,
    nudism: false,
    waterQuality: "GOOD",
    hasParking: true,
    hasShowers: true,
    hasBeachBar: true,
    allowsDogs: false,
    blueFlag: true,
    photoUrl: null,
    photoAuthor: null,
    photoLicense: null,
    photoLicenseUrl: null,
    photoSource: null,
    current: null,
    reports: [],
    ...overrides,
  };
}

// Un día ideal para bañarse: mar en calma, poco viento y agua templada
function makeConditions(overrides: Partial<Conditions> = {}): Conditions {
  return {
    time: "2026-11-21T13:00:00.000Z",
    waveHeight: 0.3,
    wavePeriod: 8,
    waveDirection: 310,
    windSpeed: 8,
    windGusts: 14,
    windDirection: 45,
    waterTemperature: 22,
    airTemperature: 24,
    uvIndex: 5,
    cloudCover: 20,
    fetchedAt: "2026-11-21T13:05:00.000Z",
    ...overrides,
  };
}

function prefs(overrides: Partial<Preferences> = {}): Preferences {
  return { ...defaultPreferences, ...overrides };
}

describe("score: conditions for a calm swim (default preferences)", () => {
  it("gives 100 to an ideal beach on an ideal day and explains why", () => {
    const result = score(makeBeach(), prefs(), makeConditions());

    expect(result.score).toBe(100);
    expect(result.excluded).toBe(false);
    expect(result.reasons).toEqual([
      "Mar en calma (0,3 m)",
      "Viento flojo (8 km/h)",
      "Agua a 22 °C",
      "Socorrista",
      "Bandera azul",
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("calls waves up to the limit gentle and winds up to the limit moderate", () => {
    const result = score(makeBeach(), prefs(), makeConditions({ waveHeight: 0.8, windSpeed: 15 }));

    expect(result.score).toBe(100);
    expect(result.reasons).toContain("Oleaje suave (0,8 m)");
    expect(result.reasons).toContain("Viento moderado (15 km/h)");
  });

  it("takes wave points away above the limit, down to 0 at 1.5 m over it", () => {
    // ola máxima 1 m por defecto: con 2,5 m el oleaje no suma nada (100 - 40)
    const result = score(makeBeach(), prefs(), makeConditions({ waveHeight: 2.5 }));

    expect(result.score).toBe(60);
    expect(result.warnings).toContain("Oleaje de 2,5 m");
  });

  it("ranks smaller waves above bigger ones", () => {
    const calm = score(makeBeach(), prefs(), makeConditions({ waveHeight: 0.4 }));
    const rough = score(makeBeach(), prefs(), makeConditions({ waveHeight: 1.6 }));

    expect(calm.score).toBeGreaterThan(rough.score);
  });

  it("uses the user's wave limit instead of the default one", () => {
    // 0,8 m con límite 0,5 m: 0,3 m por encima → 40 × (1 − 0,3 / 1,5) = 32 puntos
    const result = score(makeBeach(), prefs({ maxWaveHeight: 0.5 }), makeConditions({ waveHeight: 0.8 }));

    expect(result.score).toBe(92);
    expect(result.warnings).toContain("Oleaje de 0,8 m");
  });

  it("takes wind points away above the limit, down to 0 at 20 km/h over it", () => {
    // 30 km/h con límite 20: 10 por encima → 25 × (1 − 10 / 20) = 12,5 puntos
    const result = score(makeBeach(), prefs(), makeConditions({ windSpeed: 30 }));

    expect(result.score).toBe(88);
    expect(result.warnings).toContain("Viento de 30 km/h");
  });

  it("warns about strong gusts without changing the score", () => {
    const result = score(makeBeach(), prefs(), makeConditions({ windGusts: 45 }));

    expect(result.score).toBe(100);
    expect(result.warnings).toContain("Rachas de 45 km/h");
  });

  it("takes water points away below the minimum, down to 0 at 4 °C under it", () => {
    // 17 °C con mínimo 19: 2 por debajo → 15 × (1 − 2 / 4) = 7,5 puntos
    const result = score(makeBeach(), prefs(), makeConditions({ waterTemperature: 17 }));

    expect(result.score).toBe(93);
    expect(result.warnings).toContain("Agua fría (17 °C)");
  });

  it("warns about a very high UV index without changing the score", () => {
    const result = score(makeBeach(), prefs(), makeConditions({ uvIndex: 9 }));

    expect(result.score).toBe(100);
    expect(result.warnings).toContain("UV muy alto (9)");
  });
});

describe("score: missing sea data", () => {
  it("gives half of the sea points when there are no conditions at all", () => {
    // (40 + 25 + 15) / 2 = 40, más 20 de características
    const result = score(makeBeach(), prefs(), null);

    expect(result.score).toBe(60);
    expect(result.warnings).toContain("Sin datos del mar en este momento");
  });

  it("gives half of the points of a single missing value", () => {
    const result = score(makeBeach(), prefs(), makeConditions({ waveHeight: null }));

    expect(result.score).toBe(80);
    expect(result.warnings).toContain("Sin dato de oleaje");
  });
});

describe("score: surf", () => {
  it("rewards waves between 1 and 2.5 m", () => {
    const result = score(makeBeach({ surfSpot: true }), prefs({ wantsSurf: true }), makeConditions({ waveHeight: 1.5 }));

    expect(result.score).toBe(100);
    expect(result.reasons).toContain("Olas para surf (1,5 m)");
    expect(result.reasons).toContain("Zona de surf");
  });

  it("gives few points to a flat sea", () => {
    // 0,3 m: 40 × 0,3 = 12 puntos de oleaje
    const result = score(makeBeach({ surfSpot: true }), prefs({ wantsSurf: true }), makeConditions({ waveHeight: 0.3 }));

    expect(result.score).toBe(72);
    expect(result.warnings).toContain("Poca ola para surf (0,3 m)");
  });

  it("takes points away from waves over 2.5 m, down to 0 at 4 m", () => {
    // 3,4 m: 0,9 por encima → 40 × (1 − 0,9 / 1,5) = 16 puntos
    const result = score(makeBeach({ surfSpot: true }), prefs({ wantsSurf: true }), makeConditions({ waveHeight: 3.4 }));

    expect(result.score).toBe(76);
    expect(result.warnings).toContain("Olas muy grandes (3,4 m)");
  });
});

describe("score: beach features", () => {
  it("without wishes, values lifeguard and blue flag, and does not warn when they are missing", () => {
    const result = score(makeBeach({ hasLifeguard: false, blueFlag: null }), prefs(), makeConditions());

    // socorrista no (0) y bandera azul sin confirmar (la mitad de 10)
    expect(result.score).toBe(85);
    expect(result.warnings).toEqual([]);
  });

  it("splits the 20 points among the features the user asked for", () => {
    const beach = makeBeach({ hasBeachBar: true, nudism: false, calmWater: null });
    const wishes = prefs({ wantsBeachBar: true, wantsNudism: true, wantsCalmWater: true });

    const result = score(beach, wishes, makeConditions());

    // 20 / 3 por cada una: chiringuito sí, nudismo no, agua tranquila sin confirmar (la mitad)
    expect(result.score).toBe(90);
    expect(result.reasons).toContain("Chiringuito");
    expect(result.warnings).toContain("Sin nudismo");
    expect(result.warnings).toContain("Sin confirmar: agua tranquila");
  });

  it("checks the preferred surface", () => {
    const sand = score(makeBeach({ surface: "SAND" }), prefs({ preferredSurface: "SAND" }), makeConditions());
    const pebbles = score(makeBeach({ surface: "PEBBLES" }), prefs({ preferredSurface: "SAND" }), makeConditions());

    expect(sand.reasons).toContain("Arena");
    expect(pebbles.warnings).toContain("Es de callaos");
    expect(sand.score).toBeGreaterThan(pebbles.score);
  });
});

describe("score: must-haves", () => {
  it("excludes a beach that does not meet a must-have", () => {
    const result = score(makeBeach({ isAccessible: false }), prefs({ needsAccessible: true }), makeConditions());

    expect(result.excluded).toBe(true);
  });

  it("keeps a beach when the must-have is unknown, with a warning", () => {
    const result = score(makeBeach({ hasLifeguard: null }), prefs({ needsLifeguard: true }), makeConditions());

    expect(result.excluded).toBe(false);
    expect(result.warnings).toContain("Sin confirmar: socorrista");
  });

  it("excludes beaches without parking or that do not allow dogs when they are must-haves", () => {
    const noParking = score(makeBeach({ hasParking: false }), prefs({ needsParking: true }), makeConditions());
    const noDogs = score(makeBeach({ allowsDogs: false }), prefs({ needsDogs: true }), makeConditions());
    const dogsOk = score(makeBeach({ allowsDogs: true }), prefs({ needsDogs: true }), makeConditions());

    expect(noParking.excluded).toBe(true);
    expect(noDogs.excluded).toBe(true);
    expect(dogsOk.excluded).toBe(false);
    expect(dogsOk.reasons).toContain("Perros admitidos");
  });

  it("explains a must-have that the beach meets", () => {
    const result = score(makeBeach(), prefs({ needsAccessible: true }), makeConditions());

    expect(result.excluded).toBe(false);
    expect(result.reasons).toContain("Acceso adaptado");
  });
});

describe("rankBeaches", () => {
  it("orders by score using each beach's current conditions, best first", () => {
    const rough = makeBeach({ slug: "rough", name: "A", current: makeConditions({ waveHeight: 2 }) });
    const calm = makeBeach({ slug: "calm", name: "B", current: makeConditions({ waveHeight: 0.3 }) });

    const ranked = rankBeaches([rough, calm], prefs());

    expect(ranked.map((r) => r.beach.slug)).toEqual(["calm", "rough"]);
    expect(ranked[0]?.recommendation.score).toBe(100);
  });

  it("leaves out excluded beaches", () => {
    const accessible = makeBeach({ slug: "yes", isAccessible: true, current: makeConditions() });
    const notAccessible = makeBeach({ slug: "no", isAccessible: false, current: makeConditions() });

    const ranked = rankBeaches([accessible, notAccessible], prefs({ needsAccessible: true }));

    expect(ranked.map((r) => r.beach.slug)).toEqual(["yes"]);
  });

  it("breaks ties by name", () => {
    const b = makeBeach({ slug: "b", name: "Bajamar", current: makeConditions() });
    const a = makeBeach({ slug: "a", name: "Abama", current: makeConditions() });

    expect(rankBeaches([b, a], prefs()).map((r) => r.beach.slug)).toEqual(["a", "b"]);
  });
});

// Reportes de los usuarios (vigentes): restan puntos y avisan; bandera verde y "todo en orden" suman un motivo.
// Cada tipo cuenta una vez (el reporte más reciente), aunque lo hayan enviado varias personas.
describe("reports", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const calmDay = (reports: Beach["reports"]) => makeBeach({ reports });

  it.each([
    ["RED_FLAG", null, 40],
    ["YELLOW_FLAG", null, 15],
    ["JELLYFISH", 1, 10],
    ["JELLYFISH", 3, 30],
    ["STRONG_CURRENT", null, 20],
    ["ROUGH_SEA", null, 10],
    ["DIRTY", null, 10],
    ["CROWDED", null, 5],
    ["PARKING_FULL", null, 5],
  ] as const)("%s (level %s) takes %i points off", (type, level, penalty) => {
    const result = score(calmDay([{ type, level, createdAt: ago(30) }]), prefs(), makeConditions(), now);
    expect(result.score).toBe(100 - penalty);
  });

  it("warns with what was reported and how long ago", () => {
    const result = score(calmDay([{ type: "JELLYFISH", level: 2, createdAt: ago(120) }]), prefs(), makeConditions(), now);
    expect(result.warnings).toContain("Medusas: bastantes, hace 2 h");
  });

  it("gives a reason for a green flag or all good, without changing the score", () => {
    const result = score(calmDay([
      { type: "GREEN_FLAG", level: null, createdAt: ago(30) },
      { type: "ALL_GOOD", level: null, createdAt: ago(10) },
    ]), prefs(), makeConditions(), now);
    expect(result.score).toBe(100);
    expect(result.reasons).toEqual(expect.arrayContaining(["Bandera verde, hace 30 min", "Todo en orden, hace 10 min"]));
  });

  it("counts each type once and never goes below 0", () => {
    const twice = score(calmDay([
      { type: "RED_FLAG", level: null, createdAt: ago(5) },
      { type: "RED_FLAG", level: null, createdAt: ago(50) },
    ]), prefs(), makeConditions(), now);
    expect(twice.score).toBe(60);
    expect(twice.warnings.filter((w) => w.startsWith("Bandera roja"))).toHaveLength(1);

    const awful = score(calmDay([
      { type: "RED_FLAG", level: null, createdAt: ago(5) },
      { type: "JELLYFISH", level: 3, createdAt: ago(5) },
      { type: "STRONG_CURRENT", level: null, createdAt: ago(5) },
      { type: "ROUGH_SEA", level: null, createdAt: ago(5) },
    ]), prefs(), makeConditions({ waveHeight: 3 }), now);
    expect(awful.score).toBe(0);
  });

  it("lowers a beach in the ranking", () => {
    const flagged = makeBeach({ slug: "flag", name: "A", current: makeConditions(), reports: [{ type: "RED_FLAG", level: null, createdAt: ago(5) }] });
    const clean = makeBeach({ slug: "clean", name: "B", current: makeConditions() });
    expect(rankBeaches([flagged, clean], prefs(), now).map((r) => r.beach.slug)).toEqual(["clean", "flag"]);
  });
});
