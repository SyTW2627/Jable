import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { createSession, clearSession, type Session } from "../session.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const { email, name, password } = req.body ?? {};

  // Validación
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Email no válido" });
    return;
  }
  if (typeof name !== "string" || name.trim() === "") {
    res.status(400).json({ error: "El nombre es obligatorio" });
    return;
  }
  if (typeof password !== "string" || password.length < 8) {
    res.status(400).json({ error: "La contraseña debe tener al menos 8 caracteres" });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    res.status(409).json({ error: "Ya existe una cuenta con ese email" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      name: name.trim(),
      passwordHash,
      preferences: { create: {} }, // preferencias por defecto del schema
    },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });

  res.status(201).json(user);
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Faltan el email o la contraseña" });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Email o contraseña incorrectos" });
    return;
  }

  createSession(res, { userId: user.id, role: user.role });
  res.json({ id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt });
});

authRouter.post("/logout", (_req, res) => {
  clearSession(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (_req, res) => {
  const { userId } = res.locals.session as Session;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });

  // El token es válido pero el usuario se ha borrado
  if (!user) {
    clearSession(res);
    res.status(401).json({ error: "Tienes que iniciar sesión" });
    return;
  }

  res.json(user);
});