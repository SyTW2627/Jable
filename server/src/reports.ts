// Reportes de los usuarios: cuánto dura cada tipo y cómo se envían al cliente.
// Funciones puras (sin base de datos), probadas en tests/reports.test.ts.
import type { ReportType } from "./generated/prisma/client.js";

// Horas que se ve cada tipo de reporte antes de caducar solo. La caducidad la decide el servidor
export const REPORT_HOURS: Record<ReportType, number> = {
  RED_FLAG: 4,
  YELLOW_FLAG: 4,
  GREEN_FLAG: 4,
  JELLYFISH: 6,
  CROWDED: 3,
  PARKING_FULL: 2,
  ROUGH_SEA: 3,
  STRONG_CURRENT: 3,
  DIRTY: 12,
  ALL_GOOD: 4,
  OTHER: 3,
};

// Tipos que se pueden crear desde la app (OTHER queda solo para datos antiguos)
export const CREATABLE_TYPES = Object.keys(REPORT_HOURS).filter((t) => t !== "OTHER") as ReportType[];

export const MAX_COMMENT = 140;

export function expiresAt(type: ReportType, now: Date) {
  return new Date(now.getTime() + REPORT_HOURS[type] * 60 * 60 * 1000);
}

// "Carla Rodríguez Pérez" → "Carla R." (no se publica el nombre completo)
export function shortName(name: string) {
  const [first = "", second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]!.toUpperCase()}.` : first;
}

interface ReportRow {
  id: number;
  type: ReportType;
  level: number | null;
  comment: string | null;
  createdAt: Date;
  expiresAt: Date;
  userId: number;
  user: { name: string };
  _count: { votes: number };
  votes: { userId: number }[]; // los "Útil" del usuario de la sesión (0 o 1)
}

// Lo que ve el cliente de un reporte. userId = usuario de la sesión (null sin sesión)
export function toPublicReport(report: ReportRow, userId: number | null) {
  return {
    id: report.id,
    type: report.type,
    level: report.level,
    comment: report.comment,
    createdAt: report.createdAt,
    expiresAt: report.expiresAt,
    author: shortName(report.user.name),
    usefulCount: report._count.votes,
    votedByMe: userId !== null && report.votes.some((v) => v.userId === userId),
    mine: userId !== null && report.userId === userId,
  };
}

// Valida el cuerpo de POST /beaches/:slug/reports. Devuelve el error o los datos limpios
export function parseNewReport(body: unknown):
  | { error: string }
  | { type: ReportType; level: number | null; comment: string | null } {
  const { type, level, comment } = (body ?? {}) as Record<string, unknown>;

  if (typeof type !== "string" || !CREATABLE_TYPES.includes(type as ReportType)) {
    return { error: "Tipo de reporte no válido" };
  }
  let cleanLevel: number | null = null;
  if (type === "JELLYFISH") {
    if (level === undefined || level === null) cleanLevel = 1;
    else if (level === 1 || level === 2 || level === 3) cleanLevel = level;
    else return { error: "Nivel de medusas no válido" };
  }
  let cleanComment: string | null = null;
  if (comment !== undefined && comment !== null) {
    if (typeof comment !== "string" || comment.trim().length > MAX_COMMENT) {
      return { error: `El detalle puede tener como mucho ${MAX_COMMENT} caracteres` };
    }
    cleanComment = comment.trim() || null;
  }
  return { type: type as ReportType, level: cleanLevel, comment: cleanComment };
}
