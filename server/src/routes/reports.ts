import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import type { Session } from "../session.js";

export const reportsRouter = Router();

// Todas las rutas de /reports necesitan sesión
reportsRouter.use(requireAuth);

// Los reportes del usuario (vigentes y caducados), del más reciente al más antiguo. Para el perfil
reportsRouter.get("/mine", async (_req, res) => {
  const { userId } = res.locals.session as Session;
  const reports = await prisma.report.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true, type: true, level: true, comment: true, createdAt: true, expiresAt: true,
      beach: { select: { name: true, slug: true } },
      _count: { select: { votes: true } },
    },
  });
  res.json(reports.map(({ _count, ...report }) => ({ ...report, usefulCount: _count.votes })));
});

// Busca un reporte por id; si no existe responde 404 y devuelve null
async function findReport(id: string, res: import("express").Response) {
  const report = Number.isInteger(Number(id))
    ? await prisma.report.findUnique({ where: { id: Number(id) }, select: { id: true, userId: true } })
    : null;
  if (!report) res.status(404).json({ error: "Reporte no encontrado" });
  return report;
}

// Marcar o desmarcar "Útil" (alterna). No se puede en los reportes propios
reportsRouter.post("/:id/useful", async (req, res) => {
  const { userId } = res.locals.session as Session;
  const report = await findReport(req.params.id, res);
  if (!report) return;
  if (report.userId === userId) {
    res.status(400).json({ error: "No puedes marcar como útil tu propio reporte" });
    return;
  }

  const key = { userId_reportId: { userId, reportId: report.id } };
  const existing = await prisma.reportVote.findUnique({ where: key });
  if (existing) await prisma.reportVote.delete({ where: key });
  else await prisma.reportVote.create({ data: { userId, reportId: report.id } });

  const usefulCount = await prisma.reportVote.count({ where: { reportId: report.id } });
  res.json({ usefulCount, votedByMe: !existing });
});

// Borrar un reporte: solo su autor o un administrador
reportsRouter.delete("/:id", async (req, res) => {
  const { userId, role } = res.locals.session as Session;
  const report = await findReport(req.params.id, res);
  if (!report) return;
  if (report.userId !== userId && role !== "ADMIN") {
    res.status(403).json({ error: "Solo el autor o un administrador puede borrar este reporte" });
    return;
  }

  await prisma.report.delete({ where: { id: report.id } });
  res.status(204).end();
});
