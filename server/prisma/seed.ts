import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { prisma } from "../src/db.js";

const beaches = JSON.parse(
  readFileSync(new URL("./data/beaches-tenerife.json", import.meta.url), "utf-8"),
);

for (const { pendingReview, ...beach } of beaches) {
  await prisma.beach.upsert({
    where: { osmId: beach.osmId },
    update: beach,
    create: beach,
  });
}


const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash, role: "ADMIN" },
    create: { email: ADMIN_EMAIL, name: "Administrador", passwordHash, role: "ADMIN", preferences: { create: {} } },
  });
  console.log(`Seed: administrador ${ADMIN_EMAIL}`);
} else {
  console.log("Seed: sin ADMIN_EMAIL/ADMIN_PASSWORD en el .env, no se crea el administrador");
}

console.log(`Seed: ${beaches.length} playas`);
await prisma.$disconnect();