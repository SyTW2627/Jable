import { prisma } from "../db.js";
import { fetchMarine, fetchWeather, toConditionRows, type ConditionRow } from "./openMeteo.js";

// Las horas de hace más de 2 días ya no se muestran: se borran para que la tabla no crezca
const KEEP_MS = 2 * 24 * 60 * 60 * 1000;

export interface RefreshResult {
  beaches: number;
  saved: number;    // horas guardadas (nuevas o actualizadas)
  deleted: number;  // horas antiguas borradas
  errors: string[]; // fuentes que fallaron (la otra se guarda igual)
}

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : String(reason);
}

// Pide la previsión de todas las playas y hace upsert por (beachId, time).
// Si falla una de las dos fuentes, se guarda la otra; si fallan las dos, lanza un error.
export async function refreshConditions(now = new Date()): Promise<RefreshResult> {
  const beaches = await prisma.beach.findMany({
    select: { id: true, latitude: true, longitude: true, marineLatitude: true, marineLongitude: true },
    orderBy: { id: "asc" },
  });

  const [marine, weather] = await Promise.allSettled([fetchMarine(beaches), fetchWeather(beaches)]);
  const errors: string[] = [];
  if (marine.status === "rejected") errors.push(`oleaje: ${errorMessage(marine.reason)}`);
  if (weather.status === "rejected") errors.push(`meteorología: ${errorMessage(weather.reason)}`);
  if (errors.length === 2) {
    throw new Error(`Open-Meteo no respondió: ${errors.join("; ")}`);
  }

  const rows = toConditionRows(
    beaches,
    marine.status === "fulfilled" ? marine.value : null,
    weather.status === "fulfilled" ? weather.value : null,
  );

  // Una transacción por playa: o se guardan todas sus horas o ninguna
  for (const beach of beaches) {
    const beachRows = rows.filter((row) => row.beachId === beach.id);
    await prisma.$transaction(beachRows.map((row) => upsert(row, now)));
  }

  const { count: deleted } = await prisma.conditions.deleteMany({
    where: { time: { lt: new Date(now.getTime() - KEEP_MS) } },
  });

  return { beaches: beaches.length, saved: rows.length, deleted, errors };
}

function upsert({ beachId, time, ...data }: ConditionRow, now: Date) {
  return prisma.conditions.upsert({
    where: { beachId_time: { beachId, time } },
    create: { beachId, time, ...data },
    // @default(now()) solo rellena fetchedAt al crear: al actualizar hay que ponerlo a mano
    update: { ...data, fetchedAt: now },
  });
}
