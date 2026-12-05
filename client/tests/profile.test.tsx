import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signOut, type AuthUser } from "../src/auth";
import FavoriteButton from "../src/components/FavoriteButton";
import ProfilePage from "../src/pages/ProfilePage";
import { useBeaches } from "../src/store/beaches";
import { useFavorites } from "../src/store/favorites";
import { emptyPreferences, usePreferences } from "../src/store/preferences";
import { useSession } from "../src/store/session";
import type { Beach } from "../src/types";

vi.mock("../src/auth", () => ({ getCurrentUser: vi.fn(), signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn() }));

const user: AuthUser = { id: 1, name: "Ana López", email: "ana@example.com", role: "USER", createdAt: "2026-10-15T10:00:00.000Z" };

function makeBeach(slug: string, name: string, overrides: Partial<Beach> = {}): Beach {
  return {
    id: 1, name, slug, municipality: "Adeje", latitude: 28.1, longitude: -16.7, orientation: null, surface: "SAND",
    hasLifeguard: true, isAccessible: true, calmWater: true, surfSpot: false, nudism: false, waterQuality: "GOOD",
    hasParking: true, hasShowers: true, hasBeachBar: true, allowsDogs: false, blueFlag: true,
    photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null, current: null, reports: [],
    ...overrides,
  };
}

