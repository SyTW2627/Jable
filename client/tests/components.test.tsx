import { act, cleanup, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthPage from "../src/pages/AuthPage";
import BeachDetails from "../src/components/BeachDetails";
import BeachRanking from "../src/components/BeachRanking";
import Header from "../src/components/Header";
import Mainpage from "../src/pages/Mainpage";
import * as auth from "../src/auth";
import { useBeaches } from "../src/store/beaches";
import { emptyPreferences, usePreferences } from "../src/store/preferences";
import type { Beach, Conditions } from "../src/types";

// Los componentes usan enlaces (react-router): en los tests van dentro de un MemoryRouter
const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

vi.mock("../src/components/MapView", () => ({
  default: () => <div data-testid="map-view" />,
}));

const user = { id: 7, name: "Ana", email: "ana@example.com", role: "user" };
const beach: Beach = {
  id: 1,
  name: "Playa de ejemplo",
  slug: "playa-ejemplo",
  municipality: "Adeje",
  latitude: 28.1,
  longitude: -16.7,
  orientation: null,
  surface: "SAND",
  hasLifeguard: true,
  isAccessible: null,
  calmWater: true,
  surfSpot: false,
  nudism: false,
  waterQuality: "GOOD",
  hasParking: null,
  hasShowers: true,
  hasBeachBar: false,
  allowsDogs: null,
  blueFlag: true,
  photoUrl: null,
  photoAuthor: null,
  photoLicense: null,
  photoLicenseUrl: null,
  photoSource: null,
  current: null,
  reports: [],
};

const current: Conditions = {
  time: "2026-11-21T13:00:00.000Z",
  waveHeight: 0.4,
  wavePeriod: 9,
  waveDirection: 310,
  windSpeed: 9.4,
  windGusts: 15,
  windDirection: 45,
  waterTemperature: 22.4,
  airTemperature: 24,
  uvIndex: 6,
  cloudCover: 20,
  fetchedAt: "2026-11-21T13:05:00.000Z",
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useBeaches.setState({
    beaches: [],
    selected: null,
    hovered: null,
    loading: false,
    error: null,
  });
  usePreferences.setState({ guest: emptyPreferences, account: null });
  localStorage.clear();
});

