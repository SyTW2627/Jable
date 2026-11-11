import express from "express";
import cors from "cors";
import { beachesRouter } from "./routes/beaches.js";

export const app = express();

app.use(express.json());

app.use(cors({ origin: process.env.CLIENT_URL ?? "http://localhost:5173", credentials: true }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/beaches", beachesRouter);