// fetch falso: responde lo que se le pase y guarda las peticiones
function stubApi(body: unknown = {}, status = 200) {
  const fetchMock = vi.fn(async () => new Response(status === 204 ? null : JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderProfile(path = "/perfil", sessionUser: AuthUser | null = user) {
  const onSignIn = vi.fn();
  const onSignOut = vi.fn();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ProfilePage onSignIn={onSignIn} onSignOut={onSignOut} onSignUp={vi.fn()} user={sessionUser} />} path="/perfil/:section?" />
        <Route element={<p>Inicio</p>} path="/" />
      </Routes>
    </MemoryRouter>,
  );
  return { onSignIn, onSignOut };
}

beforeEach(() => {
  useBeaches.setState({
    beaches: [makeBeach("el-duque", "El Duque"), makeBeach("benijo", "Benijo", { hasLifeguard: false })],
    loading: false, error: null,
  });
  usePreferences.setState({ guest: emptyPreferences, account: { ...emptyPreferences }, onboarded: true, error: null });
  useFavorites.setState({ slugs: [], error: null });
  useSession.setState({ user, status: "ready", authMode: null });
  stubApi([]); // por defecto, la API responde una lista vacía (GET /reports/mine al abrir el perfil)
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("ProfilePage", () => {
  it("asks to sign in when there is no session", () => {
    usePreferences.setState({ account: null });
    const { onSignIn } = renderProfile("/perfil", null);

    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Iniciar sesión" }));
    expect(onSignIn).toHaveBeenCalled();
  });

  it("shows who you are and the sections of the profile", () => {
    renderProfile();

    expect(screen.getByText("Ana López")).toBeTruthy();
    expect(screen.getByText("En Jable desde octubre de 2026")).toBeTruthy();
    const menu = screen.getByRole("navigation", { name: "Secciones del perfil" });
    expect(within(menu).getAllByRole("link").map((l) => l.textContent)).toEqual(["Preferencias", "Favoritas", "Mis reportes", "Cuenta"]);
  });

  it("edits the preferences as a draft and saves only what changed", async () => {
    const fetchMock = stubApi({ ...emptyPreferences, maxWaveHeight: 0.8, needsDogs: true });
    renderProfile();

    expect((screen.getByRole("button", { name: "Guardar cambios" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Ola máxima"), { target: { value: "0.8" } });
    fireEvent.click(screen.getByRole("switch", { name: "Se admiten perros" }));
    expect(screen.getByText("Tienes cambios sin guardar")).toBeTruthy();
    expect(usePreferences.getState().account?.needsDogs).toBe(false); // aún no se ha guardado

    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Cambios guardados")).toBeTruthy();
    const patch = (fetchMock.mock.calls as unknown as [string, RequestInit?][]).find(([, init]) => init?.method === "PATCH")!;
    expect(JSON.parse(String(patch[1]!.body))).toEqual({ maxWaveHeight: 0.8, needsDogs: true });
    expect(usePreferences.getState().account).toMatchObject({ maxWaveHeight: 0.8, needsDogs: true });
  });

  it("discards the draft", () => {
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Surf o bodyboard" }));
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));

    expect(screen.queryByText("Tienes cambios sin guardar")).toBeNull();
    expect(screen.getByRole("button", { name: "Surf o bodyboard" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("previews the ranking with the unsaved changes", () => {
    renderProfile();
    const preview = () => screen.getByRole("region", { name: "Así quedan tus playas hoy" });
    expect(within(preview()).getByText("Benijo")).toBeTruthy();

    // Socorrista imprescindible: Benijo no tiene, así que sale de la vista previa
    fireEvent.click(screen.getByRole("switch", { name: "Socorrista" }));

    expect(within(preview()).queryByText("Benijo")).toBeNull();
    expect(within(preview()).getByText("Con los cambios sin guardar")).toBeTruthy();
  });

  it("lists the favorites with their score of today", () => {
    useFavorites.setState({ slugs: ["el-duque"] });
    renderProfile("/perfil/favoritas");

    expect(screen.getByRole("heading", { level: 1, name: "Tus favoritas" })).toBeTruthy();
    const list = within(screen.getByRole("main")).getAllByRole("list")[0]!;
    expect(within(list).getByRole("link", { name: "El Duque" }).getAttribute("href")).toBe("/playas/el-duque");
    expect(within(list).getByText(/Buena opción/)).toBeTruthy(); // sin datos del mar: 60 puntos
  });

  it("shows the account data", () => {
    renderProfile("/perfil/cuenta");
    expect(screen.getByText("ana@example.com")).toBeTruthy();
    expect(screen.getByText("Usuario")).toBeTruthy();
  });

  it("lists your reports, active and expired, and sums them up in the side card", async () => {
    const now = Date.now();
    const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
    stubApi([
      { id: 2, type: "JELLYFISH", level: 2, comment: "En las rocas", createdAt: hoursAgo(1), expiresAt: hoursAgo(-5), beach: { name: "El Duque", slug: "el-duque" }, usefulCount: 3 },
      { id: 1, type: "PARKING_FULL", level: null, comment: null, createdAt: hoursAgo(30), expiresAt: hoursAgo(28), beach: { name: "Benijo", slug: "benijo" }, usefulCount: 1 },
    ]);
    renderProfile("/perfil/reportes");

    expect(screen.getByRole("heading", { level: 1, name: "Mis reportes" })).toBeTruthy();
    const list = (await screen.findByText("Vigente")).closest("ul")!;
    expect(within(list).getByRole("link", { name: "El Duque" }).getAttribute("href")).toBe("/playas/el-duque");
    expect(within(list).getByText("Caducado")).toBeTruthy();
    expect(within(list).getByText(/Útil para 3 personas/)).toBeTruthy();

    const card = screen.getByRole("region", { name: "Tus reportes" });
    expect(within(card).getByText("2")).toBeTruthy(); // enviados
    expect(within(card).getByText("4")).toBeTruthy(); // veces útiles
    expect(within(card).getByText("El último: medusas: bastantes en El Duque, hace 1 h.")).toBeTruthy();
  });

  it("invites you to send your first report", async () => {
    renderProfile("/perfil/reportes");
    expect(await screen.findByText(/Aún no has enviado reportes. En la ficha/)).toBeTruthy();
  });

  it("sends an unknown section back to the preferences", () => {
    renderProfile("/perfil/otra-cosa");
    expect(screen.getByRole("heading", { level: 1, name: "Tus preferencias" })).toBeTruthy();
  });
});

describe("favorites", () => {
  it("opens the sign-in when there is no session", () => {
    useSession.setState({ user: null });
    render(<FavoriteButton slug="el-duque" />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar en favoritas" }));

    expect(useSession.getState().authMode).toBe("signin");
  });

  it("saves and removes a favorite, marking it at once", async () => {
    const fetchMock = stubApi(null, 204);
    render(<FavoriteButton slug="el-duque" variant="full" />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("button", { name: "Guardada" }).getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].method).toBe("PUT");

    fireEvent.click(screen.getByRole("button", { name: "Guardada" }));
    await waitFor(() => expect(useFavorites.getState().slugs).toEqual([]));
    expect((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].method).toBe("DELETE");
  });

  it("undoes the change if the server fails", async () => {
    stubApi({ error: "fallo" }, 500);

    await act(() => useFavorites.getState().toggle("el-duque"));

    expect(useFavorites.getState().slugs).toEqual([]);
    expect(useFavorites.getState().error).toBe("No se pudo actualizar tus favoritas");
  });
});

describe("session store", () => {
  it("uploads the browser preferences when a new account is created, then loads the account", async () => {
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["kids"] }, account: null });
    const fetchMock = stubApi({ ...emptyPreferences, plans: ["kids"] });
    useSession.setState({ user: null, authMode: "signup" });

    await useSession.getState().signedIn(user, true);

    const methods = fetchMock.mock.calls.map((c) => (c as unknown as [string, RequestInit])[1]?.method ?? "GET");
    expect(methods[0]).toBe("PATCH"); // primero sube las del navegador
    expect(useSession.getState()).toMatchObject({ user, authMode: null });
    expect(usePreferences.getState().account?.plans).toEqual(["kids"]);
  });

  it("does not upload anything when signing in to an existing account", async () => {
    const fetchMock = stubApi({ ...emptyPreferences });

    await useSession.getState().signedIn(user, false);

    const methods = fetchMock.mock.calls.map((c) => (c as unknown as [string, RequestInit])[1]?.method ?? "GET");
    expect(methods).not.toContain("PATCH");
  });

  it("forgets the account preferences and favorites when signing out", async () => {
    usePreferences.setState({ guest: { ...emptyPreferences, plans: ["surf"] } });
    useFavorites.setState({ slugs: ["el-duque"] });
    vi.mocked(signOut).mockResolvedValue();

    await useSession.getState().signOut();

    expect(useSession.getState().user).toBeNull();
    expect(usePreferences.getState().account).toBeNull();
    expect(usePreferences.getState().guest.plans).toEqual(["surf"]);
    expect(useFavorites.getState().slugs).toEqual([]);
  });
});
