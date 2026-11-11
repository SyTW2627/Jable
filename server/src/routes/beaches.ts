import { Router } from "express";
import { prisma } from "../db.js";

export const beachesRouter = Router();

beachesRouter.get("/", async (_req, res) => {
  const beaches = await prisma.beach.findMany({ orderBy: { name: "asc" } });
  res.json(beaches);
});

beachesRouter.get("/:slug", async (req, res) => {
  const beach = await prisma.beach.findUnique({ where: { slug: req.params.slug } });

  if (!beach) {
    res.status(404).json({ error: "Playa no encontrada" });
    return;
  }

  res.json(beach);
});
