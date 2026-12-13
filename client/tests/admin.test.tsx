import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../src/auth";
import AdminPage from "../src/pages/AdminPage";
import { useBeaches } from "../src/store/beaches";
import type { AdminBeach, Beach } from "../src/types";

vi.mock("../src/auth", () => ({ getCurrentUser: vi.fn(), signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn() }));
// Leaflet no se puede pintar en jsdom: un botón simula el clic en el mapa
vi.mock("../src/components/LocationPicker", () => ({
  default: ({ onPick }: { onPick: (lat: number, lon: number) => void }) => (
    <button onClick={() => onPick(28.0441234, -16.5371234)} type="button">Clic en el mapa</button>
  ),
}));

const admin: AuthUser = { id: 1, name: "Jose", email: "jose@jable.com", role: "ADMIN" };
const user: AuthUser = { id: 2, name: "Ana", email: "ana@example.com", role: "USER" };

const duque: AdminBeach = {
  id: 5, osmId: "way/123", name: "El Duque", slug: "el-duque", island: "TENERIFE", municipality: "Adeje",
  latitude: 28.09, longitude: -16.74, marineLatitude: null, marineLongitude: null, orientation: 230, surface: "SAND",
  hasLifeguard: true, isAccessible: null, calmWater: true, surfSpot: false, nudism: false, waterQuality: "GOOD",
  hasParking: true, hasShowers: true, hasBeachBar: true, allowsDogs: false, blueFlag: true,
  photoUrl: null, photoAuthor: null, photoLicense: null, photoLicenseUrl: null, photoSource: null,
};
const listed: Beach = { ...duque, current: null, reports: [] };

