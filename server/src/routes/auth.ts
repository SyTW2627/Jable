import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../db.js";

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
    select: { id: true, email: true, name: true, role: true },
  });

  res.status(201).json(user);
});
