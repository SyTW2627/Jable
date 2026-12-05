import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scoreLabel } from "../src/labels";
import { projectToOutline } from "../src/tenerife-outline";
import Welcome from "../src/pages/Welcome";
import { useBeaches } from "../src/store/beaches";
import { emptyPreferences, usePreferences } from "../src/store/preferences";
import type { Beach, Conditions } from "../src/types";

function makeBeach(slug: string, current: Partial<Conditions> | null): Beach {
  return {
    id: 1, name: slug, slug, municipality: "Adeje", latitude: 28.08, longitude: -16.73, orientation: null,
    surface: "SAND", hasLifeguard: true, isAccessible: true, calmWater: true, surfSpot: false, nudism: false,
    waterQuality: "GOOD", hasParking: true, hasShowers: true, hasBeachBar: true, allowsDogs: false, blueFlag: true,
    photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null,
    reports: [],
    current: current && ({ time: "", fetchedAt: "", waveHeight: null, wavePeriod: null, waveDirection: null,
      windSpeed: null, windGusts: null, windDirection: null, waterTemperature: null, airTemperature: null,
      uvIndex: null, cloudCover: null, ...current } as Conditions),
  };
}

beforeEach(() => {
  usePreferences.setState({ guest: emptyPreferences, account: null, onboarded: false });
  // Ya cargadas: así la bienvenida no llama a la API
  useBeaches.setState({ beaches: [makeBeach("a", { windSpeed: 8, waveHeight: 0.4 }), makeBeach("b", { windSpeed: 12, waveHeight: 1.8 })] });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  useBeaches.setState({ beaches: [] });
  vi.restoreAllMocks();
});

describe("Welcome", () => {
  it("lets the user choose plans, then must-haves, and saves them", () => {
    render(<Welcome />);
    expect(screen.getByText("Paso 1 de 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Bañarme tranquilo/ }));
    expect(screen.getByRole("button", { name: /Bañarme tranquilo/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(screen.getByRole("heading", { level: 1, name: "¿Algo imprescindible?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Socorrista/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ver mis playas" }));

    expect(usePreferences.getState()).toMatchObject({ guest: { plans: ["calm"], needsLifeguard: true }, onboarded: true });
  });

  it("goes back to the plans without losing them", () => {
    render(<Welcome />);
    fireEvent.click(screen.getByRole("button", { name: /Surf o bodyboard/ }));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    fireEvent.click(screen.getByRole("button", { name: "Atrás" }));

    expect(screen.getByRole("button", { name: /Surf o bodyboard/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("can skip everything and show all beaches", () => {
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["surf"] } });
    render(<Welcome />);

    fireEvent.click(screen.getByRole("button", { name: "Ver todas sin filtrar" }));

    expect(usePreferences.getState()).toMatchObject({ guest: { plans: [] }, onboarded: true });
  });

  it("draws every beach on the island and sums up the sea right now", () => {
    render(<Welcome />);

    expect(screen.getByRole("img", { name: "Mapa de Tenerife con las playas" }).querySelectorAll("circle")).toHaveLength(2);
    expect(screen.getByText("Ahora en Tenerife: viento medio de 10 km/h y olas de 0,4 a 1,8 m")).toBeTruthy();
  });
});

describe("helpers", () => {
  it("projects the island corners inside the outline", () => {
    // Punta de Teno (oeste) a la izquierda y Punta de Anaga (noreste) a la derecha y arriba
    const [tenoX] = projectToOutline(28.343, -16.92);
    const [anagaX, anagaY] = projectToOutline(28.58, -16.13);
    expect(tenoX).toBeLessThan(50);
    expect(anagaX).toBeGreaterThan(550);
    expect(anagaY).toBeLessThan(50);
  });

  it("labels the score", () => {
    expect(scoreLabel(90)).toBe("Ideal hoy");
    expect(scoreLabel(60)).toBe("Buena opción");
    expect(scoreLabel(40)).toBe("Regular");
  });
});
