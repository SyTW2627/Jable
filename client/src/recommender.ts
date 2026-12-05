// Recomendador v1: puntúa cada playa de 0 a 100 según las preferencias y las condiciones de esta hora.
// La especificación está en tests/recommender.test.ts (TDD: los tests se escribieron antes que este código).
import { formatValue, timeAgo } from "./format";
import { surfaceLabels } from "./labels";
import { reportLabel } from "./reports";
import type { Beach, Conditions, Preferences, ReportSummary, ReportType } from "./types";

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
  needsParking: false,
  needsDogs: false,
};

// Puntos de cada parte (suman 100)
const POINTS = { waves: 40, wind: 25, water: 15, features: 20 };

// Límites si el usuario no ha puesto uno
export const DEFAULT_MAX_WAVES = 1;  // m
export const DEFAULT_MAX_WIND = 20;  // km/h
export const DEFAULT_MIN_WATER = 19; // °C

// Cuánto hay que pasarse del límite para quedarse sin puntos
const WAVES_MARGIN = 1.5; // m
const WIND_MARGIN = 20;   // km/h
const WATER_MARGIN = 4;   // °C

const CALM_WAVES = 0.5;   // m: hasta aquí, "mar en calma"
const LIGHT_WIND = 12;    // km/h: hasta aquí, "viento flojo"
const SURF_MIN = 1;       // m: olas buenas para surf entre SURF_MIN y SURF_MAX
const SURF_MAX = 2.5;
const STRONG_GUSTS = 40;  // km/h: avisar
const HIGH_UV = 8;        // avisar

// Lo que se va sumando al puntuar una playa
interface Tally {
  points: number;
  reasons: string[];
  warnings: string[];
}

// 1 hasta el límite y baja en línea recta hasta 0 cuando el exceso llega al margen
function linearDrop(excess: number, margin: number) {
  return Math.max(0, 1 - excess / margin);
}

const meters = (value: number) => `${formatValue(value, 1)} m`;
const kmh = (value: number) => `${formatValue(value)} km/h`;
const degrees = (value: number) => `${formatValue(value)} °C`;

function addWaves(tally: Tally, height: number | null, preferences: Preferences) {
  if (height === null) {
    tally.points += POINTS.waves / 2;
    tally.warnings.push("Sin dato de oleaje");
    return;
  }

  // Surf: se buscan olas, no mar en calma
  if (preferences.wantsSurf) {
    if (height < SURF_MIN) {
      tally.points += POINTS.waves * (height / SURF_MIN);
      tally.warnings.push(`Poca ola para surf (${meters(height)})`);
    } else if (height <= SURF_MAX) {
      tally.points += POINTS.waves;
      tally.reasons.push(`Olas para surf (${meters(height)})`);
    } else {
      tally.points += POINTS.waves * linearDrop(height - SURF_MAX, WAVES_MARGIN);
      tally.warnings.push(`Olas muy grandes (${meters(height)})`);
    }
    return;
  }

  const max = preferences.maxWaveHeight ?? DEFAULT_MAX_WAVES;
  if (height <= max) {
    tally.points += POINTS.waves;
    tally.reasons.push(height <= CALM_WAVES ? `Mar en calma (${meters(height)})` : `Oleaje suave (${meters(height)})`);
  } else {
    tally.points += POINTS.waves * linearDrop(height - max, WAVES_MARGIN);
    tally.warnings.push(`Oleaje de ${meters(height)}`);
  }
}

function addWind(tally: Tally, speed: number | null, gusts: number | null, preferences: Preferences) {
  if (speed === null) {
    tally.points += POINTS.wind / 2;
    tally.warnings.push("Sin dato de viento");
  } else {
    const max = preferences.maxWindSpeed ?? DEFAULT_MAX_WIND;
    if (speed <= max) {
      tally.points += POINTS.wind;
      tally.reasons.push(speed <= LIGHT_WIND ? `Viento flojo (${kmh(speed)})` : `Viento moderado (${kmh(speed)})`);
    } else {
      tally.points += POINTS.wind * linearDrop(speed - max, WIND_MARGIN);
      tally.warnings.push(`Viento de ${kmh(speed)}`);
    }
  }

  // Las rachas solo avisan: la media del viento ya está puntuada
  if (gusts !== null && gusts >= STRONG_GUSTS) {
    tally.warnings.push(`Rachas de ${kmh(gusts)}`);
  }
}

function addWater(tally: Tally, temperature: number | null, preferences: Preferences) {
  if (temperature === null) {
    tally.points += POINTS.water / 2;
    tally.warnings.push("Sin dato del agua");
    return;
  }

  const min = preferences.minWaterTemperature ?? DEFAULT_MIN_WATER;
  if (temperature >= min) {
    tally.points += POINTS.water;
    tally.reasons.push(`Agua a ${degrees(temperature)}`);
  } else {
    tally.points += POINTS.water * linearDrop(min - temperature, WATER_MARGIN);
    tally.warnings.push(`Agua fría (${degrees(temperature)})`);
  }
}

// Una característica comprobada: true sí, false no, null no lo sabemos
interface Check {
  value: boolean | null;
  yes: string;     // motivo si la tiene
  no: string;      // aviso si no la tiene
  unknown: string; // aviso si no lo sabemos
}

function feature(value: boolean | null, name: string): Check {
  return {
    value,
    yes: name[0]!.toUpperCase() + name.slice(1),
    no: `Sin ${name}`,
    unknown: `Sin confirmar: ${name}`,
  };
}