// fetch falso por método y ruta ("POST /admin/beaches"); lo demás responde []
function stubApi(routes: Record<string, { status?: number; body: unknown }>) {
  const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${new URL(String(url)).pathname}`;
    const route = routes[key] ?? { body: [] };
    return new Response(JSON.stringify(route.body), { status: route.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAdmin(path = "/admin", sessionUser: AuthUser | null = admin) {
  const page = <AdminPage onSignIn={vi.fn()} onSignOut={vi.fn()} onSignUp={vi.fn()} user={sessionUser} />;
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={page} path="/admin" />
        <Route element={page} path="/admin/playas/:slug" />
      </Routes>
    </MemoryRouter>,
  );
}

function sentBody(fetchMock: ReturnType<typeof stubApi>, method: string) {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === method);
  return JSON.parse(String(call?.[1]?.body));
}

beforeEach(() => {
  useBeaches.setState({ beaches: [listed], loading: false, error: null });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AdminPage", () => {
  it("is only for administrators", () => {
    stubApi({});
    renderAdmin("/admin", user);
    expect(screen.getByText("Esta página es solo para administradores.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Añadir playa" })).toBeNull();
  });

  it("asks to sign in without a session", () => {
    stubApi({});
    renderAdmin("/admin", null);
    expect(within(screen.getByRole("main")).getByRole("button", { name: "Iniciar sesión" })).toBeTruthy();
  });

  it("adds a beach placed on the map and links to its page", async () => {
    const created = { ...duque, id: 41, name: "El Médano", slug: "el-medano", osmId: "manual/el-medano" };
    const fetchMock = stubApi({
      "POST /admin/beaches": { status: 201, body: created },
      "GET /beaches/el-medano": { body: created },
    });
    renderAdmin();

    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "El Médano" } });
    fireEvent.change(screen.getByLabelText("Municipio"), { target: { value: "Granadilla de Abona" } });
    fireEvent.click(screen.getByRole("button", { name: "Clic en el mapa" }));
    expect((screen.getByLabelText("Latitud") as HTMLInputElement).value).toBe("28.04412");
    fireEvent.change(screen.getByLabelText("Socorrista"), { target: { value: "true" } });
    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Añadir playa" }));

    expect(await screen.findByText("Playa añadida: El Médano.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ver ficha/ }).getAttribute("href")).toBe("/playas/el-medano");
    expect(sentBody(fetchMock, "POST")).toEqual({
      name: "El Médano", municipality: "Granadilla de Abona", island: "TENERIFE",
      latitude: 28.04412, longitude: -16.53712, hasLifeguard: true,
    });
    // Tras crearla se pasa a editarla
    expect(await screen.findByRole("button", { name: "Guardar cambios" })).toBeTruthy();
  });

  it("shows what is missing before sending, and the server's reason if it refuses", async () => {
    const fetchMock = stubApi({ "POST /admin/beaches": { status: 409, body: { error: "Ya hay una playa con ese nombre" } } });
    renderAdmin();
    const submit = within(screen.getByRole("main")).getByRole("button", { name: "Añadir playa" });

    fireEvent.click(submit);
    expect(screen.getByRole("alert").textContent).toContain("Falta el nombre");
    expect(fetchMock).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: "POST" }));

    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "El Duque" } });
    fireEvent.change(screen.getByLabelText("Municipio"), { target: { value: "Adeje" } });
    fireEvent.change(screen.getByLabelText("Latitud"), { target: { value: "28,09" } });
    fireEvent.change(screen.getByLabelText("Longitud"), { target: { value: "-16,74" } });
    fireEvent.click(submit);

    expect(await screen.findByText("Ya hay una playa con ese nombre")).toBeTruthy();
  });

  it("edits a beach sending only what changed", async () => {
    const fetchMock = stubApi({
      "GET /beaches/el-duque": { body: duque },
      "PATCH /admin/beaches/el-duque": { body: { ...duque, orientation: 200 } },
    });
    renderAdmin("/admin/playas/el-duque");

    expect(await screen.findByRole("heading", { name: "Editar El Duque" })).toBeTruthy();
    expect((await screen.findByLabelText("Orientación") as HTMLInputElement).value).toBe("230");
    expect(screen.getByLabelText("Identificador de OpenStreetMap").getAttribute("readonly")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("alert").textContent).toContain("No has cambiado nada");

    fireEvent.change(screen.getByLabelText("Orientación"), { target: { value: "200" } });
    fireEvent.change(screen.getByLabelText("Acceso adaptado"), { target: { value: "false" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Cambios guardados en El Duque.")).toBeTruthy();
    expect(sentBody(fetchMock, "PATCH")).toEqual({ orientation: 200, isAccessible: false });
  });

  it("says so if the beach cannot be loaded, and filters the list", async () => {
    stubApi({ "GET /beaches/el-duque": { status: 500, body: {} } });
    renderAdmin("/admin/playas/el-duque");

    expect(await screen.findByText("No se pudo cargar la playa.")).toBeTruthy();
    const list = screen.getByRole("navigation", { name: "Playas" });
    expect(within(list).getByRole("link", { name: /El Duque/ }).getAttribute("aria-current")).toBe("page");

    fireEvent.change(screen.getByPlaceholderText("Buscar playa"), { target: { value: "benijo" } });
    expect(within(list).queryByRole("link")).toBeNull();
  });
});

describe("photo of the beach", () => {
  const photo = () => new File([new Uint8Array([0xff, 0xd8, 0xff])], "playa.jpg", { type: "image/jpeg" });

  it("uploads the chosen file and shows it, and the URL goes with the beach", async () => {
    const fetchMock = stubApi({ "POST /admin/photos": { status: 201, body: { url: "/uploads/abc.jpg" } } });
    renderAdmin();

    fireEvent.change(screen.getByLabelText("Elegir foto"), { target: { files: [photo()] } });

    const preview = await screen.findByRole("img", { name: "Foto de la playa" });
    expect(preview.getAttribute("src")).toBe("http://localhost:3000/uploads/abc.jpg");
    const upload = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/admin/photos"));
    expect(upload?.[1]?.headers).toMatchObject({ "Content-Type": "image/jpeg" });
    expect((screen.getByLabelText("O la dirección de la foto") as HTMLInputElement).value).toBe("/uploads/abc.jpg");

    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    expect(screen.queryByRole("img", { name: "Foto de la playa" })).toBeNull();
  });

  it("accepts a photo dropped on the zone", async () => {
    stubApi({ "POST /admin/photos": { status: 201, body: { url: "/uploads/abc.jpg" } } });
    renderAdmin();
    const zone = screen.getByRole("button", { name: /Arrastra una foto aquí/ });

    fireEvent.dragOver(zone);
    fireEvent.drop(zone, { dataTransfer: { files: [photo()] } });

    expect(await screen.findByRole("img", { name: "Foto de la playa" })).toBeTruthy();
  });

  it("rejects other files and photos over 5 MB before uploading, and shows upload errors", async () => {
    const fetchMock = stubApi({ "POST /admin/photos": { status: 400, body: { error: "El archivo tiene que ser una foto JPG, PNG o WebP" } } });
    renderAdmin();
    const choose = screen.getByLabelText("Elegir foto");

    fireEvent.change(choose, { target: { files: [new File(["hola"], "notas.txt", { type: "text/plain" })] } });
    expect(screen.getByRole("alert").textContent).toBe("Tiene que ser una foto JPG, PNG o WebP");

    const big = photo();
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    fireEvent.change(choose, { target: { files: [big] } });
    expect(screen.getByRole("alert").textContent).toBe("La foto puede ocupar como mucho 5 MB");
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("/admin/photos"), expect.anything());

    fireEvent.change(choose, { target: { files: [photo()] } });
    expect(await screen.findByText("El archivo tiene que ser una foto JPG, PNG o WebP")).toBeTruthy();
  });
});
