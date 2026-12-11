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

// Tipos de reporte (los del servidor)
export type ReportType =
  | "RED_FLAG" | "YELLOW_FLAG" | "GREEN_FLAG" | "JELLYFISH" | "CROWDED" | "PARKING_FULL"
  | "ROUGH_SEA" | "STRONG_CURRENT" | "DIRTY" | "ALL_GOOD" | "OTHER";

// Resumen de un reporte vigente (lo que trae GET /beaches para el ranking)
export interface ReportSummary {
  type: ReportType;
  level: number | null; // medusas: 1 alguna suelta, 2 bastantes, 3 muchas
  createdAt: string;
}

// Un reporte completo (GET /beaches/:slug/reports)
export interface Report extends ReportSummary {
  id: number;
  comment: string | null;
  expiresAt: string;
  author: string;       // "Carla R."
  usefulCount: number;
  votedByMe: boolean;
  mine: boolean;
}

// Un reporte propio (GET /reports/mine), vigente o caducado
export interface MyReport extends ReportSummary {
  id: number;
  comment: string | null;
  expiresAt: string;
  beach: { name: string; slug: string };
  usefulCount: number;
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
  reports: ReportSummary[];   // reportes vigentes, del más reciente al más antiguo
}

export type Island =
  | "TENERIFE" | "GRAN_CANARIA" | "LANZAROTE" | "FUERTEVENTURA" | "LA_PALMA" | "LA_GOMERA" | "EL_HIERRO" | "LA_GRACIOSA";

// Una playa completa tal como está en la BD (GET /beaches/:slug y respuestas de /admin/beaches).
// La usa el panel de administración, que también edita el osmId, la isla y el punto de oleaje
export interface AdminBeach extends Omit<Beach, "current" | "reports"> {
  osmId: string;
  island: Island;
  marineLatitude: number | null;
  marineLongitude: number | null;
}