// Lo que el usuario ha pedido (imprescindibles incluidos)
function wishes(beach: Beach, preferences: Preferences): Check[] {
  const checks: Check[] = [];
  if (preferences.needsLifeguard) checks.push(feature(beach.hasLifeguard, "socorrista"));
  if (preferences.needsAccessible) checks.push(feature(beach.isAccessible, "acceso adaptado"));
  if (preferences.needsParking) checks.push(feature(beach.hasParking, "aparcamiento"));
  if (preferences.needsDogs) checks.push(feature(beach.allowsDogs, "perros admitidos"));
  if (preferences.wantsCalmWater) checks.push(feature(beach.calmWater, "agua tranquila"));
  if (preferences.wantsSurf) checks.push(feature(beach.surfSpot, "zona de surf"));
  if (preferences.wantsNudism) checks.push(feature(beach.nudism, "nudismo"));
  if (preferences.wantsBlueFlag) checks.push(feature(beach.blueFlag, "bandera azul"));
  if (preferences.wantsBeachBar) checks.push(feature(beach.hasBeachBar, "chiringuito"));

  const wanted = preferences.preferredSurface;
  if (wanted) {
    checks.push({
      value: beach.surface === null ? null : beach.surface === wanted,
      yes: surfaceLabels[wanted],
      no: beach.surface ? `Es de ${surfaceLabels[beach.surface].toLowerCase()}` : "",
      unknown: "Sin confirmar: superficie",
    });
  }
  return checks;
}

function addFeatures(tally: Tally, beach: Beach, preferences: Preferences) {
  const asked = wishes(beach, preferences);
  // Si no ha pedido nada, se valoran socorrista y bandera azul, sin avisar de lo que falta
  const quiet = asked.length === 0;
  const checks = quiet
    ? [feature(beach.hasLifeguard, "socorrista"), feature(beach.blueFlag, "bandera azul")]
    : asked;

  const share = POINTS.features / checks.length;
  for (const check of checks) {
    if (check.value === true) {
      tally.points += share;
      tally.reasons.push(check.yes);
    } else if (check.value === null) {
      tally.points += share / 2; // no lo sabemos: ni premia ni castiga
      if (!quiet) tally.warnings.push(check.unknown);
    } else if (!quiet) {
      tally.warnings.push(check.no);
    }
  }
}

// Puntos que resta cada reporte vigente (las medusas, 10 por nivel). Los que no están, no restan
const REPORT_PENALTY: Partial<Record<ReportType, number>> = {
  RED_FLAG: 40,
  STRONG_CURRENT: 20,
  YELLOW_FLAG: 15,
  JELLYFISH: 10,
  ROUGH_SEA: 10,
  DIRTY: 10,
  CROWDED: 5,
  PARKING_FULL: 5,
};
const GOOD_REPORTS: ReportType[] = ["GREEN_FLAG", "ALL_GOOD"]; // suman un motivo, no puntos

// Lo que cuenta la gente en la orilla corrige lo que dicen los datos del mar (resolución de ~5 km).
// Cada tipo cuenta una vez: el reporte más reciente (llegan ordenados del más nuevo al más antiguo)
function addReports(tally: Tally, reports: ReportSummary[], now: Date) {
  const seen = new Set<ReportType>();
  for (const report of reports) {
    if (seen.has(report.type)) continue;
    seen.add(report.type);

    const text = `${reportLabel(report.type, report.level)}, ${timeAgo(report.createdAt, now)}`;
    const penalty = REPORT_PENALTY[report.type];
    if (penalty) {
      tally.points -= report.type === "JELLYFISH" ? penalty * (report.level ?? 1) : penalty;
      tally.warnings.push(text);
    } else if (GOOD_REPORTS.includes(report.type)) {
      tally.reasons.push(text);
    }
  }
}

// Solo excluye si sabemos que NO lo cumple (null = no lo sabemos: se queda con un aviso)
function isExcluded(beach: Beach, preferences: Preferences) {
  return (
    (preferences.needsLifeguard && beach.hasLifeguard === false) ||
    (preferences.needsAccessible && beach.isAccessible === false) ||
    (preferences.needsParking && beach.hasParking === false) ||
    (preferences.needsDogs && beach.allowsDogs === false)
  );
}

export function score(
  beach: Beach,
  preferences: Preferences,
  conditions: Conditions | null,
  now = new Date(),
): Recommendation {
  const tally: Tally = { points: 0, reasons: [], warnings: [] };

  if (conditions) {
    addWaves(tally, conditions.waveHeight, preferences);
    addWind(tally, conditions.windSpeed, conditions.windGusts, preferences);
    addWater(tally, conditions.waterTemperature, preferences);
    if (conditions.uvIndex !== null && conditions.uvIndex >= HIGH_UV) {
      tally.warnings.push(`UV muy alto (${formatValue(conditions.uvIndex)})`);
    }
  } else {
    tally.points += (POINTS.waves + POINTS.wind + POINTS.water) / 2;
    tally.warnings.push("Sin datos del mar en este momento");
  }

  addFeatures(tally, beach, preferences);
  addReports(tally, beach.reports ?? [], now);

  return {
    score: Math.max(0, Math.round(tally.points)),
    reasons: tally.reasons,
    warnings: tally.warnings,
    excluded: isExcluded(beach, preferences),
  };
}

// Ranking: puntúa cada playa con sus condiciones de esta hora, quita las excluidas
// y ordena de mayor a menor (a igual puntuación, por nombre)
export function rankBeaches(beaches: Beach[], preferences: Preferences, now = new Date()): RankedBeach[] {
  return beaches
    .map((beach) => ({ beach, recommendation: score(beach, preferences, beach.current, now) }))
    .filter(({ recommendation }) => !recommendation.excluded)
    .sort((a, b) =>
      b.recommendation.score - a.recommendation.score || a.beach.name.localeCompare(b.beach.name, "es"),
    );
}
