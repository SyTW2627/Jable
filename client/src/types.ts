export type Surface = "SAND" | "PEBBLES" | "ROCK" | "MIXED";
export type WaterQuality = "EXCELLENT" | "GOOD" | "SUFFICIENT" | "POOR";

// Una hora de condiciones del mar (datos de Open-Meteo guardados por el servidor).
// Cualquier valor puede ser null si la fuente no lo dio.
export interface Conditions {
  time: string;              // hora en UTC (ISO 8601)
  waveHeight: number | null; // m
  wavePeriod: number | null; // s
  waveDirection: number | null; // grados, de dónde viene
  windSpeed: number | null;  // km/h
  windGusts: number | null;  // km/h
  windDirection: number | null; // grados, de dónde viene
  waterTemperature: number | null; // °C
  airTemperature: number | null;   // °C
  uvIndex: number | null;
  cloudCover: number | null; // %
  fetchedAt: string;         // cuándo lo guardó el servidor
}

// Preferencias del usuario (mismos campos que GET /preferences).
// En los números, null = sin límite (el recomendador usa un valor por defecto)
export interface Preferences {
  maxWaveHeight: number | null;       // m
  maxWindSpeed: number | null;        // km/h
  minWaterTemperature: number | null; // °C
  preferredSurface: Surface | null;
  wantsCalmWater: boolean;
  wantsSurf: boolean;
  needsAccessible: boolean; // imprescindible
  needsLifeguard: boolean;  // imprescindible
  wantsNudism: boolean;
  wantsBlueFlag: boolean;
  wantsBeachBar: boolean;
  needsParking: boolean;    // imprescindible
  needsDogs: boolean;       // imprescindible: se admiten perros
}

// Lo que devuelve GET /beaches. null = no lo sabemos
export interface Beach {
  id: number;
  name: string;
  slug: string;
  municipality: string;
  latitude: number;
  longitude: number;
  orientation: number | null;
  surface: Surface | null;
  hasLifeguard: boolean | null;
  isAccessible: boolean | null;
  calmWater: boolean | null;
  surfSpot: boolean | null;
  nudism: boolean | null;
  waterQuality: WaterQuality | null;
  hasParking: boolean | null;
  hasShowers: boolean | null;
  hasBeachBar: boolean | null;
  allowsDogs: boolean | null;
  blueFlag: boolean | null;
  // Foto de Wikimedia Commons (todo null si la playa no tiene). Hay que mostrar autor, licencia y enlaces
  photoUrl: string | null;
  photoAuthor: string | null;
  photoLicense: string | null;
  photoLicenseUrl: string | null;
  photoSource: string | null; // página del archivo en Commons
  current: Conditions | null; // condiciones de esta hora (null si aún no hay datos)
}