describe("client components", () => {
  it("shows sign-in and sign-up controls only for a guest", () => {
    const onSignIn = vi.fn();
    const onSignUp = vi.fn();
    const onSignOut = vi.fn();
    const { rerender } = render(
      <Header user={null} onSignIn={onSignIn} onSignUp={onSignUp} onSignOut={onSignOut} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(onSignUp).toHaveBeenCalledOnce();

    rerender(<Header user={user} onSignIn={onSignIn} onSignUp={onSignUp} onSignOut={onSignOut} />);
    expect(screen.getByText("Hola, Ana")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Crear cuenta" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("shows the admin panel link only to administrators", () => {
    const { rerender } = render(<Header user={user} onSignIn={vi.fn()} onSignUp={vi.fn()} onSignOut={vi.fn()} />);
    expect(screen.queryByRole("link", { name: "Administrar" })).toBeNull();

    rerender(<Header user={{ ...user, role: "ADMIN" }} onSignIn={vi.fn()} onSignUp={vi.fn()} onSignOut={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Administrar" }).getAttribute("href")).toBe("/admin");
  });

  it("renders empty and selected beach details, including missing values", () => {
    const { rerender } = render(<BeachDetails />);
    expect(screen.getByText("Selecciona una playa en el listado o en el mapa para ver sus detalles.")).toBeTruthy();

    useBeaches.setState({ selected: beach });
    rerender(<BeachDetails />);
    expect(screen.getByRole("heading", { name: beach.name })).toBeTruthy();
    expect(screen.getByText("Arena")).toBeTruthy();
    expect(screen.getByText("Buena")).toBeTruthy();
    expect(screen.getAllByText("Sin datos")).toHaveLength(3);
    expect(screen.getAllByText("Sí").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No").length).toBeGreaterThan(0);
  });

  it("selects a ranked beach and tracks pointer hover", () => {
    useBeaches.setState({ beaches: [beach] });
    render(<BeachRanking />);
    const beachCard = screen.getByRole("article");

    fireEvent.mouseEnter(beachCard);
    expect(useBeaches.getState().hovered).toBe(beach.slug);
    fireEvent.click(beachCard);
    expect(useBeaches.getState().selected).toEqual(beach);
    fireEvent.mouseLeave(beachCard);
    expect(useBeaches.getState().hovered).toBeNull();
  });

  it("shows the current waves, wind and water temperature of each ranked beach", () => {
    useBeaches.setState({ beaches: [{ ...beach, current }] });
    render(<BeachRanking />);

    // Cada dato va junto a su etiqueta (oculta a la vista, la lee el lector de pantalla)
    const item = (label: string) => screen.getByText(label).closest("div")?.textContent;
    expect(item("Oleaje")).toBe("Oleaje0,4m");
    expect(item("Viento")).toBe("Viento9km/h");
    expect(item("Agua")).toBe("Agua22°C");
  });

  it("shows the best beach first, explained, and the others below with a summary line", () => {
    const rough = { ...beach, slug: "brava", name: "Playa Brava", current: { ...current, waveHeight: 2.5 } };
    const calm = { ...beach, slug: "mansa", name: "Playa Mansa", current };
    useBeaches.setState({ beaches: [rough, calm] });
    render(<BeachRanking />);

    // "Tu mejor opción": puntuación, etiqueta y todos los motivos
    const best = screen.getByRole("region", { name: "Tu mejor opción" });
    expect(within(best).getByRole("heading", { name: "Playa Mansa" })).toBeTruthy();
    expect(best.textContent).toContain("100");
    expect(best.textContent).toContain("Ideal hoy");
    expect(within(best).getByText("Mar en calma (0,4 m)")).toBeTruthy();
    expect(within(best).getByRole("link", { name: "Cómo llegar" }).getAttribute("href")).toContain("destination=28.1,-16.7");

    // "Otras buenas opciones": el resto, con su primer aviso
    const [, other] = screen.getAllByRole("article");
    expect(other?.textContent).toContain("Playa Brava");
    expect(other?.textContent).toContain("60");
    expect(other?.textContent).toContain("Oleaje de 2,5 m");
  });

  it("turns a plan on and off from the header", () => {
    render(<Header user={null} onSignIn={vi.fn()} onSignUp={vi.fn()} onSignOut={vi.fn()} />);
    const calmChip = screen.getByRole("button", { name: "Bañarme tranquilo" });

    expect(calmChip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(calmChip);
    expect(calmChip.getAttribute("aria-pressed")).toBe("true");
    expect(usePreferences.getState().guest.plans).toEqual(["calm"]);

    fireEvent.click(calmChip);
    expect(usePreferences.getState().guest.plans).toEqual([]);
  });

  it("reorders the ranking with the chosen plans", () => {
    // Sin planes, 0,8 m está dentro del límite por defecto (1 m) y empatan: orden por nombre.
    // Con "Bañarme tranquilo" (límite 0,5 m), la de 0,8 m baja.
    const gentle = { ...beach, slug: "a", name: "A Playa suave", current: { ...current, waveHeight: 0.8 } };
    const flat = { ...beach, slug: "b", name: "B Playa plana", current: { ...current, waveHeight: 0.3 } };
    useBeaches.setState({ beaches: [gentle, flat] });
    render(<BeachRanking />);
    const names = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);

    expect(names()).toEqual(["A Playa suave", "B Playa plana"]);
    act(() => usePreferences.getState().togglePlan("calm"));
    expect(names()).toEqual(["B Playa plana", "A Playa suave"]);
  });

  it("explains an empty ranking when no beach meets a must-have", () => {
    useBeaches.setState({ beaches: [{ ...beach, isAccessible: false }] });
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["accessible"] } });
    render(<BeachRanking />);

    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.getByText(/Ninguna playa cumple lo que buscas/)).toBeTruthy();
  });

  it("shows a dash when there are no conditions yet", () => {
    useBeaches.setState({ beaches: [{ ...beach, current: null }] });
    render(<BeachRanking />);

    for (const label of ["Oleaje", "Viento", "Agua"]) {
      expect(screen.getByText(label).closest("div")?.textContent).toBe(`${label}–`);
    }
  });

  it("renders loading and error feedback in the ranking", () => {
    useBeaches.setState({ loading: true, error: "No se pudieron cargar las playas" });
    render(<BeachRanking />);

    expect(screen.getByText("Cargando playas…")).toBeTruthy();
    expect(screen.getByText("No se pudieron cargar las playas")).toBeTruthy();
  });

  it("validates signup confirmation before making a request", async () => {
    const onAuthenticated = vi.fn();
    const onClose = vi.fn();
    render(<AuthPage initialMode="signup" onAuthenticated={onAuthenticated} onClose={onClose} />);

    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText(/^Contraseña/), { target: { value: "secret123" } });
    fireEvent.change(screen.getByLabelText("Repite la contraseña"), { target: { value: "different1" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Las contraseñas no coinciden");
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it("submits sign-in and reports a request error", async () => {
    const onAuthenticated = vi.fn();
    const signInSpy = vi.spyOn(auth, "signIn").mockRejectedValue(new Error("Acceso denegado"));
    render(<AuthPage initialMode="signin" onAuthenticated={onAuthenticated} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText("Contraseña", { exact: true }), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Acceso denegado");
    expect(onAuthenticated).not.toHaveBeenCalled();
    expect(signInSpy).toHaveBeenCalled();
  });

  it("submits signup and closes the dialog", async () => {
    const signUpSpy = vi.spyOn(auth, "signUp").mockResolvedValue(user);
    const onAuthenticated = vi.fn();
    const onClose = vi.fn();
    render(<AuthPage initialMode="signup" onAuthenticated={onAuthenticated} onClose={onClose} />);

    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText(/^Contraseña/), { target: { value: "secret123" } });
    fireEvent.change(screen.getByLabelText("Repite la contraseña"), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith(user, "signup"));
    expect(signUpSpy).toHaveBeenCalledWith("Ana", user.email, "secret123");
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("loads the main page and exposes its authentication actions", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onSignIn = vi.fn();
    const onSignUp = vi.fn();

    render(<Mainpage user={null} onSignIn={onSignIn} onSignUp={onSignUp} onSignOut={vi.fn()} />);

    expect(screen.getByTestId("map-view")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(onSignUp).toHaveBeenCalledOnce();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/beaches"));
  });
});
