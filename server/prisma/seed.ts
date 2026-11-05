import { readFileSync } from "node:fs";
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

console.log(`Seed: ${beaches.length} playas`);
await prisma.$disconnect();
