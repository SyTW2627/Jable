import { Router } from "express";
import { prisma } from "../db.js";

export const beachesRouter = Router();

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Campos de Conditions que se envían al cliente (sin id ni beachId)
const conditionFields = {
  time: true,
  waveHeight: true,
  wavePeriod: true,
  waveDirection: true,
  windSpeed: true,
  windGusts: true,
  windDirection: true,
  waterTemperature: true,
  airTemperature: true,
  uvIndex: true,
  cloudCover: true,
  fetchedAt: true,
} as const;

// Inicio de la hora actual en UTC: 13:42 → 13:00
function currentHour(now = new Date()) {
  return new Date(Math.floor(now.getTime() / HOUR_MS) * HOUR_MS);
}

// Todas las playas, por nombre, cada una con sus condiciones de esta hora
// (current: null si el cron aún no ha guardado datos)
beachesRouter.get("/", async (_req, res) => {
  const beaches = await prisma.beach.findMany({
    orderBy: { name: "asc" },
    include: { conditions: { where: { time: currentHour() }, select: conditionFields } },
  });
  res.json(beaches.map(({ conditions, ...beach }) => ({ ...beach, current: conditions[0] ?? null })));
});

beachesRouter.get("/:slug", async (req, res) => {
  const beach = await prisma.beach.findUnique({ where: { slug: req.params.slug } });

  if (!beach) {
    res.status(404).json({ error: "Playa no encontrada" });
    return;
  }

  res.json(beach);
});

// Condiciones hora a hora de una playa: desde hace 24 h hasta el final de la previsión.
// Sirve para la curva de oleaje del día y la previsión de los próximos días.
beachesRouter.get("/:slug/conditions", async (req, res) => {
  const beach = await prisma.beach.findUnique({ where: { slug: req.params.slug }, select: { id: true } });

  if (!beach) {
    res.status(404).json({ error: "Playa no encontrada" });
    return;
  }

  const hours = await prisma.conditions.findMany({
    where: { beachId: beach.id, time: { gte: new Date(Date.now() - DAY_MS) } },
    orderBy: { time: "asc" },
    select: conditionFields,
  });
  res.json(hours);
});
