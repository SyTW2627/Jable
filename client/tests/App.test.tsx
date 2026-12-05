import { cleanup, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { getCurrentUser, signIn, signOut } from "../src/auth";
import { useBeaches } from "../src/store/beaches";
import { emptyPreferences, usePreferences } from "../src/store/preferences";
import { useFavorites } from "../src/store/favorites";
import { useSession } from "../src/store/session";

vi.mock("../src/auth", () => ({
  getCurrentUser: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

// Los componentes usan enlaces (react-router): en los tests van dentro de un MemoryRouter
const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

vi.mock("../src/components/MapView", () => ({
  default: () => <div data-testid="map-view" />,
}));

const user = { id: 7, name: "Ana", email: "ana@example.com", role: "user" };

// Estos tests son de la página principal: la bienvenida ya está hecha
beforeEach(() => {
  usePreferences.setState({ guest: emptyPreferences, account: null, onboarded: true });
  useSession.setState({ user: null, status: "loading", authMode: null });
  useFavorites.setState({ slugs: [] });
});

afterEach(() => {
  localStorage.clear();
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  useBeaches.setState({
    beaches: [],
    selected: null,
    hovered: null,
    loading: false,
    error: null,
  });
});

describe("App authentication flow", () => {
  it("opens sign-in, updates the header after login, and signs out", async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new Error("No session"));
    vi.mocked(signIn).mockResolvedValue(user);
    vi.mocked(signOut).mockResolvedValue();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 200 })));

    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "Iniciar sesión" }));
    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "secret123" } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByText("Hola, Ana")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeTruthy();
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("restores an existing session and clears it even when sign-out fails", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user);
    vi.mocked(signOut).mockRejectedValue(new Error("Network error"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 200 })));

    render(<App />);
    expect(await screen.findByText("Hola, Ana")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeTruthy();
  });
});

describe("App welcome", () => {
  it("shows the welcome on the first visit and the main page once it is finished", async () => {
    usePreferences.setState({ onboarded: false });
    vi.mocked(getCurrentUser).mockRejectedValue(new Error("No session"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 200 })));

    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "¿Qué plan tienes hoy?" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ver todas sin filtrar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "¿A qué playa voy hoy?" })).toBeTruthy();
  });
});
