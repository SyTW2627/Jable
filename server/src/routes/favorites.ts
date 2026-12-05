import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import type { Session } from "../session.js";

export const favoritesRouter = Router();

// Las favoritas son de la cuenta: todas las rutas necesitan sesión
favoritesRouter.use(requireAuth);

// Slugs de las playas favoritas del usuario, de la más reciente a la más antigua
favoritesRouter.get("/", async (_req, res) => {
  const { userId } = res.locals.session as Session;
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { beach: { select: { slug: true } } },
  });
  res.json(favorites.map((f) => f.beach.slug));
});

// Busca la playa por su slug; si no existe responde 404 y devuelve null
async function findBeach(slug: string, res: import("express").Response) {
  const beach = await prisma.beach.findUnique({ where: { slug }, select: { id: true } });
  if (!beach) res.status(404).json({ error: "Playa no encontrada" });
  return beach;
}

// Guardar como favorita. PUT es idempotente: guardarla dos veces no da error ni la duplica
favoritesRouter.put("/:slug", async (req, res) => {
  const { userId } = res.locals.session as Session;
  const beach = await findBeach(req.params.slug, res);
  if (!beach) return;

  await prisma.favorite.upsert({
    where: { userId_beachId: { userId, beachId: beach.id } },
    update: {},
    create: { userId, beachId: beach.id },
  });
  res.status(204).end();
});

// Quitar de favoritas (si no lo era, tampoco es un error)
favoritesRouter.delete("/:slug", async (req, res) => {
  const { userId } = res.locals.session as Session;
  const beach = await findBeach(req.params.slug, res);
  if (!beach) return;

  await prisma.favorite.deleteMany({ where: { userId, beachId: beach.id } });
  res.status(204).end();
});
