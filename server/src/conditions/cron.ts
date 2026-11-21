import cron from "node-cron";
import { prisma } from "../db.js";
import { refreshConditions } from "./refresh.js";

// Minuto 5 de cada hora (Open-Meteo actualiza sus modelos poco después de la hora en punto)
const SCHEDULE = "5 * * * *";
const STALE_MS = 60 * 60 * 1000;

async function run(reason: string) {
  try {
    const result = await refreshConditions();
    const errors = result.errors.length ? ` Con errores: ${result.errors.join("; ")}` : "";
    console.log(
      `[condiciones] ${reason}: ${result.saved} horas de ${result.beaches} playas guardadas, ` +
        `${result.deleted} antiguas borradas.${errors}`,
    );
  } catch (error) {
    // No tumba el servidor: la web sigue con los últimos datos guardados y se reintenta a la hora siguiente
    console.error(`[condiciones] ${reason}: no se pudo refrescar.`, error);
  }
}

// Se llama desde index.ts (no desde app.ts, para que los tests no lancen el cron)
export async function startConditionsCron() {
  cron.schedule(SCHEDULE, () => run("refresco horario"), { name: "condiciones", noOverlap: true });

  // Al arrancar, si no hay datos o tienen más de una hora, refresca ya sin esperar al minuto 5
  const last = await prisma.conditions.findFirst({
    orderBy: { fetchedAt: "desc" },
    select: { fetchedAt: true },
  });
  if (!last || Date.now() - last.fetchedAt.getTime() > STALE_MS) {
    void run("al arrancar");
  }
}
