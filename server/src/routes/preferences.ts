import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import type { Session } from "../session.js";

export const preferencesRouter = Router();

// Todas las rutas de este router necesitan sesión
preferencesRouter.use(requireAuth);

const numberFields = ["maxWaveHeight", "maxWindSpeed", "minWaterTemperature"];
const booleanFields = [
  "wantsCalmWater", "wantsSurf", "needsAccessible", "needsLifeguard",
  "wantsNudism", "wantsBlueFlag", "wantsBeachBar", "needsParking", "needsDogs",
];
const surfaces = ["SAND", "PEBBLES", "ROCK", "MIXED"];
// Planes del recomendador (los define el cliente en plans.ts; aquí solo se aceptan estos)
const planIds = ["calm", "surf", "kids", "accessible"];

// Lista de planes conocidos y sin repetir
function isPlanList(value: unknown): value is string[] {
  return Array.isArray(value)
    && value.every((plan) => typeof plan === "string" && planIds.includes(plan))
    && new Set(value).size === value.length;
}

preferencesRouter.get("/", async (_req, res) => {
  const { userId } = res.locals.session as Session;
  const preferences = await prisma.preferences.upsert({
    where: { userId },
    update: {},
    create: { userId },
    omit: { id: true, userId: true },
  });
  res.json(preferences);
});

// Cambia solo los campos que lleguen en el cuerpo
preferencesRouter.patch("/", async (req, res) => {
  const { userId } = res.locals.session as Session;
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(body)) {
    if (numberFields.includes(key) && (value === null || (typeof value === "number" && value >= 0))) {
      data[key] = value;
    } else if (booleanFields.includes(key) && typeof value === "boolean") {
      data[key] = value;
    } else if (key === "preferredSurface" && (value === null || surfaces.includes(value as string))) {
      data[key] = value;
    } else if (key === "plans" && isPlanList(value)) {
      data[key] = value;
    } else {
      res.status(400).json({ error: `Valor no válido para ${key}` });
      return;
    }
  }

  const preferences = await prisma.preferences.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
    omit: { id: true, userId: true },
  });
  res.json(preferences);
});
