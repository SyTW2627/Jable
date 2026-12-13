import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "cors";
import cookieParser from "cookie-parser";
import { beachesRouter } from "./routes/beaches.js";
import { authRouter } from "./routes/auth.js";
import { preferencesRouter } from "./routes/preferences.js";
import { favoritesRouter } from "./routes/favorites.js";
import { reportsRouter } from "./routes/reports.js";
import { adminRouter } from "./routes/admin.js";
import { uploadsDir } from "./uploads.js";


export const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: process.env.CLIENT_URL ?? "http://localhost:5173", credentials: true }));

// Producción: el mismo servidor entrega la web compilada del cliente (client/dist).
// Así hay un solo origen (sin CORS) y recargar /playas/x o /admin no da 404.
// CLIENT_DIST permite cambiar la carpeta (los tests usan una temporal). Si no existe, no se hace nada (desarrollo)
const clientDist = process.env.CLIENT_DIST ?? fileURLToPath(new URL("../../client/dist", import.meta.url));
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // Una navegación del navegador (pide HTML) a cualquier ruta → index.html, y React Router pinta la página.
  // Va antes de las rutas: si no, al recargar /admin respondería la API de administración (401).
  // Las peticiones de datos (fetch pide */*) siguen hasta las rutas de la API
  app.use((req, res, next) => {
    if (req.method === "GET" && req.headers.accept?.includes("text/html")) {
      res.sendFile("index.html", { root: clientDist });
    } else {
      next();
    }
  });
}


app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/beaches", beachesRouter);

app.use("/auth", authRouter);

app.use("/preferences", preferencesRouter);

app.use("/favorites", favoritesRouter);

app.use("/reports", reportsRouter);

app.use("/admin", adminRouter);

app.use("/uploads", express.static(uploadsDir(), { maxAge: "7d" }));
