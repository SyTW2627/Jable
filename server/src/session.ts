import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "./generated/prisma/client.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("Falta JWT_SECRET en el .env");

const SESSION_DAYS = 7;
const COOKIE_NAME = "token";

const cookieOptions = {
  httpOnly: true, // JavaScript del navegador no puede leerla
  sameSite: "lax" as const, // no se envía en peticiones POST desde otras webs
  secure: process.env.NODE_ENV === "production", // solo por HTTPS en producción
};

export interface Session {
  userId: number;
  role: Role;
}

export function createSession(res: Response, session: Session) {
  const token = jwt.sign(session, JWT_SECRET!, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}

// Devuelve la sesión si la cookie tiene un token válido; si no, null
export function readSession(req: Request): Session | null {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const { userId, role } = jwt.verify(token, JWT_SECRET!) as Session;
    return { userId, role };
  } catch {
    return null; // firma incorrecta o caducado
  }
}
