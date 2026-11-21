import type { Surface } from "./types";

// Etiqueta de una puntuación del recomendador
export function scoreLabel(score: number) {
  if (score >= 75) return "Ideal hoy";
  if (score >= 50) return "Buena opción";
  return "Regular";
}

// Nombres de la superficie de una playa (los usan la ficha y el recomendador)
export const surfaceLabels: Record<Surface, string> = {
  SAND: "Arena",
  PEBBLES: "Callaos",
  ROCK: "Roca",
  MIXED: "Mixta",
};
