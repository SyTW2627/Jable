import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { parseBeach, slugify } from "../beachInput.js";
import { refreshConditions } from "../conditions/refresh.js";
import type { Prisma } from "../generated/prisma/client.js";

export const adminRouter = Router();

// Todo /admin es solo para administradores: 401 sin sesión, 403 si no es ADMIN
adminRouter.use(requireAuth, requireRole("ADMIN"));

// Pide ya las condiciones de la playa nueva (si no, aparecería sin datos hasta el cron de la próxima hora).
// No se espera: la respuesta no depende de Open-Meteo, y si falla lo arregla el cron.
function refreshInBackground() {
  refreshConditions().catch((error: unknown) => {
    console.error("[admin] No se pudieron pedir las condiciones de la playa nueva:", error);
  });
}

// Añadir una playa. El slug sale del nombre; el osmId es opcional (playas que no están en OSM)
adminRouter.post("/beaches", async (req, res) => {
  const parsed = parseBeach(req.body, false);
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const slug = slugify(parsed.data.name as string);
  if (!slug) {
    res.status(400).json({ error: "El nombre necesita al menos una letra o un número" });
    return;
  }
  const osmId = (parsed.data.osmId as string | undefined) ?? `manual/${slug}`;

  const existing = await prisma.beach.findFirst({ where: { OR: [{ slug }, { osmId }] }, select: { slug: true } });
  if (existing) {
    res.status(409).json({
      error: existing.slug === slug
        ? "Ya hay una playa con ese nombre"
        : "Ya hay una playa con ese identificador de OpenStreetMap",
    });
    return;
  }

  const beach = await prisma.beach.create({
    data: { island: "TENERIFE", ...parsed.data, osmId, slug } as Prisma.BeachCreateInput,
  });
  refreshInBackground();
  res.status(201).json(beach);
});

// Editar una playa: solo los campos enviados. El slug no cambia (las direcciones /playas/:slug siguen valiendo)
adminRouter.patch("/beaches/:slug", async (req, res) => {
  const beach = await prisma.beach.findUnique({ where: { slug: req.params.slug }, select: { id: true } });
  if (!beach) {
    res.status(404).json({ error: "Playa no encontrada" });
    return;
  }

  const parsed = parseBeach(req.body, true);
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const updated = await prisma.beach.update({ where: { id: beach.id }, data: parsed.data as Prisma.BeachUpdateInput });
  // Si se movió la playa o su punto de oleaje, sus condiciones ya no valen: se vuelven a pedir
  const moved = ["latitude", "longitude", "marineLatitude", "marineLongitude"].some((key) => key in parsed.data);
  if (moved) refreshInBackground();
  res.json(updated);
});
