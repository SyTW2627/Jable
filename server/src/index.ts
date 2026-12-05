import { app } from "./app.js";
import { startConditionsCron } from "./conditions/cron.js";

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Servidor escuchando en http://localhost:${PORT}`);
});

// Refresco de condiciones cada hora (Open-Meteo → tabla conditions)
startConditionsCron().catch((error) => {
  console.error("[condiciones] no se pudo iniciar el cron.", error);
});
