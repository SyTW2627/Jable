import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { expiresAt, parseNewReport, toPublicReport } from "../reports.js";
import { readSession, type Session } from "../session.js";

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
// (current: null si el cron aún no ha guardado datos) y un resumen de sus reportes vigentes,
// que el recomendador usa para avisar y restar puntos
beachesRouter.get("/", async (_req, res) => {
  const beaches = await prisma.beach.findMany({
    orderBy: { name: "asc" },
    include: {
      conditions: { where: { time: currentHour() }, select: conditionFields },
      reports: {
        where: { expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        select: { type: true, level: true, createdAt: true },
      },
    },
  });
  res.json(beaches.map(({ conditions, reports, ...beach }) => ({
    ...beach,
    current: conditions[0] ?? null,
    reports: reports ?? [],
  })));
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

// Lo que se pide de cada reporte para enviarlo al cliente (con los "Útil" del usuario de la sesión)
function reportInclude(userId: number | null) {
  return {
    user: { select: { name: true } },
    _count: { select: { votes: true } },
    votes: { where: { userId: userId ?? -1 }, select: { userId: true } },
  } as const;
}

// Reportes vigentes de una playa, del más reciente al más antiguo. Sin sesión también se ven
beachesRouter.get("/:slug/reports", async (req, res) => {
  const beach = await prisma.beach.findUnique({ where: { slug: req.params.slug }, select: { id: true } });
  if (!beach) {
    res.status(404).json({ error: "Playa no encontrada" });
    return;
  }

  const userId = readSession(req)?.userId ?? null; // opcional: para saber cuáles son tuyos y cuáles marcaste
  const reports = await prisma.report.findMany({
    where: { beachId: beach.id, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    include: reportInclude(userId),
  });
  res.json(reports.map((report) => toPublicReport(report, userId)));
});

// Crear un reporte (con sesión). La caducidad la calcula el servidor según el tipo
beachesRouter.post("/:slug/reports", requireAuth, async (req, res) => {
  const { userId } = res.locals.session as Session;
  const slug = String(req.params.slug); // con un middleware delante, Express no sabe que es un texto
  const beach = await prisma.beach.findUnique({ where: { slug }, select: { id: true } });
  if (!beach) {
    res.status(404).json({ error: "Playa no encontrada" });
    return;
  }

  const data = parseNewReport(req.body);
  if ("error" in data) {
    res.status(400).json({ error: data.error });
    return;
  }

  // Antispam: un mismo usuario no puede tener dos reportes vigentes del mismo tipo en la misma playa
  const now = new Date();
  const duplicate = await prisma.report.findFirst({
    where: { userId, beachId: beach.id, type: data.type, expiresAt: { gt: now } },
    select: { id: true },
  });
  if (duplicate) {
    res.status(409).json({ error: "Ya tienes un reporte de este tipo vigente en esta playa" });
    return;
  }

  const report = await prisma.report.create({
    data: { ...data, userId, beachId: beach.id, expiresAt: expiresAt(data.type, now) },
    include: reportInclude(userId),
  });
  res.status(201).json(toPublicReport(report, userId));
});

