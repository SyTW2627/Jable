import type { Request, Response, NextFunction } from "express";
import type { Role } from "../generated/prisma/client.js";
import { readSession, type Session } from "../session.js";

// Deja pasar solo si hay sesión válida y la guarda en res.locals.session
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = readSession(req);
  if (!session) {
    res.status(401).json({ error: "Tienes que iniciar sesión" });
    return;
  }
  res.locals.session = session;
  next();
}

// Se usa después de requireAuth: requireAuth, requireRole("ADMIN")
export function requireRole(role: Role) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const session = res.locals.session as Session;
    if (session.role !== role) {
      res.status(403).json({ error: "No tienes permiso" });
      return;
    }
    next();
  };
}
