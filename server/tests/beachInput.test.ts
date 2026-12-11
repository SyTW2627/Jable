import { describe, expect, it } from "vitest";
import { parseBeach, slugify } from "../src/beachInput.js";

const minimum = { name: "  Playa Nueva ", municipality: "Adeje", latitude: 28.1, longitude: -16.7 };

describe("slugify", () => {
  it("makes the same kind of slug as the beach data", () => {
    expect(slugify("Playa de El Médano")).toBe("playa-de-el-medano");
    expect(slugify("Diego Hernández (Caleta)")).toBe("diego-hernandez-caleta");
    expect(slugify("¡¡¡")).toBe("");
  });
});

describe("parseBeach", () => {
  it("accepts the required fields and trims the texts", () => {
    expect(parseBeach(minimum, false)).toEqual({ data: { ...minimum, name: "Playa Nueva" } });
  });

  it("asks for the required fields only when creating", () => {
    expect(parseBeach({ name: "Playa" }, false)).toEqual({ error: "El municipio es obligatorio" });
    expect(parseBeach({ name: "Playa" }, true)).toEqual({ data: { name: "Playa" } });
  });

  it("rejects a body that is not an object, unknown fields and empty changes", () => {
    expect(parseBeach(null, false)).toEqual({ error: "Faltan los datos de la playa" });
    expect(parseBeach([], true)).toEqual({ error: "Faltan los datos de la playa" });
    expect(parseBeach({ ...minimum, id: 3 }, false)).toEqual({ error: "Campo no permitido: id" });
    expect(parseBeach({}, true)).toEqual({ error: "No hay cambios que guardar" });
  });

  it("keeps coordinates inside the Canary Islands", () => {
    expect(parseBeach({ ...minimum, latitude: -16.7, longitude: 28.1 }, false)).toHaveProperty("error");
    expect(parseBeach({ latitude: "28.1" }, true)).toHaveProperty("error");
    expect(parseBeach({ longitude: -12 }, true)).toHaveProperty("error");
  });

  it("allows null (we don't know) in the features but not in the required fields", () => {
    expect(parseBeach({ hasLifeguard: null, surface: null, orientation: null, photoUrl: null }, true))
      .toEqual({ data: { hasLifeguard: null, surface: null, orientation: null, photoUrl: null } });
    expect(parseBeach({ name: null }, true)).toEqual({ error: "El nombre no puede estar vacío" });
    expect(parseBeach({ island: null }, true)).toEqual({ error: "La isla no es válida" });
  });

  it("checks every kind of field", () => {
    expect(parseBeach({ hasLifeguard: "sí" }, true)).toHaveProperty("error");
    expect(parseBeach({ orientation: 360 }, true)).toHaveProperty("error");
    expect(parseBeach({ orientation: 90.5 }, true)).toHaveProperty("error");
    expect(parseBeach({ surface: "MUD" }, true)).toHaveProperty("error");
    expect(parseBeach({ waterQuality: "BAD" }, true)).toHaveProperty("error");
    expect(parseBeach({ island: "MADEIRA" }, true)).toHaveProperty("error");
    expect(parseBeach({ name: "x".repeat(121) }, true)).toHaveProperty("error");
    expect(parseBeach({ photoSource: "commons.wikimedia.org" }, true)).toHaveProperty("error");
    expect(parseBeach({ photoUrl: "foto.jpg" }, true)).toHaveProperty("error");
    expect(parseBeach({ island: "LA_GOMERA", orientation: 0, surface: "SAND", waterQuality: "GOOD" }, true))
      .toEqual({ data: { island: "LA_GOMERA", orientation: 0, surface: "SAND", waterQuality: "GOOD" } });
    expect(parseBeach({ photoUrl: "/photos/playa.jpg", photoLicenseUrl: "https://creativecommons.org/licenses/by/4.0/" }, true))
      .toHaveProperty("data");
  });

  it("only takes a valid OpenStreetMap id, and only when creating", () => {
    expect(parseBeach({ ...minimum, osmId: " way/123 " }, false)).toEqual({ data: { ...minimum, name: "Playa Nueva", osmId: "way/123" } });
    expect(parseBeach({ ...minimum, osmId: "123" }, false)).toHaveProperty("error");
    expect(parseBeach({ osmId: "way/123" }, true)).toEqual({ error: "El identificador de OpenStreetMap no se puede cambiar" });
  });

  it("needs both coordinates of the wave point, or none", () => {
    expect(parseBeach({ marineLatitude: 28.0 }, true)).toHaveProperty("error");
    expect(parseBeach({ marineLatitude: 28.0, marineLongitude: null }, true)).toHaveProperty("error");
    expect(parseBeach({ marineLatitude: 28.0, marineLongitude: -16.8 }, true)).toHaveProperty("data");
    expect(parseBeach({ marineLatitude: null, marineLongitude: null }, true)).toHaveProperty("data");
  });
});
