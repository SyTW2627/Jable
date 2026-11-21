// Previsión horaria de Open-Meteo (sin clave). Atribución obligatoria en la web:
// "Datos meteorológicos: Open-Meteo (DWD)".
// - Marine API: oleaje y temperatura del agua. Usa la celda de mar más cercana
//   (~5–12 km de la orilla), así que es un dato de mar abierto.
// - Forecast API: viento, rachas, temperatura del aire, UV y nubosidad.
// Las dos aceptan varias coordenadas separadas por comas: una petición trae las 40 playas.

export const FORECAST_DAYS = 5;
const MARINE_URL = "https://marine-api.open-meteo.com/v1/marine";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT_MS = 20_000;

export interface BeachLocation {
  id: number;
  latitude: number;
  longitude: number;
  marineLatitude: number | null;
  marineLongitude: number | null;
}

type Series = (number | null)[];

export interface MarineResponse {
  hourly: {
    time: string[];
    wave_height: Series;
    wave_period: Series;
    wave_direction: Series;
    sea_surface_temperature: Series;
  };
}

export interface WeatherResponse {
  hourly: {
    time: string[];
    wind_speed_10m: Series;
    wind_gusts_10m: Series;
    wind_direction_10m: Series;
    temperature_2m: Series;
    uv_index: Series;
    cloud_cover: Series;
  };
}

// Una hora de una playa. Si una fuente falló, sus campos no aparecen (undefined)
// para no pisar con null los datos que ya teníamos en la BD.
export interface ConditionRow {
  beachId: number;
  time: Date;
  waveHeight?: number | null;
  wavePeriod?: number | null;
  waveDirection?: number | null;
  waterTemperature?: number | null;
  windSpeed?: number | null;
  windGusts?: number | null;
  windDirection?: number | null;
  airTemperature?: number | null;
  uvIndex?: number | null;
  cloudCover?: number | null;
}

// Pedimos las horas en UTC ("2026-11-21T13:00") y las convertimos a Date
function toUtcDate(time: string) {
  return new Date(`${time}Z`);
}

// Los grados y el porcentaje van como Int en la BD
function round(value: number | null | undefined) {
  return value == null ? null : Math.round(value);
}

function value(series: Series, i: number) {
  return series[i] ?? null;
}

// Junta las dos respuestas en una fila por playa y hora.
// marine / weather llegan en el mismo orden que beaches; null = esa fuente falló.
export function toConditionRows(
  beaches: BeachLocation[],
  marine: MarineResponse[] | null,
  weather: WeatherResponse[] | null,
): ConditionRow[] {
  const rows: ConditionRow[] = [];

  beaches.forEach((beach, b) => {
    const byTime = new Map<string, ConditionRow>();
    const rowFor = (time: string) => {
      let row = byTime.get(time);
      if (!row) {
        row = { beachId: beach.id, time: toUtcDate(time) };
        byTime.set(time, row);
      }
      return row;
    };

    const m = marine?.[b]?.hourly;
    m?.time.forEach((time, i) => {
      Object.assign(rowFor(time), {
        waveHeight: value(m.wave_height, i),
        wavePeriod: value(m.wave_period, i),
        waveDirection: round(value(m.wave_direction, i)),
        waterTemperature: value(m.sea_surface_temperature, i),
      });
    });

    const w = weather?.[b]?.hourly;
    w?.time.forEach((time, i) => {
      Object.assign(rowFor(time), {
        windSpeed: value(w.wind_speed_10m, i),
        windGusts: value(w.wind_gusts_10m, i),
        windDirection: round(value(w.wind_direction_10m, i)),
        airTemperature: value(w.temperature_2m, i),
        uvIndex: value(w.uv_index, i),
        cloudCover: round(value(w.cloud_cover, i)),
      });
    });

    rows.push(...byTime.values());
  });

  return rows;
}

// Con una sola coordenada Open-Meteo devuelve un objeto; con varias, una lista
function asList<T>(data: T | T[]): T[] {
  return Array.isArray(data) ? data : [data];
}

async function getJson<T>(url: string, params: Record<string, string>): Promise<T[]> {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Open-Meteo respondió ${response.status} (${url})`);
  }
  return asList((await response.json()) as T | T[]);
}

const common = { timezone: "GMT", forecast_days: String(FORECAST_DAYS) };

export function fetchMarine(beaches: BeachLocation[]) {
  return getJson<MarineResponse>(MARINE_URL, {
    // Si la playa tiene un punto mar adentro, el oleaje se pide ahí
    latitude: beaches.map((b) => b.marineLatitude ?? b.latitude).join(","),
    longitude: beaches.map((b) => b.marineLongitude ?? b.longitude).join(","),
    hourly: "wave_height,wave_period,wave_direction,sea_surface_temperature",
    ...common,
  });
}

export function fetchWeather(beaches: BeachLocation[]) {
  return getJson<WeatherResponse>(WEATHER_URL, {
    latitude: beaches.map((b) => b.latitude).join(","),
    longitude: beaches.map((b) => b.longitude).join(","),
    hourly: "wind_speed_10m,wind_gusts_10m,wind_direction_10m,temperature_2m,uv_index,cloud_cover",
    wind_speed_unit: "kmh",
    ...common,
  });
}
