import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BeachPhoto from "./components/BeachPhoto";
import WaveChart from "./components/WaveChart";
import BeachPage from "./pages/BeachPage";
import { useBeaches } from "./store/beaches";
import { emptyPreferences, usePreferences } from "./store/preferences";
import type { Beach, Conditions } from "./types";

const beach: Beach = {
  id: 1, name: "Playa de ejemplo", slug: "playa-ejemplo", municipality: "Adeje", latitude: 28.1, longitude: -16.7,
  orientation: null, surface: "PEBBLES", hasLifeguard: true, isAccessible: null, calmWater: true, surfSpot: false,
  nudism: false, waterQuality: "GOOD", hasParking: null, hasShowers: true, hasBeachBar: false, allowsDogs: null,
  blueFlag: true, photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null,
  current: null,
};

// 21 y 22 de noviembre: calma (0,3 m) de 11 a 14 y 2 m el resto
function makeHours(): Conditions[] {
  return ["2026-11-21", "2026-11-22"].flatMap((date) =>
    Array.from({ length: 24 }, (_, h) => {
      const time = `${date}T${String(h).padStart(2, "0")}:00:00.000Z`;
      return {
        time, fetchedAt: time, waveHeight: h >= 11 && h <= 14 ? 0.3 : 2, wavePeriod: 9, waveDirection: 315,
        windSpeed: 9, windGusts: 15, windDirection: 45, waterTemperature: 22, airTemperature: 24, uvIndex: 6, cloudCover: 10,
      };
    }));
}

function renderPage(slug = "playa-ejemplo") {
  return render(
    <MemoryRouter initialEntries={[`/playas/${slug}`]}>
      <Routes>
        <Route element={<BeachPage onSignIn={vi.fn()} onSignOut={vi.fn()} onSignUp={vi.fn()} user={null} />} path="/playas/:slug" />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-11-21T12:30:00Z"), toFake: ["Date"] });
  useBeaches.setState({ beaches: [beach], loading: false, error: null });
  usePreferences.setState({ guest: { ...emptyPreferences, plans: ["calm"] }, account: null, onboarded: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  useBeaches.setState({ beaches: [] });
});

describe("BeachPage", () => {
  it("shows the beach with its current conditions, wave curve, next days and features", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(makeHours()), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "Playa de ejemplo" })).toBeTruthy();
    expect(await screen.findByText("Hoy a las 12:00. Se actualiza cada hora.")).toBeTruthy();
    expect(fetchMock.mock.calls[0]![0]).toContain("/beaches/playa-ejemplo/conditions");

    // Condiciones ahora: 12:00 → 0,3 m, con su periodo y dirección
    const now = screen.getByRole("region", { name: "Condiciones ahora" });
    expect(within(now).getByText("Periodo 9 s, del NO")).toBeTruthy();
    expect(within(now).getByText("del NE, rachas de 15")).toBeTruthy();
    expect(within(now).getByText("Alto")).toBeTruthy(); // UV 6

    // El mar hoy: la franja tranquila es de 11 a 15 y la curva marca el "ahora"
    const sea = screen.getByRole("region", { name: "El mar hoy" });
    expect(within(sea).getByText("Mejor de 11:00 a 15:00")).toBeTruthy();
    expect(within(sea).getByRole("img", { name: "Altura de ola de hoy, entre 0,3 y 2,0 m" })).toBeTruthy();
    expect(within(sea).getByText("Ahora 0,3 m")).toBeTruthy();

    // Próximos días y características
    expect(screen.getByText("domingo 22")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Qué tiene" })).getByText("Callaos")).toBeTruthy();

    // Puntuación según los planes elegidos
    expect(screen.getByText("Según tus planes: bañarme tranquilo")).toBeTruthy();
  });

  it("explains when the forecast cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    renderPage();

    expect(await screen.findByText("No se pudo cargar la previsión.")).toBeTruthy();
  });

  it("says so when the beach does not exist", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 404 })));
    renderPage("no-existe");

    expect(screen.getByText("No encontramos esa playa.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Volver a tus recomendaciones" }).getAttribute("href")).toBe("/");
  });
});

describe("BeachPhoto", () => {
  const withPhoto: Beach = {
    ...beach,
    photoUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Playa.jpg?width=1280",
    photoAuthor: "Zala",
    photoLicense: "CC BY-SA 4.0",
    photoLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    photoSource: "https://commons.wikimedia.org/wiki/File:Playa.jpg",
  };

  it("shows the photo with the credit the license asks for", () => {
    render(<BeachPhoto beach={withPhoto} />);

    expect(screen.getByRole("img", { name: "Playa Playa de ejemplo" }).getAttribute("src")).toBe(withPhoto.photoUrl);
    expect(screen.getByRole("link", { name: "Zala" }).getAttribute("href")).toBe(withPhoto.photoSource);
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" }).getAttribute("href")).toBe(withPhoto.photoLicenseUrl);
  });

  it("draws nothing when the beach has no photo", () => {
    const { container } = render(<BeachPhoto beach={beach} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("WaveChart", () => {
  it("asks for at least two hours with waves", () => {
    const [first] = makeHours();
    render(<WaveChart hours={[first!]} now={new Date("2026-11-21T12:30:00Z")} window={null} />);

    expect(screen.getByText("Sin datos de oleaje para hoy.")).toBeTruthy();
  });

  it("does not mark 'now' outside the hours on the chart", () => {
    const hours = makeHours().slice(6, 22);
    render(<WaveChart hours={hours} now={new Date("2026-11-21T23:30:00Z")} window={null} />);

    expect(screen.queryByText(/^Ahora/)).toBeNull();
  });
});
