import type { Surface } from "./types";

// Nombres de la superficie de una playa (los usan la ficha y el recomendador)
export const surfaceLabels: Record<Surface, string> = {
  SAND: "Arena",
  PEBBLES: "Callaos",
  ROCK: "Roca",
  MIXED: "Mixta",
};
