import express from "express";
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
