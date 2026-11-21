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

// Paso 2 de la bienvenida: lo que no puede faltar.
// El socorrista es imprescindible (deja fuera las playas que no lo tienen);
// el resto suma puntos a las playas que lo tienen.
export type ExtraId = "lifeguard" | "blueFlag" | "beachBar" | "nudism";

export interface Extra {
  id: ExtraId;
  label: string;
  description: string;
  preferences: Partial<Preferences>;
}

export const extras: Extra[] = [
  { id: "lifeguard", label: "Socorrista", description: "Solo playas vigiladas", preferences: { needsLifeguard: true } },
  { id: "blueFlag", label: "Bandera azul", description: "Calidad y servicios", preferences: { wantsBlueFlag: true } },
  { id: "beachBar", label: "Chiringuito", description: "Algo de comer cerca", preferences: { wantsBeachBar: true } },
  { id: "nudism", label: "Nudismo", description: "Playas nudistas", preferences: { wantsNudism: true } },
];

// El límite más estricto de los dos (null = sin límite)
function stricter(a: number | null, b: number | null | undefined, pick: (x: number, y: number) => number) {
  if (b == null) return a;
  return a === null ? b : pick(a, b);
}

// Junta los planes (y los imprescindibles) elegidos en unas preferencias:
// en los límites gana el más estricto y los deseos se suman (si uno lo pide, se pide)
export function preferencesFromPlans(planIds: PlanId[], extraIds: ExtraId[] = []): Preferences {
  const result: Preferences = { ...defaultPreferences };
  const chosen = [
    ...plans.filter((plan) => planIds.includes(plan.id)),
    ...extras.filter((extra) => extraIds.includes(extra.id)),
  ];

  for (const { preferences: p } of chosen) {
    result.maxWaveHeight = stricter(result.maxWaveHeight, p.maxWaveHeight, Math.min);
    result.maxWindSpeed = stricter(result.maxWindSpeed, p.maxWindSpeed, Math.min);
    result.minWaterTemperature = stricter(result.minWaterTemperature, p.minWaterTemperature, Math.max);
    result.preferredSurface = p.preferredSurface ?? result.preferredSurface;
    result.wantsCalmWater ||= p.wantsCalmWater ?? false;
    result.wantsSurf ||= p.wantsSurf ?? false;
    result.needsAccessible ||= p.needsAccessible ?? false;
    result.needsLifeguard ||= p.needsLifeguard ?? false;
    result.wantsNudism ||= p.wantsNudism ?? false;
    result.wantsBlueFlag ||= p.wantsBlueFlag ?? false;
    result.wantsBeachBar ||= p.wantsBeachBar ?? false;
  }

  return result;
}
