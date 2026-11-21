// Refresco manual de condiciones: npm run conditions:refresh
import { prisma } from "../db.js";
import { refreshConditions } from "../conditions/refresh.js";

try {
  const result = await refreshConditions();
  console.log(result);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
