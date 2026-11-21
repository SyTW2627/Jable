// Recomendador v1: puntúa cada playa de 0 a 100 según las preferencias y las condiciones de esta hora.
// TDD: primero los tests (recommender.test.ts), después la implementación.
/* eslint-disable @typescript-eslint/no-unused-vars -- esqueleto del commit en rojo: se quita al implementar */
import type { Beach, Conditions, Preferences } from "./types";

export interface Recommendation {
  score: number;      // 0–100
  reasons: string[];  // por qué encaja
  warnings: string[]; // qué conviene tener en cuenta
  excluded: boolean;  // no cumple un imprescindible: no sale en el ranking
}

export interface RankedBeach {
  beach: Beach;
  recommendation: Recommendation;
}

// Preferencias de quien no ha elegido nada
export const defaultPreferences: Preferences = {
  maxWaveHeight: null,
  maxWindSpeed: null,
  minWaterTemperature: null,
  preferredSurface: null,
  wantsCalmWater: false,
  wantsSurf: false,
  needsAccessible: false,
  needsLifeguard: false,
  wantsNudism: false,
  wantsBlueFlag: false,
  wantsBeachBar: false,
};

export function score(_beach: Beach, _preferences: Preferences, _conditions: Conditions | null): Recommendation {
  throw new Error("Sin implementar");
}

export function rankBeaches(_beaches: Beach[], _preferences: Preferences): RankedBeach[] {
  throw new Error("Sin implementar");
}
