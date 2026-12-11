// Peticiones a la API con la cookie de sesión (preferencias, favoritas, reportes y panel de administración).
// Como en auth.ts: credentials "include" para que el navegador envíe la cookie de sesión.
import type { AdminBeach, MyReport, Preferences, Report, ReportType } from "./types";
import type { PlanId } from "./plans";
import { defaultPreferences } from "./recommender";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

// Preferencias tal como se guardan (en el navegador o en la cuenta): las del recomendador más los planes
export type SavedPreferences = Preferences & { plans: PlanId[] };

async function call(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? `No se pudo completar la solicitud (HTTP ${response.status})`);
  }
  return response;
}

// Solo los campos que usa la app (el servidor también devuelve updatedAt)
const fields: (keyof SavedPreferences)[] = [
  "maxWaveHeight", "maxWindSpeed", "minWaterTemperature", "preferredSurface",
  "wantsCalmWater", "wantsSurf", "needsAccessible", "needsLifeguard",
  "wantsNudism", "wantsBlueFlag", "wantsBeachBar", "needsParking", "needsDogs", "plans",
];

const defaults: SavedPreferences = { ...defaultPreferences, plans: [] };

// Se queda con esos campos; si alguno no llega, usa su valor por defecto (null sí es un valor válido)
function pick(data: Record<string, unknown>) {
  return Object.fromEntries(
    fields.map((key) => [key, key in data ? data[key] : defaults[key]]),
  ) as unknown as SavedPreferences;
}

export async function getPreferences() {
  return pick(await (await call("/preferences")).json());
}

// Envía solo los campos que cambian
export async function patchPreferences(changes: Partial<SavedPreferences>) {
  return pick(await (await call("/preferences", { method: "PATCH", body: JSON.stringify(changes) })).json());
}

export async function getFavorites(): Promise<string[]> {
  return (await call("/favorites")).json();
}

export async function saveFavorite(slug: string) {
  await call(`/favorites/${encodeURIComponent(slug)}`, { method: "PUT" });
}

export async function removeFavorite(slug: string) {
  await call(`/favorites/${encodeURIComponent(slug)}`, { method: "DELETE" });
}

// Reportes vigentes de una playa (sin sesión también funciona; con sesión dice cuáles son tuyos)
export async function getBeachReports(slug: string): Promise<Report[]> {
  return (await call(`/beaches/${encodeURIComponent(slug)}/reports`)).json();
}

export interface NewReport {
  type: ReportType;
  level?: number | null;
  comment?: string | null;
}

export async function createReport(slug: string, report: NewReport): Promise<Report> {
  return (await call(`/beaches/${encodeURIComponent(slug)}/reports`, { method: "POST", body: JSON.stringify(report) })).json();
}

// Marca o desmarca "Útil"
export async function toggleUseful(id: number): Promise<{ usefulCount: number; votedByMe: boolean }> {
  return (await call(`/reports/${id}/useful`, { method: "POST" })).json();
}

export async function deleteReport(id: number) {
  await call(`/reports/${id}`, { method: "DELETE" });
}

export async function getMyReports(): Promise<MyReport[]> {
  return (await call("/reports/mine")).json();
}

// Panel de administración (solo ADMIN). La playa completa, con osmId, isla y punto de oleaje
export async function getAdminBeach(slug: string): Promise<AdminBeach> {
  return (await call(`/beaches/${encodeURIComponent(slug)}`)).json();
}

export async function createBeach(data: Record<string, unknown>): Promise<AdminBeach> {
  return (await call("/admin/beaches", { method: "POST", body: JSON.stringify(data) })).json();
}

// Solo los campos que cambian
export async function updateBeach(slug: string, changes: Record<string, unknown>): Promise<AdminBeach> {
  return (await call(`/admin/beaches/${encodeURIComponent(slug)}`, { method: "PATCH", body: JSON.stringify(changes) })).json();
}

// Sube una foto (el archivo tal cual, sin formulario multipart) y devuelve su dirección ("/uploads/….jpg")
export async function uploadPhoto(file: File): Promise<string> {
  const response = await call("/admin/photos", { method: "POST", body: file, headers: { "Content-Type": file.type } });
  return ((await response.json()) as { url: string }).url;
}

// Las fotos subidas desde el panel están en el servidor de la API, no en el del cliente
export function photoSrc(url: string) {
  return url.startsWith("/uploads/") ? `${API_URL}${url}` : url;
}
