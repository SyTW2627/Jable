import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BeachPhoto from "../src/components/BeachPhoto";
import WaveChart from "../src/components/WaveChart";
import BeachPage from "../src/pages/BeachPage";
import { useBeaches } from "../src/store/beaches";
import { emptyPreferences, usePreferences } from "../src/store/preferences";
import { useSession } from "../src/store/session";
import type { Beach, Conditions, Report } from "../src/types";

const beach: Beach = {
  id: 1, name: "Playa de ejemplo", slug: "playa-ejemplo", municipality: "Adeje", latitude: 28.1, longitude: -16.7,
  orientation: null, surface: "PEBBLES", hasLifeguard: true, isAccessible: null, calmWater: true, surfSpot: false,
  nudism: false, waterQuality: "GOOD", hasParking: null, hasShowers: true, hasBeachBar: false, allowsDogs: null,
  blueFlag: true, photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null,
  current: null,
  reports: [],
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

// fetch falso que responde según el método y la ruta ("GET /beaches/playa-ejemplo/reports").
// Lo que no está en la lista responde una lista vacía
type Route = (init?: RequestInit) => [number, unknown];
function stubApi(routes: Record<string, Route> = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${new URL(url).pathname}`;
    const [status, body] = routes[key]?.(init) ?? [200, []];
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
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
  useSession.setState({ user: null, authMode: null });
});

describe("BeachPage", () => {
  it("shows the beach with its current conditions, wave curve, next days and features", async () => {
    const fetchMock = stubApi({ "GET /beaches/playa-ejemplo/conditions": () => [200, makeHours()] });
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "Playa de ejemplo" })).toBeTruthy();
    expect(await screen.findByText("Hoy a las 12:00. Se actualiza cada hora.")).toBeTruthy();
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain("http://localhost:3000/beaches/playa-ejemplo/conditions");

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
    stubApi({ "GET /beaches/playa-ejemplo/conditions": () => [500, {}] });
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

describe("reports on the beach page", () => {
  const user = { id: 1, name: "Jose Mederos", email: "jose@example.com", role: "USER" };
  const report: Report = {
    id: 3, type: "JELLYFISH", level: 2, comment: "En la zona de las rocas",
    createdAt: "2026-11-21T12:00:00.000Z", expiresAt: "2026-11-21T18:00:00.000Z",
    author: "Carla R.", usefulCount: 2, votedByMe: false, mine: false,
  };

  it("lists what people report, with author, age and time left", async () => {
    stubApi({ "GET /beaches/playa-ejemplo/reports": () => [200, [report]] });
    renderPage();

    const section = screen.getByRole("region", { name: "Lo que cuenta la gente" });
    expect(await within(section).findByText("Medusas: bastantes")).toBeTruthy();
    expect(within(section).getByText("En la zona de las rocas")).toBeTruthy();
    expect(within(section).getByText("Carla R., hace 30 min. Caduca en 5 h 30 min.")).toBeTruthy();
    expect(within(section).queryByRole("button", { name: "Borrar" })).toBeNull();
  });

  it("says when nobody has reported anything", async () => {
    stubApi();
    renderPage();
    expect(await screen.findByText("Nadie ha reportado nada en las últimas horas.")).toBeTruthy();
  });

  it("asks for an account before reporting", () => {
    stubApi();
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Reportar cómo está/ }));
    const dialog = screen.getByRole("dialog", { name: "Para reportar necesitas una cuenta" });

    fireEvent.click(within(dialog).getByRole("button", { name: "Crear cuenta" }));
    expect(useSession.getState().authMode).toBe("signup");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("publishes a report and says until when it will be visible", async () => {
    useSession.setState({ user });
    const created: Report = { ...report, id: 9, level: 3, comment: null, author: "Jose M.", mine: true, usefulCount: 0, createdAt: "2026-11-21T12:30:00.000Z", expiresAt: "2026-11-21T18:30:00.000Z" };
    let saved: Report[] = [];
    const fetchMock = stubApi({
      "GET /beaches": () => [200, [beach]], // al publicar se recargan las playas (para el ranking)
      "GET /beaches/playa-ejemplo/reports": () => [200, saved],
      "POST /beaches/playa-ejemplo/reports": () => { saved = [created]; return [201, created]; },
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Reportar cómo está/ }));
    const dialog = screen.getByRole("dialog", { name: "¿Cómo está Playa de ejemplo?" });
    expect(within(dialog).getByRole("button", { name: "Publicar" }).hasAttribute("disabled")).toBe(true);

    fireEvent.click(within(dialog).getByRole("button", { name: /Medusas/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Muchas" }));
    expect(within(dialog).getByText("Se publica como Jose M. y caduca a las 18:30.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Publicar" }));

    expect(await within(dialog).findByText("18:30")).toBeTruthy(); // "Tu reporte se verá hasta las 18:30"
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(JSON.parse(String(post[1]!.body))).toEqual({ type: "JELLYFISH", level: 3, comment: null });

    // La sección vuelve a pedir los reportes y ya sale el nuevo, como propio
    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));
    const section = screen.getByRole("region", { name: "Lo que cuenta la gente" });
    expect(await within(section).findByText("Medusas: muchas")).toBeTruthy();
    expect(within(section).getByRole("button", { name: /Útil/ }).hasAttribute("disabled")).toBe(true);
    expect(within(section).getByRole("button", { name: "Borrar" })).toBeTruthy();
  });

  it("shows the server error, for example a repeated report", async () => {
    useSession.setState({ user });
    stubApi({ "POST /beaches/playa-ejemplo/reports": () => [409, { error: "Ya tienes un reporte de este tipo vigente en esta playa" }] });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Reportar cómo está/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Bandera/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Roja" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Publicar" }));

    expect((await within(dialog).findByRole("alert")).textContent).toBe("Ya tienes un reporte de este tipo vigente en esta playa");
  });

  it("marks a report as useful", async () => {
    useSession.setState({ user });
    stubApi({
      "GET /beaches/playa-ejemplo/reports": () => [200, [report]],
      "POST /reports/3/useful": () => [200, { usefulCount: 3, votedByMe: true }],
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Útil 2" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Útil 3" }).getAttribute("aria-pressed")).toBe("true"));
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

  it("loads uploaded photos from the API and shows no credit without an author", () => {
    render(<BeachPhoto beach={{ ...beach, photoUrl: "/uploads/abc.jpg" }} />);

    expect(screen.getByRole("img", { name: "Playa Playa de ejemplo" }).getAttribute("src")).toBe("http://localhost:3000/uploads/abc.jpg");
    expect(screen.queryByText(/Foto:/)).toBeNull();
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
