// Peticiones a la API que necesitan sesión (preferencias y favoritas).
// Como en auth.ts: credentials "include" para que el navegador envíe la cookie de sesión.
import type { Preferences } from "./types";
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
