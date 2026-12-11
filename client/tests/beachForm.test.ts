import { describe, expect, it } from "vitest";
import { emptyForm, formFromBeach, roundCoordinate, toPayload } from "../src/beachForm";
import type { AdminBeach } from "../src/types";

const beach: AdminBeach = {
  id: 5, osmId: "way/123", name: "El Duque", slug: "el-duque", island: "TENERIFE", municipality: "Adeje",
  latitude: 28.09, longitude: -16.74, marineLatitude: null, marineLongitude: null, orientation: 230, surface: "SAND",
  hasLifeguard: true, isAccessible: null, calmWater: true, surfSpot: false, nudism: false, waterQuality: "GOOD",
  hasParking: true, hasShowers: true, hasBeachBar: true, allowsDogs: false, blueFlag: true,
  photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null,
};

describe("formFromBeach", () => {
  it("turns every value into the text of its field (null → empty)", () => {
    const form = formFromBeach(beach);
    expect(form).toEqual(expect.objectContaining({
      name: "El Duque", latitude: "28.09", orientation: "230", hasLifeguard: "true", surfSpot: "false", isAccessible: "", photoUrl: "",
    }));
  });
});

describe("toPayload", () => {
  const filled = { ...emptyForm, name: " Playa Nueva ", municipality: "Adeje", latitude: "28,1", longitude: "-16.7" };

  it("asks for the required fields", () => {
    expect(toPayload(emptyForm)).toEqual({ error: "Falta el nombre" });
    expect(toPayload({ ...filled, longitude: " " })).toEqual({ error: "Falta la longitud" });
  });

  it("creates with typed values, accepting a decimal comma, and leaves out the empty ones", () => {
    expect(toPayload({ ...filled, hasLifeguard: "true", blueFlag: "false", orientation: "180" })).toEqual({
      data: {
        name: "Playa Nueva", municipality: "Adeje", island: "TENERIFE", latitude: 28.1, longitude: -16.7,
        orientation: 180, hasLifeguard: true, blueFlag: false,
      },
    });
  });

  it("rejects numbers that are not numbers", () => {
    expect(toPayload({ ...filled, orientation: "sur" })).toEqual({ error: '"sur" no es un número' });
  });

  it("when editing, sends only what changed (null if it was emptied) and never the osmId", () => {
    const form = { ...formFromBeach(beach), orientation: "", hasLifeguard: "false", isAccessible: "true", osmId: "way/999" };
    expect(toPayload(form, beach)).toEqual({ data: { orientation: null, hasLifeguard: false, isAccessible: true } });
    expect(toPayload(formFromBeach(beach), beach)).toEqual({ data: {} });
  });
});

describe("roundCoordinate", () => {
  it("keeps 5 decimals", () => {
    expect(roundCoordinate(28.123456789)).toBe("28.12346");
    expect(roundCoordinate(-16.7)).toBe("-16.7");
  });
});
