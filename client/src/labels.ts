import {
  Accessibility, CupSoda, Dog, Droplets, Flag, LifeBuoy, Sailboat, Shell, ShowerHead, SquareParking, Sun, Waves,
} from "lucide-react";
import type { Beach, Surface, WaterQuality } from "./types";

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

export const waterQualityLabels: Record<WaterQuality, string> = {
  EXCELLENT: "Excelente",
  GOOD: "Buena",
  SUFFICIENT: "Suficiente",
  POOR: "Insuficiente",
};

// null = no lo sabemos
function yesNo(value: boolean | null) {
  if (value === null) return "Sin datos";
  return value ? "Sí" : "No";
}

// Características de una playa para mostrarlas (panel lateral y ficha)
export function beachFeatures(beach: Beach) {
  return [
    { label: "Superficie", value: beach.surface ? surfaceLabels[beach.surface] : "Sin datos", Icon: Shell },
    { label: "Calidad del agua", value: beach.waterQuality ? waterQualityLabels[beach.waterQuality] : "Sin datos", Icon: Droplets },
    { label: "Bandera azul", value: yesNo(beach.blueFlag), Icon: Flag },
    { label: "Socorrista", value: yesNo(beach.hasLifeguard), Icon: LifeBuoy },
    { label: "Accesible", value: yesNo(beach.isAccessible), Icon: Accessibility },
    { label: "Agua tranquila", value: yesNo(beach.calmWater), Icon: Waves },
    { label: "Surf", value: yesNo(beach.surfSpot), Icon: Sailboat },
    { label: "Nudista", value: yesNo(beach.nudism), Icon: Sun },
    { label: "Aparcamiento", value: yesNo(beach.hasParking), Icon: SquareParking },
    { label: "Duchas", value: yesNo(beach.hasShowers), Icon: ShowerHead },
    { label: "Chiringuito", value: yesNo(beach.hasBeachBar), Icon: CupSoda },
    { label: "Perros", value: yesNo(beach.allowsDogs), Icon: Dog },
  ];
}

// Iniciales para el avatar: "Ana López" → "AL"
export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}
