// Cálculos de la ficha de playa a partir de las condiciones hora a hora (GET /beaches/:slug/conditions).
// Funciones puras: no dependen de React ni de la red, así que se prueban fácil.
import { score } from "./recommender";
import type { Beach, Conditions, Preferences } from "./types";

// Las horas llegan en UTC; se muestran en la hora de Canarias (UTC+0 en invierno, UTC+1 en verano)
const TIME_ZONE = "Atlantic/Canary";

const partsFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

// "2026-11-21T13:00:00.000Z" → { day: "2026-11-21", hour: 13 } en hora de Canarias
export function localTime(iso: string | Date): { day: string; hour: number } {
  const parts = Object.fromEntries(partsFormat.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

// Grados → punto cardinal (de dónde viene el viento o la ola): 315 → "NO"
const POINTS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
export function compass(degrees: number) {
  return POINTS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]!;
}

// Nivel del índice UV (escala de la OMS)
export function uvLevel(uv: number) {
  if (uv < 3) return "Bajo";
  if (uv < 6) return "Moderado";
  if (uv < 8) return "Alto";
  if (uv < 11) return "Muy alto";
  return "Extremo";
}

// Horas de un día (en hora local), entre from y to incluidas
export function hoursOfDay(hours: Conditions[], day: string, from = 0, to = 23) {
  return hours.filter((h) => {
    const t = localTime(h.time);
    return t.day === day && t.hour >= from && t.hour <= to;
  });
}

// Las condiciones de la hora actual (o null si no las hay)
export function currentHour(hours: Conditions[], now: Date) {
  const { day, hour } = localTime(now);
  return hours.find((h) => {
    const t = localTime(h.time);
    return t.day === day && t.hour === hour;
  }) ?? null;
}

const WINDOW_FROM = 8;   // franja en la que la gente va a la playa
const WINDOW_TO = 20;
const WINDOW_MARGIN = 5; // puntos por debajo de la mejor hora que aún cuentan como "igual de buena"
const WINDOW_MIN_SCORE = 50;

// Mejor franja de hoy para esta persona: la mejor hora entre las 8 y las 20 y las horas seguidas
// que puntúan casi igual (como mucho 5 puntos menos). null si ninguna hora llega a 50.
// Devuelve la hora de inicio y la de fin (exclusiva): { from: 11, to: 15 } = "de 11:00 a 15:00".
export function bestWindow(hours: Conditions[], beach: Beach, preferences: Preferences, now: Date) {
  const today = hoursOfDay(hours, localTime(now).day, WINDOW_FROM, WINDOW_TO);
  if (today.length === 0) return null;

  const scores = today.map((h) => score(beach, preferences, h).score);
  const best = Math.max(...scores);
  if (best < WINDOW_MIN_SCORE) return null;

  const bestIndex = scores.indexOf(best);
  let start = bestIndex;
  let end = bestIndex;
  while (start > 0 && scores[start - 1]! >= best - WINDOW_MARGIN) start--;
  while (end < scores.length - 1 && scores[end + 1]! >= best - WINDOW_MARGIN) end++;

  return { from: localTime(today[start]!.time).hour, to: localTime(today[end]!.time).hour + 1, score: best };
}

export interface DaySummary {
  day: string;               // "2026-11-22"
  label: string;             // "domingo 22"
  waveMin: number | null;    // m, entre las 8 y las 20
  waveMax: number | null;
  windMax: number | null;    // km/h
  water: number | null;      // °C a mediodía
}

const dayLabel = new Intl.DateTimeFormat("es-ES", { timeZone: TIME_ZONE, weekday: "long", day: "numeric" });

const values = (hours: Conditions[], key: keyof Conditions) =>
  hours.map((h) => h[key]).filter((v): v is number => typeof v === "number");

// Resumen de los días siguientes a hoy (horas de 8 a 20), como mucho `days`
export function nextDays(hours: Conditions[], now: Date, days = 4): DaySummary[] {
  const today = localTime(now).day;
  const daysAhead = [...new Set(hours.map((h) => localTime(h.time).day))].filter((d) => d > today).sort().slice(0, days);

  return daysAhead.map((day) => {
    const daytime = hoursOfDay(hours, day, WINDOW_FROM, WINDOW_TO);
    const waves = values(daytime, "waveHeight");
    const winds = values(daytime, "windSpeed");
    const noon = daytime.find((h) => localTime(h.time).hour === 12);
    return {
      day,
      label: dayLabel.format(new Date(`${day}T12:00:00Z`)).replace(",", ""),
      waveMin: waves.length ? Math.min(...waves) : null,
      waveMax: waves.length ? Math.max(...waves) : null,
      windMax: winds.length ? Math.max(...winds) : null,
      water: noon?.waterTemperature ?? null,
    };
  });
}
