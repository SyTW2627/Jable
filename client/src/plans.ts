// Planes del recomendador: preajustes de preferencias ("Bañarme tranquilo" = ola máxima 0,5 m…).
// Van en el código, no en la base de datos: lo que se guarda es qué planes ha elegido el usuario.
import { defaultPreferences } from "./recommender";
import type { Preferences } from "./types";

export type PlanId = "calm" | "surf" | "kids" | "accessible";

export interface Plan {
  id: PlanId;
  label: string;
  description: string;
  preferences: Partial<Preferences>;
}

export const plans: Plan[] = [
  {
    id: "calm",
    label: "Bañarme tranquilo",
    description: "Poca ola y agua tranquila",
    preferences: { maxWaveHeight: 0.5, wantsCalmWater: true },
  },
  {
    id: "surf",
    label: "Surf o bodyboard",
    description: "Olas de 1 a 2,5 m",
    preferences: { wantsSurf: true },
  },
  {
    id: "kids",
    label: "Ir con niños",
    description: "Orilla suave y socorrista",
    preferences: { maxWaveHeight: 0.5, wantsCalmWater: true, needsLifeguard: true },
  },
  {
    id: "accessible",
    label: "Accesible",
    description: "Solo playas con acceso adaptado",
    preferences: { needsAccessible: true },
  },
];

// Características que el usuario puede pedir (bienvenida y perfil).
// Las imprescindibles dejan fuera las playas que seguro no las tienen;
// las demás solo suman puntos a las que las tienen.
export type FeatureField =
  | "needsLifeguard" | "needsAccessible" | "needsParking" | "needsDogs"
  | "wantsBlueFlag" | "wantsBeachBar" | "wantsNudism";

export interface FeatureOption {
  field: FeatureField;
  label: string;
  description: string;
  mustHave: boolean;
}

export const featureOptions: FeatureOption[] = [
  { field: "needsLifeguard", label: "Socorrista", description: "Solo playas vigiladas", mustHave: true },
  { field: "needsAccessible", label: "Acceso adaptado", description: "Accesible en silla de ruedas", mustHave: true },
  { field: "needsParking", label: "Aparcamiento cerca", description: "Con sitio para dejar el coche", mustHave: true },
  { field: "needsDogs", label: "Se admiten perros", description: "Para ir con tu perro", mustHave: true },
  { field: "wantsBlueFlag", label: "Bandera azul", description: "Calidad y servicios", mustHave: false },
  { field: "wantsBeachBar", label: "Chiringuito", description: "Algo de comer cerca", mustHave: false },
  { field: "wantsNudism", label: "Nudismo", description: "Playas nudistas", mustHave: false },
];

// El límite más estricto de los dos (null = sin límite)
function stricter(a: number | null, b: number | null | undefined, pick: (x: number, y: number) => number) {
  if (b == null) return a;
  return a === null ? b : pick(a, b);
}

// Aplica los planes elegidos sobre las preferencias guardadas del usuario (base):
// en los límites gana el más estricto y los deseos se suman (si uno lo pide, se pide)
export function preferencesFromPlans(planIds: PlanId[], base: Preferences = defaultPreferences): Preferences {
  const result: Preferences = { ...defaultPreferences, ...base };

  for (const { preferences: p } of plans.filter((plan) => planIds.includes(plan.id))) {
    result.maxWaveHeight = stricter(result.maxWaveHeight, p.maxWaveHeight, Math.min);
    result.maxWindSpeed = stricter(result.maxWindSpeed, p.maxWindSpeed, Math.min);
    result.minWaterTemperature = stricter(result.minWaterTemperature, p.minWaterTemperature, Math.max);
    result.preferredSurface = p.preferredSurface ?? result.preferredSurface;
    result.wantsCalmWater ||= p.wantsCalmWater ?? false;
    result.wantsSurf ||= p.wantsSurf ?? false;
    result.needsAccessible ||= p.needsAccessible ?? false;
    result.needsLifeguard ||= p.needsLifeguard ?? false;
  }

  return result;
}
