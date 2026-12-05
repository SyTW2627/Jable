import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { markerCategory, markerIcon } from "../src/mapIcons";
import { useBeaches } from "../src/store/beaches";
import { emptyPreferences, usePreferences } from "../src/store/preferences";
import { useRanking } from "../src/store/ranking";
import type { Beach } from "../src/types";

afterEach(() => {
  useBeaches.setState({ beaches: [] });
  usePreferences.setState({ guest: emptyPreferences, account: null });
  localStorage.clear();
});

describe("markerCategory", () => {
  it("uses the same cuts as the score labels", () => {
    expect(markerCategory(100)).toBe("ideal");
    expect(markerCategory(75)).toBe("ideal");
    expect(markerCategory(74)).toBe("good");
    expect(markerCategory(50)).toBe("good");
    expect(markerCategory(49)).toBe("fair");
  });

  it("marks beaches left out of the ranking", () => {
    expect(markerCategory(null)).toBe("out");
  });
});

describe("markerIcon", () => {
  it("shows the position of the first five beaches in a bigger marker", () => {
    const icon = markerIcon("ideal", 1, false);

    expect(icon.options.className).toBe("marcador marcador--ideal");
    expect(icon.options.html).toBe("1");
    expect(icon.options.iconSize).toEqual([24, 24]);
  });

  it("draws the rest as small dots and marks the selected one", () => {
    const icon = markerIcon("fair", 12, true);

    expect(icon.options.className).toBe("marcador marcador--fair marcador--activo");
    expect(icon.options.html).toBe("");
    expect(icon.options.iconSize).toEqual([14, 14]);
  });

  it("reuses the same icon object so the map does not repaint the marker", () => {
    expect(markerIcon("good", 3, false)).toBe(markerIcon("good", 3, false));
    expect(markerIcon("good", 7, false)).toBe(markerIcon("good", 9, false)); // sin número: mismo icono
  });
});

describe("useRanking", () => {
  const beach = (slug: string, isAccessible: boolean): Beach => ({
    id: 1, name: slug, slug, municipality: "Adeje", latitude: 28.1, longitude: -16.7, orientation: null,
    surface: "SAND", hasLifeguard: true, isAccessible, calmWater: true, surfSpot: false, nudism: false,
    waterQuality: "GOOD", hasParking: true, hasShowers: true, hasBeachBar: true, allowsDogs: false, blueFlag: true,
    photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null, current: null, reports: [],
  });

  it("ranks the beaches with the chosen plans and updates when they change", () => {
    useBeaches.setState({ beaches: [beach("a", false), beach("b", true)] });
    const { result } = renderHook(() => useRanking());
    expect(result.current.map((r) => r.beach.slug)).toEqual(["a", "b"]);

    act(() => usePreferences.getState().togglePlan("accessible"));

    expect(result.current.map((r) => r.beach.slug)).toEqual(["b"]);
  });
});
